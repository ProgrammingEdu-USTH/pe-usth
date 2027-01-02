import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const O_GO = [
  {
    lop: 'oGo',
    sel: '.oGo',
    css: 'src/components/ho-so/ho-so.module.css',
    tsx: 'src/components/ho-so/HoiNhanhView.tsx',
    vi: 'ô gõ câu trả lời ngắn của khảo sát (/khao-sat)',
  },
  {
    lop: 'oGo',
    sel: '.oGo',
    css: 'src/components/bat-loi-ai/bat-loi-ai.module.css',
    tsx: 'src/components/bat-loi-ai/OVao.tsx',
    vi: 'ô gõ đầu vào của Bắt lỗi AI',
  },
  {
    lop: 'oDan',
    sel: '.oDan',
    css: 'src/components/bat-loi-ai/bat-loi-ai.module.css',
    tsx: 'src/components/bat-loi-ai/TongHopView.tsx',
    vi: 'ô dán mã phiếu của người tổ chức buổi thử',
  },
  {
    lop: 'codeBody',
    sel: 'textarea.codeBody',
    css: 'src/components/lesson-chrome/exercises/exercises.module.css',
    tsx: 'src/components/lesson-chrome/exercises/SandboxEditor.tsx',
    vi: 'ô bài tập được chấm — 143 bài có, đã xác nhận 13px trên production',
  },
  {
    lop: 'codeSoan',
    sel: 'textarea.codeSoan',
    css: 'src/components/du-an/du-an.module.css',
    tsx: 'src/components/du-an/DuAnLamView.tsx',
    vi: 'ô soạn file Python của mini project (/du-an/<id>)',
  },
  {
    lop: 'oSo',
    sel: '.oSo',
    css: 'src/components/du-an/du-an-nho.module.css',
    tsx: 'src/components/du-an/DuAnNhoView.tsx',
    vi: 'ô gõ đầu vào ở bước "Tìm chỗ hỏng" của dự án nhỏ',
  },
  {
    lop: 'khungViet',
    sel: '.khungViet',
    css: 'src/components/du-an/nam-buoc.module.css',
    tsx: 'src/components/du-an/nam-buoc-chung.tsx',
    vi: 'ô tự viết của dự án làm cùng AI',
  },
  {
    lop: 'codeArea',
    sel: '.codeArea',
    css: 'src/components/code-input/code-input.module.css',
    tsx: 'src/components/code-input/CodeField.tsx',
    vi: 'ô soạn mã của /ide trên màn cảm ứng, thay cho Monaco',
  },
  {
    lop: 'goInput',
    sel: '.goInput',
    css: 'src/app/ide/ide.module.css',
    tsx: 'src/app/ide/IdeClient.tsx',
    vi: 'ô gõ cho input() ở /ide',
  },
  {
    lop: 'oTraLoi',
    sel: '.oTraLoi',
    css: 'src/components/thu-hong/thu-hong.module.css',
    tsx: 'src/components/thu-hong/BaoCao.tsx',
    vi: 'ô trả lời câu hỏi của "Thử cho hỏng" ở /ide',
  },
  {
    lop: 'practiceInput',
    sel: '.practiceInput',
    css: 'src/components/python-studio/studio-chrome.module.css',
    tsx: 'src/components/python-studio/screens/PracticeScreen.tsx',
    vi: 'ô chạy thử ở màn luyện tập',
  },
  {
    lop: 'fallbackInput',
    sel: '.fallbackInput',
    css: 'src/app/ide/ide.module.css',
    tsx: 'src/app/ide/IdeClient.tsx',
    vi: 'ô dự phòng của /ide khi trình soạn thật không nạp được',
  },
  {
    lop: 'tracePredictInput',
    sel: '.tracePredictInput',
    css: 'src/components/python-studio/studio-chrome.module.css',
    tsx: 'src/components/python-studio/screens/ReadScreen.tsx',
    vi: 'ô gõ dự đoán ở màn đọc — đã 16px từ trước, giữ nó trong danh sách để '
      + 'ngày ai hạ nó xuống thì có chỗ bắt',
  },
  {
    lop: 'recapInput',
    sel: '.recapInput',
    css: 'src/components/lesson-chrome/exercises/exercises.module.css',
    tsx: 'src/components/lesson-chrome/exercises/Recap.tsx',
    vi: 'ô hồi tưởng ở màn tổng kết của MỌI bài — đã 16px, nay là lớp CSS thay vì nội tuyến',
  },
  {
    lop: 'oNhap',
    sel: '.oNhap',
    css: 'src/components/auth/auth.module.css',
    tsx: 'src/components/auth/truong-nhap.tsx',
    vi: 'ô của trang đăng nhập / đăng ký / quên mật khẩu — giao diện nhánh test viết 13px, ở đây giữ sàn 16px',
  },
  {
    lop: 'oTen',
    sel: '.oTen',
    css: 'src/components/man-chao/man-chao.module.css',
    tsx: 'src/components/man-chao/ManChao.tsx',
    vi: 'ô tên trong ba dòng code của màn chào — ô gõ ĐẦU TIÊN mà người mới chạm trên điện thoại',
  },
];

