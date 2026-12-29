#!/usr/bin/env node
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GOC = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const FE = join(GOC, 'frontend');

const GIU_DU_CHET = {
  'js/lesson_content.js':
    'Trang bài SQL cũ đã xoá ngày 25/11/2026 nên không trang nào nạp tệp này, nhưng ' +
    'scripts/seed-lesson-questions.js ĐỌC nó (cùng lesson_content_tc/nc.js) để dựng câu hỏi ' +
    'khi nạp DB. Xoá là script nạp hỏng; xoá nội dung khoá cũ khỏi DB là quyết định riêng.',
  'component/PythonStudio.tsx':
    'Bài "List & Mutability" dựng tay — lối duy nhất tới nó là ' +
    '/lesson/python?demo=list, và vòng 08/11/2026 đã cho đường đó trả 404. ' +
    'ĐO TRÊN PRODUCTION TRƯỚC KHI GỠ: trang tới trạng thái cuối sau 39,3 s cold ' +
    'start rồi hiện "Đăng ký khóa học miễn phí để lưu tiến độ" với nút bước tiếp ' +
    '`disabled` và một liên kết thoát tới /courses/python (404) — tức nó KHÔNG ' +
    'dùng được, không phải "đang sống". Ba thứ phải sửa nếu hồi sinh, không chỉ ' +
    'bật lại route: (1) load() gọi /api/user + /api/enrolled ngay khi mount, ' +
    'không có cổng hasStoredSession, nên mỗi lượt bot quét sinh một tài khoản ' +
    'khách; (2) cả demo bị chặn sau !enrolled với khoá `python`, khoá không có ' +
    'mục nào trong curricula.json; (3) liên kết thoát trỏ vào một 404; (4) hai ô ' +
    'gõ của nó — `.explanationInput` 13px và `.codeInput` 11px trong ' +
    'studio.module.css — dưới sàn 16px, nên Safari iOS sẽ TỰ PHÓNG trang khi ' +
    'focus chúng và không phóng lại ra (đo 08/11/2026: viewport của dự án không ' +
    'có maximum-scale nên không gì chặn). Ba ô gõ CÒN SỐNG đã có sàn ấy; hai ô ' +
    'này cố ý không sửa vì sửa CSS của một component không ai tới là việc không ' +
    'có người dùng — `o-go-16px.test.mjs` canh dòng khai này theo CẢ HAI chiều. ' +
    'GIỮ mã ' +
    'lại vì quyết định "xoá 69 KB hay hồi sinh demo" là của chủ dự án, không của ' +
    'vòng lặp — cùng lý lẽ đang giữ scripts/pe-v4/**. GIỚI HẠN của cổng này: nó ' +
    'so component bằng \b<Tên>\b nên những component CHỈ PythonStudio import ' +
    'vẫn trông như còn sống; studio-ui.tsx thì sống thật (StudioLesson dùng nó).',
  'js/dashboard.js':
    'e2e/unit/forum-xss.test.mjs ĐỌC file này từ đĩa để chứng minh escHtml ' +
    'trung hoà payload XSS (test `forum-xss`, 1 ca). Xoá file là bộ test đỏ. ' +
    'NÓI THẲNG giới hạn: forum không có trang nào nạp dashboard.js, nên ca đó ' +
    'đang canh một đường KHÔNG AI ĐI QUA — nó chống hồi quy cho ngày forum ' +
    'quay lại, không chứng minh hôm nay có ai được bảo vệ.',
};

const boChuThich = (v) =>
  v.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*(\/\/|\*)\s.*$/gm, '');

function liet(thuMuc, duoi) {
  const ra = [];
  const di = (d) => {
    let muc;
    try {
      muc = readdirSync(d);
    } catch {
      return;
    }
    for (const m of muc) {
      const p = join(d, m);
      if (statSync(p).isDirectory()) di(p);
      else if (duoi.some((e) => m.endsWith(e))) ra.push(p);
    }
  };
  di(thuMuc);
  return ra;
}

const doc = (p) => readFileSync(p, 'utf8');
const duongUrl = (p, goc) => relative(goc, p).split(sep).join('/');

