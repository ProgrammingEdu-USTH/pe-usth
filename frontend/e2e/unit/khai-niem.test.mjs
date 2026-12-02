// Chip khái niệm (public/quan-may/concepts.js): mỗi bài thực hành ngữ cảnh phải nói thật "việc này tên là gì trong khoá, và nằm ở bài nào".
//
// VÌ SAO CÓ CỔNG NÀY. Dữ liệu ở concepts.js chép TAY số bài, mã bài và tên bài của bốn khoá. Giáo trình xếp lại (thêm một bài vào
// giữa, đổi tên) mà chip vẫn trỏ bài cũ thì người học bị đưa tới một bài khác với điều chip hứa, và không ai thấy. Nên mọi
// bài được đối chiếu với doc-courses.json / curricula.json, đúng như `lo-trinh-nghe.test.mjs` làm với lộ trình nghề.
//
// Phần hành vi (mở/đóng hộp thoại) chạy trên một DOM giả nhỏ: đủ để hỏi "Esc có đóng không, focus có về chip không", không giả vờ là trình duyệt.
// Phần trình duyệt thật (bố cục, 44px, bottom sheet) đo bằng Playwright, không nằm ở đây.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

import { MUC } from '../../src/lib/lo-trinh/backend.ts';

const root = new URL('../../', import.meta.url);
const text = (path) => readFileSync(new URL(path, root), 'utf8');
const CONCEPTS = text('public/quan-may/concepts.js');
const INDEX = text('public/quan-may/index.html');
const LAB_HTML = text('public/lab-sql/ad01.html');
const LAB_JS = text('public/lab-sql/ad01.js');
const QM_JS = text('public/quan-may/quan-may.js');
const CASES_JS = text('public/quan-may/cases.js');
const CSS = text('public/quan-may/quan-may.css');
const CURRICULA = JSON.parse(text('src/lib/curricula.json')).CURRICULA;
const DOC = JSON.parse(text('src/lib/doc-courses.json'));

/** Mọi bài của mỗi khoá: { ma, no, ten }. Python đánh số theo thứ tự trong cả khoá, đúng như bai-hoc.ts. */
const GIAO_TRINH = {
  python_advanced: CURRICULA.python_advanced.modules.flatMap((m) => m.lessons).map((dong, i) => {
    const at = dong.indexOf(' · ');
    return { ma: dong.slice(0, at).trim(), no: i + 1, ten: dong.slice(at + 3).trim() };
  }),
};
for (const khoa of ['database', 'database_advanced', 'machine_learning'])
  GIAO_TRINH[khoa] = DOC[khoa].modules.flatMap((m) => m.lessons).map((l) => ({ ma: l.code, no: l.no, ten: l.title }));

/** Id các nút trên bản đồ lộ trình. SAO CHÉP từ `frontend/src/lib/lo-trinh/tong.ts` (do nhánh bản đồ tổng tạo); đổi một bên thì sửa bên kia. */
const NUT = new Set([
  'py-nen', 'py-numpy', 'py-pandas', 'py-truc-quan', 'py-ung-dung', 'py-he-dieu-hanh', 'py-tkinter', 'py-on-tap', 'py-thuc-hanh',
  'ml-co-so', 'ml-hoi-quy', 'ml-phan-loai', 'ml-danh-gia', 'ml-no-ron', 'ml-cay',
  'db-bat-dau', 'db-quan-he', 'db-sql', 'db-thiet-ke', 'db-ung-dung', 'db-phan-tich', 'db-luu-tru', 'db-giao-dich', 'db-phan-tan', 'db-mo-rong', 'db-du-an',
  'adb-lap-luan', 'adb-thiet-ke', 'adb-ung-dung', 'adb-storage', 'adb-query', 'adb-giao-dich', 'adb-phan-tan', 'adb-postgres', 'adb-du-an',
]);

