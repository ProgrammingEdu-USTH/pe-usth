import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'crypto';
import { TX_OPTIONS } from 'src/common/prisma-tx.options';
import { toStudyDate } from 'src/common/streak/streak.service';
import { Prisma } from 'src/generated/prisma';
import {
  avatarForName,
  displayNameFor,
} from 'src/leaderboard/leaderboard.helpers';
import { PrismaService } from 'src/prisma/prisma.service';
import { isGuestUser } from 'src/auth/auth.service';
import {
  ArenaGraderService,
  MAX_QUEUE,
  TOTAL_TIMEOUT_MS,
  type GradeResult,
} from './arena-grader.service';
import {
  computeOutcome,
  DEFAULT_RATING,
  settleMatch,
  type BestSubmission,
  type EndReason,
  type Judgement,
} from './arena-scoring';
import { ArenaHttpError } from './arena.errors';
import {
  BAI_CUA_KHO,
  canBaiCua,
  chonDeChung,
  conThieu,
  deChung,
  docBaiDaHoc,
  type BaiCuaNguoi,
} from './bai-da-hoc';
import type { SubmitCodeDto } from './dto/arena.dto';
import {
  getProblem,
  PROBLEMS,
  totalTests,
  type ArenaProblem,
} from './problems';

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
/** Đề của phòng chờ chưa ai chọn: rút khi biết cả hai người chơi là ai (activate). */
export const AUTO_PROBLEM = 'auto';
/** Xem tối đa ngần này người đang chờ để tìm người có đề chung với mình. */
const QUEUE_LOOK = 20;
/** Trận giữ sẵn bài đã học của hai người trong bộ nhớ, để mỗi lượt hỏi trận (3 giây) không đọc lại DB. */
const LEARNED_KEEP = 500;
export const PRIVATE_WAIT_MS = 10 * 60_000;
export const QUEUE_WAIT_MS = 2 * 60_000;
export const SUBMIT_GAP_MS = 10_000;
export const MAX_SUBMISSIONS = 10;
/**
 * Một lần nộp chưa chấm xong trong ngần này ms vẫn được chờ trước khi chốt hết
 * giờ. Phải bao được thời gian tối đa trong hàng đợi chấm: MAX_QUEUE bài chờ +
 * 1 bài đang chạy, mỗi bài tối đa TOTAL_TIMEOUT_MS, cộng biên 10 s.
 */
/** Thời gian tối đa chờ bản backend khác đo xong Big O trước khi phân định. */
const JUDGE_WAIT_MS = 20_000;

/** Số lần đo lại Big O khi runner hết chỗ (xem measureOne). */
const MEASURE_RETRIES = 3;

export const PENDING_GRACE_MS = (MAX_QUEUE + 1) * TOTAL_TIMEOUT_MS + 10_000;
const MAX_INT4 = 2_147_483_647;

const LOCK_MATCHES = 727001;
const LOCK_SUBMIT = 727002;
const LOCK_FINISH = 727003;
/** Khoá theo người chơi: mọi đường đưa user X vào một trận (tạo/vào phòng, ghép) đều giữ khoá của X. */
const LOCK_USER = 727004;

const MATCH_INCLUDE = {
  host: { select: { id: true, name: true } },
  guest: { select: { id: true, name: true } },
} satisfies Prisma.ArenaMatchInclude;

type MatchRow = Prisma.ArenaMatchGetPayload<{ include: typeof MATCH_INCLUDE }>;
type Tx = Prisma.TransactionClient;

interface SubStat {
  userId: number;
  status: string;
  passed: number;
  createdAt: Date;
  id: number;
}

@Injectable()
export class ArenaService {
  private readonly logger = new Logger(ArenaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly grader: ArenaGraderService,
  ) {}

  // ---------------------------------------------------------------- helpers

