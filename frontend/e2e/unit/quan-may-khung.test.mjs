// Khung màn học của Quán Mây (khung.js, khung.css): trong một tập, thanh trên chỉ còn đường về, nút "Các tập", tập trước/sau và ba con số của
// quán; 13 mục nằm trong ngăn kéo và mỗi mục có TÊN. Chiều cao thật, tiêu điểm thật nằm ở e2e/khung-quan-may.spec.ts; ở đây là cấu trúc và luật.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { moiRule } from './_css-rule.mjs';

const text = (path) => readFileSync(new URL(`../../public/quan-may/${path}`, import.meta.url), 'utf8');
const HTML = text('index.html');
const SOURCES = [...HTML.matchAll(/<script src="\/quan-may\/([\w-]+\.js)"><\/script>/g)].map((m) => [m[1], text(m[1])]);

/** DOM nhỏ: đủ cho đầu trang, ngăn kéo và các chặng chỉ dựng bằng h(). Bộ chọn hỗ trợ: `.lớp`, `thẻ`, và hai tầng cách nhau bằng dấu cách. */
class Nut {
  constructor(tag) { Object.assign(this, { tag, nodeType: 1, attrs: {}, kids: [], style: {}, dataset: {}, className: '', on: {}, dem: {}, open: false }); }
  get classList() {
    const co = () => this.className.split(/\s+/).filter(Boolean);
    return { contains: (c) => co().includes(c), add: (c) => { this.className = [...new Set([...co(), c])].join(' '); }, remove: (...c) => { this.className = co().filter((x) => !c.includes(x)).join(' '); } };
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(ten, fn) { (this.on[ten] ||= []).push(fn); }
  ban(ten, e = {}) { (this.on[ten] || []).forEach((fn) => fn({ target: this, currentTarget: this, ...e })); }
  nhan(kids) { return kids.map((k) => { const n = k && k.nodeType ? k : { nodeType: 3, chu: String(k) }; if (n.cha) n.cha.kids = n.cha.kids.filter((x) => x !== n); n.cha = this; return n; }); }
  append(...k) { this.kids.push(...this.nhan(k)); }
  prepend(...k) { this.kids.unshift(...this.nhan(k)); }
  replaceChildren(...k) { this.kids.forEach((x) => { x.cha = null; }); this.kids = []; this.append(...k); }
  replaceWith(n) { const cha = this.cha, i = cha.kids.indexOf(this); cha.kids[i] = n; n.cha = cha; this.cha = null; }
  get firstChild() { return this.kids[0] ?? null; }
  get children() { return this.kids.filter((k) => k.nodeType === 1); }
  get textContent() { return (this.html ?? '').replace(/<[^>]*>/g, '') + this.kids.map((k) => (k.nodeType === 3 ? k.chu : k.textContent)).join(''); }
  set textContent(v) { this.replaceChildren(String(v)); }
  set innerHTML(v) { this.html = String(v); }
  khop(s) { return s[0] === '.' ? this.classList.contains(s.slice(1)) : this.tag === s; }
  closest(s) { return this.khop(s) ? this : this.cha?.closest(s) ?? null; }
  querySelectorAll(s) {
    const [xa, gan] = s.includes(' ') ? s.split(' ') : [null, s];
    return this.children.flatMap((c) => [...(c.khop(gan) && (!xa || c.closest(xa)) ? [c] : []), ...c.querySelectorAll(s)]);
  }
  querySelector(s) { return this.querySelectorAll(s)[0] ?? null; }
  animate() {}
  remove() { if (this.cha) this.cha.kids = this.cha.kids.filter((x) => x !== this); }
  get lastChild() { return this.kids.at(-1) ?? null; }
  focus() { this.dem.focus = (this.dem.focus || 0) + 1; }
  scrollIntoView() {}
  showModal() { this.open = true; }
  close() { if (this.open) { this.open = false; this.ban('close'); } }
}

/** `giam`: máy đã xin giảm chuyển động (mọi truy vấn media đều khớp). `ngau`: thay Math.random cho phần mô phỏng. */
function mo(hash, luu = {}, { giam = true, ngau } = {}) {
  const kho = new Map(Object.entries(luu)), san = [], win = {}, cuon = [];
  const [bar, view, goc] = ['header', 'main', 'html'].map((t) => new Nut(t));
  const document = {
    documentElement: goc, addEventListener: (ten, fn) => ten === 'DOMContentLoaded' && san.push(fn),
    createElement: (t) => new Nut(t), createTextNode: (chu) => ({ nodeType: 3, chu: String(chu) }),
    querySelector: (s) => (s === '#bar' ? bar : s === '#view' ? view : s === '#view h1' ? view.querySelector('h1') : null),
  };
  const window = { addEventListener: (ten, fn) => { win[ten] = fn; }, scrollTo: (x, y) => cuon.push(y), matchMedia: () => ({ matches: giam }) };
  const context = {
    window, document, location: { hash }, matchMedia: window.matchMedia,
    localStorage: { getItem: (k) => kho.get(k) ?? null, setItem: (k, v) => void kho.set(k, v), removeItem: (k) => void kho.delete(k) },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  };
  vm.createContext(context);
  if (ngau != null) vm.runInContext(`Math.random = () => ${ngau}`, context);
  for (const [filename, source] of SOURCES) vm.runInContext(source, context, { filename });
  san.forEach((fn) => fn());
  return { QM: window.QuanMay, bar, view, goc, kho, cuon, di: (h) => { context.location.hash = h; win.hashchange(); } };
}
const trongNgan = (n) => Boolean(n.closest('dialog'));
const lienKet = (bar) => bar.querySelectorAll('a').filter((a) => !trongNgan(a));

test('trong một tập: 13 mục rời thanh trên, vào ngăn kéo, và mục nào cũng có tên', () => {
  const { QM, bar } = mo('#ep3', { 'quanmay.v1': JSON.stringify({ done: { ep1: true } }) });
  assert.deepEqual(lienKet(bar).map((a) => a.getAttribute('href')), ['#home', '#ep2', '#ep4'], 'ngoài ngăn kéo chỉ còn đường về, tập trước, tập sau');
  const nut = bar.querySelector('.mo-ngan');
  assert.match(nut.textContent, /Các tập.*Tập 3\/10/, 'nút mở phải có chữ và nói đang ở đâu');
  const muc = bar.querySelectorAll('.eps a');
  assert.deepEqual(muc.map((a) => a.getAttribute('href').slice(1)), [...QM.order, ...QM.caseOrder]);
  for (const a of muc) {
    const id = a.getAttribute('href').slice(1);
    assert.ok(trongNgan(a), id);
    assert.ok(a.textContent.includes((QM.eps[id] || QM.cases[id]).title.vi), `${id} không có tên`);
  }
  assert.deepEqual(muc.filter((a) => a.getAttribute('aria-current')).map((a) => a.getAttribute('href')), ['#ep3']);
  assert.deepEqual(muc.filter((a) => a.querySelector('.xong')).map((a) => a.getAttribute('href')), ['#ep1']);
  // đường ra khỏi Quán Mây, bản đồ môn và ngôn ngữ không mất: chúng ở cuối ngăn kéo
  for (const s of ['.exit', '.maplink', '.lang']) assert.ok(trongNgan(bar.querySelector(s)), s);
  assert.ok(!trongNgan(bar.querySelector('.hud')), 'ba con số của quán phải còn thấy: hậu quả của một lựa chọn hiện ở đó');
});

test('hai đầu danh sách không có nút đi vào chỗ trống; ở sơ đồ quán vẫn thấy đường ra, ngôn ngữ, và lời mở đầu nói với năm nhất', () => {
  assert.deepEqual(lienKet(mo('#ep1').bar).map((a) => a.getAttribute('href')), ['#home', '#ep2']);
  assert.deepEqual(lienKet(mo('#case-c').bar).map((a) => a.getAttribute('href')), ['#home', '#case-b']);
  const { bar, view } = mo('');
  assert.deepEqual(lienKet(bar).map((a) => a.getAttribute('href')), ['/', '#home']);
  assert.ok(!trongNgan(bar.querySelector('.lang')));
  assert.equal(bar.querySelectorAll('.eps a').length, 13);
  // Đợt thử là sinh viên năm nhất (chủ dự án chốt 22/12/2026): lời mở đầu nói với họ và khảo sát chọn sẵn đúng năm của họ.
  assert.match(view.querySelector('.for-whom').textContent, /sinh viên năm nhất/);
  const chonSan = view.querySelectorAll('.pick').filter((n) => n.getAttribute('data-k') === 'year' && n.getAttribute('aria-pressed') === 'true');
  assert.deepEqual(chonSan.map((n) => n.getAttribute('data-v')), ['1']);
});

test('ngăn kéo: mở, đóng khi chọn cả tập đang mở, đổi ngôn ngữ thì không văng ra', () => {
  const { bar } = mo('#ep3');
  const nut = () => bar.querySelector('.mo-ngan'), ngan = () => bar.querySelector('dialog');
  nut().ban('click');
  assert.ok(ngan().open);
  assert.equal(nut().getAttribute('aria-expanded'), 'true');
  // bấm vào tập ĐANG mở không đổi địa chỉ, nên không có hashchange nào đóng hộ
  ngan().ban('click', { target: bar.querySelector('.eps .on') });
  assert.ok(!ngan().open);
  assert.equal(nut().getAttribute('aria-expanded'), 'false');

  nut().ban('click');
  bar.querySelector('.lang').ban('click');
  assert.ok(ngan().open, 'đổi ngôn ngữ dựng lại đầu trang: ngăn kéo phải mở lại');
  assert.match(nut().textContent, /Episodes.*Episode 3\/10/);
  assert.equal(bar.querySelector('.lang').dem.focus, 1);
});

test('sang bước mới hay tập khác thì về đầu màn và tiêu điểm ở tên tập; vẽ lại cùng bước thì không cuộn', () => {
  const { view, cuon, di } = mo('#ep3');
  const buoc = (i) => view.querySelectorAll('.phases button')[i];
  assert.equal(cuon.length, 0);
  buoc(4).ban('click');
  assert.match(view.textContent, /Ghép lại ba ý/);
  assert.equal(cuon.length, 1);
  assert.equal(view.querySelector('h1').dem.focus, 1);
  buoc(4).ban('click');
  assert.equal(cuon.length, 1, 'cùng bước: người học đang đọc giữa màn, không kéo họ lên');
  di('#ep5');
  assert.equal(cuon.length, 2);
  assert.equal(view.querySelector('h1').dem.focus, 1);
});

/** Phần tử nhận mọi lệnh, chỉ ghi lại lần nào null/undefined được đưa thẳng cho DOM. h() lọc null, còn append()/replaceChildren() của trình
 *  duyệt thì in ra chữ "null": tập 3 từng hiện "nullnull" cạnh ô WHERE, và màn Đúc kết hiện "null" dưới lời Linh. */
function boBatNull(loi) {
  const stub = () => {
    const own = { children: [], style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } };
    const self = new Proxy(function () {}, {
      get: (_, k) => (k in own ? own[k] : k === 'querySelectorAll' ? () => [] : k === Symbol.toPrimitive ? () => ''
        : ['append', 'prepend', 'replaceChildren'].includes(k) ? (...kids) => { if (kids.some((x) => x == null)) loi.push(new Error(k).stack.split('\n')[2].trim()); return self; } : self),
      set: (_, k, v) => ((own[k] = v), true), apply: () => self,
    });
    return self;
  };
  return stub;
}