// ---------------------------------------------------------------------------
// DOM giả: vừa đủ cho el()/chip()/row()/where() và hộp thoại.
// ---------------------------------------------------------------------------
class Nut {
  constructor(tag) {
    this.tag = tag; this.nodeType = 1; this.attrs = {}; this.children = []; this.className = ''; this.listeners = {}; this.hidden = false;
    this.style = {}; this.dataset = {}; this.offsetHeight = 0; this.isConnected = true; this._text = '';
    this.classList = { toggle: () => {}, add: () => {}, remove: () => {} };
    this.focused = 0;
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  append(...kids) { this.children.push(...kids); }
  replaceChildren(...kids) { this.children = kids.flat().filter((k) => k != null); }
  addEventListener(name, fn) { (this.listeners[name] ||= []).push(fn); }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => (c.nodeType === 3 ? c.text : c.textContent)).join(''); }
  contains(n) { return n === this || this.children.some((c) => c.contains && c.contains(n)); }
  getBoundingClientRect() { return { left: 0, top: 0, bottom: 10, right: 10 }; }
  focus() { this.focused++; this.doc.activeElement = this; }
  querySelectorAll() { return this.all((n) => (n.tag === 'a' && n.attrs.href) || (n.tag === 'button' && n.attrs.disabled == null)).filter((n) => n !== this); }
  all(test) { return [this, ...this.children.flatMap((c) => (c.all ? c.all(test) : []))].filter(test); }
}

function load({ sheet = false } = {}) {
  const doc = { activeElement: null, listeners: {}, body: null, all: [] };
  doc.createElement = (tag) => { const n = new Nut(tag); n.doc = doc; return n; };
  doc.createTextNode = (t) => ({ nodeType: 3, text: String(t) });
  doc.addEventListener = (name, fn) => (doc.listeners[name] ||= []).push(fn);
  doc.querySelector = () => null;
  doc.body = { appended: [], append(n) { this.appended.push(n); } };
  const win = { listeners: {}, innerWidth: 1280, innerHeight: 800, scrollX: 0, scrollY: 0, matchMedia: () => ({ matches: sheet }) };
  win.addEventListener = (name, fn) => (win.listeners[name] ||= []).push(fn);
  const ctx = { window: win, document: doc, setTimeout: (fn) => { fn(); return 0; }, Promise };
  vm.createContext(ctx);
  vm.runInContext(CONCEPTS, ctx, { filename: 'concepts.js' });
  return { K: win.PEKhaiNiem, doc, win, fire: (target, name, ev = {}) => (target.listeners?.[name] || []).forEach((fn) => fn({ target: doc.activeElement, ...ev })) };
}
const { K } = load();
const plain = (x) => JSON.parse(JSON.stringify(x));
const hrefs = (node) => node.all((n) => n.attrs?.href).map((n) => n.attrs.href);

// ---------------------------------------------------------------------------
// 1. Dữ liệu khớp giáo trình thật
// ---------------------------------------------------------------------------
test('mọi bài chip dẫn tới có thật trong giáo trình, đúng mã, đúng số thứ tự và đúng tên', () => {
  let dem = 0;
  for (const [id, c] of Object.entries(K.DATA.khaiNiem)) {
    for (const b of c.bai) {
      const that = GIAO_TRINH[b.khoa]?.find((x) => x.ma === b.ma);
      assert.ok(that, `${id}: ${b.khoa}/${b.ma} không còn trong giáo trình`);
      assert.equal(b.no, that.no, `${id}: ${b.ma} nay là bài ${that.no}, chip còn ghi ${b.no} — liên kết sẽ mở nhầm bài`);
      assert.equal(b.ten, that.ten, `${id}: ${b.ma} đã đổi tên`);
      dem++;
    }
  }
  assert.ok(dem >= 25, `phép quét phải thấy nhiều bài (đang thấy ${dem}), nếu không nó đang mù`);
});

