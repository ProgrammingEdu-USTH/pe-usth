/**
 * Dọn `web_vitals` quá hạn 90 ngày (HAN_LUU_NGAY) — issue #9.
 *
 * KHÔNG phải job tự động: cùng chủ đích với `scripts/learning-events/truy-van.sql`
 * (xem mục "ĐÓNG ĐỢT THỬ NGHIỆM" ở đó) — một job chưa ai kiểm là thứ sẽ hoặc
 * không chạy (rồi tưởng đã chạy) hoặc chạy quá tay. Đây là một lệnh người chạy.
 *
 * Mặc định CHẠY THỬ (chỉ đếm, không xoá). `--apply` bắt buộc kèm
 * `--expected-host=<host DATABASE_URL>` — cùng hàng rào đã dùng ở
 * `cleanup-guest-accounts.ts`: gõ nhầm biến môi trường thì script DỪNG thay vì
 * xoá nhầm trên một DB khác với host người chạy nghĩ.
 *
 * CHẠY (từ thư mục gốc repo, cần .env có DATABASE_URL):
 *   npx ts-node scripts/web-vitals/cleanup.ts                                   # xem trước
 *   npx ts-node scripts/web-vitals/cleanup.ts --apply --expected-host=<host>
 */
import 'dotenv/config';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '../../src/generated/prisma';
import { HAN_LUU_NGAY } from '../../src/learning-events/learning-event-kinds';

/** Dùng đồng hồ CỦA DB cho mốc đếm lẫn mốc xoá, để hai lệnh không lệch nhau vì đồng hồ máy chạy script. */
export async function cleanup(
  db: PrismaClient,
  apply: boolean,
): Promise<number> {
  const hours = HAN_LUU_NGAY * 24;
  if (apply) {
    return db.$executeRaw`DELETE FROM web_vitals
      WHERE created_at <= CURRENT_TIMESTAMP - ${hours} * INTERVAL '1 hour'`;
  }
  const [row] = await db.$queryRaw<
    { n: bigint }[]
  >`SELECT count(*) AS n FROM web_vitals
    WHERE created_at <= CURRENT_TIMESTAMP - ${hours} * INTERVAL '1 hour'`;
  return Number(row.n);
}

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('Thiếu DATABASE_URL');
  const host = new URL(connectionString).hostname;
  if (apply && !args.includes(`--expected-host=${host}`)) {
    throw new Error(
      `--apply cần --expected-host=${host} (khớp DATABASE_URL hiện tại) để tránh xoá nhầm DB.`,
    );
  }
  const db = new PrismaClient({ adapter: new PrismaNeon({ connectionString }) });
  try {
    const count = await cleanup(db, apply);
    console.log(
      'web_vitals',
      apply ? 'đã xoá' : 'sẽ xoá (CHẠY THỬ)',
      count,
      `hàng quá hạn ${HAN_LUU_NGAY} ngày`,
    );
    if (!apply) console.log('Thêm --apply --expected-host=<host> để xoá thật.');
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err: unknown) => {
    console.error(
      'Dọn Web Vitals thất bại. Kiểm tra migration đã áp, DATABASE_URL, và --expected-host khi ghi.',
    );
    console.error(err);
    process.exitCode = 1;
  });
}
