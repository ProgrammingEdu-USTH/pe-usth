require('dotenv/config');
const path = require('path');
const { PrismaClient } = require('../src/generated/prisma');
const { PrismaNeon } = require('@prisma/adapter-neon');

const APPLY = process.argv.includes('--apply');

const NGUON = [
  'lesson_content.js',
  'lesson_content_tc.js',
  'lesson_content_nc.js',
];

function quyDoiCau(q) {
  if (!q || typeof q.question !== 'string' || !Array.isArray(q.options)) return null;

  if (q.correct !== undefined) return q;

  const idx = q.options.findIndex((o) => o && typeof o === 'object' && o.correct === true);
  if (idx < 0) return null;

  return {
    question: q.question,
    options: q.options.map((o) =>
      o && typeof o === 'object' ? String(o.text ?? o.label ?? '') : String(o),
    ),
    correct: idx,
    explanation: q.options[idx]?.explanation ?? q.explanation ?? undefined,
  };
}

function docNguon() {
  const theoKhoa = new Map();

  for (const ten of NGUON) {
    global.window = global.window || {};
    require(path.join(__dirname, '..', 'frontend', 'public', 'static', 'js', ten));
  }

  const root = global.window.LESSON_CONTENT || {};
  for (const courseId of Object.keys(root)) {
    const lessons = root[courseId]?.lessons || {};
    const map = new Map();

    for (const key of Object.keys(lessons)) {
      const bai = lessons[key];
      const mcq = bai?.step_2?.mcq;
      if (!Array.isArray(mcq)) continue;

      const cau = mcq.map(quyDoiCau).filter(Boolean);
      if (!cau.length) continue;

      const sortOrder = Number(bai.index);
      if (!Number.isFinite(sortOrder)) continue;
      map.set(sortOrder, cau);
    }
    if (map.size) theoKhoa.set(courseId, map);
  }
  return theoKhoa;
}

(async () => {
  const prisma = new PrismaClient({
    adapter: new PrismaNeon({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 30000,
    }),
  });

  try {
    const nguon = docNguon();
    console.log(APPLY ? '=== GHI THẬT (--apply) ===' : '=== CHẠY THỬ — không ghi gì ===');
    console.log();

    let tongGhi = 0;
    let tongCau = 0;
    let tongBoQua = 0;
    let tongKhongKhop = 0;

    for (const [courseId, map] of nguon) {
      const dbLessons = await prisma.lesson.findMany({
        where: { courseId },
        select: { id: true, sortOrder: true, title: true, contentJson: true },
        orderBy: { sortOrder: 'asc' },
      });
      const theoSort = new Map(dbLessons.map((l) => [l.sortOrder, l]));

      let ghi = 0;
      let cau = 0;
      let boQua = 0;
      let khongKhop = 0;

      for (const [sortOrder, mcq] of map) {
        const bai = theoSort.get(sortOrder);
        if (!bai) {
          khongKhop++;
          continue;
        }
        if (bai.contentJson) {
          boQua++;
          continue;
        }

        if (APPLY) {
          await prisma.lesson.update({
            where: { id: bai.id },
            data: { contentJson: { step_2: { mcq } } },
          });
        }
        ghi++;
        cau += mcq.length;
      }

      console.log(
        '  ' + courseId.padEnd(16) +
        String(ghi).padStart(3) + ' bài sẽ ghi | ' +
        String(cau).padStart(3) + ' câu | ' +
        'bỏ qua (đã có nội dung): ' + boQua +
        (khongKhop ? ' | KHÔNG khớp bài trong DB: ' + khongKhop : ''),
      );

      tongGhi += ghi;
      tongCau += cau;
      tongBoQua += boQua;
      tongKhongKhop += khongKhop;
    }

    console.log();
    console.log('  TỔNG: ' + tongGhi + ' bài, ' + tongCau + ' câu hỏi' +
      (tongBoQua ? ' | bỏ qua ' + tongBoQua : '') +
      (tongKhongKhop ? ' | không khớp ' + tongKhongKhop : ''));

    console.log();
    console.log('  Sau khi ghi, quiz sẽ chạy được cho: ' +
      [...nguon.keys()].join(', '));
    console.log('  Bốn khoá python/java/cpp/htmlcss KHÔNG có nguồn câu hỏi ' +
      'trong repo — vẫn chưa ôn được.');

    if (!APPLY) {
      console.log();
      console.log('  Chưa ghi gì. Chạy lại với --apply để thực hiện.');
    }
  } finally {
    await prisma.$disconnect();
  }
})();
