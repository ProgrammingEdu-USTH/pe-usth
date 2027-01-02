import 'dotenv/config';
import { readFileSync } from 'fs';
import { Prisma, PrismaClient } from '../src/generated/prisma';
import { PrismaNeon } from '@prisma/adapter-neon';
import { fingerprint } from '../src/course-admin/lesson-content-update';

const ARGV = process.argv.slice(2);
const APPLY = ARGV.includes('--apply');
const FROM = ARGV.find((a) => a.startsWith('--from='))?.slice('--from='.length);

interface BackupLesson {
  sortOrder: number;
  lessonCode: string;
  contentJson: Prisma.InputJsonValue;
}

function readBackup(file: string): { courseId: string; lessons: BackupLesson[] } {
  const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  const lessons = raw.lessons;
  if (typeof raw.courseId !== 'string' || !Array.isArray(lessons) || lessons.length === 0) {
    throw new Error('File không có courseId hoặc lessons[] — không phải file của update-lesson-content.ts.');
  }
  for (const l of lessons as Record<string, unknown>[]) {
    if (
      !Number.isInteger(l.sortOrder) ||
      typeof l.lessonCode !== 'string' ||
      l.contentJson === null ||
      typeof l.contentJson !== 'object'
    ) {
      throw new Error(`Bài không hợp lệ trong file: ${JSON.stringify(l).slice(0, 120)}`);
    }
  }
  return { courseId: raw.courseId, lessons: lessons as BackupLesson[] };
}

async function main() {
  if (!FROM) {
    console.error('Thiếu --from=<file.json> (file --backup của update-lesson-content.ts).');
    process.exitCode = 1;
    return;
  }
  const { courseId, lessons } = readBackup(FROM);
  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    const now = await prisma.lesson.findMany({
      where: { courseId, sortOrder: { in: lessons.map((l) => l.sortOrder) } },
      select: { sortOrder: true, lessonCode: true, contentJson: true },
    });
    const byOrder = new Map(now.map((r) => [r.sortOrder, r]));
    const errors: string[] = [];
    for (const l of lessons) {
      const row = byOrder.get(l.sortOrder);
      if (!row) errors.push(`sort_order ${l.sortOrder}: không có trong DB`);
      else if (row.lessonCode !== l.lessonCode) {
        errors.push(`sort_order ${l.sortOrder}: mã trong DB ${row.lessonCode} ≠ mã trong file ${l.lessonCode}`);
      }
    }
    if (errors.length) {
      console.error(`${errors.length} lỗi — không ghi gì:`);
      errors.forEach((e) => console.error('  ' + e));
      process.exitCode = 1;
      return;
    }
    for (const l of lessons) {
      const a = fingerprint(byOrder.get(l.sortOrder)!.contentJson);
      const b = fingerprint(l.contentJson);
      console.log(
        `  ${l.lessonCode} (sort_order ${l.sortOrder}): ` +
          (a.sha256 === b.sha256 ? `đã giống file (${b.sha256.slice(0, 12)})` : `KHÔI PHỤC ${a.sha256.slice(0, 12)} → ${b.sha256.slice(0, 12)}`),
      );
    }
    if (!APPLY) {
      console.log('\nCHẠY THỬ — chưa ghi gì. Thêm --apply để làm thật.');
      return;
    }
    await prisma.$transaction(
      async (tx) => {
        for (const l of lessons) {
          const res = await tx.lesson.updateMany({
            where: { courseId, sortOrder: l.sortOrder, lessonCode: l.lessonCode },
            data: { contentJson: l.contentJson },
          });
          if (res.count !== 1) {
            throw new Error(`${l.lessonCode}: UPDATE trúng ${res.count} hàng (cần 1) — huỷ cả lần.`);
          }
        }
      },
      { timeout: 30_000, maxWait: 10_000 },
    );
    console.log(`\n✓ Đã khôi phục ${lessons.length} bài. Chạy scripts/check-db-invariants.ts để kiểm.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
