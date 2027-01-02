import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CSS = readFileSync(
  join(__dirname, '..', '..', 'public', 'static', 'css', 'studio-tokens.css'),
  'utf8',
);

const kenh = (c) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const sang = (hex) => {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * kenh(r) + 0.7152 * kenh(g) + 0.0722 * kenh(b);
};
const tiSo = (a, b) => {
  const [x, y] = [sang(a), sang(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

function khoi(selector) {
  const i = CSS.indexOf(selector + ' {') >= 0
    ? CSS.indexOf(selector + ' {')
    : CSS.indexOf(selector + '{');
  return i >= 0 ? CSS.slice(i, CSS.indexOf('\n}', i)) : null;
}

function khai(than, ten) {
  if (!than) return null;
  const hit = [...than.matchAll(new RegExp(`${ten}\\s*:\\s*([^;]+);`, 'g'))];
  return hit.length ? hit[hit.length - 1][1].trim() : null;
}

function token(selector, ten) {
  const than = selector === ':root'
    ? [khoi(':root'), khoi('body')].filter(Boolean).join('\n')
    : khoi(selector);
  assert.ok(than, `không tìm thấy khối ${selector} trong studio-tokens.css`);
  let v = khai(than, ten);
  const biDanh = v && v.match(/^var\((--[a-z0-9-]+)\)$/);
  if (biDanh) {
    v = selector === 'body.dark'
      ? khai(khoi('body.dark'), biDanh[1]) ?? khai(khoi(':root'), biDanh[1])
      : khai(khoi(':root'), biDanh[1]);
  }
  if (v === null) return null;
  assert.match(
    v,
    /^#[0-9a-fA-F]{6}$/,
    `${ten} ở ${selector} khai "${v}" — cổng không giải được thành mã màu. `
      + 'Bí danh chỉ được đi MỘT nấc (--st-* → --ds-*); hai nấc thì sửa bảng, '
      + 'đừng dạy cổng đoán tiếp.',
  );
  return v;
}

const CU_PHAP = [
  ['--st-syn-plain', 12.0],
  ['--st-syn-keyword', 8.0],
  ['--st-syn-string', 10.0],
  ['--st-syn-number', 7.0],
  ['--st-syn-comment', 5.5],
  ['--st-code-meta', 7.5],
];
const AA = 4.5;

for (const che of [':root', 'body.dark']) {
  test(`khối code ở ${che}: mọi màu cú pháp vượt AA và vượt sàn riêng`, () => {
    const nen = token(che, '--st-code-bg') ?? token(':root', '--st-code-bg');
    assert.ok(nen, `${che} không có --st-code-bg`);

    const duoi = [];
    for (const [ten, san] of CU_PHAP) {
      const mau = token(che, ten) ?? token(':root', ten);
      if (!mau) continue;
      const r = tiSo(mau, nen);
      if (r < AA) duoi.push(`${ten} ${mau} chỉ ${r.toFixed(2)}:1 — DƯỚI AA ${AA}`);
      else if (r < san) duoi.push(`${ten} ${mau} ${r.toFixed(2)}:1 < sàn ${san}`);
    }
    assert.deepEqual(duoi, [], duoi.join('\n'));
  });
}

test('bảng code là NÂU ẤM, không phải xanh lạnh — kênh đỏ ≥ kênh xanh dương', () => {
  for (const che of [':root', 'body.dark']) {
    const nen = (token(che, '--st-code-bg') ?? token(':root', '--st-code-bg')).replace('#', '');
    const r = parseInt(nen.slice(0, 2), 16);
    const b = parseInt(nen.slice(4, 6), 16);
    assert.ok(r >= b, `${che}: nền code #${nen} có B(${b}) > R(${r}) — đã quay về bảng lạnh`);
  }
});

const THEME = readFileSync(
  join(__dirname, '..', '..', 'public', 'static', 'css', 'edu-theme.css'),
  'utf8',
);

test('bóng thẻ: ngày phải ẤM, và cả hai chế độ phải BÁM SÁT (toả <= 24px)', () => {
  const hit = [...THEME.matchAll(/--edu-card-shadow:\s*([^;]+);/g)].map((m) => m[1].trim());
  assert.equal(hit.length, 2, 'phải có đúng 2 khai báo --edu-card-shadow (ngày + Ban đêm)');

  const [ngay, dem] = hit;
  const toa = (css) => Number(css.match(/\d+px\s+(\d+)px/)[1]);
  assert.ok(toa(ngay) <= 24, 'bóng ban ngày toả ' + toa(ngay) + 'px — đã quay về bóng toả rộng');
  assert.ok(toa(dem) <= 24, 'bóng Ban đêm toả ' + toa(dem) + 'px');

  const rgb = ngay.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  assert.ok(rgb, 'bóng ban ngày phải dùng rgba() để đọc được màu');
  const [r, , b] = [rgb[1], rgb[2], rgb[3]].map(Number);
  assert.ok(r >= b, 'bóng ban ngày R(' + r + ') < B(' + b + ') — đã quay về bóng xanh lạnh');
});

const liet = (d, ra = []) => {
  for (const m of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, m.name);
    if (m.isDirectory()) liet(p, ra);
    else if (m.name.endsWith('.css')) ra.push(p);
  }
  return ra;
};
const CSS_CAY = [
  ...liet(join(__dirname, '..', '..', 'src')),
  ...liet(join(__dirname, '..', '..', 'public', 'static', 'css')),
];

test('border/outline shorthand KHÔNG được chỉ có một var MÀU (trình duyệt DROP nó)', () => {
  const xau = [];
  for (const p of CSS_CAY) {
    const v = readFileSync(p, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const ten = p.split(/[\\/]/).pop();
    for (const raw of v.split(';')) {
      const t = raw.slice(Math.max(raw.lastIndexOf('{'), raw.lastIndexOf('}')) + 1).trim();
      if (t.startsWith('--')) continue;
      if (/^(border|outline)(-(top|right|bottom|left))?:\s*var\(--[a-z0-9-]+\)$/i.test(t)) {
        xau.push(`${ten}  ${t}`);
      }
    }
  }
  assert.deepEqual(
    xau,
    [],
    'shorthand chỉ có màu ⇒ border-style: none ⇒ KHÔNG VẼ GÌ. Ghi đủ width + style:\n  ' +
      xau.join('\n  '),
  );
});

test('đường kẻ của thẻ bài học phải TỐI HƠN nền thẻ (trắng-trên-trắng là vô hình)', () => {
  const hit = [...THEME.matchAll(/--edu-card-line:\s*([^;]+);/g)].map((m) => m[1].trim());
  assert.equal(hit.length, 2, 'phải có đúng 2 khai báo --edu-card-line (ngày + Ban đêm)');

  const L = (hex) => sang(hex);
  assert.ok(
    L(hit[0]) < L('#ffffff') - 0.1,
    'đường kẻ ban ngày ' + hit[0] + ' sáng gần bằng nền thẻ trắng — lại vô hình',
  );

  assert.ok(
    L(hit[1]) > L('#1d232d'),
    'đường kẻ Ban đêm ' + hit[1] + ' tối hơn nền thẻ #1d232d — không thấy được',
  );
});

test('ShellB .card phải vẽ viền bằng --edu-card-line, không bằng --edu-card-border', () => {
  const v = readFileSync(
    join(__dirname, '..', '..', 'src', 'components', 'lesson-chrome', 'ShellB.module.css'),
    'utf8',
  );
  const khoi = v.slice(v.indexOf('.card {'), v.indexOf('}', v.indexOf('.card {')));
  assert.match(
    khoi,
    /border:\s*1px\s+solid\s+var\(--edu-card-line\)/,
    '.card của vỏ bài học phải có width + style + --edu-card-line',
  );
});

const CHROME = readFileSync(
  join(__dirname, '..', '..', 'src', 'components', 'lesson-chrome', 'LessonChrome.module.css'),
  'utf8',
);

test('thanh sticky của vỏ bài học phải có cạnh (nền trùng màu với thẻ: 1,000:1)', () => {
  const khoi = (ten) => {
    const i = CHROME.indexOf(`.${ten} {`);
    assert.ok(i >= 0, `không còn quy tắc .${ten} — đổi tên thì sửa ca này`);
    return CHROME.slice(i, CHROME.indexOf('}', i));
  };

  for (const [ten, canh, re] of [
    ['topBar', 'border-bottom', /border-bottom:\s*1px\s+solid\s+var\(--edu-card-line\)/],
    ['bottomBar', 'border-top', /border-top:\s*1px\s+solid\s+var\(--edu-card-line\)/],
  ]) {
    const k = khoi(ten);
    assert.match(
      k,
      /background:\s*var\(--edu-panel-bg-solid\)/,
      `.${ten} đổi nền rồi — đo lại tương phản với thẻ trước khi sửa ca này`,
    );
    assert.ok(
      re.test(k) || /box-shadow:\s*[^;]*\S/.test(k),
      `.${ten} trùng màu với thẻ (1,000:1) mà không có ${canh} lẫn box-shadow — ` +
        'nội dung cuộn vào nó sẽ biến mất không dấu vết',
    );
  }
});

test('viền thẻ trang công khai phải dùng chung --edu-card-line (trắng-trên-trắng là 1,000:1)', () => {
  const hit = [...THEME.matchAll(/--edu-panel-border:\s*([^;]+);/g)].map((m) => m[1].trim());
  assert.equal(hit.length, 2, 'phải có đúng 2 khai báo --edu-panel-border (ngày + Ban đêm)');
  for (const [i, v] of hit.entries()) {
    assert.equal(
      v,
      'var(--edu-card-line)',
      `--edu-panel-border #${i + 1} là ${v} — phải là var(--edu-card-line). `
        + 'Một màu riêng ở đây sẽ trôi khỏi đường kẻ của thẻ bài học, và bản cũ '
        + 'rgba(255,255,255,.9) đo được ĐÚNG 1,000:1 trên thẻ trắng.',
    );
  }
});

test('bóng mặt nổi: ngày phải ẤM (R >= B), không phải xanh lạnh', () => {
  const hit = [...THEME.matchAll(/--edu-panel-shadow:\s*([^;]+);/g)].map((m) => m[1].trim());
  assert.equal(hit.length, 2, 'phải có đúng 2 khai báo --edu-panel-shadow');
  const rgb = hit[0].match(/rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
  assert.ok(rgb, 'bóng ban ngày phải dùng rgba() để đọc được màu: ' + hit[0]);
  const [r, , b] = rgb.slice(1).map(Number);
  assert.ok(r >= b, `bóng mặt nổi ban ngày R(${r}) < B(${b}) — đã quay về bóng xanh lạnh`);
});

const TRAN_LECH_KENH_NEN = 24;

test('nền trang phải TRUNG TÍNH, không mang quầng xanh–đỏ của bảng cũ', () => {
  const hit = [...THEME.matchAll(/--edu-bg-image:\s*([^;]+);/g)].map((m) => m[1].trim());
  assert.equal(hit.length, 2, 'phải có đúng 2 khai báo --edu-bg-image (ngày + Ban đêm)');
  for (const [i, v] of hit.entries()) {
    const che = i === 0 ? 'ngày' : 'Ban đêm';
    const mau = [
      ...[...v.matchAll(/#([0-9a-f]{6})/gi)].map((m) => [0, 2, 4].map((k) => parseInt(m[1].slice(k, k + 2), 16))),
      ...[...v.matchAll(/rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)].map((m) => m.slice(1, 4).map(Number)),
    ];
    assert.ok(mau.length >= 2, `--edu-bg-image ${che} không đọc được màu nào: ${v.slice(0, 60)}`);
    for (const [r, , b] of mau) {
      assert.ok(
        Math.abs(r - b) <= TRAN_LECH_KENH_NEN,
        `nền ${che} có màu rgb(${r}, _, ${b}) lệch kênh ${Math.abs(r - b)} `
          + `> ${TRAN_LECH_KENH_NEN} — đó là quầng brand, không phải giấy lofi.`,
      );
    }
  }
});

test('không còn quầng sáng bám chuột vẽ trên <html>', () => {
  assert.ok(
    !/html\.edu-fx\s*::?(before|after)/.test(THEME),
    'html.edu-fx::before/::after đã quay lại — hai quầng brand bám con trỏ '
      + 'là nửa còn lại của mesh xanh–đỏ, xem chú thích trong edu-theme.css.',
  );
  assert.ok(!existsSync(join(__dirname, '..', '..', 'public', 'static', 'js', 'edu-fx.js')));
});

const DA_SANG_LOFI = [
  ['src/components/goc-hoc/scene.css',
    readFileSync(join(__dirname, '..', '..', 'src', 'components', 'goc-hoc', 'scene.css'), 'utf8')],
  ...[
    'src/app/ide/ide.module.css',
    'src/components/code-visualizer/CodeVisualizer.module.css',
    'src/components/lesson-chrome/LessonChrome.module.css',
    'src/components/lesson-chrome/ShellB.module.css',
    'src/components/lesson-chrome/LessonBrief.module.css',
    'src/components/lesson-chrome/TryItButton.module.css',
    'src/components/lesson-chrome/exercises/exercises.module.css',
    'src/components/python-studio/studio-chrome.module.css',
    'src/components/python-studio/review-quiz.module.css',
  ].map((p) => [p, readFileSync(join(__dirname, '..', '..', ...p.split('/')), 'utf8')]),
];

test('bề mặt đã sang lofi: lớp tương tác không còn token brand xanh–đỏ', () => {
  const CAM = ['--edu-g-brand', '--edu-brand-glow', '--edu-accent-grad', '--edu-accent'];
  for (const [ten, noiDung] of DA_SANG_LOFI) {
  const sach = noiDung.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const t of CAM) {
    const n = sach.split(`var(${t})`).length - 1;
    assert.equal(
      n, 0,
      `${ten} còn ${n} chỗ dùng var(${t}) — đó là bảng xanh–đỏ của bố `
        + 'cục TRƯỚC việc thiết kế. Bảng lofi có token đúng vai: --ds-action (nền '
        + 'nút chính), --ds-violet (vị trí/lựa chọn), --ds-mark-ochre (nhấn ấm).',
    );
  }
  }
});

const THEME_SACH = THEME.replace(/\/\*[\s\S]*?\*\//g, "");
const NGAY = THEME_SACH.slice(0, THEME_SACH.indexOf('body.dark {'));
const docToken = (ten) => {
  const i = NGAY.indexOf(ten + ':');
  assert.ok(i >= 0, `khối NGÀY của edu-theme.css không khai ${ten}`);
  const sau = NGAY.slice(i + ten.length + 1, i + ten.length + 40);
  const m = /^\s*(#[0-9a-fA-F]{6})\s*;/.exec(sau);
  assert.ok(m, `${ten} ở khối NGÀY khai "${sau.split(';')[0].trim()}" — không phải mã màu`);
  return m[1];
};

const DEM = THEME_SACH.slice(THEME_SACH.indexOf('body.dark {'));
const docThemeToken = (che, ten) => {
  const than = che === ':root' ? NGAY : DEM;
  const i = than.indexOf(ten + ':');
  assert.ok(i >= 0, `khối ${che} của edu-theme.css không khai ${ten}`);
  const sau = than.slice(i + ten.length + 1, i + ten.length + 40);
  const m = /^\s*(#[0-9a-fA-F]{6})\s*;/.exec(sau);
  assert.ok(m, `${ten} ở ${che} khai "${sau.split(';')[0].trim()}" — không phải mã màu`);
  return m[1];
};
const SAN_THANG_NGAY = [
  ['--edu-t3', 5.4, 4.7],
  ['--edu-t4', 5.6, 4.85],
  ['--edu-t5', 4.9, 4.5],
  ['--edu-t6', 6.6, 5.7],
];

test('thang chữ BAN NGÀY: cả sáu bậc ẤM (kênh đỏ >= kênh xanh dương)', () => {
  const lanh = [];
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const hex = docToken(`--edu-t${n}`).replace('#', '');
    const [r, , b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    if (r < b) lanh.push(`--edu-t${n} #${hex} có đỏ ${r} < xanh dương ${b}`);
  }
  assert.deepEqual(
    lanh, [],
    `${lanh.join('\n')}\nThang chữ ban ngày phải cùng một họ: đợt port trước dừng `
      + 'ở t2 và để t3–t6 xanh lạnh, nên một màn vẽ tiêu đề nâu ngay cạnh chữ phụ '
      + 'xanh. Giá trị mới nằm trên đường ấm t1→t2 (delta +32,+27,+22 mỗi bậc).',
  );
});

test('thang chữ BAN NGÀY: t3–t6 vượt sàn CŨ trên cả thẻ trắng và giấy kem', () => {
  const the = docToken('--edu-panel-bg-solid');
  const giay = docToken('--edu-bg-solid');
  const duoi = [];
  for (const [ten, sanThe, sanGiay] of SAN_THANG_NGAY) {
    const mau = docToken(ten);
    const a = tiSo(mau, the);
    const g = tiSo(mau, giay);
    if (a < AA) duoi.push(`${ten} ${mau} trên thẻ ${the} chỉ ${a.toFixed(2)}:1 — DƯỚI AA ${AA}`);
    else if (a < sanThe) duoi.push(`${ten} ${mau} trên thẻ ${a.toFixed(2)}:1 < sàn ${sanThe}`);
    if (g < AA) duoi.push(`${ten} ${mau} trên giấy ${giay} chỉ ${g.toFixed(2)}:1 — DƯỚI AA ${AA}`);
    else if (g < sanGiay) duoi.push(`${ten} ${mau} trên giấy ${g.toFixed(2)}:1 < sàn ${sanGiay}`);
  }
  assert.deepEqual(duoi, [], duoi.join('\n'));
});

const SAN_CHIP = [
  [':root', '--edu-panel-bg-solid', 1.35],
  ['body.dark', '--edu-panel-bg-solid', 1.4],
];

test('chip `code nội tuyến` phải CÓ NỀN tách khỏi thẻ, và nền đó ẤM', () => {
  const loi = [];
  const CSS_CHIP = readFileSync(
    join(__dirname, '..', '..', 'src', 'lib', 'inline-code.module.css'), 'utf8');
  assert.match(
    CSS_CHIP.replace(/\/\*[\s\S]*?\*\//g, ''), /background:\s*var\(--edu-code-inline-bg\)/,
    '.inlineCode phải vẽ nền bằng --edu-code-inline-bg. Đổi tên lớp hay đổi file thì '
      + 'SỬA CA NÀY — im lặng xanh ở đây là cổng rỗng.');
  for (const [che, tenThe, san] of SAN_CHIP) {
    const nen = docThemeToken(che, '--edu-code-inline-bg');
    const the = docThemeToken(che, tenThe);
    const chu = docThemeToken(che, '--edu-t1');
    const r = tiSo(nen, the);
    if (r < san) loi.push(`${che}: nền chip ${nen} chỉ ${r.toFixed(3)}:1 so với thẻ ${the} < sàn ${san}`);
    const hex = nen.replace('#', '');
    const [kr, , kb] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
    if (kr < kb) loi.push(`${che}: nền chip ${nen} có đỏ ${kr} < xanh dương ${kb} — bảng lofi là ẤM`);
    const rc = tiSo(chu, nen);
    if (rc < AA) loi.push(`${che}: chữ ${chu} trên nền chip chỉ ${rc.toFixed(2)}:1 — DƯỚI AA ${AA}`);
  }
  assert.deepEqual(loi, [], loi.join(' | '));
});

const tron = (rgba, nen) => {
  const s = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/.exec(rgba);
  assert.ok(s, `không đọc được màu "${rgba}"`);
  const a = s[4] === undefined ? 1 : Number(s[4]);
  const h = nen.replace("#", "");
  const bg = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return "#" + [1, 2, 3]
    .map((i) => Math.round(Number(s[i]) * a + bg[i - 1] * (1 - a)))
    .map((v) => v.toString(16).padStart(2, "0")).join("");
};

const BRAND = [
  /rgba?\(\s*37\s*,\s*99\s*,\s*235/,
  /rgba?\(\s*79\s*,\s*141\s*,\s*255/,
  /rgba?\(\s*229\s*,\s*51\s*,\s*75/,
  /var\(--edu-accent/,
  /var\(--edu-red/,
];

const SAN_THANH_CUON = [[":root", 4.3], ["body.dark", 3.6]];

const docTokenCascade = (che, ten) => (
  che === ":root" || DEM.includes(ten + ":")
    ? docThemeToken(che, ten) : docThemeToken(":root", ten));

test('thanh cuộn và vệt bôi chọn không còn mang bảng brand xanh–đỏ', () => {
  const loi = [];
  const sach = THEME.replace(/\/\*[\s\S]*?\*\//g, "");

  const cuon = /html\s*\{[^}]*scrollbar-color:([^;}]+)/.exec(sach);
  assert.ok(cuon, "edu-theme.css không còn khai `html { scrollbar-color: … }`. "
    + "Đổi selector thì SỬA CA NÀY — im lặng xanh ở đây là cổng rỗng.");
  if (!/var\(--edu-scrollbar-thumb\)/.test(cuon[1]))
    loi.push(`scrollbar-color khai "${cuon[1].trim()}" — phải là var(--edu-scrollbar-thumb)`);

  const thumb = /::-webkit-scrollbar-thumb\s*\{([^}]*)\}/.exec(sach);
  assert.ok(thumb, "không còn ::-webkit-scrollbar-thumb — SỬA CA NÀY");
  const nenThumb = /background:([^;}]+)/.exec(thumb[1]);
  assert.ok(nenThumb, "::-webkit-scrollbar-thumb không khai background");
  if (!/var\(--edu-scrollbar-thumb\)/.test(nenThumb[1]))
    loi.push(`thumb khai "${nenThumb[1].trim()}" — phải là var(--edu-scrollbar-thumb). `
      + "Bản cũ là một GRADIENT xanh → đỏ, nên luật này cấm cả gradient.");

  for (const [che, san] of SAN_THANH_CUON) {
    const mau = docTokenCascade(che, "--edu-scrollbar-thumb");
    const nen = docThemeToken(che, "--edu-bg-solid");
    const r = tiSo(mau, nen);
    if (r < san)
      loi.push(`${che}: thumb ${mau} chỉ ${r.toFixed(2)}:1 so với nền trang ${nen} < sàn ${san}`);
    const hx = mau.replace("#", "");
    const [kr, , kb] = [0, 2, 4].map((i) => parseInt(hx.slice(i, i + 2), 16));
    if (kr < kb) loi.push(`${che}: thumb ${mau} có đỏ ${kr} < xanh dương ${kb} — bảng lofi là ẤM`);
  }

  const SEL = [
    [":root", /(?<!dark )::selection\s*\{([^}]*)\}/],
    ["body.dark", /body\.dark\s+::selection\s*\{([^}]*)\}/],
  ];
  for (const [che, re] of SEL) {
    const k = re.exec(sach);
    assert.ok(k, `không còn quy tắc ::selection cho ${che} — SỬA CA NÀY`);
    const bg = /background:([^;}]+)/.exec(k[1]);
    assert.ok(bg, `::selection (${che}) không khai background`);
    const v = bg[1].trim();
    for (const b of BRAND)
      if (b.test(v)) loi.push(`::selection (${che}) mang brand: "${v}"`);
    const chu = docThemeToken(che, "--edu-t1");
    const nen = docThemeToken(che, "--edu-bg-solid");
    const r = tiSo(chu, tron(v, nen));
    if (r < AA)
      loi.push(`::selection (${che}): chữ ${chu} trên vệt chỉ ${r.toFixed(2)}:1 — DƯỚI AA ${AA}`);
  }

  assert.deepEqual(loi, [], loi.join(" | "));
});

test('số dòng khối code: dùng token CHỮ (không phải token đường kẻ) và ≥ 4,5:1 trên nền code, cả hai chế độ', () => {
  const css = readFileSync(join(__dirname, '..', '..', 'src', 'components', 'lesson-chrome', 'exercises', 'exercises.module.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const m = /\.lineNum\s*\{([^}]*)\}/.exec(css);
  assert.ok(m, 'không tìm thấy .lineNum');
  const mau = /color\s*:\s*var\((--[\w-]+)\)/.exec(m[1]);
  assert.ok(mau, '.lineNum phải tô chữ bằng một token (var(--…))');
  assert.ok(!/gutter|line\b/.test(mau[1]), `.lineNum tô chữ bằng ${mau[1]} — đó là token ĐƯỜNG KẺ, 1,36:1 khi dùng làm chữ`);
  for (const che of [':root', 'body.dark']) {
    const chu = token(che, mau[1]) ?? token(':root', mau[1]);
    const nen = token(che, '--st-code-bg') ?? token(':root', '--st-code-bg');
    assert.ok(tiSo(chu, nen) >= 4.5, `${che}: số dòng ${chu} trên nền code ${nen} chỉ ${tiSo(chu, nen).toFixed(2)}:1`);
  }
});
