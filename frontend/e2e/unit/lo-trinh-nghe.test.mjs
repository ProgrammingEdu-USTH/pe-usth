// BẢN ĐỒ LỘ TRÌNH NGHỀ (/lo-trinh): mục nào cũng đọc được, bài trỏ đúng, không ô nào đè nhau.
//
// VÌ SAO CÓ CỔNG NÀY. Bản đồ xếp tay: thêm một mục là dễ đè lên ô bên cạnh mà không ai thấy cho tới khi mở trang.
// Liên kết bài học viết bằng mã bài: giáo trình đổi mã thì người học bị đưa tới chỗ trống. Trạng thái đã đánh dấu
// nằm trên máy người học: đổi `id` hay đọc dữ liệu hỏng phải không làm sập trang.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { BAN_DO, MUC } from '../../src/lib/lo-trinh/backend.ts';
import { baiPython, baiTheoMuc } from '../../src/lib/lo-trinh/bai-hoc.ts';
import { RONG, taoBanDo } from '../../src/lib/lo-trinh/ban-do.ts';
import { KHOA_LUU, danhDau, docTienDo, ghiTienDo, tongKet } from '../../src/lib/lo-trinh/tien-do.ts';

const doc = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const CURRICULA = JSON.parse(doc('src/lib/curricula.json')).CURRICULA;
const DOC = JSON.parse(doc('src/lib/doc-courses.json'));
const tinh = (id) => ({ ten: id, bai: DOC[id].modules.flatMap((m) => m.lessons).map((l) => ({ code: l.code, no: l.no, ten: l.title })) });
const GIAO_TRINH = {
  python_advanced: { ten: 'Python', bai: baiPython(CURRICULA.python_advanced.modules) },
  database: tinh('database'),
  database_advanced: tinh('database_advanced'),
};
const IDS = BAN_DO.o.map((o) => o.id);

test('mỗi mục có tên, lời giải thích, tài liệu https và được đặt đúng một lần trên bản đồ', () => {
  assert.deepEqual([...IDS].sort(), Object.keys(MUC).sort(), 'mục khai mà không đặt (hoặc ngược lại)');
  assert.equal(new Set(IDS).size, IDS.length);
  for (const [id, m] of Object.entries(MUC)) {
    assert.ok(m.ten.trim() && m.moTa.trim().length >= 25, `${id}: thiếu tên hoặc lời giải thích`);
    assert.ok(m.doc.length >= 1, `${id}: không có tài liệu`);
    for (const [ten, href] of m.doc) assert.ok(ten.trim() && href.startsWith('https://'), `${id}: tài liệu "${href}"`);
  }
});