test('bản ánh xạ chốt với chủ dự án: tập nào dẫn tới bài nào', () => {
  const ma = (key, chang) => plain([...new Set(K.of(key, chang).flatMap((id) => K.DATA.khaiNiem[id].bai.map((b) => b.ma)))].sort());
  assert.deepEqual(ma('ep2'), ['CT03', 'CT04', 'CT06']);
  assert.deepEqual(ma('ep3'), ['S04', 'S07', 'S12']);
  assert.deepEqual(ma('ep7'), ['I04']);
  assert.deepEqual(ma('ep8'), ['A05', 'S18']);
  assert.deepEqual(ma('ep9'), ['ML15', 'ML16']);
  for (const m of ['AD01', 'S07', 'S08', 'S09']) assert.ok(ma('lab').includes(m), `phòng SQL AD01 phải dẫn tới ${m}`);
  assert.deepEqual(ma('case-a', 1), ['S04', 'S07'], 'chặng WHERE/GROUP BY/HAVING của vụ A');
  assert.deepEqual(ma('case-a', 3), ['I04'], 'chặng tìm kiếm nhị phân của vụ A');
  assert.deepEqual(ma('case-c', 2), ['ML15', 'ML16'], 'chặng precision/recall của vụ C');
});

test('liên kết sâu tới bài học đếm từ 0, đúng như trang bài học nhận ?lesson=', () => {
  const ep3 = hrefs(K.where('ep3'));
  assert.ok(ep3.includes('/lesson/database?lesson=15'), 'S04 là bài 16 → lesson=15');
  assert.ok(ep3.includes('/lesson/database?lesson=18'), 'S07');
  assert.ok(ep3.includes('/lesson/database?lesson=23'), 'S12');
  assert.ok(hrefs(K.where('ep2')).includes('/lesson/python_advanced?lesson=133'), 'CT03 là bài 134 của khoá Python');
  assert.ok(hrefs(K.where('lab')).includes('/lesson/database_advanced?lesson=0'), 'AD01 là bài đầu của Database Advanced');
});

// ---------------------------------------------------------------------------
// 2. Phủ: mọi tập, mọi chặng; chỗ không có bài thì nói thật
// ---------------------------------------------------------------------------
const QM_FILES = [...INDEX.matchAll(/<script src="\/quan-may\/([\w-]+\.js)"><\/script>/g)].map((m) => m[1]);

/** Số tập và số chặng đọc từ chính các tệp Quán Mây (DOM giả như quan-may.test.mjs), để thêm một tập mà quên khai chip thì đỏ. */
function quanMay() {
  const stub = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'querySelectorAll' ? () => [] : stub()), set: () => true, apply: () => stub() });
  const window = { addEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: true }) };
  const ctx = {
    window, location: { hash: '' }, localStorage: { getItem: () => null, setItem() {} }, matchMedia: window.matchMedia,
    document: { querySelector: stub, createElement: stub, createTextNode: stub, documentElement: stub(), addEventListener() {} },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  };
  vm.createContext(ctx);
  for (const f of QM_FILES) vm.runInContext(text(`public/quan-may/${f}`), ctx, { filename: f });
  return window;
}

test('mười tập và mọi chặng của ba vụ việc đều có khái niệm, và chỗ không có bài thì nói thật', () => {
  const w = quanMay();
  assert.ok(w.PEKhaiNiem, 'index.html phải nạp concepts.js');
  const QM = w.QuanMay;
  assert.equal(QM.order.length, 10);
  for (const id of QM.order) assert.ok(w.PEKhaiNiem.of(id).length >= 1, `${id} chưa có khái niệm`);
  for (const id of QM.caseOrder) {
    const n = QM.cases[id].stages.length;
    assert.equal(K.DATA.theo[id].length, n, `${id}: số chặng đổi (${n}) mà bảng khái niệm chưa đổi`);
    for (let i = 0; i < n; i++) assert.ok(K.of(id, i).length >= 1, `${id} chặng ${i + 1} chưa có khái niệm`);
  }
  // Một tập không có bài của mình phải nói đúng điều đó, không gắn bừa vào bài gần giống.
  for (const id of ['ep1', 'ep4', 'ep5', 'ep10']) {
    for (const c of K.of(id)) assert.deepEqual(plain(K.DATA.khaiNiem[c].bai), [], `${id}: ${c} không được có bài`);
    const ra = K.where(id).textContent;
    assert.match(ra, /Chưa có bài trên Programming EDU/, id);
    assert.deepEqual(plain(hrefs(K.where(id)).filter((h) => h.startsWith('/lesson/'))), [], `${id}: không có bài thì không có liên kết bài`);
  }
  assert.doesNotMatch(K.where('ep2').textContent, /Chưa có bài/, 'tập có bài không được hiện câu "chưa có"');
});