test('không màn nào in chữ "null" ra cho người học', () => {
  const loi = [], stub = boBatNull(loi), san = [], win = {};
  const window = { addEventListener: (ten, fn) => { win[ten] = fn; }, scrollTo() {}, matchMedia: () => ({ matches: true }) };
  const context = {
    window, matchMedia: window.matchMedia, location: { hash: '' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { querySelector: stub, createElement: stub, createTextNode: stub, documentElement: stub(), addEventListener: (ten, fn) => ten === 'DOMContentLoaded' && san.push(fn) },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  };
  vm.createContext(context);
  for (const [filename, source] of SOURCES) vm.runInContext(source, context, { filename });
  san.forEach((fn) => fn());
  const { QuanMay: QM } = window;
  let man = 0;
  const xem = (hash) => { context.location.hash = hash; win.hashchange(); man++; };
  for (const id of QM.order) for (const phase of ['intro', 'play', 'choice', 'solo', 'debrief', 'xong']) {
    if (phase === 'xong') QM.lib.S.done[id] = true;
    QM.runs[id] = { phase: phase === 'xong' ? 'debrief' : phase, beat: 0 };
    xem('#' + id);
  }
  for (const id of QM.caseOrder) for (let k = -1; k < QM.cases[id].stages.length; k++) {
    QM.runs[id] = { stage: k, passed: [], data: [], miss: 0, hints: [], seed: 5 };
    xem('#' + id);
  }
  for (const hash of ['', '#map']) xem(hash);
  assert.ok(man > 70, `mới xem ${man} màn`);
  assert.deepEqual([...new Set(loi)], []);
});

// WCAG 2.2.2: thứ tự chuyển động quá 5 giây cạnh nội dung khác thì phải dừng được. Hơi nước, đèn nháy và cây lay chạy ở mọi màn.
test('nút tạm dừng: đổi trạng thái tại chỗ, nhớ cho lần sau; máy đã xin giảm chuyển động thì không có nút', () => {
  const { bar, goc, kho, cuon } = mo('#ep2', {}, { giam: false });
  const nut = () => bar.querySelector('.yen');
  assert.ok(!trongNgan(nut()), 'nút phải ở ngoài ngăn kéo: đang bị làm phiền thì không đi tìm');
  assert.match(nut().getAttribute('aria-label'), /Tạm dừng chuyển động/);
  assert.equal(nut().getAttribute('aria-pressed'), 'false');
  assert.ok(!('yen' in goc.dataset));
  const truoc = nut(), hinh = truoc.html;
  truoc.ban('click');
  assert.equal(nut(), truoc, 'không dựng lại màn: người học đang đọc dở');
  assert.deepEqual([nut().getAttribute('aria-pressed'), goc.dataset.yen, JSON.parse(kho.get('quanmay.v1')).still, cuon.length], ['true', '1', true, 0]);
  assert.notEqual(nut().html, hinh, 'hình của nút phải nói đang dừng hay đang chạy');

  const lanSau = mo('', { 'quanmay.v1': kho.get('quanmay.v1') }, { giam: false });
  assert.equal(lanSau.goc.dataset.yen, '1', 'mở lại trang vẫn phải đứng yên ngay từ đầu');
  const o = lanSau.bar.querySelector('.yen');
  assert.equal(o.getAttribute('aria-pressed'), 'true');
  o.ban('click');
  assert.ok(!('yen' in lanSau.goc.dataset));
  assert.equal(o.getAttribute('aria-pressed'), 'false');
  assert.equal(mo('#ep2').bar.querySelector('.yen'), null);
  // Lớp tuyết của cả trang (đợt Giáng sinh) gắn nút của nó vào .bar-r: chỗ ấy phải còn ở cả hai kiểu thanh trên.
  for (const hash of ['', '#ep2']) assert.ok(!trongNgan(mo(hash).bar.querySelector('.bar-r')), hash);
});

test('mọi hoạt ảnh chạy mãi trong CSS của trang đều có tên trong luật tạm dừng', () => {
  const css = [...HTML.matchAll(/rel="stylesheet" href="\/quan-may\/([\w-]+\.css)"/g)].flatMap((m) => moiRule(text(m[1])));
  const cuoi = (s) => s.replace(/^:root\[[^\]]*\]\s*/, '');
  const dung = css.filter((r) => /animation-play-state:\s*paused/.test(r.than)).flatMap((r) => r.sels);
  assert.ok(dung.length && dung.every((s) => s.startsWith(':root[data-yen]')), 'luật tạm dừng chỉ khớp khi đã bấm nút');
  const chayMai = css.filter((r) => /\banimation:[^;]*\binfinite\b/.test(r.than)).flatMap((r) => r.sels).map(cuoi);
  assert.ok(chayMai.length >= 7, `mới bóc được ${chayMai.length}`);
  assert.deepEqual(chayMai.filter((s) => !dung.map(cuoi).includes(s)), []);
});