const NGOAI_TAM = ['explanationInput', 'codeInput'];

const boChuThich = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ');
const doc = (p) => readFileSync(join(GOC, p), 'utf8');

function coChu(van, sel) {
  const ma = boChuThich(van);
  const ra = { thuong: null, mobile: null };
  for (const m of ma.matchAll(/@media([^{]*)\{([\s\S]*?)\n\}/g)) {
    const dk = m[1];
    if (!/max-width/.test(dk)) continue;
    const fs = timFontSize(m[2], sel);
    if (fs !== null) ra.mobile = fs;
  }
  const ngoai = ma.replace(/@media[^{]*\{[\s\S]*?\n\}/g, ' ');
  ra.thuong = timFontSize(ngoai, sel);
  return ra;
}

function timFontSize(van, sel) {
  for (const m of van.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    const s = m[1].split(/[\n;]/).pop().trim();
    if (!s.split(',').some((x) => x.trim() === sel)) continue;
    const fs = /font-size\s*:\s*([\d.]+)px/.exec(m[2]);
    if (fs) return parseFloat(fs[1]);
  }
  return null;
}

test('ô gõ: phép đọc tìm được mọi tệp đã khai (tự kiểm)', () => {
  assert.ok(O_GO.length >= 4, `danh sách chỉ có ${O_GO.length} mục`);
  for (const o of O_GO) {
    assert.ok(doc(o.css).length > 500, `${o.css} quá ngắn — đọc trượt?`);
    assert.ok(doc(o.tsx).length > 500, `${o.tsx} quá ngắn — đọc trượt?`);
  }
});

test('ô gõ: mỗi lớp đã khai THẬT SỰ được gắn lên một <textarea>', () => {
  for (const o of O_GO) {
    const tsx = doc(o.tsx);
    const i = tsx.indexOf(o.lop);
    assert.ok(i > 0, `${o.tsx} không còn nhắc \`${o.lop}\` — mục này đã lỗi thời`);
    const truoc = tsx.slice(Math.max(0, i - 600), i);
    const the = [...truoc.matchAll(/<(textarea|input|select|pre|div|span)\b/g)].pop();
    assert.ok(the, `không tìm được thẻ mở cho \`${o.lop}\` trong ${o.tsx}`);
    assert.ok(
      ['textarea', 'input', 'select'].includes(the[1]),
      `\`${o.lop}\` nay gắn lên <${the[1]}> chứ không một form control — sàn 16px chỉ `
      + 'có nghĩa khi iOS phóng được, tức chỉ cho input/textarea/select. Sửa danh sách.',
    );
  }
});

test('ô gõ: mỗi ô có SÀN ≥ 16px ở khổ điện thoại', () => {
  for (const o of O_GO) {
    const c = coChu(doc(o.css), o.sel);
    const dat = (c.mobile !== null && c.mobile >= 16)
      || (c.mobile === null && c.thuong !== null && c.thuong >= 16);
    assert.ok(
      dat,
      `\`${o.sel}\` (${o.vi}): thường ${c.thuong}px, mobile ${c.mobile}px. iOS Safari `
      + 'TỰ PHÓNG viewport khi focus một control dưới 16px và không phóng lại ra. '
      + 'Thêm `@media (max-width: 1023.98px) { ' + o.sel + ' { font-size: 16px } }`, '
      + 'KHÔNG chữa bằng `maximum-scale=1` (vi phạm WCAG 1.4.4).',
    );
  }
});

test('ô gõ: viewport KHÔNG được chặn phóng — đó là lý do sàn 16px tồn tại', () => {
  const layout = doc('src/app/layout.tsx');
  assert.ok(
    !/maximum-scale|user-scalable/.test(layout),
    'layout gốc khai `maximum-scale`/`user-scalable` — nó chặn phóng của iOS NHƯNG '
    + 'cũng chặn người học phóng chữ (WCAG 1.4.4). Dùng sàn 16px thay vì chặn.',
  );
});

test('ô gõ: hai ô dưới 16px còn lại được KHAI, kèm lý do', () => {
  const cong = doc('../scripts/check-tai-nguyen-chet.mjs');
  const i = cong.indexOf("'component/PythonStudio.tsx'");
  assert.ok(i > 0, 'không còn lời khai cho PythonStudio trong GIU_DU_CHET');
  const khai = cong.slice(i, cong.indexOf('\n  }', i) + 4);
  assert.match(khai, /16px/, 'lời khai chưa nói ra việc "ô gõ dưới 16px" phải sửa khi hồi sinh');
  for (const lop of NGOAI_TAM) {
    assert.ok(khai.includes(lop), `lời khai thiếu \`${lop}\``);
  }
  const css = doc('src/components/python-studio/studio.module.css');
  for (const lop of NGOAI_TAM) {
    const c = coChu(css, `.${lop}`);
    const px = c.mobile ?? c.thuong;
    assert.ok(
      px !== null && px < 16,
      `\`.${lop}\` nay là ${px}px — đã đạt sàn, nên gỡ nó khỏi lời khai GIU_DU_CHET.`,
    );
  }
});

function theMoCua(tsx, lop) {
  const ra = [];
  for (const kh of tsx.matchAll(new RegExp(String.raw`\b[A-Za-z_$][\w$]*\.${lop}\b`, 'g'))) {
    const i = kh.index;
    const dau = tsx.lastIndexOf('<', i);
    let sau = i, sau_ngoac = 0;
    for (; sau < tsx.length; sau++) {
      const c = tsx[sau];
      if (c === '{') sau_ngoac++;
      else if (c === '}') sau_ngoac--;
      else if (c === '>' && sau_ngoac === 0 && tsx[sau - 1] !== '=') break;
    }
    ra.push(tsx.slice(dau, sau + 1));
  }
  return ra;
}

const KIEU_KHONG_GO = new Set(['radio', 'checkbox', 'range', 'file', 'hidden', 'submit', 'button', 'reset', 'image', 'color']);

function lietTsx(d, ra = []) {
  for (const m of readdirSync(join(GOC, d))) {
    const rel = `${d}/${m}`;
    if (statSync(join(GOC, rel)).isDirectory()) lietTsx(rel, ra);
    else if (rel.endsWith('.tsx')) ra.push(rel);
  }
  return ra;
}

function cacDieuKhien(tsx) {
  const ra = [];
  for (const kh of tsx.matchAll(/<(textarea|select|input)\b/g)) {
    let i = kh.index + kh[0].length, ngoac = 0;
    for (; i < tsx.length; i++) {
      const c = tsx[i];
      if (c === '{') ngoac++;
      else if (c === '}') ngoac--;
      else if (c === '>' && ngoac === 0 && tsx[i - 1] !== '=') break;
    }
    const the = tsx.slice(kh.index, i + 1);
    const ty = /\btype=(?:"([\w-]+)"|\{?'([\w-]+)'\}?)/.exec(the);
    const kieu = ty ? (ty[1] ?? ty[2]) : null;
    if (kh[1] === 'input' && kieu && KIEU_KHONG_GO.has(kieu)) continue;
    ra.push({ loai: kh[1], kieu, the });
  }
  return ra;
}

const boCtDong = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');

const DA_PHU = {
  'src/components/ho-so/HoiNhanhView.tsx': 1,
  'src/components/bat-loi-ai/OVao.tsx': 1,
  'src/components/bat-loi-ai/TongHopView.tsx': 2,
  'src/app/ide/IdeClient.tsx': 3,
  'src/components/thu-hong/BaoCao.tsx': 1,
  'src/components/auth/truong-nhap.tsx': 1,
  'src/components/du-an/DuAnLamView.tsx': 1,
  'src/components/du-an/DuAnNhoView.tsx': 1,
  'src/components/du-an/nam-buoc-chung.tsx': 2,
  'src/components/code-input/CodeField.tsx': 1,
  'src/components/lo-trinh/CuaBanView.tsx': 4,
  'src/components/lesson-chrome/exercises/Recap.tsx': 1,
  'src/components/lesson-chrome/exercises/SandboxEditor.tsx': 1,
  'src/components/man-chao/ManChao.tsx': 1,
  'src/components/python-studio/screens/PracticeScreen.tsx': 1,
  'src/components/python-studio/screens/ReadScreen.tsx': 2,
  'src/components/python-studio/screens/StepTrace.tsx': 1,
};

const NGOAI_TAM_GO = {
  'src/components/Chatbot.tsx': [1, 'chỉ được dựng ở `lesson/java` và `lesson/htmlcss` — hai trang minigame di sản ngoài phạm vi (quyết định 13/10), khoá python_advanced không có chatbot.'],
  'src/components/lesson-chrome/exercises/SelfExplain.tsx': [1, 'màn `selfExplain` do mini-game của pe-v4 dựng — 0/179 bài pe-da có màn đó; đã có `fontSize` nội tuyến 13 nên ngày bật lại phải sửa cùng lúc.'],
  'src/components/lesson-chrome/exercises/TraceTable.tsx': [1, 'màn `traceTable` của mini-game pe-v4 — 0/179 bài pe-da; ô nhập 48px chỉ dùng trong bảng vết viết tay (`step_3.trace`, 0/179).'],
  'src/components/python-studio/PythonStudio.tsx': [2, 'component CHẾT-MÀ-GIỮ (xem `GIU_DU_CHET` ở check-tai-nguyen-chet và `NGOAI_TAM` của o-go-16px): hai ô `.explanationInput`/`.codeInput` dưới 16px đã khai ở việc (4).'],
};

test('ô gõ: MỌI tệp TSX có ô gõ được đều đã khai (DA_PHU hoặc NGOAI_TAM_GO), đúng số ô', () => {
  const thay = {};
  for (const p of lietTsx('src')) {
    const ds = cacDieuKhien(boCtDong(readFileSync(join(GOC, p), 'utf8')));
    if (ds.length) thay[p] = ds.length;
  }
  assert.ok(Object.keys(thay).length >= 8, `phép quét chỉ thấy ${Object.keys(thay).length} tệp có ô gõ — đọc trượt?`);
  const khai = { ...DA_PHU, ...Object.fromEntries(Object.entries(NGOAI_TAM_GO).map(([k, v]) => [k, v[0]])) };
  for (const [p, n] of Object.entries(thay)) {
    assert.ok(p in khai, `${p} có ${n} ô gõ mà chưa khai — iOS phóng trang khi focus ô < 16px. `
      + 'Thêm vào DA_PHU (kèm sàn 16px) hoặc NGOAI_TAM_GO (kèm lý do không có đường tới).');
    assert.equal(n, khai[p], `${p} nay có ${n} ô gõ, đã khai ${khai[p]} — ô mới phải được xem sàn 16px.`);
  }
  for (const p of Object.keys(khai)) {
    assert.ok(p in thay, `${p} đã khai nhưng không còn ô gõ nào — mục khai đã lỗi thời, gỡ đi.`);
  }
  for (const [p, [, vi]] of Object.entries(NGOAI_TAM_GO)) {
    assert.ok(vi.length >= 60, `${p}: lý do quá ngắn — danh sách ngoại lệ không kèm lý do là danh sách không ai dám dọn.`);
  }
  for (const p of Object.keys(DA_PHU)) assert.ok(!(p in NGOAI_TAM_GO), `${p} nằm trong CẢ HAI danh sách`);
});

test('ô gõ đã canh: fontSize NỘI TUYẾN (nếu có) phải ≥ 16 — Recap.tsx ghi 16 chứ không 14', () => {
  for (const p of Object.keys(DA_PHU)) {
    for (const d of cacDieuKhien(boCtDong(readFileSync(join(GOC, p), 'utf8')))) {
      const m = /\bfontSize\s*:\s*([\d.]+)/.exec(d.the);
      if (m) assert.ok(parseFloat(m[1]) >= 16, `${p}: <${d.loai}> ghi fontSize ${m[1]} nội tuyến — dưới 16 thì iOS phóng trang.`);
    }
  }
});

test('/ide: `.select` có sàn 16px ở khổ điện thoại (select cũng làm iOS phóng trang)', () => {
  const c = coChu(doc('src/app/ide/ide.module.css'), '.select');
  assert.ok(c.mobile !== null && c.mobile >= 16, `.select ở /ide: mobile ${c.mobile}px, thường ${c.thuong}px — thiếu sàn 16px trong @media`);
});

test('ô gõ: thẻ KHÔNG ghi fontSize nội tuyến (nó thắng sàn 16px trong CSS)', () => {
  for (const o of O_GO) {
    const tsx = doc(o.tsx).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
    const cac = theMoCua(tsx, o.lop);
    assert.ok(cac.length >= 1 && cac.every((x) => x.length > 20), `không bóc được thẻ mở của \`${o.lop}\` trong ${o.tsx}`);
    for (const the of cac) {
      assert.ok(
        !/\bfontSize\b/.test(the),
        `\`${o.lop}\` ghi fontSize NỘI TUYẾN trong ${o.tsx} — style nội tuyến thắng quy tắc CSS không `
        + '`!important`, nên sàn 16px ở @media vô hiệu và iOS vẫn phóng trang khi focus ô này.',
      );
    }
  }
});

test('ô soạn mã: chiều cao tối thiểu nằm ở CSS (không nội tuyến) và co theo màn ở khổ điện thoại', () => {
  const tsx = doc('src/components/lesson-chrome/exercises/SandboxEditor.tsx').replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
  for (const the of theMoCua(tsx, 'codeBody')) {
    assert.ok(!/\bminHeight\b/.test(the), 'ô soạn mã ghi minHeight NỘI TUYẾN — nó thắng CSS nên khổ điện thoại không thu ô lại được; nút "Chạy thử" bị thanh dưới che.');
  }
  const css = doc('src/components/lesson-chrome/exercises/exercises.module.css').replace(/\/\*[\s\S]*?\*\//g, ' ');
  assert.match(css, /(?:^|\})\s*textarea\.codeBody\s*\{\s*min-height\s*:\s*248px\s*;?\s*\}/m, 'desktop phải giữ min-height: 248px ở textarea.codeBody');
  const m = /@media\s*\(max-width:\s*1023\.98px\)\s*\{\s*textarea\.codeBody\s*\{\s*min-height\s*:\s*clamp\(\s*(\d+)px\s*,\s*(\d+(?:\.\d+)?)svh\s*,\s*(\d+)px\s*\)/.exec(css);
  assert.ok(m, 'khổ điện thoại phải có min-height: clamp(Npx, Xsvh, Mpx) ở textarea.codeBody');
  const [sanPx, svh, tranPx] = [Number(m[1]), Number(m[2]), Number(m[3])];
  assert.ok(sanPx >= 120, `sàn ${sanPx}px quá thấp — ô soạn mã dưới ~4 dòng không còn dùng được`);
  assert.ok(svh <= 25, `${svh}svh quá cao — ở 844px ô vẫn cao ${Math.round(8.44 * svh)}px và nút Chạy thử lại bị thanh dưới che`);
  assert.ok(tranPx <= 248, 'trần của clamp không được vượt 248px (mức desktop)');
});