test('nút trên bản đồ lộ trình và mục nghề đều có thật; chỉ khái niệm không có bài mới được thiếu nút', () => {
  for (const [id, c] of Object.entries(K.DATA.khaiNiem)) {
    if (c.nut != null) assert.ok(NUT.has(c.nut), `${id}: nút "${c.nut}" không có trên bản đồ`);
    if (c.bai.length) assert.ok(c.nut, `${id}: có bài mà không chỉ được nút nào trên bản đồ`);
    else assert.equal(c.nut, null, `${id}: không có bài thì cũng không có nút`);
    if (c.nghe != null) assert.ok(c.nghe in MUC, `${id}: mục nghề "${c.nghe}" không có trong MUC của lộ trình Backend`);
    assert.ok(c.term.trim() && c.nghia.trim().length >= 40, `${id}: thiếu tên hoặc lời giải thích`);
  }
  assert.ok(Object.values(K.DATA.khaiNiem).some((c) => c.nghe), 'phép quét phải thấy ít nhất một mục nghề');
});

// ---------------------------------------------------------------------------
// 3. Không đi đâu ngoài máy, không bị gói sở thích đổi
// ---------------------------------------------------------------------------
test('concepts.js không gọi mạng, không lưu gì và không dùng hàm O/T của Quán Mây', () => {
  assert.doesNotMatch(CONCEPTS, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|\beval\(|new Function|document\.cookie|localStorage|sessionStorage|innerHTML/);
  assert.doesNotMatch(CONCEPTS.replace(/\/\*[\s\S]*?\*\//g, ''), /\b(?:O|T|A|E|G|R|drink)\(/, 'chữ ở đây phải đứng ngoài kho câu của gói sở thích');
  assert.doesNotMatch(CONCEPTS, /https?:\/\//, 'chỉ liên kết trong site');
  assert.ok(hrefs(K.where('lab')).concat(hrefs(K.where('ep6'))).every((h) => h.startsWith('/')), 'mọi liên kết là đường dẫn trong site');
});

test('ba gói sở thích không đổi một chữ nào của khái niệm', () => {
  const w = quanMay();
  const QM = w.QuanMay;
  const chu = [];
  for (const c of Object.values(K.DATA.khaiNiem)) chu.push(c.term, c.nghia, ...c.bai.map((b) => b.ten));
  assert.ok(chu.length > 60, 'phép quét phải thấy nhiều câu (đang thấy ' + chu.length + ')');
  assert.ok(Object.keys(QM.packs).length === 3, 'phải thấy đủ ba gói');
  for (const id of Object.keys(QM.packs)) {
    const keys = new Set(QM.packs[id].text.map((e) => e[0]));
    for (const s of chu) assert.ok(!keys.has(s), `gói ${id} đang thay một câu khái niệm: ${s.slice(0, 40)}`);
    QM.lib.S.profile = { interest: id };
    for (const s of chu) assert.equal(QM.themed({ vi: s, en: s }).vi, s, `gói ${id} đổi chữ của khái niệm`);
  }
  // Và kiểm kê câu của gói (scripts/quan-may-strings.mjs) không được nuốt chữ của tệp này.
  assert.ok(QM_FILES.includes('concepts.js'));
});

// ---------------------------------------------------------------------------
// 4. Nối dây: tập, vụ việc, phòng SQL và các lối tới nhau
// ---------------------------------------------------------------------------
test('concepts.js được nạp trước mã dùng nó, ở cả Quán Mây lẫn phòng SQL', () => {
  const at = (html, file) => html.indexOf(`<script src="${file}"></script>`);
  assert.ok(at(INDEX, '/quan-may/concepts.js') > 0 && at(INDEX, '/quan-may/concepts.js') < at(INDEX, '/quan-may/quan-may.js'));
  assert.ok(at(LAB_HTML, '/quan-may/concepts.js') > 0 && at(LAB_HTML, '/quan-may/concepts.js') < at(LAB_HTML, '/lab-sql/ad01.js'));
  assert.doesNotMatch(LAB_HTML, /quan-may\.js/, 'phòng SQL không nạp quan-may.js nên chip phải tự đứng được');
});

test('tập nào cũng có hàng "Khái niệm đang dùng" nằm NGOÀI sân chơi, giữa sân chơi và nhiệm vụ', () => {
  assert.match(QM_JS, /h\('div', \{ class: 'main-col' \}, stage, window\.PEKhaiNiem\.row\(ep\.id\), goalsEl\)/);
  assert.match(CASES_JS, /h\('div', \{ class: 'main-col' \}, stage, window\.PEKhaiNiem\.row\(c\.id, i\)\)/);
  assert.match(LAB_JS, /h\('div', \{ class: 'main-col' \}, stage, KN\.row\('lab'\)\)/);
  const hang = K.row('ep2');
  assert.equal(hang.attrs['aria-label'], 'Khái niệm đang dùng');
  assert.deepEqual(hang.all((n) => n.className?.includes('kn-chip')).map((n) => n.attrs['data-kn']), plain(K.of('ep2')));
});

test('tập 3: WHERE và GROUP BY là chip, màn Đúc kết có bài và có lối sang phòng SQL', () => {
  assert.doesNotMatch(QM_JS, /class: 'kw' \}/, 'span.kw cũ phải đã thành chip');
  assert.match(QM_JS, /PEKhaiNiem\.chip\('sql-select-where', 'WHERE', \{ kw: true \}\)/);
  assert.match(QM_JS, /PEKhaiNiem\.chip\('sql-group-by', 'GROUP BY', \{ kw: true \}\)/);
  assert.match(QM_JS, /window\.PEKhaiNiem\.where\(ep\.id\)/, 'Đúc kết phải có "Khái niệm này nằm ở đâu"');
  assert.match(QM_JS, /ep\.id === 'ep3' \? h\('a', \{ class: 'lesson', href: '\/lab-sql\/ad01\.html' \}/);
  assert.match(QM_JS, /COURSES\[ep\.subject\] \? h\('a', \{ class: 'lesson'/, 'liên kết khoá cũ phải còn');
  assert.equal(K.chip('sql-select-where', 'WHERE', { kw: true }).attrs['data-kn'], 'sql-select-where');
});

test('phòng SQL: chip nằm CẠNH từng công tắc (không nằm trong nó), thuật ngữ là chip, có lối về bài AD01', () => {
  assert.match(LAB_JS, /h\('div', \{ class: 'gat-row' \}, b, KN\.chip\(knId, knNhan\)\)/);
  assert.equal([...LAB_JS.matchAll(/\bgat\('(?:preL|preP|left)'/g)].length, 3, 'ba công tắc');
  assert.equal([...LAB_JS.matchAll(/, '(?:lab-grain|lab-left-join)', '[^']+'\)/g)].length, 3, 'mỗi công tắc một chip');
  assert.match(LAB_JS, /h\('dt', null, KN\.chip\(id, t\)\)/, 'thuật ngữ trong "Từ cần biết" phải là chip');
  assert.equal([...LAB_JS.matchAll(/BAI_AD01/g)].length >= 3, true);
  assert.match(LAB_JS, /BAI_AD01 = '\/lesson\/database_advanced\?lesson=0'/);
  assert.match(LAB_JS, /KN\.where\('lab'\)/, 'màn cuối phải có "nằm ở đâu"');
  // Chip không nằm trong một <button>: nút công tắc được dựng xong rồi mới đặt chip bên cạnh.
  const gat = LAB_JS.slice(LAB_JS.indexOf('const gat = '), LAB_JS.indexOf('chay();', LAB_JS.indexOf('const gat = ')));
  const trongNut = gat.slice(gat.indexOf("const b = h('button'"), gat.indexOf('return h('));
  assert.doesNotMatch(trongNut, /KN\.chip/);
});

test('tủ sách Database Advanced có lối vào phòng SQL, và phòng SQL tồn tại', () => {
  const kho = text('src/components/bookshelf/bookshelf-catalog.ts');
  const phan = kho.slice(kho.indexOf("buildStaticBook('database_advanced')"), kho.indexOf("buildStaticBook('machine_learning')"));
  assert.match(phan, /extras: \[\s*\{\s*label: '[^']+',\s*href: '\/lab-sql\/ad01\.html',/);
  assert.ok(LAB_HTML.includes('<title>'));
});

// ---------------------------------------------------------------------------
// 5. Hành vi của hộp thoại (DOM giả)
// ---------------------------------------------------------------------------
test('bấm chip mở đúng nội dung, đưa focus vào tiêu đề, Esc đóng và trả focus về chip', () => {
  const t = load();
  const chip = t.K.chip('cpu-lap-lich');
  assert.equal(chip.attrs['aria-haspopup'], 'dialog');
  assert.equal(chip.attrs['aria-expanded'], 'false');
  t.fire(chip, 'click');
  const pop = t.doc.body.appended[0];
  assert.equal(pop.attrs.role, 'dialog');
  assert.equal(pop.hidden, false);
  assert.equal(chip.attrs['aria-expanded'], 'true');
  const tieuDe = pop.all((n) => n.attrs?.id === 'kn-title')[0];
  assert.equal(tieuDe.textContent, 'Lập lịch CPU');
  assert.equal(t.doc.activeElement, tieuDe, 'focus phải vào tiêu đề');
  assert.deepEqual(plain(hrefs(pop).filter((h) => h.startsWith('/lesson/'))), ['/lesson/python_advanced?lesson=133', '/lesson/python_advanced?lesson=134', '/lesson/python_advanced?lesson=136']);
  assert.ok(hrefs(pop).includes('/lo-trinh#py-he-dieu-hanh'));
  chip.focused = 0;
  t.fire(t.doc, 'keydown', { key: 'Escape', preventDefault() {} });
  assert.equal(pop.hidden, true, 'Esc phải đóng');
  assert.equal(chip.attrs['aria-expanded'], 'false');
  assert.equal(t.doc.activeElement, chip, 'đóng bằng Esc phải trả focus về chip');
});

test('bấm ra ngoài đóng, bấm vào trong thì không; hashchange đóng; đổi sang chip khác thì chip cũ hết "mở"', () => {
  const t = load();
  const a = t.K.chip('cpu-lap-lich'), b = t.K.chip('index-btree');
  t.fire(a, 'click');
  const pop = t.doc.body.appended[0];
  t.fire(t.doc, 'pointerdown', { target: pop.children[1] });
  assert.equal(pop.hidden, false, 'bấm trong hộp thoại không được đóng nó');
  t.fire(t.doc, 'pointerdown', { target: new Nut('p') });
  assert.equal(pop.hidden, true, 'bấm ra ngoài phải đóng');
  t.fire(a, 'click');
  t.fire(b, 'click');
  assert.equal(a.attrs['aria-expanded'], 'false');
  assert.equal(b.attrs['aria-expanded'], 'true');
  assert.equal(pop.all((n) => n.attrs?.id === 'kn-title')[0].textContent, 'Chỉ mục và tìm kiếm nhị phân');
  t.fire(t.win, 'hashchange');
  assert.equal(pop.hidden, true, 'đổi màn (hashchange) phải đóng');
  t.fire(b, 'click');
  t.fire(b, 'click');
  assert.equal(pop.hidden, true, 'bấm lại chip đang mở thì đóng (bật tắt)');
  t.fire(a, 'click');
  t.K.close(false);
  assert.equal(pop.hidden, true, 'close(false) đóng mà không cướp focus');
});

test('Tab quay vòng trong hộp thoại: liên kết đầu và nút Đóng là hai đầu, tiêu đề (tabindex -1) không tính', () => {
  const t = load();
  t.fire(t.K.chip('cpu-lap-lich'), 'click');
  const pop = t.doc.body.appended[0];
  const dong = pop.all((n) => n.className === 'kn-dong')[0], dau = pop.all((n) => n.attrs?.href)[0], tieuDe = pop.all((n) => n.attrs?.id === 'kn-title')[0];
  const nhan = (shiftKey) => { let chan = false; t.fire(pop, 'keydown', { key: 'Tab', shiftKey, preventDefault: () => { chan = true; } }); return chan; };
  dong.focus();
  assert.equal(nhan(false), true, 'Tab ở nút Đóng phải bị chặn để quay lại đầu');
  assert.equal(t.doc.activeElement, dau);
  assert.equal(nhan(true), true, 'Shift+Tab ở liên kết đầu quay xuống cuối');
  assert.equal(t.doc.activeElement, dong);
  tieuDe.focus();
  assert.equal(nhan(true), true, 'Shift+Tab từ tiêu đề (focus bằng mã) cũng không được thoát ra ngoài');
  assert.equal(t.doc.activeElement, dong);
  dau.focus();
  assert.equal(nhan(false), false, 'Tab giữa vòng để trình duyệt tự đi');
});

test('khái niệm không có bài hiện câu nói thật, không hiện danh sách bài', () => {
  const t = load();
  t.fire(t.K.chip('web-flexbox'), 'click');
  const pop = t.doc.body.appended[0];
  assert.match(pop.textContent, /Chưa có bài trên Programming EDU\./);
  assert.deepEqual(plain(hrefs(pop)), []);
});

test('phòng SQL mở liên kết ở tab mới (không lưu tiến độ), Quán Mây thì cùng tab', () => {
  const quan = load(), lab = load();
  lab.K.tabMoi = true;
  const link = (t) => { t.fire(t.K.chip('lab-join'), 'click'); return t.doc.body.appended[0].all((n) => n.attrs?.href?.startsWith('/lesson/'))[0]; };
  assert.equal(link(quan).attrs.target, undefined);
  assert.equal(link(lab).attrs.target, '_blank');
  assert.equal(link(lab).attrs.rel, 'noopener');
});

test('chip với khái niệm lạ ném lỗi thay vì vẽ một nút chết', () => {
  assert.throws(() => K.chip('khong-co-khai-niem-nay'), /khái niệm lạ/);
});

// ---------------------------------------------------------------------------
// 6. CSS
// ---------------------------------------------------------------------------
test('chip: đích bấm 44px trên màn cảm ứng, hover chỉ cho con trỏ thật, bottom sheet dưới 560px, tôn trọng giảm chuyển động', () => {
  const coarse = [...CSS.matchAll(/@media \(pointer: coarse\) \{[\s\S]*?\n\}/g)].map((m) => m[0]).join('\n');
  assert.match(coarse, /\.kn-chip \{ min-height: 44px; \}|, \.kn-chip \{ min-height: 44px; \}/);
  const bare = CSS.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}/g, '');
  assert.doesNotMatch(bare, /\.kn-[\w-]+:hover/);
  assert.match(CSS, /\.kn-chip:hover/);
  assert.match(CSS, /\.kn-pop\.kn-sheet \{ position: fixed; inset: auto 0 0 0;/);
  assert.match(CONCEPTS, /max-width: 559\.98px/, 'ngưỡng bottom sheet phải là dưới 560px');
  const kn = CSS.slice(CSS.indexOf('khái niệm của khoá (concepts.js)'));
  assert.match(kn, /@media \(prefers-reduced-motion: no-preference\) \{\s*\.kn-pop \{ animation/);
  assert.doesNotMatch(kn.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/, ''), /animation:/, 'mọi chuyển động phải nằm trong no-preference');
  assert.doesNotMatch(kn, /#[0-9a-fA-F]{3,8}\b/, 'không màu hex mới: dùng token của stylesheet');
});
