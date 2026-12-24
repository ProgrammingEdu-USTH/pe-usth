#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const GOC = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const doc = (p) => readFileSync(p, 'utf8');

const GOI = JSON.parse(doc(join(GOC, 'scripts', 'pe-da', 'out', 'lessons.json')));
const BAI = GOI.lessons ?? GOI;
const LIB = doc(join(GOC, 'frontend', 'src', 'lib', 'studio-lesson.ts'));

const so = (ten) => {
  const m = LIB.match(new RegExp(`${ten}\\s*=\\s*(\\d+)`));
  if (!m) throw new Error(`không đọc được ${ten} từ studio-lesson.ts`);
  return Number(m[1]);
};
const MAX_DONG = so('DOAN_OUTPUT_MAX_DONG');
const MAX_KY_TU = so('DOAN_OUTPUT_MAX_KY_TU');
const mRe = LIB.match(/THU_VIEN_VE_HINH\s*=\s*\/(.+?)\/([gimsuy]*)/);
if (!mRe) throw new Error('không đọc được THU_VIEN_VE_HINH từ studio-lesson.ts');
const VE_HINH = new RegExp(mRe[1], mRe[2]);

const gon = (s) => s.replace(/\s+/g, '');

const NHOM = [
  {
    ma: 'vet',
    doi: true,
    hop: (b) => Boolean(b.trace),
    vi: 'CÓ BẢNG TỪNG BƯỚC. Hỏi hai câu dự đoán trên một khối là ma sát không mua gì.',
  },
  {
    ma: 've-hinh-co-figure',
    doi: true,
    hop: (b, man) => VE_HINH.test(b.code) && man.some((z) => z.type === 'figure'),
    vi:
      'GỌI THƯ VIỆN VẼ HÌNH. `expected` của chúng chỉ là mấy con số in kèm, hỏi ở đó ' +
      'là hỏi về phần PHỤ của đoạn code. Nhưng màn NÀY có khối `figure`, và ' +
      '`doanDuocHinh` dựng cổng dự đoán HÌNH ở đó — nên người học VẪN bị hỏi trước khi ' +
      'thấy kết quả. Đây là lý do con số "có lời đòi" đếm cả nhóm này.',
  },
  {
    ma: 've-hinh-khong-figure',
    doi: false,
    hop: (b) => VE_HINH.test(b.code),
    vi:
      'GỌI THƯ VIỆN VẼ HÌNH nhưng màn KHÔNG có khối `figure` — bài dựng Figure mà không ' +
      'xuất ảnh. Không có hình để hỏi, và `expected` chỉ là con số in kèm. Im lặng đúng.',
  },
  {
    ma: 'qua-dong',
    doi: false,
    hop: (b) =>
      (b.expected ?? '').trim().split('\n').filter((d) => d.trim()).length > MAX_DONG,
    vi:
      `QUÁ ${MAX_DONG} DÒNG. ĐÃ ĐO và ghi lại: trần DÒNG là một PROXY, và nó mis-fire — ` +
      '`khopDapAn` bỏ hết khoảng trắng nên thứ người học thật sự gõ là chuỗi gõ liền. ' +
      'Khối đang có cổng: trung vị 9 ký tự, max 34. Nhóm này: trung vị 20, max 40 — ' +
      'TẤT CẢ nằm trong trần ký tự hiện hành, ngắn nhất là "1\\n2\\n3" tức 3 ký tự. ' +
      'Bỏ trần dòng (giữ nguyên trần ký tự) sẽ cho 303 khối / 133 bài thay vì 262/127. ' +
      'KHÔNG tự làm: AGENTS.md ghi trần này CHỈ ĐƯỢC HẠ, và +41 cổng là thêm ma sát ' +
      'cho người học — quyết định đó của chủ dự án, không của vòng lặp.',
  },
  {
    ma: 'qua-ky-tu',
    doi: false,
    hop: (b) => (b.expected ?? '').trim().length > MAX_KY_TU,
    vi:
      `QUÁ ${MAX_KY_TU} KÝ TỰ. Từ đây "đoán output" thành "chép lại một đoạn": người ` +
      'đoán ĐÚNG vẫn hay nhận "chưa khớp" chỉ vì gõ thiếu một dấu.',
  },
  {
    ma: 'lo-dap-an',
    doi: false,
    hop: (b) => gon(b.code).includes(gon((b.expected ?? '').trim())),
    vi:
      'ĐÁP ÁN NẰM NGUYÊN VĂN TRONG CODE (`print("Xin chào")`). Cổng ở đây chỉ bắt chép ' +
      'lại một chuỗi đang nhìn — im lặng đúng. Cùng luật `gen_traces.py` đã phải đặt.',
  },
  {
    ma: 'co-cong',
    doi: true,
    hop: (b) => {
      const exp = (b.expected ?? '').trim();
      return (
        !b.trace &&
        !VE_HINH.test(b.code) &&
        exp.length > 0 &&
        exp.length <= MAX_KY_TU &&
        exp.split('\n').filter((d) => d.trim()).length <= MAX_DONG &&
        !gon(b.code).includes(gon(exp))
      );
    },
    vi: 'CÓ CỔNG DỰ ĐOÁN OUTPUT.',
  },
];

