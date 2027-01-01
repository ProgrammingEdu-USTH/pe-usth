const path = require('path');
const fs = require('fs');
const REPO = path.resolve(__dirname, '..');

require(path.join(REPO, 'node_modules/dotenv')).config({ path: path.join(REPO, '.env'), quiet: true });
const { PrismaClient } = require(path.join(REPO, 'src/generated/prisma'));
const { PrismaNeon } = require(path.join(REPO, 'node_modules/@prisma/adapter-neon'));
const { scrypt, randomBytes } = require('crypto');
const { promisify } = require('util');
const scryptAsync = promisify(scrypt);

const COUNT = Number(process.argv[2] || 20);
const PASSWORD = process.env.PE_LOADTEST_PASSWORD;
if (!PASSWORD) {
  console.error(
    [
      'Thiếu PE_LOADTEST_PASSWORD. Đặt một chuỗi ngẫu nhiên rồi chạy lại.',
      'Cố ý KHÔNG có giá trị mặc định: mật khẩu mặc định nằm trong repo công',
      'khai chính là lỗ hổng mà chỗ này vừa vá.',
    ].join(' '),
  );
  process.exit(1);
}
const DOMAIN = 'pe-loadtest.local';

async function encode(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scryptAsync(password, salt, 64, {
    N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024,
  });
  return `scrypt:32768:8:1$${salt}$${key.toString('hex')}`;
}

(async () => {
  const adapter = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  const hash = await encode(PASSWORD);
  const accounts = [];

  for (let i = 1; i <= COUNT; i++) {
    const email = `loadtest-${String(i).padStart(3, '0')}@${DOMAIN}`;
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        name: `Load Test ${i}`,
        email,
        role: 'Học viên',
        password: hash,
        isVerified: true,
      },
    });
    accounts.push({ email, password: PASSWORD });
  }

  fs.writeFileSync(
    path.join(__dirname, 'loadtest-accounts.json'),
    JSON.stringify(accounts, null, 2),
  );

  const total = await prisma.user.count();
  console.log(`Pool sẵn sàng: ${COUNT} tài khoản @${DOMAIN}`);
  console.log(`Tổng user trong DB hiện tại: ${total} (không xoá bất kỳ ai)`);
  await prisma.$disconnect();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });
