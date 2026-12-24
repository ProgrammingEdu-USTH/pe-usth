import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gioiHanXemLai } from '../../src/lib/studio-lesson.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FE = join(HERE, '..', '..');

const doc = (p) => readFileSync(p, 'utf8').replace(/\r/g, '');

const boChuThich = (s) =>
  s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((d) => !d.trimStart().startsWith('//'))
    .join('\n');

const CHROME = doc(join(FE, 'src', 'components', 'lesson-chrome', 'LessonChrome.tsx'));
const CSS = doc(join(FE, 'src', 'components', 'lesson-chrome', 'LessonChrome.module.css'));
const SHELL = doc(join(FE, 'src', 'components', 'python-studio', 'StudioLesson.tsx'));

test('LessonChrome dựng một <button> gọi onBack', () => {
  const ma = boChuThich(CHROME);
  assert.match(
    ma,
    /<button[\s\S]{0,400}?onClick=\{onBack\}/,
    'Không thấy nút nào gọi onBack. Năm người thử ngày 27/10 đều báo thiếu nút '
      + 'quay lại — đọc lý do ở đầu LessonChrome.tsx trước khi gỡ.',
  );
});

test('nút mang chữ "Quay lại" — không chỉ một mũi tên', () => {
  assert.match(boChuThich(CHROME), />Quay lại</);
});

test('onBack là prop tuỳ chọn — khung nào không có màn thì không truyền', () => {
  assert.match(CHROME, /onBack\?: \(\) => void;/);
});

test('nút chỉ dựng khi step > 1', () => {
  const ma = boChuThich(CHROME);
  assert.match(
    ma,
    /\{onBack && step > 1 &&/,
    'Ở màn đầu không có màn nào để lùi về. Một nút bấm vào không làm gì tệ hơn '
      + 'không có nút.',
  );
});

test('onBack dùng lại goTo, KHÔNG dùng history.back()', () => {
  const ma = boChuThich(SHELL);
  assert.match(
    ma,
    /onBack=\{\(\) => goTo\(d\.step - 1\)\}/,
    'Phải đi qua goTo: nó xoá kết quả chấm của màn cũ, đóng gợi ý và cuộn lên '
      + 'đầu. Thiếu một trong ba thì màn mới mở kèm băng "Chưa đúng" của màn cũ.',
  );
  assert.ok(
    !/history\.back\(\)/.test(ma),
    'Bài học là MỘT trang đổi d.step, nên history.back() sẽ rời hẳn bài học.',
  );
});

test('mọi khung không có nội dung bài đều tắt onBack', () => {
  const ma = boChuThich(SHELL);
  const tat = ma.match(/onSeek: undefined/g) ?? [];
  const tatBack = ma.match(/onBack: undefined/g) ?? [];
  assert.equal(
    tatBack.length,
    tat.length,
    `Có ${tat.length} khung tắt onSeek nhưng chỉ ${tatBack.length} khung tắt `
      + 'onBack. Hai thứ này đi cùng nhau: khung nào không có màn để nhảy tới '
      + 'thì cũng không có màn để lùi về.',
  );
  assert.ok(tat.length >= 4, 'Phải còn đủ bốn khung không-có-nội-dung.');
});

test('.backText ẩn bằng clip, không bằng display:none', () => {
  const khoi = /\.backText \{([^}]*)\}/.exec(CSS);
  assert.ok(khoi, 'Không còn quy tắc .backText nào — chữ nút đi đâu?');
  assert.ok(
    !/display:\s*none/.test(khoi[1]),
    'display:none bỏ phần tử khỏi cây hỗ trợ tiếp cận, nút mất tên. Dùng '
      + 'clip-path: inset(50%) như hiện tại.',
  );
  assert.match(khoi[1], /clip-path/);
});