  private async lock(tx: Tx, key: number): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${key}::bigint)`;
  }

  private async lockPair(tx: Tx, a: number, b: number): Promise<void> {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${a}::int, ${b}::int)`;
  }

  private notFoundMatch(): ArenaHttpError {
    return new ArenaHttpError(
      HttpStatus.NOT_FOUND,
      'MATCH_NOT_FOUND',
      'Không tìm thấy trận',
    );
  }

  private alreadyInMatch(): ArenaHttpError {
    return new ArenaHttpError(
      HttpStatus.CONFLICT,
      'ALREADY_IN_MATCH',
      'Bạn đang ở trong một trận khác',
    );
  }

  private randomCode(): string {
    let s = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      s += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
    }
    return s;
  }

  /** Mã đề chủ phòng tự chọn, hoặc AUTO_PROBLEM khi để máy chọn lúc đủ hai người. */
  private chosenProblem(problemId?: string): string {
    if (problemId === undefined || problemId === '') return AUTO_PROBLEM;
    if (!getProblem(problemId)) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Đề không tồn tại',
        code: 'INVALID_PROBLEM',
      });
    }
    return problemId;
  }

  private readonly learned = new Map<number, BaiCuaNguoi>();

  private rememberLearned(matchId: number, hoc: BaiCuaNguoi) {
    this.learned.set(matchId, hoc);
    if (this.learned.size > LEARNED_KEEP) {
      const [cuNhat] = this.learned.keys();
      this.learned.delete(cuNhat);
    }
  }

  /**
   * Đề có thuộc bài cả hai đã học không. `missing` chỉ là bài của NGƯỜI XEM: `shared: false` cùng `missing` rỗng nghĩa là đối
   * thủ còn thiếu, và không nói thiếu bài nào. Chỉ dùng khi trận đang diễn ra.
   */
  private async fitView(m: MatchRow, problem: ArenaProblem, userId: number) {
    if (!m.guestId) return null;
    let hoc = this.learned.get(m.id);
    if (!hoc) {
      // Máy chủ vừa khởi động lại giữa trận
      hoc = await docBaiDaHoc(this.prisma, [m.hostId, m.guestId]);
      this.rememberLearned(m.id, hoc);
    }
    const lessons = canBaiCua(problem);
    return {
      lessons,
      shared: [...hoc.values()].every((da) => !conThieu(lessons, da).length),
      missing: conThieu(lessons, hoc.get(userId) ?? new Set()),
    };
  }

  private mineWhere(userId: number): Prisma.ArenaMatchWhereInput {
    return {
      status: { in: ['waiting', 'active'] },
      OR: [{ hostId: userId }, { guestId: userId }],
    };
  }

  /** Huỷ lười mọi trận waiting đã hết hạn (gọi trong giao dịch có khoá). */
  private async expireWaiting(tx: Tx, now: Date): Promise<void> {
    await tx.arenaMatch.updateMany({
      where: {
        status: 'waiting',
        OR: [
          {
            isPublic: true,
            createdAt: { lt: new Date(now.getTime() - QUEUE_WAIT_MS) },
          },
          {
            isPublic: false,
            createdAt: { lt: new Date(now.getTime() - PRIVATE_WAIT_MS) },
          },
        ],
      },
      data: { status: 'cancelled', finishedAt: now },
    });
  }

  /**
   * Chỉ huỷ phòng chờ đã hết hạn CỦA user này. Không quét toàn bảng như expireWaiting: quét chung
   * trong mọi giao dịch làm các giao dịch tranh khoá dòng của cùng những phòng hết hạn.
   */
  private async expireOwnWaiting(
    tx: Tx,
    userId: number,
    now: Date,
  ): Promise<void> {
    await tx.arenaMatch.updateMany({
      where: {
        status: 'waiting',
        hostId: userId,
        OR: [
          {
            isPublic: true,
            createdAt: { lt: new Date(now.getTime() - QUEUE_WAIT_MS) },
          },
          {
            isPublic: false,
            createdAt: { lt: new Date(now.getTime() - PRIVATE_WAIT_MS) },
          },
        ],
      },
      data: { status: 'cancelled', finishedAt: now },
    });
  }

  /** Mã phòng ngẫu nhiên trùng (ràng buộc unique, P2002) thì thử lại với mã khác. */
  private async retryOnCodeClash<T>(fn: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await fn();
      } catch (e) {
        const clash =
          e instanceof Prisma.PrismaClientKnownRequestError &&
          e.code === 'P2002' &&
          JSON.stringify(e.meta ?? {}).includes('code');
        if (!clash || attempt >= 4) throw e;
      }
    }
  }

  private waitExpired(m: { isPublic: boolean; createdAt: Date }, now: Date) {
    const limit = m.isPublic ? QUEUE_WAIT_MS : PRIVATE_WAIT_MS;
    return now.getTime() - m.createdAt.getTime() > limit;
  }

  private bestFor(subs: SubStat[], userId: number, deadline: Date | null) {
    let best: BestSubmission | null = null;
    for (const s of subs) {
      if (s.userId !== userId || s.status !== 'graded') continue;
      if (deadline && s.createdAt.getTime() > deadline.getTime()) continue;
      if (
        !best ||
        s.passed > best.passed ||
        (s.passed === best.passed &&
          (s.createdAt.getTime() < best.createdAt.getTime() ||
            (s.createdAt.getTime() === best.createdAt.getTime() &&
              s.id < best.id)))
      ) {
        best = { passed: s.passed, createdAt: s.createdAt, id: s.id };
      }
    }
    return best;
  }

  /** Gắn Big O / số đo (từ detail của bài nộp) vào bài tốt nhất để phân định. */
  private withMeasures(
    best: BestSubmission | null,
    rows: Array<{ id: number; detail?: unknown }>,
  ): BestSubmission | null {
    if (!best) return null;
    const d = (rows.find((r) => r.id === best.id)?.detail ?? {}) as {
      complexity?: BestSubmission['complexity'];
      metrics?: BestSubmission['metrics'];
    };
    return {
      ...best,
      complexity: d.complexity ?? null,
      metrics: d.metrics ?? null,
    };
  }

  // ------------------------------------------------------- chốt bài & phân định

  /**
   * Đánh dấu người chơi đã CHỐT bài (idempotent). Nếu cả hai đã chốt → đo Big O bài tốt nhất của hai bên rồi
   * phân định (judgeAndFinish). Chỉ một bên chốt → đo trước bài của bên đó ở nền để lúc phân định khỏi chờ.
   */
  private async markDone(
    matchId: number,
    userId: number,
    now = new Date(),
  ): Promise<void> {
    const m = await this.prisma.arenaMatch.findUnique({
      where: { id: matchId },
    });
    if (!m || m.status !== 'active') return;
    const field = m.hostId === userId ? 'hostDoneAt' : 'guestDoneAt';
    await this.prisma.arenaMatch.updateMany({
      where: { id: matchId, status: 'active', [field]: null },
      data: { [field]: now },
    });
    const after = await this.prisma.arenaMatch.findUnique({
      where: { id: matchId },
    });
    if (after?.status === 'active' && after.hostDoneAt && after.guestDoneAt) {
      await this.judgeAndFinish(matchId);
    } else {
      void this.measurePlayer(matchId, userId);
    }
  }

  /** Người chơi bấm "Chốt bài": cần đã có ít nhất một bài được chấm. */
  async finalize(userId: number, id: number) {
    const m = await this.finalizeIfExpired(
      await this.participantMatch(userId, id),
    );
    if (m.status === 'finished') return this.envelope(m, userId);
    if (m.status !== 'active') {
      throw new ArenaHttpError(
        HttpStatus.CONFLICT,
        'MATCH_NOT_ACTIVE',
        'Trận không ở trạng thái đang diễn ra',
      );
    }
    const graded = await this.prisma.arenaSubmission.count({
      where: { matchId: id, userId, gradedAt: { not: null } },
    });
    if (graded === 0) {
      throw new ArenaHttpError(
        HttpStatus.CONFLICT,
        'NO_SUBMISSION',
        'Hãy nộp ít nhất một bài trước khi chốt',
      );
    }
    await this.markDone(id, userId);
    return this.envelope(await this.reload(id), userId);
  }

  /** Cả hai đã chốt: đo Big O bài tốt nhất của hai bên (chờ tối đa ~20 s) rồi chốt trận theo luật phân định. */
  private async judgeAndFinish(matchId: number): Promise<void> {
    const m = await this.prisma.arenaMatch.findUnique({
      where: { id: matchId },
    });
    if (!m || m.status !== 'active') return;
    const players = [m.hostId, ...(m.guestId ? [m.guestId] : [])];
    await Promise.all(players.map((uid) => this.measurePlayer(matchId, uid)));
    await this.finish(matchId, 'judged', {});
  }

  /**
   * Đo Big O bài tốt nhất của một người (nếu đủ điều kiện và chưa đo). Bản backend khác đang đo ('pending')
   * thì chờ kết quả trong DB tối đa JUDGE_WAIT_MS.
   */
  private async measurePlayer(matchId: number, userId: number): Promise<void> {
    try {
      const m = await this.prisma.arenaMatch.findUnique({
        where: { id: matchId },
      });
      if (!m) return;
      const problem = getProblem(m.problemId);
      if (!problem) return;
      const rows = await this.prisma.arenaSubmission.findMany({
        where: { matchId, userId, status: 'graded' },
        select: {
          id: true,
          userId: true,
          code: true,
          status: true,
          passed: true,
          createdAt: true,
          detail: true,
        },
      });
      const best = this.bestFor(rows, userId, m.deadlineAt);
      const row = best ? rows.find((r) => r.id === best.id) : undefined;
      if (!row) return;
      const d = (row.detail ?? {}) as {
        probeEligible?: boolean;
        complexity?: unknown;
        complexityStatus?: string;
      };
      if (d.probeEligible !== true || d.complexity) return;
      if (d.complexityStatus !== 'pending') {
        await this.measureOne(
          row.id,
          row.code,
          problem,
          (row.detail ?? {}) as Record<string, unknown>,
        );
        return;
      }
      for (const end = Date.now() + JUDGE_WAIT_MS; Date.now() < end;) {
        await new Promise((r) => setTimeout(r, 300));
        const cur = await this.prisma.arenaSubmission.findUnique({
          where: { id: row.id },
          select: { detail: true },
        });
        if (
          (cur?.detail as { complexityStatus?: string } | null)
            ?.complexityStatus !== 'pending'
        )
          return;
      }
    } catch (e) {
      this.logger.warn(
        `Đo Big O (trận ${matchId}, người ${userId}) lỗi: ${String(e)}`,
      );
    }
  }

  // ------------------------------------------------------- lazy settlement

  /**
   * Chốt lười, idempotent, dùng chung cho GET match / GET current / submit /
   * forfeit: huỷ phòng chờ quá hạn, chốt trận active quá hạn. Trả bản ghi mới.
   */
  async finalizeIfExpired(m: MatchRow, now = new Date()): Promise<MatchRow> {
    if (m.status === 'waiting' && this.waitExpired(m, now)) {
      await this.prisma.arenaMatch.updateMany({
        where: { id: m.id, status: 'waiting' },
        data: { status: 'cancelled', finishedAt: now },
      });
      return this.reload(m.id);
    }
    if (
      m.status === 'active' &&
      m.deadlineAt &&
      now.getTime() > m.deadlineAt.getTime()
    ) {
      await this.finish(m.id, 'timeout', {}, now);
      return this.reload(m.id);
    }
    return m;
  }

  private async reload(id: number): Promise<MatchRow> {
    const m = await this.prisma.arenaMatch.findUnique({
      where: { id },
      include: MATCH_INCLUDE,
    });
    if (!m) throw this.notFoundMatch();
    return m;
  }

  /**
   * Kết thúc trận active. Chốt bằng updateMany({status:'active'}) trong giao
   * dịch; chỉ khi count === 1 mới đổi rating/XP. Trả true nếu lần gọi này chốt.
   */
  async finish(
    matchId: number,
    reason: EndReason,
    ctx: { solverId?: number; forfeiterId?: number },
    now = new Date(),
  ): Promise<boolean> {
    const claimed = await this.finishTx(matchId, reason, ctx, now);
    // Trận vừa kết thúc: đo Big O NGAY cho bài tốt nhất của mỗi bên (hiện ở màn kết quả / đối chiếu).
    if (claimed) void this.measureMatch(matchId);
    return claimed;
  }

  private finishTx(
    matchId: number,
    reason: EndReason,
    ctx: { solverId?: number; forfeiterId?: number },
    now: Date,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await this.lockPair(tx, LOCK_FINISH, matchId);
      const m = await tx.arenaMatch.findUnique({ where: { id: matchId } });
      if (!m || m.status !== 'active' || m.guestId === null || !m.deadlineAt) {
        return false;
      }
      if (reason === 'timeout') {
        // Có lần nộp nhận trước hạn mà đang chấm dở: chờ nó xong rồi mới chốt.
        const pending = await tx.arenaSubmission.count({
          where: {
            matchId,
            gradedAt: null,
            createdAt: {
              lte: m.deadlineAt,
              gt: new Date(now.getTime() - PENDING_GRACE_MS),
            },
          },
        });
        if (pending > 0) return false;
      }
      const subs = await tx.arenaSubmission.findMany({
        where: { matchId, status: 'graded' },
        select: {
          id: true,
          userId: true,
          status: true,
          passed: true,
          createdAt: true,
          detail: true,
        },
      });
      const hostBest = this.withMeasures(
        this.bestFor(subs, m.hostId, m.deadlineAt),
        subs,
      );
      const guestBest = this.withMeasures(
        this.bestFor(subs, m.guestId, m.deadlineAt),
        subs,
      );
      const outcome = computeOutcome({
        reason,
        hostId: m.hostId,
        guestId: m.guestId,
        hostBest,
        guestBest,
        solverId: ctx.solverId,
        forfeiterId: ctx.forfeiterId,
        startedAt: m.startedAt,
        now,
      });
      const ratings = await tx.arenaRating.findMany({
        where: { userId: { in: [m.hostId, m.guestId] } },
      });
      const hostRating =
        ratings.find((r) => r.userId === m.hostId)?.rating ?? DEFAULT_RATING;
      const guestRating =
        ratings.find((r) => r.userId === m.guestId)?.rating ?? DEFAULT_RATING;
      const s = settleMatch({
        ...outcome,
        hostId: m.hostId,
        hostRating,
        guestRating,
        hostPassed: hostBest?.passed ?? 0,
        guestPassed: guestBest?.passed ?? 0,
      });

      const claimed = await tx.arenaMatch.updateMany({
        where: { id: matchId, status: 'active' },
        data: {
          status: 'finished',
          winnerId: outcome.winnerId,
          endReason: reason,
          hostRatingDelta: s.hostDelta,
          guestRatingDelta: s.guestDelta,
          hostXp: s.hostXp,
          guestXp: s.guestXp,
          finishedAt: now,
          ...(outcome.judge
            ? { judge: outcome.judge as unknown as Prisma.InputJsonValue }
            : {}),
        },
      });
      if (claimed.count !== 1) return false;

      const sides = [
        {
          userId: m.hostId,
          result: s.hostResult,
          rating: s.hostNewRating,
          xp: s.hostXp,
        },
        {
          userId: m.guestId,
          result: s.guestResult,
          rating: s.guestNewRating,
          xp: s.guestXp,
        },
      ];
      for (const side of sides) {
        if (side.result !== 'none') {
          await tx.arenaRating.upsert({
            where: { userId: side.userId },
            create: {
              userId: side.userId,
              rating: side.rating,
              wins: side.result === 'win' ? 1 : 0,
              losses: side.result === 'loss' ? 1 : 0,
              draws: side.result === 'draw' ? 1 : 0,
            },
            update: {
              rating: side.rating,
              wins: { increment: side.result === 'win' ? 1 : 0 },
              losses: { increment: side.result === 'loss' ? 1 : 0 },
              draws: { increment: side.result === 'draw' ? 1 : 0 },
            },
          });
        }
        if (side.xp > 0) await this.addXp(tx, side.userId, side.xp, now);
      }
      return true;
    }, TX_OPTIONS);
  }

  /** Cộng XP vào users.xp + user_daily_xp_logs (mẫu: stats.service.ts). */
  private async addXp(tx: Tx, userId: number, xp: number, now: Date) {
    await tx.user.update({
      where: { id: userId },
      data: { xp: { increment: xp } },
    });
    const logDate = toStudyDate(now);
    const existing = await tx.userDailyXpLog.findFirst({
      where: { userId, logDate },
    });
    if (existing) {
      await tx.userDailyXpLog.update({
        where: { id: existing.id },
        data: { xpEarned: { increment: xp } },
      });
    } else {
      await tx.userDailyXpLog.create({
        data: { userId, logDate, xpEarned: xp },
      });
    }
  }

  /** Áp chốt lười lên trận waiting/active hiện tại của người dùng (nếu có). */
  private async settleCurrent(userId: number): Promise<MatchRow | null> {
    const m = await this.prisma.arenaMatch.findFirst({
      where: this.mineWhere(userId),
      orderBy: { id: 'desc' },
      include: MATCH_INCLUDE,
    });
    if (!m) return null;
    return this.finalizeIfExpired(m);
  }

  // ----------------------------------------------------------------- views

  private judgeView(j: Judgement, isHost: boolean) {
    return {
      decidedBy: j.decidedBy,
      n: j.n,
      mine: isHost ? j.host : j.guest,
      opponent: isHost ? j.guest : j.host,
    };
  }

  private async toMatchView(m: MatchRow, userId: number) {
    const isHost = m.hostId === userId;
    const opp = isHost ? m.guest : m.host;
    const meUser = isHost ? m.host : m.guest;
    const ids = [m.hostId, ...(m.guestId ? [m.guestId] : [])];
    const [ratings, subs] = await Promise.all([
      this.prisma.arenaRating.findMany({
        where: { userId: { in: ids } },
        select: { userId: true, rating: true },
      }),
      this.prisma.arenaSubmission.findMany({
        where: { matchId: m.id },
        select: {
          id: true,
          userId: true,
          status: true,
          passed: true,
          createdAt: true,
        },
      }),
    ]);
    const ratingOf = (id: number) =>
      ratings.find((r) => r.userId === id)?.rating ?? DEFAULT_RATING;
    const mine = subs.filter((s) => s.userId === userId);
    const theirs = subs.filter((s) => s.userId !== userId);
    const myBest = this.bestFor(subs, userId, m.deadlineAt)?.passed ?? 0;
    const oppId = opp?.id;
    const oppBest =
      oppId !== undefined
        ? (this.bestFor(subs, oppId, m.deadlineAt)?.passed ?? 0)
        : 0;

    const problem = getProblem(m.problemId);
    const showProblem =
      problem && (m.status === 'active' || m.status === 'finished');

    return {
      id: m.id,
      code: m.code,
      status: m.status,
      isPublic: m.isPublic,
      role: isHost ? 'host' : 'guest',
      createdAt: m.createdAt.toISOString(),
      startedAt: m.startedAt?.toISOString() ?? null,
      deadlineAt: m.deadlineAt?.toISOString() ?? null,
      finishedAt: m.finishedAt?.toISOString() ?? null,
      me: {
        id: userId,
        name: displayNameFor(meUser?.name, userId),
        rating: ratingOf(userId),
        done: !!(isHost ? m.hostDoneAt : m.guestDoneAt),
      },
      opponent: opp
        ? {
            id: opp.id,
            name: displayNameFor(opp.name, opp.id),
            rating: ratingOf(opp.id),
            submissionCount: theirs.length,
            bestPassed: oppBest,
            done: !!(isHost ? m.guestDoneAt : m.hostDoneAt),
          }
        : null,
      mySubmissionCount: mine.length,
      myBestPassed: myBest,
      problem: showProblem
        ? {
            id: problem.id,
            title: problem.title,
            difficulty: problem.difficulty,
            durationSec: problem.durationSec,
            statement: problem.statement,
            signature: problem.signature,
            starterCode: problem.starterCode,
            // chỉ test công khai; test ẩn KHÔNG BAO GIỜ rời server
            examples: problem.publicTests.map((t) => ({
              args: t.args,
              expected: t.expected,
            })),
            testCount: totalTests(problem),
          }
        : null,
      fit:
        problem && m.status === 'active'
          ? await this.fitView(m, problem, userId)
          : null,
      result:
        m.status === 'finished'
          ? {
              winnerId: m.winnerId,
              isDraw: m.winnerId === null,
              endReason: m.endReason,
              myRatingDelta:
                (isHost ? m.hostRatingDelta : m.guestRatingDelta) ?? 0,
              opponentRatingDelta:
                (isHost ? m.guestRatingDelta : m.hostRatingDelta) ?? 0,
              myXp: (isHost ? m.hostXp : m.guestXp) ?? 0,
              myBestPassed: myBest,
              opponentBestPassed: oppBest,
              // Phân định nhìn từ phía người xem: mine = mình, opponent = đối thủ
              judge: m.judge
                ? this.judgeView(m.judge as unknown as Judgement, isHost)
                : null,
            }
          : null,
    };
  }

  private async envelope(m: MatchRow, userId: number) {
    return {
      ok: true,
      serverTime: new Date().toISOString(),
      match: await this.toMatchView(m, userId),
    };
  }

  private toSubmissionView(s: {
    id: number;
    matchId: number;
    status: string;
    passed: number;
    total: number;
    detail: unknown;
    message: string | null;
    createdAt: Date;
  }) {
    const d = (s.detail && typeof s.detail === 'object' ? s.detail : {}) as {
      public?: unknown;
      hiddenPassed?: unknown;
      hiddenTotal?: unknown;
    };
    const publicResults = Array.isArray(d.public)
      ? d.public.map((r: Record<string, unknown>) => ({
          index: Number(r.index),
          passed: r.passed === true,
          ...(typeof r.got === 'string' ? { got: r.got } : {}),
          ...(typeof r.error === 'string' ? { error: r.error } : {}),
        }))
      : [];
    return {
      id: s.id,
      matchId: s.matchId,
      status: s.status,
      passed: s.passed,
      total: s.total,
      publicResults,
      hiddenPassed: Number(d.hiddenPassed ?? 0),
      hiddenTotal: Number(d.hiddenTotal ?? 0),
      message: s.message,
      createdAt: s.createdAt.toISOString(),
    };
  }

  // ------------------------------------------------------------- read-only

  listProblems() {
    return {
      ok: true,
      problems: PROBLEMS.map((p) => ({
        id: p.id,
        title: p.title,
        difficulty: p.difficulty,
        durationSec: p.durationSec,
        testCount: totalTests(p),
        lessons: canBaiCua(p),
        ...(p.topic ? { topic: p.topic } : {}),
      })),
    };
  }

  /** Chi tiết một đề để xem trước khi vào phòng: chỉ test công khai, test ẩn không rời server. */
  getProblemDetail(id: string) {
    const p = getProblem(id);
    if (!p) throw new NotFoundException('Đề không tồn tại');
    const sampleTests = p.publicTests.map((t) => ({
      args: t.args,
      expected: t.expected,
    }));
    return {
      ok: true,
      problem: {
        id: p.id,
        title: p.title,
        difficulty: p.difficulty,
        durationSec: p.durationSec,
        statement: p.statement,
        signature: p.signature,
        starterCode: p.starterCode,
        sampleTests,
        testCount: totalTests(p),
      },
    };
  }

  private async rankOf(r: {
    userId: number;
    rating: number;
    wins: number;
  }): Promise<number> {
    const above = await this.prisma.arenaRating.count({
      where: {
        NOT: { wins: 0, losses: 0, draws: 0 },
        OR: [
          { rating: { gt: r.rating } },
          { rating: r.rating, wins: { gt: r.wins } },
          { rating: r.rating, wins: r.wins, userId: { lt: r.userId } },
        ],
      },
    });
    return above + 1;
  }

  async getMe(userId: number) {
    const [r, hoc] = await Promise.all([
      this.prisma.arenaRating.findUnique({ where: { userId } }),
      docBaiDaHoc(this.prisma, [userId]),
    ]);
    // Các bài người này đã hoàn thành trong số bài mà kho đề cần, để sảnh nói trước đề nào vừa sức và còn thiếu bài nào
    const lessonsDone = BAI_CUA_KHO.filter((ma) => hoc.get(userId)!.has(ma));
    if (!r) {
      return {
        ok: true,
        lessonsDone,
        rating: DEFAULT_RATING,
        wins: 0,
        losses: 0,
        draws: 0,
        rank: null,
        graderReady: this.grader.isReady(),
      };
    }
    const played = r.wins + r.losses + r.draws > 0;
    return {
      ok: true,
      lessonsDone,
      rating: r.rating,
      wins: r.wins,
      losses: r.losses,
      draws: r.draws,
      rank: played ? await this.rankOf(r) : null,
      graderReady: this.grader.isReady(),
    };
  }

  async getCurrent(userId: number) {
    const m = await this.settleCurrent(userId);
    const live = m && (m.status === 'waiting' || m.status === 'active');
    return {
      ok: true,
      serverTime: new Date().toISOString(),
      match: live ? await this.toMatchView(m, userId) : null,
    };
  }

  private async participantMatch(
    userId: number,
    id: number,
  ): Promise<MatchRow> {
    if (!Number.isInteger(id) || id < 1 || id > MAX_INT4) {
      throw this.notFoundMatch();
    }
    const m = await this.prisma.arenaMatch.findUnique({
      where: { id },
      include: MATCH_INCLUDE,
    });
    if (!m || (m.hostId !== userId && m.guestId !== userId)) {
      throw this.notFoundMatch();
    }
    return m;
  }

  async getMatch(userId: number, id: number) {
    const m = await this.finalizeIfExpired(
      await this.participantMatch(userId, id),
    );
    return this.envelope(m, userId);
  }

  async listSubmissions(userId: number, id: number) {
    await this.finalizeIfExpired(await this.participantMatch(userId, id));
    // KHÔNG select `code`.
    const rows = await this.prisma.arenaSubmission.findMany({
      where: { matchId: id, userId },
      orderBy: { id: 'desc' },
      select: {
        id: true,
        matchId: true,
        status: true,
        passed: true,
        total: true,
        detail: true,
        message: true,
        createdAt: true,
      },
    });
    return { ok: true, submissions: rows.map((r) => this.toSubmissionView(r)) };
  }

  /**
   * Đo Big O cho bài TỐT NHẤT của từng người chơi (đúng bài hiện ở màn kết quả / đối chiếu), chạy song song
   * ngay khi trận kết thúc. Chỉ đo bài không có đáp án sai (detail.probeEligible); đã đo rồi thì thôi.
   * Không ảnh hưởng điểm; lỗi chỉ ghi log và ghi complexityStatus = 'failed'.
   */
  async measureMatch(matchId: number): Promise<void> {
    try {
      const m = await this.prisma.arenaMatch.findUnique({
        where: { id: matchId },
      });
      if (!m || m.status !== 'finished') return;
      const problem = getProblem(m.problemId);
      if (!problem) return;
      const rows = await this.prisma.arenaSubmission.findMany({
        where: { matchId, status: 'graded' },
        select: {
          id: true,
          userId: true,
          code: true,
          status: true,
          passed: true,
          createdAt: true,
          detail: true,
        },
      });
      const players = [m.hostId, ...(m.guestId ? [m.guestId] : [])];
      const targets = players
        .map((uid) => this.bestFor(rows, uid, m.deadlineAt))
        .map((best) => (best ? rows.find((r) => r.id === best.id) : undefined))
        .filter((r): r is (typeof rows)[number] => {
          const d = (r?.detail ?? {}) as {
            probeEligible?: boolean;
            complexity?: unknown;
            complexityStatus?: string;
          };
          return (
            !!r &&
            d.probeEligible === true &&
            !d.complexity &&
            d.complexityStatus !== 'pending'
          );
        });
      await Promise.all(
        targets.map((r) =>
          this.measureOne(
            r.id,
            r.code,
            problem,
            (r.detail ?? {}) as Record<string, unknown>,
          ),
        ),
      );
    } catch (e) {
      this.logger.warn(`Đo Big O trận ${matchId} lỗi: ${String(e)}`);
    }
  }

  private async measureOne(
    subId: number,
    code: string,
    problem: ArenaProblem,
    detail: Record<string, unknown>,
  ) {
    const save = (patch: Record<string, unknown>) =>
      this.prisma.arenaSubmission.update({
        where: { id: subId },
        data: {
          detail: { ...detail, ...patch } as unknown as Prisma.InputJsonValue,
        },
      });
    try {
      await save({ complexityStatus: 'pending' });
      let est: Awaited<ReturnType<ArenaGraderService['measure']>> = null;
      for (let attempt = 0; ; attempt++) {
        est = await this.grader.measure(code, problem);
        // Runner hết chỗ (hàng chấm đầy): thử lại sau 5 → 10 → 20 s.
        if (est !== 'skipped' || attempt >= MEASURE_RETRIES) break;
        await new Promise((r) => setTimeout(r, 5_000 * 2 ** attempt));
      }
      await save(
        est && est !== 'skipped'
          ? { complexityStatus: 'done', complexity: est }
          : { complexityStatus: 'failed' },
      );
    } catch (e) {
      this.logger.warn(`Đo Big O lỗi (bài ${subId}): ${String(e)}`);
      await save({ complexityStatus: 'failed' }).catch(() => undefined);
    }
  }

  async review(userId: number, id: number) {
    const match = await this.participantMatch(userId, id);
    if (match.status !== 'finished') {
      throw new ConflictException('Chỉ xem bài làm sau khi trận kết thúc.');
    }
    const rows = await this.prisma.arenaSubmission.findMany({
      where: { matchId: id },
      select: {
        id: true,
        userId: true,
        code: true,
        status: true,
        passed: true,
        total: true,
        detail: true,
        createdAt: true,
        gradedAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
    const opponent = match.hostId === userId ? match.guest : match.host;
    const own = match.hostId === userId ? match.host : match.guest;
    const side = (player: NonNullable<typeof opponent>) => {
      const submissions = rows.filter((r) => r.userId === player.id);
      const finished = submissions.filter((r) => r.gradedAt !== null);
      const best = this.bestFor(finished, player.id, match.deadlineAt);
      const row = best ? finished.find((r) => r.id === best.id) : finished[0];
      const pending = submissions.some((r) => r.gradedAt === null);
      const detail = row?.detail as
        | {
            shareForReview?: boolean;
            timeComplexity?: string | null;
            spaceComplexity?: string | null;
            metrics?: GradeResult['metrics'];
            sandbox?: string | null;
            complexity?: GradeResult['complexity'];
            complexityStatus?: string;
            probeEligible?: boolean;
          }
        | null
        | undefined;
      const shared = player.id === userId || detail?.shareForReview === true;
      return {
        name: displayNameFor(player.name, player.id),
        pending,
        unavailable: row ? (shared ? null : 'private') : 'empty',
        submission:
          row && shared
            ? {
                code: row.code,
                passed: row.passed,
                total: row.total,
                status: row.status,
                timeComplexity: detail?.timeComplexity ?? null,
                spaceComplexity: detail?.spaceComplexity ?? null,
                metrics: detail?.metrics ?? null,
                sandbox: detail?.sandbox ?? null,
                complexity: detail?.complexity ?? null,
                // queued: đủ điều kiện, trận vừa kết thúc và máy sắp đo (chưa kịp ghi 'pending')
                complexityStatus:
                  detail?.complexityStatus ??
                  (detail?.probeEligible ? 'queued' : null),
              }
            : null,
      };
    };
    return {
      problemTitle: getProblem(match.problemId)?.title ?? match.problemId,
      mine: side(own!),
      opponent: opponent ? side(opponent) : null,
    };
  }

  async history(userId: number, limit = 20, before?: number) {
    const take = Math.min(50, Math.max(1, limit));
    const rows = await this.prisma.arenaMatch.findMany({
      where: {
        status: 'finished',
        OR: [{ hostId: userId }, { guestId: userId }],
        ...(before ? { id: { lt: before } } : {}),
      },
      orderBy: { id: 'desc' },
      take: take + 1,
      include: MATCH_INCLUDE,
    });
    const page = rows.slice(0, take);
    const items = page.map((m) => {
      const isHost = m.hostId === userId;
      const opp = isHost ? m.guest : m.host;
      return {
        id: m.id,
        problemId: m.problemId,
        problemTitle: getProblem(m.problemId)?.title ?? m.problemId,
        opponentName: opp ? displayNameFor(opp.name, opp.id) : '—',
        outcome:
          m.winnerId === null ? 'draw' : m.winnerId === userId ? 'win' : 'loss',
        ratingDelta: (isHost ? m.hostRatingDelta : m.guestRatingDelta) ?? 0,
        xp: (isHost ? m.hostXp : m.guestXp) ?? 0,
        endReason: m.endReason,
        finishedAt: (m.finishedAt ?? m.createdAt).toISOString(),
      };
    });
    return {
      ok: true,
      nextBefore:
        rows.length > take && page.length > 0 ? page[page.length - 1].id : null,
      items,
    };
  }

  async leaderboard(userId: number) {
    const played: Prisma.ArenaRatingWhereInput = {
      NOT: { wins: 0, losses: 0, draws: 0 },
    };
    const top = await this.prisma.arenaRating.findMany({
      where: played,
      orderBy: [{ rating: 'desc' }, { wins: 'desc' }, { userId: 'asc' }],
      take: 20,
      include: { user: { select: { id: true, name: true } } },
    });
    const entry = (r: (typeof top)[number], rank: number) => {
      const name = displayNameFor(r.user.name, r.userId);
      return {
        id: r.userId,
        name,
        avatar: avatarForName(name),
        value: r.rating,
        rank,
        wins: r.wins,
        losses: r.losses,
        draws: r.draws,
        is_me: r.userId === userId,
      };
    };
    const entries = top.map((r, i) => entry(r, i + 1));
    let me = entries.find((e) => e.is_me) ?? null;
    if (!me) {
      const mine = await this.prisma.arenaRating.findFirst({
        where: { userId, ...played },
        include: { user: { select: { id: true, name: true } } },
      });
      if (mine) me = entry(mine, await this.rankOf(mine));
    }
    return { ok: true, entries, me };
  }

  // ------------------------------------------------------- matchmaking

  /**
   * Đấu ONLINE (ghép công khai, tạo phòng, vào phòng) chỉ dành cho tài khoản đã đăng nhập.
   * Khách (tự tạo khi mở trang, xem AuthService.guest) chỉ đấu với máy — trận đó chấm trong trình
   * duyệt, không chạm server. Vì sao: Elo/XP của khách mất khi đổi máy hay xoá dữ liệu trình duyệt,
   * và mỗi trình duyệt mới là một khách mới, nên một người mở vài tab ẩn danh là tự ghép với chính
   * mình để cày Elo, đồng thời mỗi lượt nộp tốn một container chấm trên Azure.
   * Kiểm Ở SERVER: nút bị khoá ở giao diện chỉ là lời mời đăng nhập, gọi thẳng API vẫn phải bị chặn.
   * Trận đã bắt đầu từ trước (nộp bài, chốt, đầu hàng) không bị chặn — người chơi vẫn đánh xong.
   */
  private async assertMember(userId: number): Promise<void> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { password: true, email: true, oauthProvider: true },
    });
    if (!u || isGuestUser(u)) {
      throw new ArenaHttpError(
        HttpStatus.FORBIDDEN,
        'LOGIN_REQUIRED',
        'Đăng nhập để đấu online — tài khoản khách chỉ đấu được với máy',
      );
    }
  }

  async createRoom(userId: number, problemId?: string) {
    const chosen = this.chosenProblem(problemId);
    await this.assertMember(userId);
    await this.settleCurrent(userId);
    // Chỉ khoá theo user (không khoá toàn cục): 50 người tạo phòng cùng lúc không phải xếp hàng
    // nối đuôi nhau qua Neon. Trùng mã phòng → P2002 → thử lại với mã mới.
    const id = await this.retryOnCodeClash(() =>
      this.prisma.$transaction(async (tx) => {
        const now = new Date();
        await this.lockPair(tx, LOCK_USER, userId);
        await this.expireOwnWaiting(tx, userId, now);
        if (await tx.arenaMatch.findFirst({ where: this.mineWhere(userId) })) {
          throw this.alreadyInMatch();
        }
        const created = await tx.arenaMatch.create({
          data: {
            code: this.randomCode(),
            isPublic: false,
            problemId: chosen,
            hostId: userId,
          },
          select: { id: true },
        });
        return created.id;
      }, TX_OPTIONS),
    );
    return this.envelope(await this.reload(id), userId);
  }

  async joinRoom(userId: number, rawCode: string) {
    const code = String(rawCode ?? '')
      .trim()
      .toUpperCase();
    if (!new RegExp(`^[${ROOM_CODE_ALPHABET}]{4,8}$`).test(code)) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Mã phòng sai định dạng',
        code: 'INVALID_CODE',
      });
    }
    await this.assertMember(userId);
    await this.settleCurrent(userId);
    const id = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      // Khoá của người vào phòng; chủ phòng đã "ở trong" phòng chờ nên không cần khoá của họ.
      // activate() là UPDATE có điều kiện (waiting + chưa có khách) nên hai người vào cùng lúc chỉ một người thắng.
      await this.lockPair(tx, LOCK_USER, userId);
      await this.expireOwnWaiting(tx, userId, now);
      const room = await tx.arenaMatch.findUnique({ where: { code } });
      if (room && room.status === 'waiting' && this.waitExpired(room, now)) {
        await tx.arenaMatch.updateMany({
          where: { id: room.id, status: 'waiting' },
          data: { status: 'cancelled', finishedAt: now },
        });
        room.status = 'cancelled';
      }
      if (
        !room ||
        room.isPublic ||
        room.status !== 'waiting' ||
        room.guestId !== null
      ) {
        throw new ArenaHttpError(
          HttpStatus.NOT_FOUND,
          'ROOM_NOT_FOUND',
          'Không tìm thấy phòng',
        );
      }
      if (room.hostId === userId) {
        throw new ArenaHttpError(
          HttpStatus.CONFLICT,
          'CANNOT_JOIN_OWN_ROOM',
          'Không thể vào phòng của chính mình',
        );
      }
      if (await tx.arenaMatch.findFirst({ where: this.mineWhere(userId) })) {
        throw this.alreadyInMatch();
      }
      const hoc = await docBaiDaHoc(tx, [room.hostId, userId]);
      await this.activate(tx, room, hoc, userId, now);
      return room.id;
    }, TX_OPTIONS);
    return this.envelope(await this.reload(id), userId);
  }

  /** Đủ hai người: chốt đề rồi bắt đầu tính giờ. Phòng có đề do chủ phòng chọn thì giữ đúng đề đó. */
  private async activate(
    tx: Tx,
    room: { id: number; hostId: number; problemId: string },
    hoc: BaiCuaNguoi,
    guestId: number,
    now: Date,
  ) {
    const problem =
      getProblem(room.problemId) ??
      chonDeChung(hoc.get(room.hostId)!, hoc.get(guestId)!);
    const res = await tx.arenaMatch.updateMany({
      where: { id: room.id, status: 'waiting', guestId: null },
      data: {
        guestId,
        problemId: problem.id,
        status: 'active',
        startedAt: now,
        deadlineAt: new Date(now.getTime() + problem.durationSec * 1000),
      },
    });
    if (res.count !== 1) {
      throw new ArenaHttpError(
        HttpStatus.NOT_FOUND,
        'ROOM_NOT_FOUND',
        'Không tìm thấy phòng',
      );
    }
    this.rememberLearned(
      room.id,
      new Map([room.hostId, guestId].map((id) => [id, hoc.get(id)!])),
    );
  }

  async queue(userId: number) {
    await this.assertMember(userId);
    await this.settleCurrent(userId);
    // Ghép công khai vẫn giữ khoá toàn cục để hai người cùng vào hàng ghép được với nhau
    // (thứ tự khoá: LOCK_MATCHES rồi LOCK_USER; các đường khác chỉ lấy LOCK_USER → không deadlock).
    const { id, queueStatus } = await this.retryOnCodeClash(() =>
      this.prisma.$transaction(async (tx) => {
        const now = new Date();
        await this.lock(tx, LOCK_MATCHES);
        await this.lockPair(tx, LOCK_USER, userId);
        await this.expireWaiting(tx, now);
        const mine = await tx.arenaMatch.findFirst({
          where: this.mineWhere(userId),
          orderBy: { id: 'desc' },
        });
        if (mine) {
          if (mine.status === 'waiting' && mine.isPublic) {
            return { id: mine.id, queueStatus: 'waiting' as const };
          }
          throw this.alreadyInMatch();
        }
        const waiting = await tx.arenaMatch.findMany({
          where: {
            status: 'waiting',
            isPublic: true,
            guestId: null,
            hostId: { not: userId },
            createdAt: { gte: new Date(now.getTime() - QUEUE_WAIT_MS) },
          },
          orderBy: { createdAt: 'asc' },
          take: QUEUE_LOOK,
          select: { id: true, hostId: true },
        });
        const hoc = waiting.length
          ? await docBaiDaHoc(tx, [userId, ...waiting.map((w) => w.hostId)])
          : new Map<number, Set<string>>();
        // Người chờ lâu nhất mà có đề chung; không ai có thì người chờ lâu nhất, và trận nói rõ đề ngoài bài đã học.
        const candidate =
          waiting.find(
            (w) => deChung([hoc.get(w.hostId)!, hoc.get(userId)!]).length,
          ) ?? waiting[0];
        if (candidate) {
          await this.activate(
            tx,
            { ...candidate, problemId: AUTO_PROBLEM },
            hoc,
            userId,
            now,
          );
          return { id: candidate.id, queueStatus: 'matched' as const };
        }
        const created = await tx.arenaMatch.create({
          data: {
            code: this.randomCode(),
            isPublic: true,
            problemId: AUTO_PROBLEM,
            hostId: userId,
          },
          select: { id: true },
        });
        return { id: created.id, queueStatus: 'waiting' as const };
      }, TX_OPTIONS),
    );
    return {
      queueStatus,
      match: await this.toMatchView(await this.reload(id), userId),
    };
  }

  async cancel(userId: number, id: number) {
    await this.participantMatch(userId, id); // 404 nếu không thuộc trận
    await this.prisma.$transaction(async (tx) => {
      await this.lockPair(tx, LOCK_USER, userId);
      await this.expireOwnWaiting(tx, userId, new Date());
      const m = await tx.arenaMatch.findUnique({ where: { id } });
      if (!m || m.hostId !== userId) throw this.notFoundMatch();
      if (m.status === 'cancelled') return;
      if (m.status !== 'waiting') {
        throw new ArenaHttpError(
          HttpStatus.CONFLICT,
          'MATCH_NOT_WAITING',
          'Trận đã bắt đầu hoặc đã kết thúc',
        );
      }
      const res = await tx.arenaMatch.updateMany({
        where: { id, status: 'waiting' },
        data: { status: 'cancelled', finishedAt: new Date() },
      });
      if (res.count !== 1) {
        throw new ArenaHttpError(
          HttpStatus.CONFLICT,
          'MATCH_NOT_WAITING',
          'Trận đã bắt đầu hoặc đã kết thúc',
        );
      }
    }, TX_OPTIONS);
    return this.envelope(await this.reload(id), userId);
  }

  async forfeit(userId: number, id: number) {
    let m = await this.finalizeIfExpired(
      await this.participantMatch(userId, id),
    );
    if (m.status === 'finished') return this.envelope(m, userId);
    if (m.status !== 'active') {
      throw new ArenaHttpError(
        HttpStatus.CONFLICT,
        'MATCH_NOT_ACTIVE',
        'Trận không ở trạng thái đang diễn ra',
      );
    }
    await this.finish(id, 'forfeit', { forfeiterId: userId });
    m = await this.reload(id);
    return this.envelope(m, userId);
  }

  // ---------------------------------------------------------- submissions

  async submit(
    userId: number,
    id: number,
    code: string,
    review?: Omit<SubmitCodeDto, 'code'>,
  ) {
    this.grader.assertAvailable();
    const receivedAt = new Date();
    const m = await this.finalizeIfExpired(
      await this.participantMatch(userId, id),
    );
    if (
      m.status !== 'active' ||
      !m.deadlineAt ||
      receivedAt.getTime() > m.deadlineAt.getTime()
    ) {
      throw new ArenaHttpError(
        HttpStatus.CONFLICT,
        'MATCH_NOT_ACTIVE',
        'Trận không còn nhận bài',
      );
    }
    const problem = getProblem(m.problemId);
    if (!problem) throw new InternalServerErrorException('Đề không tồn tại');

    // Giữ chỗ lần nộp dưới khoá theo người dùng để hai request song song không
    // cùng lọt qua giới hạn tần suất.
    const sub = await this.prisma.$transaction(async (tx) => {
      await this.lockPair(tx, LOCK_SUBMIT, userId);
      // Cùng khoá với finish(): bài nộp và việc chốt trận không đan xen nhau.
      await this.lockPair(tx, LOCK_FINISH, id);
      const cur = await tx.arenaMatch.findUnique({
        where: { id },
        select: {
          status: true,
          deadlineAt: true,
          hostId: true,
          hostDoneAt: true,
          guestDoneAt: true,
        },
      });
      if (cur && (cur.hostId === userId ? cur.hostDoneAt : cur.guestDoneAt)) {
        throw new ArenaHttpError(
          HttpStatus.CONFLICT,
          'PLAYER_DONE',
          'Bạn đã chốt bài, đang chờ đối thủ',
        );
      }
      if (
        !cur ||
        cur.status !== 'active' ||
        !cur.deadlineAt ||
        receivedAt.getTime() > cur.deadlineAt.getTime()
      ) {
        throw new ArenaHttpError(
          HttpStatus.CONFLICT,
          'MATCH_NOT_ACTIVE',
          'Trận không còn nhận bài',
        );
      }
      const mine = await tx.arenaSubmission.findMany({
        where: { matchId: id, userId },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
      });
      if (mine.length >= MAX_SUBMISSIONS) {
        throw new ArenaHttpError(
          HttpStatus.TOO_MANY_REQUESTS,
          'SUBMIT_LIMIT',
          `Mỗi trận chỉ được nộp tối đa ${MAX_SUBMISSIONS} lần`,
        );
      }
      if (mine.length > 0) {
        const wait =
          SUBMIT_GAP_MS - (receivedAt.getTime() - mine[0].createdAt.getTime());
        if (wait > 0) {
          throw new ArenaHttpError(
            HttpStatus.TOO_MANY_REQUESTS,
            'SUBMIT_TOO_FAST',
            'Nộp bài quá nhanh, hãy chờ giây lát',
            Math.ceil(wait / 1000),
          );
        }
      }
      return tx.arenaSubmission.create({
        data: {
          matchId: id,
          userId,
          code,
          status: 'error',
          message: 'Đang chấm',
          total: totalTests(problem),
          createdAt: receivedAt,
        },
        select: { id: true },
      });
    }, TX_OPTIONS);

    let result: GradeResult;
    try {
      result = await this.grader.grade(code, problem);
    } catch (e) {
      if (e instanceof ArenaHttpError) {
        // Bận/tắt: không tính vào giới hạn nộp.
        await this.prisma.arenaSubmission.deleteMany({ where: { id: sub.id } });
        throw e;
      }
      this.logger.error(`Chấm bài lỗi (match ${id}): ${String(e)}`);
      result = {
        status: 'error',
        message: 'Hệ thống chấm gặp sự cố',
        passed: 0,
        total: totalTests(problem),
        publicResults: [],
        hiddenPassed: 0,
        hiddenTotal: problem.hiddenTests.length,
      };
    }

    const detail = {
      public: result.publicResults,
      hiddenPassed: result.hiddenPassed,
      hiddenTotal: result.hiddenTotal,
      shareForReview: review?.shareForReview === true,
      timeComplexity: review?.timeComplexity?.trim() || null,
      spaceComplexity: review?.spaceComplexity?.trim() || null,
      ...(result.metrics ? { metrics: result.metrics } : {}),
      sandbox: this.grader.transport?.kind ?? null,
      // Big O do máy đo: bài không sai đáp án được đo khi TRẬN KẾT THÚC (measureMatch), nếu là bài tốt nhất.
      ...(result.probeEligible ? { probeEligible: true } : {}),
    };
    const gradedAt = new Date();
    const message = result.message ? result.message.slice(0, 300) : null;
    await this.prisma.arenaSubmission.update({
      where: { id: sub.id },
      data: {
        status: result.status,
        passed: result.passed,
        total: result.total,
        detail: detail as unknown as Prisma.InputJsonValue,
        message,
        gradedAt,
      },
    });

    // Luật mới: đúng hết test KHÔNG thắng ngay. Đúng hết, hoặc đã dùng hết lượt nộp → tự CHỐT bài; trận kết
    // thúc khi cả hai đã chốt (markDone → judgeAndFinish phân định bằng test, Big O, thời gian, bộ nhớ).
    if (receivedAt.getTime() <= m.deadlineAt.getTime()) {
      const full =
        result.status === 'graded' &&
        result.total > 0 &&
        result.passed === result.total;
      const used = await this.prisma.arenaSubmission.count({
        where: { matchId: id, userId },
      });
      if (full || used >= MAX_SUBMISSIONS) await this.markDone(id, userId);
    }
    // Chốt lười nếu trận đã quá hạn trong lúc chấm (và chưa chốt vì chờ bài này).
    const fresh = await this.finalizeIfExpired(await this.reload(id));
    const now = new Date();
    return {
      serverTime: now.toISOString(),
      submission: this.toSubmissionView({
        id: sub.id,
        matchId: id,
        status: result.status,
        passed: result.passed,
        total: result.total,
        detail,
        message,
        createdAt: receivedAt,
      }),
      match: await this.toMatchView(fresh, userId),
    };
  }
}