test('nội dung là của mình: không liên kết nào dẫn sang roadmap.sh (giấy phép không cho dùng lại)', () => {
  assert.doesNotMatch(doc('src/lib/lo-trinh/backend.ts').replace(/\/\*[\s\S]*?\*\//g, ''), /roadmap\.sh/i);
});

test('mã bài nào cũng có trong giáo trình, đường dẫn đếm bài từ 0 như trang bài học', () => {
  const bai = baiTheoMuc(MUC, GIAO_TRINH);
  assert.ok(Object.values(bai).filter((b) => b.length).length >= 25, 'quá ít mục dẫn tới bài của mình');
  const join = bai.join;
  assert.deepEqual(join.map((b) => b.href), ['/lesson/database?lesson=19', '/lesson/database?lesson=20',
    `/lesson/python_advanced?lesson=${join[2].no - 1}`, `/lesson/python_advanced?lesson=${join[3].no - 1}`]);
  assert.match(join[0].ten, /INNER JOIN/);
  assert.match(join[2].ten, /Merge/);
  assert.throws(() => baiTheoMuc({ x: { ten: 'x', moTa: 'x', doc: [], bai: { database: ['KHONG-CO'] } } }, GIAO_TRINH), /KHONG-CO/);
});

test('không ô nào đè nhau, không ô hay mốc nào lòi khỏi giấy', () => {
  const o = BAN_DO.o;
  for (let i = 0; i < o.length; i++) {
    const a = o[i];
    assert.ok(a.x >= 0 && a.x + a.w <= RONG && a.y >= 0 && a.y + a.h <= BAN_DO.cao, `${a.id} lòi khỏi giấy`);
    for (let j = i + 1; j < o.length; j++) {
      const b = o[j];
      assert.ok(!(a.x < b.x + b.w + 3 && b.x < a.x + a.w + 3 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1), `${a.id} đè ${b.id}`);
    }
    for (const m of BAN_DO.moc) {
      assert.ok(!(a.x < m.cx + m.w / 2 && m.cx - m.w / 2 < a.x + a.w && a.y < m.cy + 25 && m.cy - 25 < a.y + a.h), `${a.id} đè mốc "${m.ten}"`);
    }
  }
});

test('đường chính đi qua đủ mọi trạm, theo đúng thứ tự', () => {
  assert.deepEqual(BAN_DO.doan.filter((k) => k.tram).map((k) => k.tram), BAN_DO.o.filter((o) => o.loai === 'tram').map((o) => o.id));
  assert.equal(BAN_DO.doan.length, BAN_DO.o.filter((o) => o.loai === 'tram').length + BAN_DO.moc.length);
});

test('đặt nhầm mục hoặc đặt hai lần thì ném lỗi ngay khi dựng', () => {
  assert.throws(() => taoBanDo({ a: 1 }, (b) => { b.tram('b', 100, 100); }), /không có mục "b"/);
  assert.throws(() => taoBanDo({ a: 1 }, (b) => { b.tram('a', 100, 100); b.tram('a', 100, 300); }), /hai lần/);
});

function kho(dau) {
  const m = new Map(dau ? [[KHOA_LUU, dau]] : []);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
}

test('đánh dấu lưu trên máy: bật, đổi, bấm lại thì bỏ; đọc lại đúng', () => {
  const k = kho();
  let t = danhDau({}, 'join', 'xong');
  assert.deepEqual(t, { join: 'xong' });
  t = danhDau(t, 'join', 'dang');
  assert.deepEqual(t, { join: 'dang' });
  assert.equal(ghiTienDo(t, k), true);
  assert.deepEqual(docTienDo(IDS, k), { join: 'dang' });
  assert.deepEqual(danhDau(t, 'join', 'dang'), {});
});

test('dữ liệu hỏng, mục lạ hay trạng thái lạ bị bỏ qua; kho cấm ghi thì báo false', () => {
  for (const xau of ['{', '[1]', 'null', '"x"']) assert.deepEqual(docTienDo(IDS, kho(xau)), {});
  assert.deepEqual(docTienDo(IDS, kho(JSON.stringify({ join: 'xong', 'muc-da-go': 'xong', http: 'hack', api: 3, constructor: 'xong' }))), { join: 'xong' });
  assert.equal(ghiTienDo({}, { getItem: () => null, setItem: () => { throw new Error('đầy'); } }), false);
  assert.equal(ghiTienDo({}, null), false);
});

test('phần trăm chỉ đếm mục đã xong', () => {
  assert.deepEqual(tongKet(['a', 'b', 'c', 'd'], { a: 'xong', b: 'dang', c: 'bo', z: 'xong' }), { xong: 1, dang: 1, bo: 1, tong: 4, phanTram: 25 });
});

test('mọi lối vào "Lộ trình" dẫn tới /lo-trinh, không còn màn cũ trong phòng', () => {
  const engine = doc('src/components/goc-hoc/engine.js');
  assert.match(engine, /roadmap: '\/lo-trinh'/);
  assert.match(engine, /location\.hash === '#roadmap'\) return location\.replace\(TRANG\.roadmap\)/);
  assert.doesNotMatch(engine, /ROAD_DOC|r==='roadmap'\)\{/);
  assert.match(doc('src/components/ui/LofiRoomChrome.tsx'), /id: 'roadmap', label: 'Lộ trình', href: '\/lo-trinh'/);
  assert.match(doc('src/app/sitemap.ts'), /'\/lo-trinh'/);
});

test('khung trang không mang nét vẽ: chữ và biểu tượng trong SVG không thừa kế nét đứt của ô khung', () => {
  // Hai khối `.khung` (khung trang và ô khung trên bản đồ) từng trùng tên: CSS module gộp chúng thành một lớp, thẻ gốc
  // của trang nhận stroke 2.5 và dasharray 9 6, rồi mọi <text> và biểu tượng không tự khai nét đều vẽ theo.
  const css = doc('src/components/lo-trinh/lo-trinh.module.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const khoi = (ten) => [...css.matchAll(new RegExp(`(?<=^|\\})\\s*\\.${ten}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1]);
  assert.equal(khoi('khung').length, 1, 'lớp khung trang khai nhiều lần');
  assert.doesNotMatch(khoi('khung')[0], /(?:^|[;\s])(?:fill|stroke[\w-]*)\s*:/, 'khung trang mang nét vẽ');
  assert.match(khoi('khungNhom')[0] ?? '', /stroke-dasharray:\s*9 6/, 'ô khung trên bản đồ Backend mất nét đứt');
  for (const tep of ['LoTrinhView', 'TongView']) {
    const goc = [...doc(`src/components/lo-trinh/${tep}.tsx`).matchAll(/<(\w+)[^>]*className=\{styles\.khung\}/g)].map((m) => m[1]);
    assert.deepEqual(goc, ['div'], `${tep}: lớp khung trang chỉ dành cho thẻ gốc`);
  }
});
