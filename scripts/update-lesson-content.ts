import 'dotenv/config';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaNeon } from '@prisma/adapter-neon';
import {
  ADVANCED_COURSE_ID,
  fingerprint,
  parseCodesArg,
  planContentUpdates,
  selectLessons,
  type Fingerprint,
} from '../src/course-admin/lesson-content-update';

const ARGV = process.argv.slice(2);
const APPLY = ARGV.includes('--apply');
const OFFLINE = ARGV.includes('--offline');
const BACKUP = ARGV.find((a) => a.startsWith('--backup='))?.slice('--backup='.length);
const ALL = ARGV.includes('--all');
const BUNDLE =
  process.argv.find((a) => a.startsWith('--bundle='))?.slice('--bundle='.length) ??
  join(__dirname, 'pe-da', 'out', 'lessons.json');

const DA_NAP = join(__dirname, 'pe-da', 'da-nap.json');

const short = (f: Fingerprint) => `${f.bytes} B, sha256 ${f.sha256.slice(0, 12)}`;

async function main() {
  if (APPLY && OFFLINE) {
    console.error('--apply và --offline loại trừ nhau.');
    process.exitCode = 1;
    return;
  }
  if (APPLY && !BACKUP) {
    console.error('Thiếu --backup=<file.json>: phải sao lưu content_json cũ trước khi ghi.');
    process.exitCode = 1;
    return;
  }
  if (ALL && ARGV.some((a) => a.startsWith('--codes'))) {
    console.error('--all và --codes loại trừ nhau: chọn một.');
    process.exitCode = 1;
    return;
  }

  const bundle: unknown = JSON.parse(readFileSync(BUNDLE, 'utf8'));

  let codes: string[];
  if (ALL) {
    const ds = (bundle as { lessons?: { lesson_code?: unknown }[] }).lessons;
    if (!Array.isArray(ds) || !ds.length) {
      console.error(`Gói ${BUNDLE} không có bài nào — --all không lấy được mã.`);
      process.exitCode = 1;
      return;
    }
    codes = ds.map((r) => String(r.lesson_code ?? '')).filter(Boolean);
    console.log(`--all: ${codes.length} mã lấy từ gói.`);
  } else {
    try {
      codes = parseCodesArg(ARGV);
    } catch (err) {
      console.error((err as Error).message);
      console.error('Hoặc dùng --all để nạp mọi bài trong gói.');
      process.exitCode = 1;
      return;
    }
  }
  const { rows, errors } = selectLessons(bundle, codes);
  console.log(`Nguồn: ${BUNDLE}`);
  if (errors.length) {
    console.error(`${errors.length} lỗi — không ghi gì:`);
    errors.forEach((line) => console.error('  ' + line));
    process.exitCode = 1;
    return;
  }
  console.log(`✓ Gói đủ bài; ${rows.length} bài được chọn qua validateStudioLesson().`);

  if (OFFLINE) {
    for (const row of rows) {
      console.log(`  ${row.lesson_code} (sort_order ${row.sort_order}): mới ${short(fingerprint(row.content_json))}`);
    }
    console.log('\nCHẠY KHÔ (--offline) — không kết nối DB, không ghi gì.');
    return;
  }

  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    const dbRows = await prisma.lesson.findMany({
      where: { courseId: ADVANCED_COURSE_ID, sortOrder: { in: rows.map((r) => r.sort_order) } },
      select: { sortOrder: true, lessonCode: true, contentJson: true },
    });
    const plan = planContentUpdates(rows, dbRows);
    if (plan.errors.length) {
      console.error(`${plan.errors.length} lỗi — không ghi gì:`);
      plan.errors.forEach((line) => console.error('  ' + line));
      process.exitCode = 1;
      return;
    }
    for (const item of plan.items) {
      console.log(
        `  ${item.code} (sort_order ${item.sortOrder}): ` +
          (item.changed ? `ĐỔI  ${short(item.before)} → ${short(item.after)}` : `không đổi (${short(item.after)})`),
      );
    }
    const changed = plan.items.filter((i) => i.changed);
    console.log(`${changed.length}/${plan.items.length} bài sẽ đổi content_json. lesson_progress/enrollments/courses: không đụng.`);

    if (!APPLY) {
      console.log('\nCHẠY THỬ — chưa ghi gì. Thêm --apply --backup=<file.json> để làm thật.');
      return;
    }
    if (!changed.length) {
      console.log('Không có gì để ghi.');
      return;
    }

    const old = dbRows.filter((r) => changed.some((c) => c.sortOrder === r.sortOrder));
    writeFileSync(
      BACKUP!,
      JSON.stringify({ exportedAt: new Date().toISOString(), courseId: ADVANCED_COURSE_ID, lessons: old }, null, 1),
    );
    console.log(`✓ Đã sao lưu content_json cũ của ${old.length} bài vào ${BACKUP}`);

    const batDau = Date.now();
    let daGhi = 0;
    try {
      await prisma.$transaction(async (tx) => {
        for (const item of changed) {
          const res = await tx.lesson.updateMany({
            where: { courseId: ADVANCED_COURSE_ID, sortOrder: item.sortOrder, lessonCode: item.code },
            data: { contentJson: item.content as object },
          });
          if (res.count !== 1) {
            throw new Error(`${item.code}: UPDATE trúng ${res.count} hàng, cần đúng 1 — huỷ toàn bộ.`);
          }
          daGhi += 1;
          console.log(`  [${daGhi}/${changed.length}] ${item.code} ghi xong (${Date.now() - batDau} ms)`);
        }
      }, { timeout: 120_000, maxWait: 20_000 });
    } catch (err) {
      console.error(
        `\n✗ Dừng sau ${daGhi}/${changed.length} câu UPDATE, ${Date.now() - batDau} ms.`,
      );
      if (daGhi === 0) {
        console.error('  KHÔNG câu nào chạy ⇒ hỏng ở bước LẤY KẾT NỐI hoặc MỞ transaction,');
        console.error('  không phải hết hạn giữa chừng. Nghi trước: maxWait 20 s với DB đang ngủ.');
      } else {
        console.error('  Có câu đã chạy ⇒ hỏng GIỮA CHỪNG: xem mốc ms ở dòng cuối còn in được.');
      }
      console.error('\n✗ KHÔNG NẠP ĐƯỢC — content_json trong DB KHÔNG ĐỔI một byte nào.');
      console.error(`  File sao lưu ${BACKUP} ĐÃ ghi xong TRƯỚC bước ghi, nên sự tồn tại`);
      console.error('  của nó KHÔNG chứng minh là đã nạp. Đừng đọc nó như một biên nhận.');
      console.error('  Chạy lại lệnh này là AN TOÀN: không có gì được ghi.');
      console.error('  Muốn biết DB đang giữ bản nào thì bỏ --apply ra, chạy khô sẽ in sha256 cũ → mới.');
      console.error('\nLỗi gốc:');
      throw err;
    }
    console.log(`\n✓ Đã cập nhật content_json của ${changed.length} bài: `
      + `${changed.map((c) => c.code).join(', ')}.`);

    const bienNhan: Record<string, string> = existsSync(DA_NAP)
      ? (JSON.parse(readFileSync(DA_NAP, 'utf8')) as { bai: Record<string, string> }).bai
      : {};
    for (const item of plan.items) bienNhan[item.code] = fingerprint(item.content).sha256;
    writeFileSync(
      DA_NAP,
      JSON.stringify(
        { napLuc: new Date().toISOString(), goi: BUNDLE, bai: bienNhan },
        null,
        2,
      ) + '\n',
      'utf8',
    );
    console.log(`✓ Biên nhận: ${DA_NAP} (${Object.keys(bienNhan).length} bài). `
      + 'COMMIT file này — `node scripts/check-da-nap.mjs` đọc nó để biết bài nào CHƯA tới người học.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
