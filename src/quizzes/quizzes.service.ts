import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { toStudyDate } from 'src/common/streak/streak.service';
import {
  SO_CAU_CUP_TOI_THIEU,
  SO_NGAY_CUP,
  TIEN_TO_CUP,
  nhanCup,
  phanTuNhanCup,
  xetCup,
  type LuotCup,
  type LuotNop,
} from './cup';
import {
  KHOA_SO_NGAY_TRE,
  POST_TEST_KIND,
  khoCupCua,
  khoHauKiemCua,
  khoKiemTraPhanCua,
  mocDuTre,
  mocMoCong,
  soNgayTre,
} from './post-test';
import {
  SO_CAU_DE,
  SO_CAU_TOI_THIEU,
  TIEN_TO_KIEM_TRA_PHAN,
  cacPhanCua,
  diemDat,
  laDat,
  nhanKiemTraPhan,
  phanCua,
  phanTuNhan,
} from './module-test';

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

const MIN_POOL = 5;
const SAMPLE_MIN = 5;
const SAMPLE_MAX = 10;
const HISTORY_LIMIT = 50;

interface QuizQuestion {
  question: string;
  options: string[];
  correct: number | string;
  explanation?: string;
  lessonId: number;
  courseId: string;
  lessonCode?: string;
}

