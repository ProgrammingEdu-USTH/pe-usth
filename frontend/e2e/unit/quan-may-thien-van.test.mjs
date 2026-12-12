// Quán Mây đêm sao (TV-36): bản theo giao diện "Đài thiên văn" của hai trang TĨNH. Phép đo tương phản trên trang
// thật không chạy ở đây; ca này canh những thứ làm bản đêm hỏng im lặng: rule lọt cổng, biến gõ sai tên, bản tối
// của lofi rỉ vào, thứ tự nạp đổi, và cặp màu giấy/mực tụt dưới sàn.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { boChuThich, moiRule } from './_css-rule.mjs';

const doc = (path) => readFileSync(new URL(`../../public/${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const CONG = ':root[data-giao-dien="thien-van"]';
const DEM = doc('quan-may/quan-may-thien-van.css');
const GOC = boChuThich(doc('quan-may/quan-may.css'));

/** `--tên: giá trị` của một khối khai biến. */
const bien = (than) => new Map([...than.matchAll(/(--[\w-]+)\s*:\s*([^;}]+)/g)].map((m) => [m[1], m[2].trim()]));
const khoiDem = moiRule(DEM).find((r) => r.sels.join() === CONG);
const mau = bien(khoiDem.than);
const gocSang = bien(GOC.match(/\n:root \{\n([\s\S]*?)\n\}/)[1]);
const gocToi = bien(GOC.match(/\n:root\[data-theme="dark"\] \{\n([\s\S]*?)\n\}/)[1]);
/** Biến RIÊNG của bản đêm (quán dùng một --ink cho cả thẻ lẫn nền nên chữ trên trời phải có tên riêng). */
const MOI = ['--ink-nen', '--ink-nen-2', '--line-nen', '--link-nen', '--accent-nen'];

test('mọi rule của tệp đêm đều mở bằng cổng: không thuộc tính thì không rule nào khớp', () => {
  const rule = moiRule(DEM);
  assert.ok(rule.length >= 4, `bóc được ${rule.length} rule`);
  const trongCong = (s) => s === CONG || s.startsWith(`${CONG} `) || s === `${CONG}::before` || s === `${CONG}::after`;
  // mốc trong @keyframes (from/to) không phải selector; tên keyframes phải riêng của tệp này
  for (const r of rule) for (const s of r.sels) if (!/^(from|to|\d+%)$/.test(s) && !s.startsWith('@keyframes')) assert.ok(trongCong(s), `rule ngoài cổng: ${s}`);
  for (const [, ten] of boChuThich(DEM).matchAll(/@keyframes\s+([\w-]+)/g)) assert.match(ten, /^qm-/);
});

test('trời sau quán: 40 đến 60 sao CSS, hai lớp hoạt ảnh vô hạn, giảm chuyển động thì không có gì chạy', () => {
  const css = boChuThich(DEM);
  const sao = css.match(/radial-gradient\(circle at /g) ?? [];
  assert.ok(sao.length >= 40 && sao.length <= 60, `${sao.length} sao`);
  // chỉ compositor và không quá hai lớp (kế hoạch: tối đa 3, điện thoại 2)
  assert.equal((css.match(/\binfinite\b/g) ?? []).length, 2);
  const ngoai = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, '').replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  assert.doesNotMatch(ngoai, /\banimation(-name)?\s*:/);
});

test('biến ghi đè có trong :root gốc, phủ hết bản tối của lofi, biến mới đều có chỗ dùng', () => {
  assert.ok(gocSang.size > 30 && gocToi.size > 25, 'bóc được hai khối biến của quan-may.css');
  for (const ten of mau.keys()) assert.ok(gocSang.has(ten) || MOI.includes(ten), `biến lạ (gõ sai tên?): ${ten}`);
  // Một bảng cho cả sáng lẫn tối: biến nào bản tối đổi mà bản đêm không khai lại thì máy đặt tối ra màu pha.
  for (const ten of gocToi.keys()) assert.ok(mau.has(ten), `bản tối đổi ${ten} mà bản đêm không khai`);
  for (const ten of MOI) assert.ok(DEM.includes(`var(${ten})`), `${ten} khai mà không dùng`);
  assert.match(khoiDem.than, /color-scheme:\s*light/);
});

test('thẻ là giấy, chữ trên trời có mực riêng: cặp màu giữ sàn tương phản', () => {
  const sang = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ti = (a, b) => {
    const [x, y] = [a, b].map((t) => {
      const v = mau.get(t) ?? gocSang.get(t);
      assert.match(v, /^#[0-9a-f]{6}$/i, `${t} = ${v}`);
      return sang(v);
    }).sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const chu = [
    ['--ink', '--surface'], ['--ink-2', '--surface'], ['--ink-3', '--surface'], ['--ink-3', '--surface-2'],
    ['--accent-ink', '--accent-soft'], ['--brand-ink', '--brand'], ['--ok', '--ok-soft'], ['--bad', '--bad-soft'],
    ['--code-ink', '--code-bg'], ['--ink-nen', '--bg'], ['--ink-nen-2', '--bg'], ['--link-nen', '--bg'], ['--accent-nen', '--bg'],
  ];
  for (const [a, b] of chu) assert.ok(ti(a, b) >= 4.5, `${a} trên ${b}: ${ti(a, b).toFixed(2)}`);
  // Viền mực của thẻ và viền nút trên trời: sàn 3:1 của thứ không phải chữ.
  for (const [a, b] of [['--edge', '--surface'], ['--line-nen', '--bg']]) assert.ok(ti(a, b) >= 3, `${a} trên ${b}: ${ti(a, b).toFixed(2)}`);
});

/** Nạp bộ vẽ đẳng cự với (hoặc không với) thuộc tính của móc. */
function boVe(giaoDien) {
  const window = {};
  vm.runInContext(doc('quan-may/iso.js'), vm.createContext({ window, document: { documentElement: { dataset: giaoDien ? { giaoDien } : {} } } }));
  return window.QuanMayIso;
}
const canh = (iso) => [{ tidy: true, queue: 5, wifi: 'off', night: true, interest: 'football' }, { office: true, offer: true }, { interest: 'music' }]
  .map((o) => iso.shop(o, 'x')).join('\n');

test('bảng màu đêm cùng bộ khoá với bản ngày; áo của Linh và màu của người học giữ nguyên', () => {
  const { PAL, PAL_DEM } = boVe();
  assert.deepEqual(Object.keys(PAL_DEM).sort(), Object.keys(PAL).sort());
  for (const [ten, sac] of Object.entries(PAL_DEM)) {
    assert.equal(sac.length, 3, `${ten}: cần ba sắc độ`);
    const giu = ten === 'coral' || ten === 'teal';
    assert.equal(sac.join() === PAL[ten].join(), giu, giu ? `${ten} phải giữ nguyên` : `${ten} chưa có sắc đêm`);
  }
});

test('cảnh chỉ đổi MÀU theo móc: cùng hình, cùng chữ; không móc thì không sắc đêm nào', () => {
  const ngay = canh(boVe());
  const dem = canh(boVe('thien-van'));
  const hinh = (s) => s.replace(/#[0-9a-f]{6}\b/gi, '#');
  assert.equal(hinh(dem), hinh(ngay));
  assert.notEqual(dem, ngay);
  const { PAL, PAL_DEM } = boVe();
  assert.ok(ngay.includes(PAL.wall[1]) && !ngay.includes(PAL_DEM.wall[1]), 'không móc: tường ngày');
  assert.ok(dem.includes(PAL_DEM.wall[1]) && !dem.includes(PAL.wall[1]), 'có móc: tường đêm');
  // da và tóc cũng theo bảng
  assert.ok(!dem.includes('#f6d2b0') && !dem.includes('#3a2a22'), 'còn da/tóc bản ngày trong cảnh đêm');
});

test('hai trang đặt móc TRƯỚC mọi CSS và nạp tệp đêm SAU các tệp khai biến', () => {
  for (const trang of ['quan-may/index.html', 'lab-sql/ad01.html']) {
    const html = doc(trang);
    const o = (chuoi) => {
      const i = html.indexOf(chuoi);
      assert.ok(i >= 0 && html.indexOf(chuoi, i + 1) < 0, `${trang}: cần đúng một ${chuoi}`);
      return i;
    };
    const config = o('src="/pe-config.js"');
    const moc = o('src="/static/js/giao-dien-tinh.js"');
    const goc = o('href="/quan-may/quan-may.css"');
    const dem = o('href="/quan-may/quan-may-thien-van.css"');
    assert.ok(config < moc && moc < goc && goc < dem, `${trang}: thứ tự pe-config, móc, quan-may.css, tệp đêm`);
    assert.ok(moc < html.indexOf('rel="stylesheet" href="/'), `${trang}: móc phải trước CSS của trang`);
    const cuoi = [...html.matchAll(/rel="stylesheet" href="(\/[^"]+)"/g)].at(-1)[1];
    assert.equal(cuoi, '/quan-may/quan-may-thien-van.css', `${trang}: tệp đêm phải là CSS cuối`);
  }
});
