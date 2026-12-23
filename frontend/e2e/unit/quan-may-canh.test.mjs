// Máy quay của Quán Mây (canh.js). Thu cả quán vào điện thoại thì nhãn mang manh mối ("−120k", "✕ offline") chỉ còn cao 5,7px, nên mỗi câu thoại
// khung hình dời tới chỗ đang nói. Ca này tính lại phép chiếu của từng cảnh quay để hỏi: nhãn có nằm trọn trong khung và đọc được không.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const text = (path) => readFileSync(new URL(`../../public/${path}`, import.meta.url), 'utf8');
const HTML = text('quan-may/index.html');
const SOURCES = [...HTML.matchAll(/<script src="\/quan-may\/([\w-]+\.js)"><\/script>/g)].map((m) => [m[1], text(`quan-may/${m[1]}`)]);

function stub() {
  const own = { children: [], style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} } };
  const self = new Proxy(function () {}, {
    get: (_, k) => (k in own ? own[k] : k === 'querySelectorAll' ? () => [] : k === Symbol.toPrimitive ? () => '' : self),
    set: (_, k, v) => ((own[k] = v), true), apply: () => self,
  });
  return self;
}
function load() {
  const window = { addEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: true }) };
  const context = {
    window, matchMedia: window.matchMedia, location: { hash: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { querySelector: stub, createElement: stub, createTextNode: stub, documentElement: stub(), addEventListener() {} },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  };
  vm.createContext(context);
  for (const [filename, source] of SOURCES) vm.runInContext(source, context, { filename });
  return window;
}
const { QuanMay: QM, QuanMayIso: ISO } = load();

/** Quay một câu thoại trong khung rộng × cao, trả về các nhãn với chỗ đứng và cỡ chữ THẬT trên màn. */
function quay(id, beat, rong, cao) {
  const o = QM.eps[id] ? QM.eps[id].scene() : QM.cases[id].scene, ve = ISO.shop(o, 'x');
  const viewBox = ve.match(/viewBox="([^"]+)"/)[1], [vx, vy] = viewBox.split(' ').map(Number);
  const svg = { style: {}, getAttribute: () => viewBox, classList: { contains: (c) => c === 'phong' && Boolean(o.office) } };
  const khung = { clientWidth: rong, clientHeight: cao, bien: {}, classList: { add() {}, toggle() {} }, querySelector: () => svg };
  khung.style = { setProperty: (k, v) => { khung.bien[k] = Number(v); } };
  QM.film(khung, id)(beat, true);
  const [, tx, ty, k] = svg.style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/).map(Number);
  const to = k * khung.bien['--pk'];
  return [...ve.matchAll(/<g class="iso-pill[^"]*" transform="translate\(([-\d.]+) ([-\d.]+)\)">.*?class="iso-chip"\/><text[^>]*>([^<]*)/g)].map(([khoi, x, y, chu]) => {
    const w = Number(khoi.match(/width="([\d.]+)" height="25" rx="12.5" class="iso-chip"/)[1]), cx = tx + (x - vx) * k, cy = ty + (y - vy) * k;
    const hop = { trai: cx - (w / 2) * to, phai: cx + (w / 2) * to, tren: cy - 13 * to, duoi: cy + 12 * to };
    return { chu, co: 13 * to, trong: hop.trai >= 0 && hop.phai <= rong && hop.tren >= 0 && hop.duoi <= cao, ngoai: hop.phai <= 0 || hop.trai >= rong || hop.duoi <= 0 || hop.tren >= cao };
  });
}

// Bề ngang và chiều cao của khung hình đo trên trang thật: 390×844, 390×664, 360×740 và máy xách tay 1536×730.
const KHUNG = [[356, 320], [356, 176], [326, 252], [758, 260]];
const NHAN = { ep3: '−120k', ep4: '−20%', ep5: '✉ 8', ep6: '✕ offline', ep7: '✉ 99', ep8: '0₫ ?', ep9: '03:00', 'case-a': '−120k', 'case-b': '✉ 37', 'case-c': '?' };

test('manh mối của mỗi chuyện: câu đầu thấy trọn, chữ từ 13px; các câu sau không cắt ngang nó', () => {
  let da = 0;
  for (const [id, manhMoi] of Object.entries(NHAN)) for (const [rong, cao] of KHUNG) {
    const soCau = QM.eps[id] ? QM.eps[id].intro.length : 1;
    for (let beat = 0; beat < soCau; beat++) {
      const noi = `${id} câu ${beat + 1} khung ${rong}×${cao}`, nhan = quay(id, beat, rong, cao).find((n) => n.chu === manhMoi);
      assert.ok(nhan, `${noi}: cảnh không còn nhãn ${manhMoi}`);
      if (beat === 0) assert.ok(nhan.trong, `${noi}: manh mối nằm ngoài khung`);
      assert.ok(nhan.trong || nhan.ngoai, `${noi}: mép khung cắt ngang ${manhMoi}`);
      // hồ sơ vụ việc và điện thoại 360 lùi xa hết cỡ cũng không được dưới 13px: nhãn tự phóng bù (--pk)
      assert.ok(nhan.co >= 12.95, `${noi}: ${manhMoi} cao ${nhan.co.toFixed(1)}px`);
      da++;
    }
  }
  assert.ok(da > 80, `mới quay ${da} cảnh`);
});

test('cảnh đêm phủ lớp tối TRƯỚC khi vẽ nhãn: nhãn là thứ phải đọc, không phải đồ đạc', () => {
  const ve = ISO.shop({ tidy: true, night: true, money: true, wifi: 'off', badge: '03:00', queue: 5 }, 'x');
  const toi = ve.lastIndexOf('class="iso-night"'), nhan = ve.indexOf('class="iso-pill');
  assert.ok(toi > 0 && nhan > toi, `lớp tối ở ${toi}, nhãn đầu ở ${nhan}`);
  // lớp phóng bù của canh.css bám vào nhóm này
  assert.equal(ve.split('class="iso-pill').length, ve.split('class="iso-nhan"').length);
});
