/**
 * NẠP MỘT PHIÊN BẢN ĐỀ CHẨN ĐOÁN vào DB (T-11). Dành cho NGƯỜI VẬN HÀNH có quyền, không phải cho agent.
 *
 * Tệp đề KHÔNG nằm trong repo (#106 điểm 6, chủ dự án chốt 20/12/2026): script từ chối mọi đường dẫn nằm
 * trong thư mục repo, để không ai lỡ đặt kho đề cạnh mã rồi commit. Script không in nội dung câu hay đáp án,
 * chỉ in mã câu, chiều, loại và hash.
 *
 *   npx ts-node scripts/nap-de-chan-doan.ts --tep=D:/rieng/de-A-v1.json             # CHẠY THỬ, không cần DB
 *   npx ts-node scripts/nap-de-chan-doan.ts --tep=... --apply                       # ghi, đề ở trạng thái TẮT
 *   npx ts-node scripts/nap-de-chan-doan.ts --tep=... --apply --kich-hoat           # ghi và mở cho lượt mới
 *
 * Luật:
 *  · Chỉ THÊM một (form, version) mới. Đã có version đó thì dừng: đổi đề là tăng version, kết quả cũ phải còn
 *    trỏ đúng bản người học đã làm.
 *  · `--kich-hoat` tắt version đang mở của cùng form và mở version mới trong CÙNG transaction.
 *  · Cần migration `20261221000000_diagnostic` đã chạy, và `DATABASE_URL`. Chạy thử không kết nối DB.
 */
import 'dotenv/config';
import { existsSync, readFileSync, realpathSync } from 'fs';
import { join, relative, resolve, isAbsolute } from 'path';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '../src/generated/prisma';
import { kiemTepDe } from '../src/diagnostic/nap-de';

const ARGV = process.argv.slice(2);
const co = (ten: string) => ARGV.includes(ten);
const giaTri = (ten: string) =>
  ARGV.find((a) => a.startsWith(`${ten}=`))?.slice(ten.length + 1);

function trongRepo(p: string): boolean {
  const goc = realpathSync(join(__dirname, '..'));
  const r = relative(goc, realpathSync(p));
  return r === '' || (!r.startsWith('..') && !isAbsolute(r));
}

async function main(): Promise<number> {
  const tep = giaTri('--tep');
  if (!tep) {
    console.error('Thiếu --tep=<đường dẫn tệp đề, NGOÀI repo>');
    return 2;
  }
  const duong = resolve(tep);
  if (!existsSync(duong)) {
    console.error('Không thấy tệp đề');
    return 2;
  }
  if (trongRepo(duong)) {
    console.error(
      'Tệp đề nằm TRONG repo. Kho đề không được commit: chuyển nó ra ngoài repo rồi chạy lại.',
    );
    return 2;
  }

  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(duong, 'utf8'));
  } catch {
    console.error('Tệp đề không phải JSON hợp lệ');
    return 1;
  }
  const kq = kiemTepDe(raw);
  if ('loi' in kq) {
    console.error(`Tệp đề có ${kq.loi.length} lỗi:`);
    for (const l of kq.loi) console.error(`  · ${l}`);
    return 1;
  }
  const de = kq.de;
  console.log(
    `Đề ${de.form} v${de.version} · ${de.items.length} câu · ${de.minutes} phút · rubric ${de.rubricVersion}`,
  );
  for (const c of de.items) {
    console.log(
      `  ${String(c.position).padStart(2)} ${c.itemKey.padEnd(10)} ${c.kind.padEnd(8)} ${c.dimension.padEnd(12)} ${c.contentHash.slice(0, 12)}`,
    );
  }

  if (!co('--apply')) {
    console.log('CHẠY THỬ: chưa ghi gì. Thêm --apply để ghi.');
    return 0;
  }

  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }),
  });
  try {
    const daCo = await prisma.diagnosticForm.findUnique({
      where: { form_version: { form: de.form, version: de.version } },
    });
    if (daCo) {
      console.error(
        `Đề ${de.form} v${de.version} đã có trong DB. Đổi đề thì tăng version.`,
      );
      return 1;
    }
    const kichHoat = co('--kich-hoat');
    await prisma.$transaction(
      async (tx) => {
        if (kichHoat) {
          await tx.diagnosticForm.updateMany({
            where: { form: de.form, active: true },
            data: { active: false },
          });
        }
        await tx.diagnosticForm.create({
          data: {
            form: de.form,
            version: de.version,
            title: de.title,
            minutes: de.minutes,
            rubricVersion: de.rubricVersion,
            active: kichHoat,
          },
        });
        await tx.diagnosticItem.createMany({
          data: de.items.map((c) => ({
            form: de.form,
            formVersion: de.version,
            itemKey: c.itemKey,
            position: c.position,
            kind: c.kind,
            dimension: c.dimension,
            skill: c.skill,
            difficulty: c.difficulty,
            rubricVersion: de.rubricVersion,
            prompt: c.prompt as object,
            answer: c.answer as object,
            contentHash: c.contentHash,
          })),
        });
      },
      { timeout: 60_000, maxWait: 20_000 },
    );
    console.log(
      `Đã nạp đề ${de.form} v${de.version}${kichHoat ? ' và MỞ cho lượt mới' : ' (đang TẮT)'}.`,
    );
    return 0;
  } finally {
    await prisma.$disconnect();
  }
}

main().then(
  (code) => process.exit(code),
  (e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