// Tắt chuyển động thì hàng khách ở tập 4 hiện như sau hai giờ. Bản cũ nhảy một bước 120 phút: mỗi người pha chỉ kịp phục vụ một khách nên 6 khách/giờ
// (quán pha được 12) hoá ra có hơn mười người đứng chờ, tức trái ngược với đường cong ngay phía trên.
test('tắt chuyển động: hàng khách mô phỏng ở tập 4 khớp với bài học, không phình ra vì bước nhảy', () => {
  const doi = ({ view }) => Number(view.querySelector('.q-out').textContent.match(/đang chờ (\d+)/)[1]);
  const luot = (them) => ({ 'quanmay.runs.v1': JSON.stringify({ ep4: { phase: 'choice', beat: 0, ...them } }) });
  assert.ok(doi(mo('#ep4', luot({}), { ngau: 0.5 })) <= 1, '6 khách/giờ, một người pha');
  assert.ok(doi(mo('#ep4', luot({ revealed: true, two: true }), { ngau: 0.5 })) <= 1, '11 khách/giờ, hai người pha');
});

test('khung.css đứng sau quan-may.css, trước bản đêm; phòng SQL dùng chung quan-may.css thì không nạp nó', () => {
  const css = [...HTML.matchAll(/rel="stylesheet" href="\/quan-may\/([\w-]+\.css)"/g)].map((m) => m[1]);
  assert.deepEqual(css, ['quan-may.css', 'khung.css', 'canh.css', 'quan-may-thien-van.css']);
  const lab = readFileSync(new URL('../../public/lab-sql/ad01.html', import.meta.url), 'utf8');
  assert.ok(lab.includes('/quan-may/quan-may.css') && !lab.includes('khung.css') && !lab.includes('canh.css'));
});
