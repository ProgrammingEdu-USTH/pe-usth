import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { PrismaClient } from '../src/generated/prisma/index.js';
import { PrismaNeon } from '@prisma/adapter-neon';

const prisma = new PrismaClient({
  adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }),
});

const BUSINESS_TIMEZONE = process.env.BUSINESS_TIMEZONE ?? 'Asia/Ho_Chi_Minh';
const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});
function todayStudyDate() {
  const [y, m, d] = dayFormatter.format(new Date()).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => rl.question(q);

function findUser(identifier) {
  const asId = Number(identifier);
  const where = Number.isInteger(asId) && String(asId) === identifier.trim()
    ? { id: asId }
    : { email: identifier.trim().toLowerCase() };
  return prisma.user.findUnique({
    where,
    select: { id: true, name: true, email: true, streak: true, lastStudyDate: true },
  });
}

async function run() {
  const [argAccount, argAmount] = process.argv.slice(2);

  const accountInput = argAccount || await ask('Tài khoản (email hoặc id): ');
  const user = await findUser(accountInput);
  if (!user) {
    console.error(`Không tìm thấy tài khoản "${accountInput}".`);
    return;
  }

  console.log(
    `\n→ #${user.id} ${user.name ?? '(chưa đặt tên)'} <${user.email}> ` +
    `— streak hiện tại: ${user.streak}` +
    (user.lastStudyDate ? `, học gần nhất: ${user.lastStudyDate.toISOString().slice(0, 10)}` : ', chưa học buổi nào'),
  );

  const amountInput = argAmount ?? await ask('Cộng thêm bao nhiêu streak (số âm để trừ): ');
  const delta = Number(amountInput);
  if (!Number.isInteger(delta) || delta === 0) {
    console.error(`Giá trị không hợp lệ: "${amountInput}" — phải là số nguyên khác 0.`);
    return;
  }

  const newStreak = Math.max(0, user.streak + delta);
  console.log(`\nStreak: ${user.streak} → ${newStreak} (lastStudyDate → ${todayStudyDate().toISOString().slice(0, 10)})`);

  const confirm = argAmount
    ? 'y'
    : (await ask('Ghi vào DB? (y/N): ')).trim().toLowerCase();
  if (confirm !== 'y' && confirm !== 'yes') {
    console.log('Đã huỷ, không ghi gì.');
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { streak: newStreak, lastStudyDate: todayStudyDate() },
  });
  console.log(`✓ Đã cập nhật streak cho #${user.id} <${user.email}>.`);
}

run()
  .catch((e) => { console.error('ERR', e.message); process.exitCode = 1; })
  .finally(async () => { rl.close(); await prisma.$disconnect(); });
