import 'dotenv/config';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '../src/generated/prisma';

const COURSE_ID = 'python_advanced';
const APPLY = process.argv.includes('--apply');

const TITLE = 'Advanced Python';
const SUBTITLE = '48 bài Python nâng cao, chạy ngay trong trình duyệt';
const DESCRIPTION =
  'Process và subprocess, đa luồng, GUI Tkinter, SQL, NumPy, pandas, Matplotlib và dự án phân tích dữ liệu — ' +
  'chạy Python ngay trong trình duyệt: ghép code rồi chạy thật, săn lỗi, sửa code và trận Boss cuối chặng.';

function line(field: string, before: unknown, after: unknown): string {
  const b = before === undefined ? '(không có)' : JSON.stringify(before);
  const a = after === undefined ? '(xoá)' : JSON.stringify(after);
  return `  ${field}:\n    cũ: ${b}\n    mới: ${a}${b === a ? '   (không đổi)' : ''}`;
}

async function main() {
  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    const course = await prisma.course.findUnique({ where: { id: COURSE_ID } });
    if (!course) {
      console.error(`Không thấy khoá ${COURSE_ID} trong DB — không đổi gì.`);
      process.exitCode = 1;
      return;
    }

    const oldMeta = (course.contentMeta ?? {}) as Record<string, unknown>;
    const newMeta: Record<string, unknown> = {
      ...oldMeta,
      subtitle: SUBTITLE,
      description: DESCRIPTION,
    };
    delete newMeta.tag;

    console.log(`Khoá ${COURSE_ID} (lessons = ${course.lessonCount}, is_published = ${course.isPublished}):`);
    console.log(line('title', course.title ?? undefined, TITLE));
    console.log(line('content_meta.subtitle', oldMeta.subtitle, SUBTITLE));
    console.log(line('content_meta.description', oldMeta.description, DESCRIPTION));
    console.log(line('content_meta.tag', oldMeta.tag, undefined));
    const otherKeys = Object.keys(oldMeta).filter(
      (k) => !['subtitle', 'description', 'tag'].includes(k),
    );
    console.log(`  (giữ nguyên các khoá content_meta khác: ${otherKeys.join(', ') || 'không có'})`);

    if (!APPLY) {
      console.log('\nCHẠY THỬ — chưa ghi gì. Thêm --apply để làm thật.');
      return;
    }

    await prisma.course.update({
      where: { id: COURSE_ID },
      data: { title: TITLE, contentMeta: newMeta as object },
    });
    console.log(`\n✓ Đã đổi tên khoá ${COURSE_ID} thành "${TITLE}" và cập nhật content_meta.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