const dem = Object.fromEntries(NHOM.map((n) => [n.ma, 0]));
let tong = 0;
const roiRa = [];
for (const x of BAI) {
  const s = x.content_json ?? x;
  for (const man of s.step_1?.read ?? []) {
    for (const b of man) {
      if (b.type !== 'code') continue;
      tong += 1;
      const n = NHOM.find((z) => z.hop(b, man));
      if (!n) {
        roiRa.push(x.lesson_code);
        continue;
      }
      dem[n.ma] += 1;
    }
  }
}

const coDoi = NHOM.filter((n) => n.doi).reduce((a, n) => a + dem[n.ma], 0);
const imLang = tong - coDoi;

const RG = doc(join(GOC, 'frontend', 'e2e', 'unit', 'read-guess.test.mjs'));
const mTong = RG.match(/assert\.equal\(CODE\.length,\s*(\d+)/);

const SAN_CO_DOI = 380;

const loi = [];
if (coDoi < SAN_CO_DOI) {
  loi.push(
    `ĐỘ PHỦ TỤT: ${coDoi}/${tong} khối có lời đòi, dưới sàn ${SAN_CO_DOI}. Khối đã trôi ` +
      'từ nhóm CÓ lời đòi sang nhóm im lặng — phép phân nhóm một mình không thấy được.',
  );
}
if (roiRa.length) {
  loi.push(
    `${roiRa.length} khối KHÔNG thuộc nhóm nào đã khai (${[...new Set(roiRa)].slice(0, 5).join(', ')}` +
      `…) — thêm một nhóm vào NHOM kèm lý do, đừng để nó im lặng.`,
  );
}
for (const n of NHOM) {
  if (dem[n.ma] === 0) {
    loi.push(
      `NHÓM RỖNG: "${n.ma}" không còn khối nào — bỏ nó khỏi NHOM, hoặc nội dung đã đổi ` +
        `theo cách chưa ai để ý. Khai cũ để lâu thành chỗ giấu rác.`,
    );
  }
}
if (Object.values(dem).reduce((a, b) => a + b, 0) + roiRa.length !== tong) {
  loi.push('TỔNG LỆCH: các nhóm không cộng lại bằng số khối — phép phân nhóm hỏng.');
}
if (!mTong) {
  loi.push(
    'read-guess.test.mjs không còn khoá tổng số khối (`assert.equal(CODE.length, …)`) — ' +
      'mất mối nối giữa cổng này và hàm thật.',
  );
} else if (Number(mTong[1]) !== tong) {
  loi.push(
    `LỆCH VỚI read-guess.test.mjs: nó khoá ${mTong[1]} khối, cổng này đếm ${tong}. ` +
      'Một trong hai đang nhìn bản dựng cũ.',
  );
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ tong, coDoi, imLang, dem, loi }, null, 2));
} else {
  const pc = ((100 * coDoi) / tong).toFixed(1);
  console.log(`Lời đòi: ${coDoi}/${tong} khối code màn đọc có một lời đòi (${pc}%)`);
  for (const n of NHOM) {
    console.log(`   ${n.doi ? '✓' : '·'} ${n.ma.padEnd(15)} ${String(dem[n.ma]).padStart(4)}  ${n.vi.slice(0, 64)}…`);
  }
  console.log(`\nIM LẶNG: ${imLang} khối, cả ${imLang} đều có lý do đã khai ở trên.`);
  for (const m of loi) console.error(`LỖI: ${m}`);
  console.log(loi.length ? `\n${loi.length} lỗi` : '\n0 lỗi');
}
process.exit(loi.length ? 1 : 0);
