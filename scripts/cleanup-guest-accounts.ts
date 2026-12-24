import 'dotenv/config';
import { writeFileSync } from 'fs';
import { Prisma, PrismaClient } from '../src/generated/prisma';
import { PrismaNeon } from '@prisma/adapter-neon';
import {
  CASCADE_REFS,
  DELETE_ORDER,
  GUEST_EMAIL_LIKE,
  SET_NULL_REFS,
  parseOlderThan,
  selectStaleGuests,
  splitRef,
  type GuestCandidate,
  type SkipReason,
} from '../src/auth/guest-cleanup';

const ARGV = process.argv.slice(2);
const APPLY = ARGV.includes('--apply');
const INCLUDE_WITH_PROGRESS = ARGV.includes('--include-with-progress');
const BACKUP = ARGV.find((a) => a.startsWith('--backup='))?.slice('--backup='.length);
const LIMIT_RAW = ARGV.find((a) => a.startsWith('--limit='))?.slice('--limit='.length) ?? '500';

const REASON_TEXT: Record<SkipReason, string> = {
  'khong-phai-khach': 'email/mật khẩu/OAuth không khớp tài khoản khách',
  'con-phien': 'còn phiên refresh sống',
  'moi-hoat-dong': 'mới hoạt động trong ngưỡng',
  'co-tien-do': 'đã có tiến độ (thêm --include-with-progress để xoá)',
  'co-bai-viet': 'có bài viết/bình luận trên diễn đàn',
  'la-giang-vien': 'là giảng viên của khoá học',
  'co-tran-voi-thanh-vien': 'từng đấu Arena với thành viên thật',
};

const MATCH_CASCADES = [
  { label: 'arena_submissions (theo arena_matches.host_id)', table: 'arena_submissions', matches: 'arena_matches' },
  { label: 'arena_quiz_answers (theo arena_quiz_matches.host_id)', table: 'arena_quiz_answers', matches: 'arena_quiz_matches' },
] as const;

const jsonReplacer = (_k: string, v: unknown) => (typeof v === 'bigint' ? v.toString() : v);

const ident = (name: string) => Prisma.raw(`"${name}"`);

