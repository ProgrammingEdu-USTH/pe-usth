import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';

const __dirname = dirname(fileURLToPath(import.meta.url));
const goc = (...p) => join(__dirname, '..', '..', ...p);

const EDITOR = readFileSync(
  goc('src', 'components', 'lesson-chrome', 'exercises', 'SandboxEditor.tsx'),
  'utf8',
);
const THEME = readFileSync(goc('public', 'static', 'css', 'edu-theme.css'), 'utf8');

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

const mauChu = (n) => {
  const m = THEME.match(new RegExp(`--edu-t${n}:\\s*(#[0-9a-f]{6})`, 'i'));
  assert.ok(m, `không đọc được --edu-t${n} từ edu-theme.css`);
  return m[1];
};

const MOC_NHAN = "<span style={{ color: 'var(--edu-t1)' }}>{t.label}</span>";
const MOC_VI_SAO = '{t.detail && t.status !==';

function hang(moc) {
  const i = EDITOR.indexOf(moc);
  assert.ok(i >= 0, `không tìm thấy ${moc} trong SandboxEditor.tsx — đổi cấu trúc thì sửa ca này`);
  const cua = EDITOR.slice(i, i + 400);
  const co = cua.match(/fontSize:\s*(\d+)/);
  const mau = cua.match(/color:\s*'var\(--edu-(t\d)\)'/);
  assert.ok(co && mau, `${moc}: không đọc được fontSize/color`);
  return { co: Number(co[1]), bac: Number(mau[1].slice(1)) };
}

test('câu VÌ SAO không được NHỎ HƠN nhãn chỉ-gọi-tên của cùng ca', () => {
  const li = EDITOR.slice(EDITOR.indexOf('{tests.map('));
  const coLi = li.match(/fontSize:\s*(\d+)/);
  assert.ok(coLi, 'không đọc được fontSize của <li> hàng ca — đổi cấu trúc thì sửa ca này');
  assert.ok(
    EDITOR.includes(MOC_NHAN),
    'không còn <span> nhãn dùng --edu-t1 — đổi cấu trúc thì sửa ca này',
  );

  const nhanCo = Number(coLi[1]);
  const vi = hang(MOC_VI_SAO);
  assert.ok(
    vi.co >= nhanCo,
    `câu VÌ SAO ${vi.co}px nhỏ hơn nhãn ${nhanCo}px — phần mang thông tin ` +
      '(Van der Kleij d = 0,49) đang bị trình bày nhỏ hơn phần chỉ đặt tên (d = 0,05)',
  );
});

test('câu VÌ SAO không được NHẠT HƠN nhãn quá một bậc trong thang --edu-t*', () => {
  const vi = hang(MOC_VI_SAO);
  assert.ok(
    vi.bac <= 2,
    `câu VÌ SAO dùng --edu-t${vi.bac}, tức tụt ${vi.bac - 1} bậc so với nhãn ` +
      '(--edu-t1). t3 trở đi là thang của NHÃN và ghi chú, không phải của nội dung.',
  );
});

test('màu của câu VÌ SAO vượt AA trên nền thẻ, và được đo từ chính edu-theme.css', () => {
  const vi = hang(MOC_VI_SAO);
  const ts = tiSo(mauChu(vi.bac), '#ffffff');
  assert.ok(
    ts >= 4.5,
    `--edu-t${vi.bac} chỉ ${ts.toFixed(2)}:1 trên nền thẻ trắng — dưới AA 4,5:1`,
  );
  assert.ok(ts >= 8, `--edu-t${vi.bac} ${ts.toFixed(2)}:1 tụt dưới sàn 8:1 của hàng này`);
});