@Injectable()
export class QuizzesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async generateQuiz(userId: number, courseId: string) {
    const pool = await this.buildQuestionPool(userId, courseId);
    const picked = this.pickSpreadByLesson(
      pool,
      pool.map(() => 1),
      this.sampleSize(pool.length),
    );
    return this.persistQuiz(userId, courseId, picked);
  }

  async generateReviewQuiz(userId: number, courseId: string) {
    const pool = await this.buildQuestionPool(userId, courseId);

    const history = await this.prisma.reviewQuizResult.findMany({
      where: { userId, quiz: { courseId } },
      select: { answersJson: true },
    });

    const { totalByLesson, wrongByLesson } =
      this.tallyMistakesByLesson(history);

    const weights = pool.map((q) => {
      const total = totalByLesson.get(q.lessonId) ?? 0;
      const wrong = wrongByLesson.get(q.lessonId) ?? 0;
      return 1 + (total > 0 ? wrong / total : 0);
    });

    const picked = this.pickSpreadByLesson(
      pool,
      weights,
      this.sampleSize(pool.length),
    );
    return this.persistQuiz(userId, courseId, picked);
  }

  async generateDailyReviewQuiz(userId: number) {
    const latest = await this.prisma.reviewQuizResult.findFirst({
      where: { userId },
      orderBy: { submittedAt: 'desc' },
      select: { submittedAt: true },
    });
    if (
      latest &&
      toStudyDate(latest.submittedAt).getTime() === toStudyDate().getTime()
    ) {
      throw new BadRequestException(
        'Hôm nay bạn đã ôn tập rồi, quay lại vào ngày mai nhé',
      );
    }

    const pool = await this.buildAllCoursesPool(userId);

    const history = await this.prisma.reviewQuizResult.findMany({
      where: { userId },
      select: { answersJson: true },
    });
    const { totalByLesson, wrongByLesson } =
      this.tallyMistakesByLesson(history);

    const weights = pool.map((q) => {
      const total = totalByLesson.get(q.lessonId) ?? 0;
      const wrong = wrongByLesson.get(q.lessonId) ?? 0;
      return 1 + (total > 0 ? wrong / total : 0);
    });

    const picked = this.pickSpreadByLesson(
      pool,
      weights,
      this.sampleSize(pool.length),
    );

    return this.persistQuiz(userId, this.dominantCourseId(picked), picked);
  }

  async getTodayLessons(userId: number) {
    const rows = await this.todayProgressRows(userId);

    if (rows.length === 0) {
      return {
        ok: true,
        count: 0,
        questions_available: 0,
        min_questions: MIN_POOL,
        can_quiz: false,
        lessons: [],
      };
    }

    const lessons = await this.prisma.lesson.findMany({
      where: { id: { in: rows.map((r) => r.lessonId) } },
      select: {
        id: true,
        courseId: true,
        title: true,
        module: true,
        contentJson: true,
        course: { select: { title: true } },
      },
    });

    const pool = this.collectQuestions(lessons);
    const byLesson = new Map<number, number>();
    for (const q of pool) {
      byLesson.set(q.lessonId, (byLesson.get(q.lessonId) ?? 0) + 1);
    }

    const doneAt = new Map(rows.map((r) => [r.lessonId, r.completedAt]));
    const list = lessons
      .map((l) => ({
        id: l.id,
        title: l.title ?? l.module ?? `Bài ${l.id}`,
        course_id: l.courseId,
        course_title: l.course?.title ?? l.courseId,
        completed_at: doneAt.get(l.id) ?? null,
        question_count: byLesson.get(l.id) ?? 0,
      }))
      .sort(
        (a, b) =>
          (b.completed_at?.getTime() ?? 0) - (a.completed_at?.getTime() ?? 0),
      );

    return {
      ok: true,
      count: list.length,
      questions_available: pool.length,
      min_questions: MIN_POOL,
      can_quiz: pool.length >= MIN_POOL,
      lessons: list,
    };
  }

  async generateTodayQuiz(userId: number) {
    const rows = await this.todayProgressRows(userId);
    if (rows.length === 0) {
      throw new BadRequestException(
        'Hôm nay bạn chưa hoàn thành bài học nào để ôn',
      );
    }

    const lessons = await this.prisma.lesson.findMany({
      where: { id: { in: rows.map((r) => r.lessonId) } },
      select: { id: true, courseId: true, contentJson: true },
    });

    const pool = this.collectQuestions(lessons);
    if (pool.length < MIN_POOL) {
      throw new BadRequestException(
        'Các bài học hôm nay chưa đủ câu hỏi để tạo đề, học thêm một bài nữa nhé',
      );
    }

    const picked = this.pickSpreadByLesson(
      pool,
      pool.map(() => 1),
      this.sampleSize(pool.length),
    );
    return this.persistQuiz(userId, this.dominantCourseId(picked), picked);
  }

  async submitQuiz(userId: number, quizId: number, answers: unknown[]) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      select: { userId: true, status: true, questionsJson: true },
    });
    if (!quiz) throw new NotFoundException('Không tìm thấy quiz');

    if (quiz.userId !== userId) {
      throw new ForbiddenException('Không có quyền truy cập quiz này');
    }
    if (quiz.status === 'submitted') {
      throw new ConflictException('Quiz này đã được nộp');
    }

    const questions = quiz.questionsJson as unknown as QuizQuestion[];
    let score = 0;
    const detail = questions.map((q, i) => {
      const given = answers?.[i];
      const correct = this.isCorrect(q.correct, given);
      if (correct) score += 1;
      return {
        question: q.question,
        given: given ?? null,
        correct: q.correct,
        is_correct: correct,
        explanation: q.explanation ?? null,
        lesson_id: q.lessonId,
        ...(q.lessonCode ? { lesson_code: q.lessonCode } : {}),
      };
    });

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.quiz.updateMany({
        where: { id: quizId, status: 'generated' },
        data: { status: 'submitted' },
      });
      if (claimed.count === 0) {
        throw new ConflictException('Quiz này đã được nộp');
      }
      await tx.reviewQuizResult.create({
        data: {
          quizId,
          userId,
          score,
          total: questions.length,
          answersJson: detail,
        },
      });
    });

    return { ok: true, score, total: questions.length, detail };
  }

  async getQuiz(userId: number, quizId: number) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      select: {
        id: true,
        userId: true,
        status: true,
        questionsJson: true,
      },
    });
    if (!quiz || quiz.userId !== userId) {
      throw new NotFoundException('Không tìm thấy quiz');
    }

    const questions = quiz.questionsJson as unknown as QuizQuestion[];

    if (quiz.status !== 'submitted') {
      return {
        ok: true,
        quiz_id: quiz.id,
        status: quiz.status,
        questions: this.stripAnswers(questions),
      };
    }

    const result = await this.prisma.reviewQuizResult.findFirst({
      where: { quizId, userId },
      orderBy: { submittedAt: 'desc' },
    });

    return {
      ok: true,
      quiz_id: quiz.id,
      status: quiz.status,
      score: result?.score ?? 0,
      total: result?.total ?? questions.length,
      detail: result?.answersJson ?? [],
    };
  }

  async getQuizHistory(userId: number, courseId: string) {
    const rows = await this.prisma.reviewQuizResult.findMany({
      where: { userId, quiz: { courseId } },
      orderBy: { submittedAt: 'desc' },
      take: HISTORY_LIMIT,
      select: {
        id: true,
        quizId: true,
        score: true,
        total: true,
        submittedAt: true,
      },
    });
    return { ok: true, history: rows };
  }

  async getCourseQuizStatus(userId: number, courseId: string) {
    const done = await this.prisma.lessonProgress.findMany({
      where: { userId, courseId, status: 'completed' },
      select: { lessonId: true },
    });

    if (done.length === 0) {
      return {
        ok: true,
        lessons_completed: 0,
        lessons_counted: 0,
        questions_available: 0,
        min_questions: MIN_POOL,
        can_quiz: false,
      };
    }

    const lessons = await this.prisma.lesson.findMany({
      where: { id: { in: done.map((d) => d.lessonId) }, courseId },
      select: { id: true, courseId: true, contentJson: true },
    });

    const pool = this.collectQuestions(lessons);
    const baiCoCau = new Set(pool.map((q) => q.lessonId));

    return {
      ok: true,
      lessons_completed: done.length,
      lessons_counted: baiCoCau.size,
      questions_available: pool.length,
      min_questions: MIN_POOL,
      can_quiz: pool.length >= MIN_POOL,
    };
  }

  async getPostTestStatus(userId: number, courseId: string) {
    const kq = await this.khaoSatHauKiem(userId, courseId);

    if (kq.daPhat) {
      const ketQua =
        kq.daPhat.status === 'submitted'
          ? await this.prisma.reviewQuizResult.findFirst({
              where: { quizId: kq.daPhat.id, userId },
              orderBy: { submittedAt: 'desc' },
              select: { score: true, total: true, submittedAt: true },
            })
          : null;
      return {
        ok: true,
        state: kq.daPhat.status === 'submitted' ? 'done' : 'issued',
        delay_days: kq.soNgay,
        quiz_id: kq.daPhat.id,
        score: ketQua?.score ?? null,
        total: ketQua?.total ?? null,
        submitted_at: ketQua?.submittedAt ?? null,
      };
    }

    const dayDu = kq.pool.length >= MIN_POOL;
    return {
      ok: true,
      state: kq.tongChin === 0 ? 'none' : dayDu ? 'ready' : 'waiting',
      delay_days: kq.soNgay,
      lessons_completed: kq.tongChin,
      lessons_eligible: kq.soBaiDuTre,
      questions_available: kq.pool.length,
      min_questions: MIN_POOL,
      unlocks_at: kq.moCong,
      quiz_id: null,
    };
  }

  async generatePostTest(userId: number, courseId: string) {
    const kq = await this.khaoSatHauKiem(userId, courseId);

    if (kq.daPhat) {
      throw new ConflictException(
        'Bạn đã nhận bài hậu kiểm của khoá này rồi — mỗi khoá chỉ có một lần',
      );
    }
    if (kq.tongChin === 0) {
      throw new BadRequestException(
        'Bạn cần hoàn thành ít nhất một bài học trước khi làm bài hậu kiểm',
      );
    }
    if (kq.soBaiDuTre === 0) {
      throw new BadRequestException(
        `Bài hậu kiểm chỉ hỏi về bài đã học từ ${kq.soNgay} ngày trước, ` +
          'hãy quay lại sau',
      );
    }
    if (kq.pool.length < MIN_POOL) {
      throw new BadRequestException(
        'Chưa đủ câu hỏi cho bài hậu kiểm, hãy hoàn thành thêm bài học',
      );
    }

    const picked = this.pickSpreadByLesson(
      kq.pool,
      kq.pool.map(() => 1),
      this.sampleSize(kq.pool.length),
    );

    try {
      return await this.persistQuiz(userId, courseId, picked, POST_TEST_KIND);
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        throw new ConflictException(
          'Bạn đã nhận bài hậu kiểm của khoá này rồi — mỗi khoá chỉ có một lần',
        );
      }
      throw e;
    }
  }

  async getModuleTests(userId: number, courseId: string) {
    const phans = cacPhanCua(courseId);
    if (phans.length === 0) return { ok: true, units: [] };

    const rows = await this.prisma.quiz.findMany({
      where: {
        userId,
        courseId,
        status: 'submitted',
        OR: [
          { kind: { startsWith: TIEN_TO_KIEM_TRA_PHAN } },
          { kind: { startsWith: TIEN_TO_CUP } },
        ],
      },
      select: {
        kind: true,
        createdAt: true,
        reviewQuizResults: {
          select: { score: true, total: true, submittedAt: true },
        },
      },
    });
    const lan1 = new Map<string, LuotNop[]>();
    const lan2 = new Map<string, LuotCup[]>();
    const luot = new Map<
      string,
      {
        attempts: number;
        mastered: boolean;
        best: { score: number; total: number } | null;
      }
    >();
    for (const r of rows) {
      const cup = phanTuNhanCup(r.kind);
      if (cup) {
        const nop = r.reviewQuizResults.map((kq) => ({
          ...kq,
          issuedAt: r.createdAt,
        }));
        lan2.set(cup, [...(lan2.get(cup) ?? []), ...nop]);
        continue;
      }
      const phan = phanTuNhan(r.kind);
      if (!phan) continue;
      lan1.set(phan, [...(lan1.get(phan) ?? []), ...r.reviewQuizResults]);
      const cur = luot.get(phan) ?? {
        attempts: 0,
        mastered: false,
        best: null,
      };
      for (const kq of r.reviewQuizResults) {
        cur.attempts += 1;
        if (laDat(kq.score, kq.total)) cur.mastered = true;
        if (
          !cur.best ||
          kq.score * cur.best.total > cur.best.score * kq.total
        ) {
          cur.best = { score: kq.score, total: kq.total };
        }
      }
      luot.set(phan, cur);
    }

    const kho = khoKiemTraPhanCua(courseId);
    const khoCup = khoCupCua(courseId);
    const bayGio = new Date();
    return {
      ok: true,
      units: phans.map((p) => {
        const co = p.codes.filter((c) => (kho.get(c)?.length ?? 0) > 0).length;
        const cau = Math.min(SO_CAU_DE, co);
        const l = luot.get(p.id);
        return {
          unit: p.id,
          question_count: cau,
          can_take: co >= SO_CAU_TOI_THIEU,
          pass_mark: diemDat(cau),
          mastered: l?.mastered ?? false,
          attempts: l?.attempts ?? 0,
          best_score: l?.best?.score ?? null,
          best_total: l?.best?.total ?? null,
          cup: xetCup(
            lan1.get(p.id) ?? [],
            lan2.get(p.id) ?? [],
            p.codes.filter((c) => (khoCup.get(c)?.length ?? 0) > 0).length,
            bayGio,
          ),
        };
      }),
    };
  }

  async generateModuleTest(userId: number, courseId: string, phanId: string) {
    const phan = phanCua(courseId, phanId);
    if (!phan)
      throw new NotFoundException('Không có bài kiểm tra cho phần này');

    const pool = await this.cauCuaPhan(
      courseId,
      phan.codes,
      khoKiemTraPhanCua(courseId),
    );
    if (pool.length < SO_CAU_TOI_THIEU) {
      throw new BadRequestException(
        'Phần này chưa đủ câu hỏi cho bài kiểm tra',
      );
    }

    const picked = this.weightedSampleWithoutReplacement(
      pool,
      pool.map(() => 1),
      Math.min(SO_CAU_DE, pool.length),
    );
    const de = await this.persistQuiz(
      userId,
      courseId,
      picked,
      nhanKiemTraPhan(phan.id),
    );
    return { ...de, unit: phan.id, pass_mark: diemDat(picked.length) };
  }

  async generateCupCheck(userId: number, courseId: string, phanId: string) {
    const phan = phanCua(courseId, phanId);
    if (!phan) throw new NotFoundException('Không có cúp cho phần này');

    const { units } = await this.getModuleTests(userId, courseId);
    const cup = units.find((u) => u.unit === phanId)!.cup;
    if (cup.state === 'unavailable') {
      throw new BadRequestException('Phần này chưa đủ câu hỏi để có cúp');
    }
    if (cup.state === 'earned') {
      throw new ConflictException('Cúp của phần này đã lên vàng rồi');
    }
    if (cup.state === 'none') {
      throw new BadRequestException(
        'Cần đạt bài kiểm tra cuối phần trước, rồi mới làm được đề lên vàng',
      );
    }
    if (cup.state === 'waiting') {
      const ngay = (cup.opens_on ?? '').split('-').reverse().join('/');
      throw new BadRequestException(`Đề lên vàng mở từ ngày ${ngay}`);
    }

    const cacDe = await this.prisma.quiz.findMany({
      where: { userId, courseId, kind: nhanCup(phanId) },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        createdAt: true,
        questionsJson: true,
        reviewQuizResults: { select: { submittedAt: true } },
      },
    });
    const nop = cacDe.flatMap((d) =>
      d.reviewQuizResults.map((r) => ({
        luc: r.submittedAt,
        cau: d.questionsJson as unknown as QuizQuestion[],
      })),
    );
    const nopCuoi = Math.max(0, ...nop.map((n) => n.luc.getTime()));

    const dangDo = cacDe.find(
      (d) => d.status !== 'submitted' && d.createdAt.getTime() > nopCuoi,
    );
    if (dangDo) {
      const cau = dangDo.questionsJson as unknown as QuizQuestion[];
      return {
        ok: true,
        quiz_id: dangDo.id,
        questions: this.stripAnswers(cau),
        unit: phan.id,
        pass_mark: diemDat(cau.length),
      };
    }

    const moc = toStudyDate().getTime() - SO_NGAY_CUP * 86_400_000;
    const lanBai = new Map<string, number>();
    const lanCau = new Map<string, number>();
    const ghi = (m: Map<string, number>, k: string, luc: number) =>
      m.set(k, Math.max(luc, m.get(k) ?? 0));
    for (const n of nop) {
      const ngay = toStudyDate(n.luc).getTime();
      for (const q of n.cau) {
        ghi(lanBai, q.lessonCode ?? '', ngay);
        ghi(lanCau, q.question, n.luc.getTime());
      }
    }
    const theoBai = new Map<string, QuizQuestion[]>();
    for (const q of await this.cauCuaPhan(
      courseId,
      phan.codes,
      khoCupCua(courseId),
    )) {
      const ma = q.lessonCode ?? '';
      if ((lanBai.get(ma) ?? 0) > moc) continue;
      theoBai.set(ma, [...(theoBai.get(ma) ?? []), q]);
    }
    const boc = (ds: QuizQuestion[], n: number) =>
      this.weightedSampleWithoutReplacement(
        ds,
        ds.map(() => 1),
        n,
      );
    const pool = [...theoBai.values()].map((cacBan) => {
      const moi = cacBan.filter((q) => !lanCau.has(q.question));
      if (moi.length > 0) return boc(moi, 1)[0];
      return cacBan.reduce((a, b) =>
        lanCau.get(b.question)! < lanCau.get(a.question)! ? b : a,
      );
    });
    const daHoi = (q: QuizQuestion) => lanBai.has(q.lessonCode ?? '');
    const picked = [
      ...boc(
        pool.filter((q) => !daHoi(q)),
        SO_CAU_DE,
      ),
      ...boc(pool.filter(daHoi), SO_CAU_DE),
    ].slice(0, SO_CAU_DE);
    if (picked.length < SO_CAU_CUP_TOI_THIEU) {
      throw new BadRequestException('Phần này chưa đủ câu hỏi để có cúp');
    }

    const de = await this.persistQuiz(
      userId,
      courseId,
      picked,
      nhanCup(phan.id),
    );
    return { ...de, unit: phan.id, pass_mark: diemDat(picked.length) };
  }

  private async cauCuaPhan(
    courseId: string,
    codes: string[],
    kho: Map<string, unknown[]>,
  ): Promise<QuizQuestion[]> {
    const lessons = await this.prisma.lesson.findMany({
      where: { courseId, lessonCode: { in: codes } },
      select: { id: true, courseId: true, lessonCode: true },
    });
    return lessons.flatMap((lesson) =>
      (kho.get(lesson.lessonCode ?? '') ?? []).flatMap((raw) => {
        const q = this.normalizeQuestion(raw);
        return q
          ? [
              {
                ...q,
                lessonId: lesson.id,
                courseId: lesson.courseId,
                lessonCode: lesson.lessonCode ?? undefined,
              },
            ]
          : [];
      }),
    );
  }

  private async khaoSatHauKiem(userId: number, courseId: string) {
    const soNgay = soNgayTre(this.config.get<number>(KHOA_SO_NGAY_TRE));
    const moc = mocDuTre(soNgay);

    const [daPhat, tienDo] = await Promise.all([
      this.prisma.quiz.findFirst({
        where: { userId, courseId, kind: POST_TEST_KIND },
        orderBy: { createdAt: 'desc' },
        select: { id: true, status: true },
      }),
      this.prisma.lessonProgress.findMany({
        where: { userId, courseId, status: 'completed' },
        select: { lessonId: true, completedAt: true },
      }),
    ]);

    const duTre = tienDo.filter((r) => r.completedAt <= moc);
    let somNhat: Date | null = null;
    for (const r of tienDo) {
      if (somNhat === null || r.completedAt < somNhat) somNhat = r.completedAt;
    }

    let pool: QuizQuestion[] = [];
    if (duTre.length > 0 && !daPhat) {
      const lessons = await this.prisma.lesson.findMany({
        where: { id: { in: duTre.map((r) => r.lessonId) }, courseId },
        select: { id: true, courseId: true, lessonCode: true },
      });
      pool = this.gomCauHauKiem(lessons);
    }

    return {
      soNgay,
      daPhat,
      tongChin: tienDo.length,
      soBaiDuTre: duTre.length,
      moCong: somNhat ? mocMoCong(somNhat, soNgay) : null,
      pool,
    };
  }

  private gomCauHauKiem(
    lessons: Array<{
      id: number;
      courseId: string;
      lessonCode: string | null;
    }>,
  ): QuizQuestion[] {
    const kho = khoHauKiemCua(
      lessons.length > 0 ? lessons[0].courseId : '__khong_co__',
    );
    const pool: QuizQuestion[] = [];

    for (const lesson of lessons) {
      if (!lesson.lessonCode) continue;
      const cau = kho.get(lesson.lessonCode);
      if (!cau) continue;

      for (const raw of cau) {
        const q = this.normalizeQuestion(raw);
        if (q) {
          pool.push({ ...q, lessonId: lesson.id, courseId: lesson.courseId });
        }
      }
    }
    return pool;
  }

  private async buildQuestionPool(
    userId: number,
    courseId: string,
  ): Promise<QuizQuestion[]> {
    const done = await this.prisma.lessonProgress.findMany({
      where: { userId, courseId, status: 'completed' },
      select: { lessonId: true },
    });
    if (done.length === 0) {
      throw new BadRequestException(
        'Bạn cần hoàn thành ít nhất một bài học trước khi làm quiz',
      );
    }

    const lessons = await this.prisma.lesson.findMany({
      where: { id: { in: done.map((d) => d.lessonId) }, courseId },
      select: { id: true, courseId: true, contentJson: true },
    });

    const pool = this.collectQuestions(lessons);
    if (pool.length < MIN_POOL) {
      throw new BadRequestException(
        'Chưa đủ câu hỏi để tạo quiz, hãy hoàn thành thêm bài học',
      );
    }
    return pool;
  }

  private async buildAllCoursesPool(userId: number): Promise<QuizQuestion[]> {
    const done = await this.prisma.lessonProgress.findMany({
      where: { userId, status: 'completed' },
      select: { lessonId: true },
    });
    if (done.length === 0) {
      throw new BadRequestException(
        'Bạn cần hoàn thành ít nhất một bài học trước khi làm quiz',
      );
    }

    const lessons = await this.prisma.lesson.findMany({
      where: { id: { in: done.map((d) => d.lessonId) } },
      select: { id: true, courseId: true, contentJson: true },
    });

    const pool = this.collectQuestions(lessons);
    if (pool.length < MIN_POOL) {
      throw new BadRequestException(
        'Chưa đủ câu hỏi để tạo quiz, hãy hoàn thành thêm bài học',
      );
    }
    return pool;
  }

  private async todayProgressRows(userId: number) {
    const rows = await this.prisma.lessonProgress.findMany({
      where: {
        userId,
        status: 'completed',
        completedAt: { gte: new Date(Date.now() - 48 * 3_600_000) },
      },
      select: { lessonId: true, completedAt: true },
    });

    const today = toStudyDate().getTime();
    return rows.filter((r) => toStudyDate(r.completedAt).getTime() === today);
  }

  private dominantCourseId(picked: QuizQuestion[]): string {
    const count = new Map<string, number>();
    for (const q of picked) {
      count.set(q.courseId, (count.get(q.courseId) ?? 0) + 1);
    }
    let best = picked[0].courseId;
    let bestN = 0;
    for (const [id, n] of count) {
      if (n > bestN) {
        best = id;
        bestN = n;
      }
    }
    return best;
  }

  private sampleSize(poolLength: number): number {
    return Math.min(
      SAMPLE_MAX,
      Math.max(SAMPLE_MIN, Math.min(poolLength, SAMPLE_MAX)),
    );
  }

  private async persistQuiz(
    userId: number,
    courseId: string,
    picked: QuizQuestion[],
    kind?: string,
  ) {
    const quiz = await this.prisma.quiz.create({
      data: {
        userId,
        courseId,
        status: 'generated',
        kind,
        questionsJson: picked as unknown as Prisma.InputJsonValue,
      },
    });

    return {
      ok: true,
      quiz_id: quiz.id,
      questions: this.stripAnswers(picked),
    };
  }

  private tallyMistakesByLesson(
    history: Array<{ answersJson: Prisma.JsonValue }>,
  ) {
    const totalByLesson = new Map<number, number>();
    const wrongByLesson = new Map<number, number>();

    for (const row of history) {
      const detail = row.answersJson;
      if (!Array.isArray(detail)) continue;

      for (const raw of detail) {
        const item = raw as { lesson_id?: unknown; is_correct?: unknown };
        if (typeof item?.lesson_id !== 'number') continue;

        const id = item.lesson_id;
        totalByLesson.set(id, (totalByLesson.get(id) ?? 0) + 1);
        if (item.is_correct === false) {
          wrongByLesson.set(id, (wrongByLesson.get(id) ?? 0) + 1);
        }
      }
    }
    return { totalByLesson, wrongByLesson };
  }

  private pickSpreadByLesson(
    pool: QuizQuestion[],
    weights: number[],
    n: number,
  ): QuizQuestion[] {
    const chiMuc = pool.map((_, i) => i);
    const daCoBai = new Set<number>();
    const vongMot: number[] = [];
    const conLai: number[] = [];
    for (const i of this.weightedSampleWithoutReplacement(
      chiMuc,
      weights,
      chiMuc.length,
    )) {
      if (daCoBai.has(pool[i].lessonId)) conLai.push(i);
      else {
        daCoBai.add(pool[i].lessonId);
        vongMot.push(i);
      }
    }
    return [...vongMot, ...conLai].slice(0, n).map((i) => pool[i]);
  }

  private weightedSampleWithoutReplacement<T>(
    pool: T[],
    weights: number[],
    n: number,
  ): T[] {
    const items = [...pool];
    const w = [...weights];
    const picked: T[] = [];

    while (picked.length < n && items.length > 0) {
      const sum = w.reduce((a, b) => a + b, 0);
      let r = sum > 0 ? Math.random() * sum : 0;

      let idx = items.length - 1;
      for (let i = 0; i < items.length; i++) {
        r -= w[i];
        if (r <= 0) {
          idx = i;
          break;
        }
      }

      picked.push(items[idx]);
      items.splice(idx, 1);
      w.splice(idx, 1);
    }
    return picked;
  }

  private collectQuestions(
    lessons: Array<{ id: number; courseId: string; contentJson: unknown }>,
  ): QuizQuestion[] {
    const pool: QuizQuestion[] = [];

    for (const lesson of lessons) {
      const step2 = asRecord(asRecord(lesson.contentJson)?.step_2);
      if (!step2) continue;

      const tag = { lessonId: lesson.id, courseId: lesson.courseId };
      const list: unknown[] = Array.isArray(step2.mcq) ? step2.mcq : [step2];
      for (const raw of list) {
        const q = this.normalizeQuestion(raw);
        if (q) pool.push({ ...q, ...tag });
      }
    }
    return pool;
  }

  private normalizeQuestion(
    raw: unknown,
  ): Omit<QuizQuestion, 'lessonId' | 'courseId'> | null {
    const x = asRecord(raw);
    if (!x || typeof x.question !== 'string' || !Array.isArray(x.options)) {
      return null;
    }
    const rawOptions: unknown[] = x.options;

    const options: string[] = rawOptions.map((o) => {
      const opt = asRecord(o);
      const text = (opt ? (opt.text ?? opt.label ?? '') : o) as
        string | number | boolean | null;
      return String(text);
    });

    if (x.correct !== undefined) {
      return {
        question: x.question,
        correct: x.correct as number | string,
        options,
        explanation:
          (x.explanation as string | undefined) ??
          (typeof x.correct === 'number'
            ? (asRecord(rawOptions[x.correct])?.explanation as
                string | undefined)
            : undefined),
      };
    }

    const idx = rawOptions.findIndex((o) => asRecord(o)?.correct === true);
    if (idx < 0) return null;

    return {
      question: x.question,
      options,
      correct: idx,
      explanation:
        (asRecord(rawOptions[idx])?.explanation as string | undefined) ??
        (x.explanation as string | undefined),
    };
  }

  private stripAnswers(questions: QuizQuestion[]) {
    return questions.map((q, i) => ({
      index: i,
      question: q.question,
      options: q.options,
    }));
  }

  private isCorrect(expected: number | string, given: unknown): boolean {
    if (given === undefined || given === null) return false;
    const answer = given as string | number | boolean;
    return (
      String(expected).trim().toLowerCase() ===
      String(answer).trim().toLowerCase()
    );
  }
}