function phamVi(css) {
  const sach = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = { '': '' };
  let i = 0;
  while (i < sach.length) {
    const m = sach.indexOf('@media', i);
    if (m < 0) { out[''] += sach.slice(i); break; }
    out[''] += sach.slice(i, m);
    const mo = sach.indexOf('{', m);
    let sau = 1, j = mo + 1;
    while (j < sach.length && sau > 0) { if (sach[j] === '{') sau++; else if (sach[j] === '}') sau--; j++; }
    const ten = sach.slice(m, mo).trim();
    out[ten] = (out[ten] || '') + sach.slice(mo + 1, j - 1);
    i = j;
  }
  return out;
}
function px(khoi, lop, thuoc) {
  const dau = khoi.indexOf(`.${lop} {`);
  if (dau < 0) return null;
  const than = khoi.slice(dau, khoi.indexOf('}', dau));
  const d = than.split(/[;{]/).map((x) => x.trim()).find((x) => x.startsWith(`${thuoc}:`));
  if (!d) return null;
  const so = /^(\d+(?:\.\d+)?)px$/.exec(d.slice(thuoc.length + 1).trim());
  return so ? Number(so[1]) : null;
}

test('ô trái GIỮ CHỖ cho nút "Quay lại" ở MỌI khổ màn — nhãn lưu không nhảy khi bài về', () => {
  const pv = phamVi(CSS);
  const gocNut = px(pv[''], 'backBtn', 'height');
  const gocO = px(pv[''], 'leftSlot', 'min-height');
  assert.ok(gocNut, 'Không đọc được height của .backBtn gốc — đổi cấu trúc thì sửa ca này.');
  for (const [ten, khoi] of Object.entries(pv)) {
    const nut = px(khoi, 'backBtn', 'height') ?? gocNut;
    const o = px(khoi, 'leftSlot', 'min-height') ?? gocO;
    assert.ok(
      o !== null && o >= nut,
      `${ten || 'gốc'}: .leftSlot min-height ${o ?? 'không khai'} < nút Quay lại ${nut}px — `
        + 'nút chỉ dựng khi nội dung đã về, nên ô nở ra đúng lúc bài hiện và nhãn lưu nhảy.',
    );
  }
});

test('rãnh thanh cuộn giữ ở trang bài học — và CHỈ ở đó', () => {
  const sach = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(
    sach,
    /:global\(html\):has\(\.chrome\)\s*\{\s*scrollbar-gutter:\s*stable;/,
    'Thiếu rãnh thanh cuộn: khung tải không có thanh cuộn, nội dung thì có ⇒ cả '
      + 'trang dời 15px sang trái mỗi lần mở bài (đo: cột 360 → 352).',
  );
  const tep = [];
  const di = (thuMuc) => {
    for (const e of readdirSync(thuMuc, { withFileTypes: true })) {
      const p = join(thuMuc, e.name);
      if (e.isDirectory()) di(p);
      else if (e.name.endsWith('.css')) tep.push(p);
    }
  };
  di(join(FE, 'src'));
  di(join(FE, 'public', 'static', 'css'));
  for (const p of tep) {
    const s = doc(p).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of s.matchAll(/scrollbar-gutter\s*:/g)) {
      const selector = s.slice(s.lastIndexOf('}', m.index) + 1, s.lastIndexOf('{', m.index));
      assert.ok(
        selector.includes(':has('),
        `${p.slice(FE.length + 1)}: scrollbar-gutter trên "${selector.trim()}" — không giới hạn `
          + 'bằng :has(...) thì nó chạm cả trang chủ.',
      );
    }
  }
});

function khoiCua(khoi, sel) {
  for (const m of khoi.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    if (m[1].split(',').map((s) => s.trim()).includes(sel)) return m[2];
  }
  return null;
}

test('đoạn thanh tiến độ KHÔNG overflow hidden/clip — nó cắt mất vùng chạm của ::after', () => {
  for (const [ten, khoi] of Object.entries(phamVi(CSS))) {
    for (const sel of ['.segment', 'button.segment']) {
      const than = khoiCua(khoi, sel);
      if (!than) continue;
      assert.doesNotMatch(
        than,
        /overflow(-[xy])?\s*:\s*(hidden|clip)/,
        `${ten || 'gốc'}: ${sel} có overflow hidden/clip — ::after nới vùng chạm bị cắt, `
          + 'vùng bấm thật về lại 6px (đo: 13×7px trên điện thoại).',
      );
    }
  }
});

test('vùng chạm DỌC của đoạn ≥ 24px (WCAG 2.5.8): cao rãnh + hai lần độ nới của ::after', () => {
  const goc = phamVi(CSS)[''];
  const cao = px(goc, 'segment', 'height');
  assert.ok(cao, 'Không đọc được height của .segment — đổi cấu trúc thì sửa ca này.');
  const sau = khoiCua(goc, 'button.segment::after');
  assert.ok(sau, 'Không còn button.segment::after — vùng chạm về lại đúng bằng rãnh 6px.');
  const inset = /inset\s*:\s*-(\d+(?:\.\d+)?)px\s+0\s*(;|$)/.exec(sau.trim());
  assert.ok(inset, `button.segment::after không nới DỌC bằng "inset: -Npx 0" (đang: ${sau.trim()}).`);
  const vung = cao + 2 * Number(inset[1]);
  assert.ok(vung >= 24, `vùng chạm dọc ${vung}px < 24px (rãnh ${cao}px + 2×${inset[1]}px).`);
});

test('thẻ fill tự bo theo góc của đoạn — thay cho overflow:hidden đã bỏ', () => {
  const than = khoiCua(phamVi(CSS)[''], '.segmentFill');
  assert.ok(than, 'Không thấy .segmentFill.');
  assert.match(
    than,
    /border-radius\s*:\s*inherit/,
    '.segmentFill không bo theo đoạn ⇒ hai đầu thanh và hai bên khe giữa các phần '
      + 'mất góc bo khi đoạn đã đầy (trước đây overflow:hidden cắt hộ).',
  );
});

test('bài đã hoàn thành: mọi màn bấm được — số đo PY02: 15 màn, đang ở 2, nháp tới 2', () => {
  assert.equal(gioiHanXemLai(15, 2, 2, true), 15);
});

test('bài CHƯA hoàn thành: giữ luật cũ — thanh tiến độ không phải đường tắt', () => {
  assert.equal(gioiHanXemLai(15, 2, 2, false), 2, 'mở màn chưa đi qua của bài chưa xong');
  assert.equal(gioiHanXemLai(15, 5, 9, false), 9, 'màn đã giải quyết phía trước phải mở');
  assert.equal(gioiHanXemLai(15, 3, 99, false), 15, 'không được vượt số màn');
  assert.equal(gioiHanXemLai(15, 7, 4, false), 7, 'màn đang đứng luôn bấm được');
});

test('StudioLesson dùng CÙNG một cờ `completed` cho cả vẽ lẫn bấm', () => {
  const s = boChuThich(SHELL);
  assert.match(s, /seekMax=\{gioiHanXemLai\(screens\.length, d\.step, reached, completed\)\}/,
    'seekMax không còn đi qua gioiHanXemLai(…, completed) — đoạn vẽ đầy mà không bấm được sẽ quay lại.');
  assert.match(s, /doneSteps=\{screens\.map\(\(x\) => completed \|\| Boolean\(d\.done\[x\.key\]\)\)\}/,
    'doneSteps đổi cách đọc `completed` — kiểm lại rằng vẽ và bấm vẫn khớp nhau.');
});

test('thanh dưới mang data-co-nut-phu khi có nút phụ, hoặc khi nhãn nút chính dài quá một dòng', () => {
  assert.ok(
    boChuThich(CHROME).includes("data-co-nut-phu={secondaryLabel || primaryLabel.length > 20 ? '1' : undefined}"),
    'bottomBarInner phải mang data-co-nut-phu trong cả hai trường hợp — CSS dựa vào nó để nhường chỗ cho nút chính',
  );
});

test('khổ điện thoại + có nút phụ: nhãn lưu bị CLIP (không display:none) trong @media 560px', () => {
  const css = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const sel = '.bottomBarInner[data-co-nut-phu] .saveLabel';
  const at = css.indexOf(sel);
  assert.ok(at >= 0, `không thấy luật ${sel}`);
  assert.equal(css.indexOf(sel, at + 1), -1, 'luật này phải khai ĐÚNG MỘT lần');
  const thanVan = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
  assert.match(thanVan, /clip-path:\s*inset\(50%\)/, 'nhãn lưu phải ẩn bằng clip');
  assert.match(thanVan, /position:\s*absolute/, 'nhãn lưu phải rời dòng chảy flex, nếu không vẫn chiếm 85px');
  assert.ok(!/display:\s*none/.test(thanVan), 'display:none bỏ nhãn role="status" khỏi cây hỗ trợ tiếp cận');
  const bat = css.lastIndexOf('@media (max-width: 560px)', at);
  assert.ok(bat >= 0, 'luật nằm ngoài mọi @media (max-width: 560px)');
  let sau = css.indexOf('{', bat) + 1, mo = 1;
  while (mo > 0 && sau < css.length) { const c = css[sau++]; if (c === '{') mo++; else if (c === '}') mo--; }
  assert.ok(at < sau, 'luật nằm sau khi khối @media (max-width: 560px) gần nhất đã đóng — tức ở tầng gốc');
});

test('nút chính: aria-busy đi từ prop primaryBusy, và chỉ đặt khi thật sự bận', () => {
  assert.ok(/primaryBusy\?: boolean/.test(CHROME), 'LessonChrome không khai prop primaryBusy');
  const nut = CHROME.slice(CHROME.indexOf('disabled={primaryDisabled}'), CHROME.indexOf('{primaryLabel}'));
  assert.match(nut, /aria-busy=\{primaryBusy \|\| undefined\}/, 'nút chính phải đặt aria-busy từ primaryBusy; `|| undefined` để KHÔNG ghi aria-busy="false" khi rảnh');
  assert.match(nut, /data-cta="primary"/, 'đổi cấu trúc thì sửa ca này: aria-busy phải nằm trên nút data-cta="primary"');
});

test('nút chính: cả ba chỗ chờ đều báo bận (chấm bài · chạy game · khung đang tải/ghi danh)', () => {
  const cta = doc(join(FE, 'src', 'components', 'python-studio', 'cta.ts'));
  for (const nhan of ["'Đang chấm…'", "'Đang chạy code…'"]) {
    const i = cta.indexOf(nhan);
    assert.ok(i > 0, `cta.ts không còn nhãn ${nhan}`);
    const doan = cta.slice(i, cta.indexOf('action:', i));
    assert.match(doan, /busy:/, `nhãn ${nhan} có mà Cta không mang busy — người dùng trình đọc màn hình chỉ nghe nút mờ`);
  }
  assert.match(SHELL, /primaryBusy=\{cta\.busy\}/, 'StudioLesson không chuyển cta.busy xuống LessonChrome');
  assert.match(SHELL, /primaryDisabled: true,\s*\n\s*primaryBusy: true/, 'khung "Đang tải…" phải báo bận');
  assert.match(SHELL, /primaryDisabled: busy,\s*\n\s*primaryBusy: busy/, 'khung ghi danh phải báo bận khi đang đăng ký');
});
