import 'dotenv/config';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '../../src/generated/prisma';
import { HAN_LUU_NGAY } from '../../src/learning-events/learning-event-kinds';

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