async function main() {
  if (APPLY && !BACKUP) {
    console.error('Thiếu --backup=<file.json>: phải sao lưu khách và hàng con trước khi xoá.');
    process.exitCode = 1;
    return;
  }
  const limit = Number(LIMIT_RAW);
  let olderThanDays: number;
  try {
    if (!Number.isInteger(limit) || limit < 1) throw new Error(`--limit phải là số nguyên ≥ 1 (nhận "${LIMIT_RAW}").`);
    olderThanDays = parseOlderThan(ARGV);
  } catch (err) {
    console.error((err as Error).message);
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    const candidates = await prisma.$queryRaw<GuestCandidate[]>`
      SELECT u.id, u.email, u.password,
        u.oauth_provider AS "oauthProvider", u.created_at AS "createdAt",
        u.last_study_date AS "lastStudyDate", u.xp,
        (SELECT count(*)::int FROM auth_sessions s WHERE s.user_id = u.id
           AND s.revoked_at IS NULL AND (s.expires_at IS NULL OR s.expires_at > now())) AS "liveSessions",
        (SELECT count(*)::int FROM lesson_progress p WHERE p.user_id = u.id) AS "progressCount",
        (SELECT max(p.completed_at) FROM lesson_progress p WHERE p.user_id = u.id) AS "lastProgressAt",
        (SELECT max(x.log_date) FROM user_daily_xp_logs x WHERE x.user_id = u.id) AS "lastXpLogDate",
        (SELECT count(*)::int FROM posts p WHERE p.user_id = u.id) AS posts,
        (SELECT count(*)::int FROM comments c WHERE c.user_id = u.id) AS comments,
        (SELECT count(*)::int FROM courses c WHERE c.instructor_id = u.id) AS "instructedCourses",
        (SELECT count(*)::int FROM (
            SELECT CASE WHEN m.host_id = u.id THEN m.guest_id ELSE m.host_id END AS opp
              FROM arena_matches m WHERE u.id IN (m.host_id, m.guest_id)
            UNION ALL
            SELECT CASE WHEN q.host_id = u.id THEN q.guest_id ELSE q.host_id END
              FROM arena_quiz_matches q WHERE u.id IN (q.host_id, q.guest_id)
          ) t JOIN users o ON o.id = t.opp
          WHERE o.email NOT LIKE ${GUEST_EMAIL_LIKE}) AS "arenaMatchesWithMembers"
      FROM users u
      WHERE u.email LIKE ${GUEST_EMAIL_LIKE}
      ORDER BY u.id`;
    const sel = selectStaleGuests(candidates, {
      now: new Date(),
      olderThanDays,
      includeWithProgress: INCLUDE_WITH_PROGRESS,
    });
    const ids = sel.toDelete.slice(0, limit).map((c) => c.id);

    console.log(
      `Khách (email LIKE ${GUEST_EMAIL_LIKE}): ${candidates.length}. Ngưỡng: ${olderThanDays} ngày` +
        (INCLUDE_WITH_PROGRESS ? ', GỒM cả khách đã học.' : ', chỉ khách chưa học.'),
    );
    const byReason = new Map<SkipReason, number>();
    sel.skipped.forEach((s) => byReason.set(s.reason, (byReason.get(s.reason) ?? 0) + 1));
    for (const [reason, n] of byReason) console.log(`  giữ ${n}: ${REASON_TEXT[reason]}`);
    for (const s of sel.skipped.filter((x) => x.reason === 'co-bai-viet' || x.reason === 'la-giang-vien' || x.reason === 'co-tran-voi-thanh-vien')) {
      console.log(`    · user ${s.id}: ${REASON_TEXT[s.reason]} — xử lý bằng tay`);
    }
    console.log(
      `  XOÁ ${sel.toDelete.length}` +
        (sel.toDelete.length > ids.length ? ` (lần này ${ids.length} do --limit=${limit})` : ''),
    );
    if (!ids.length) {
      console.log('Không có gì để xoá.');
      return;
    }

    const refs = [...DELETE_ORDER, ...CASCADE_REFS, ...SET_NULL_REFS];
    for (const ref of refs) {
      const [table, column] = splitRef(ref);
      const [{ n }] = await prisma.$queryRaw<{ n: number }[]>`
        SELECT count(*)::int AS n FROM ${ident(table)} WHERE ${ident(column)} = ANY (${ids}::int[])`;
      if (n) console.log(`    ${ref}: ${n} hàng${SET_NULL_REFS.includes(ref) ? ' (đặt NULL)' : ''}`);
    }
    for (const c of MATCH_CASCADES) {
      const [{ n }] = await prisma.$queryRaw<{ n: number }[]>`
        SELECT count(*)::int AS n FROM ${ident(c.table)} WHERE NOT (user_id = ANY (${ids}::int[]))
          AND match_id IN (SELECT id FROM ${ident(c.matches)} WHERE host_id = ANY (${ids}::int[]))`;
      if (n) console.log(`    ${c.label}, của đối thủ: ${n} hàng`);
    }

    if (!APPLY) {
      console.log('\nCHẠY THỬ — chưa ghi gì. Thêm --apply --backup=<file.json> để làm thật.');
      return;
    }

    const backup: Record<string, unknown[]> = {
      users: await prisma.$queryRaw<unknown[]>`SELECT * FROM users WHERE id = ANY (${ids}::int[])`,
    };
    for (const ref of refs) {
      const [table, column] = splitRef(ref);
      backup[ref] = await prisma.$queryRaw<unknown[]>`
        SELECT * FROM ${ident(table)} WHERE ${ident(column)} = ANY (${ids}::int[])`;
    }
    for (const c of MATCH_CASCADES) {
      backup[c.label] = await prisma.$queryRaw<unknown[]>`
        SELECT * FROM ${ident(c.table)} WHERE NOT (user_id = ANY (${ids}::int[]))
          AND match_id IN (SELECT id FROM ${ident(c.matches)} WHERE host_id = ANY (${ids}::int[]))`;
    }
    writeFileSync(
      BACKUP!,
      JSON.stringify({ exportedAt: new Date().toISOString(), olderThanDays, ids, rows: backup }, jsonReplacer, 1),
    );
    console.log(`✓ Đã sao lưu ${ids.length} khách và hàng con vào ${BACKUP}`);

    const deleted = await prisma.$transaction(
      async (tx) => {
        const stillOrphan = await tx.$queryRaw<{ id: number }[]>`
          SELECT u.id FROM users u WHERE u.id = ANY (${ids}::int[])
            AND NOT EXISTS (SELECT 1 FROM auth_sessions s WHERE s.user_id = u.id
              AND s.revoked_at IS NULL AND (s.expires_at IS NULL OR s.expires_at > now()))`;
        const keep = stillOrphan.map((r) => r.id);
        for (const ref of DELETE_ORDER) {
          const [table, column] = splitRef(ref);
          await tx.$executeRaw`
            DELETE FROM ${ident(table)} WHERE ${ident(column)} = ANY (${keep}::int[])`;
        }
        const n = await tx.$executeRaw`DELETE FROM users WHERE id = ANY (${keep}::int[])`;
        if (n !== keep.length) {
          throw new Error(`DELETE users trúng ${n} hàng, cần đúng ${keep.length} — huỷ toàn bộ.`);
        }
        return { n, spared: ids.length - keep.length };
      },
      { timeout: 60_000 },
    );
    console.log(
      `\n✓ Đã xoá ${deleted.n} tài khoản khách.` +
        (deleted.spared ? ` Tha ${deleted.spared} khách vừa có phiên mới (vẫn nằm trong file sao lưu).` : ''),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