function khaDat(tepTinh, tenCuaTep, vanNguon, tienTo) {
  const dat = new Set(
    tepTinh.filter((p) => vanNguon.includes(`${tienTo}${tenCuaTep.get(p)}`)),
  );
  const doi = [...dat];
  while (doi.length) {
    const v = boChuThich(doc(doi.pop()));
    for (const p of tepTinh) {
      if (!dat.has(p) && v.includes(tenCuaTep.get(p))) {
        dat.add(p);
        doi.push(p);
      }
    }
  }
  return dat;
}

const loi = [];
const chet = [];

const nguon = liet(join(FE, 'src'), ['.ts', '.tsx']).filter(
  (p) => !p.includes('.test.'),
);
const vanNguon = nguon.map((p) => boChuThich(doc(p))).join('\n');

const loiNapCuaTrangTinh = liet(join(FE, 'public'), ['.html'])
  .filter((p) => !/[\\/](monaco|pyodide|static)[\\/]/.test(p))
  .flatMap((p) => [...doc(p).replace(/<!--[\s\S]*?-->/g, '').matchAll(/\b(?:src|href)="(\/static\/[^"?#]+)/g)])
  .map((m) => m[1])
  .join('\n');

for (const [thuMuc, nhan] of [
  ['js', 'js'],
  ['css', 'css'],
]) {
  const goc = join(FE, 'public', 'static', thuMuc);
  const tep = liet(goc, [`.${nhan === 'js' ? 'js' : 'css'}`]);
  const ten = new Map(tep.map((p) => [p, duongUrl(p, goc)]));
  const dat = khaDat(tep, ten, `${vanNguon}\n${loiNapCuaTrangTinh}`, `/static/${thuMuc}/`);
  for (const p of tep) {
    if (!dat.has(p)) chet.push([`${thuMuc}/${ten.get(p)}`, statSync(p).size]);
  }
}

const comp = liet(join(FE, 'src', 'components'), ['.tsx']).filter(
  (p) => !p.includes('.test.'),
);
for (const p of comp) {
  const ten = p.split(sep).pop().replace(/\.tsx$/, '');
  const khac = nguon.filter((q) => q !== p).map((q) => boChuThich(doc(q))).join('\n');
  if (!new RegExp(`\\b${ten}\\b`).test(khac)) {
    chet.push([`component/${ten}.tsx`, statSync(p).size]);
  }
}

const cssMod = liet(join(FE, "src"), [".module.css"]);
for (const p of cssMod) {
  const ten = p.split(sep).pop();
  const ai = nguon.some((q) => doc(q).includes(ten));
  if (!ai) chet.push([`css-module/${ten}`, statSync(p).size]);
}

const tenChet = new Set(chet.map(([t]) => t));
const chuaKhai = chet.filter(([t]) => !(t in GIU_DU_CHET));
for (const [t, kb] of chuaKhai) {
  loi.push(
    `KHÔNG AI TỚI ĐƯỢC: ${t} (${kb} byte) — xoá nó, hoặc nối nó vào một trang, ` +
      `hoặc khai vào GIU_DU_CHET kèm lý do.`,
  );
}
for (const t of Object.keys(GIU_DU_CHET)) {
  if (!tenChet.has(t)) {
    loi.push(
      `NGOẠI LỆ ĐÃ LỖI THỜI: ${t} nay ĐÃ có đường tới — bỏ nó khỏi GIU_DU_CHET.`,
    );
  }
}

const tongByte = chuaKhai.reduce((a, [, b]) => a + b, 0);
if (process.argv.includes('--json')) {
  console.log(
    JSON.stringify({ chet, chuaKhai, giuDuChet: GIU_DU_CHET, loi }, null, 2),
  );
} else {
  console.log(
    `Tài nguyên chết: ${chet.length} mục · ${Object.keys(GIU_DU_CHET).length} ` +
      `khai giữ · ${chuaKhai.length} chưa khai (${(tongByte / 1024).toFixed(0)} KB)`,
  );
  for (const [t, kb] of chuaKhai) console.log(`   ${t}  ${kb} B`);
  for (const m of loi) console.error(`LỖI: ${m}`);
  console.log(loi.length ? `\n${loi.length} lỗi` : '\n0 lỗi');
}
process.exit(loi.length ? 1 : 0);
