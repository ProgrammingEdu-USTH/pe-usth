import 'dotenv/config';
import { PrismaClient } from '../src/generated/prisma';
import { PrismaNeon } from '@prisma/adapter-neon';
import { WerkzeugScryptHasher } from '../src/common/security/werkzeug-scrypt-hasher';

const prisma = new PrismaClient({
  adapter: new PrismaNeon({
    connectionString: process.env.DATABASE_URL!,
    connectionTimeoutMillis: 30_000,
  }),
});

const BATCH_SIZE = 100;

const LEGACY_WHERE = {
  AND: [
    { password: { not: '' } },
    { NOT: { password: { startsWith: 'scrypt:' } } },
    { NOT: { password: { startsWith: 'pbkdf2:' } } },
  ],
};

async function main(): Promise<void> {
  const total = await prisma.user.count({ where: LEGACY_WHERE });
  console.log(`Tìm thấy ${total} user còn mật khẩu plaintext.`);
  if (total === 0) return;

  let migrated = 0;

  for (;;) {
    const batch = await prisma.user.findMany({
      where: LEGACY_WHERE,
      select: { id: true, password: true },
      orderBy: { id: 'asc' },
      take: BATCH_SIZE,
    });
    if (batch.length === 0) break;

    for (const user of batch) {
      const hashed = await WerkzeugScryptHasher.encode(user.password);
      await prisma.user.update({
        where: { id: user.id },
        data: { password: hashed },
      });
      migrated += 1;
    }

    console.log(`Đã nâng cấp ${migrated}/${total} user...`);
  }

  console.log(`HOÀN TẤT: đã hash mật khẩu cho ${migrated} user.`);
}

main()
  .catch((err) => {
    console.error('Lỗi khi migrate mật khẩu legacy:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
