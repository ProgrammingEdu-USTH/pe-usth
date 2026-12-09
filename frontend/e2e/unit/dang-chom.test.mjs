/**
 * HÌNH CHÒM CỦA TỪNG KHOÁ (`lib/dai-thien-van/dang-chom.ts`) — các lời hứa đo được không cần trình duyệt:
 * số sao là số học phần THẬT của từng khoá, không chỉ số nào trỏ ra ngoài, tất định, và khi số học phần lệch khỏi hình
 * ghi cứng thì rơi về một đường chứ không vẽ thiếu hay thừa sao.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { dangChom, hinhCua, THONG_SO_KHOA } from '../../src/lib/dai-thien-van/dang-chom.ts';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const json = (p) => JSON.parse(readFileSync(`${GOC}${p}`, 'utf8'));

/**
 * Bốn khoá đúng như `VuTru` và Tủ sách thấy: `slug` + danh sách học phần, đọc từ hai tệp giáo trình thật chứ không
 * ghi cứng, nên thêm hay bớt một học phần ở giáo trình là test này tự thấy.
 */
function bonKhoa() {
  const py = json('src/lib/curricula.json').CURRICULA.python_advanced.modules;
  const tinh = json('src/lib/doc-courses.json');
  const hocPhan = (ds) => ds.map((m) => ({ ten: m.title, sao: m.lessons.map((_, i) => i) }));
  return [
    { slug: 'python', chom: hocPhan(py) },
    { slug: 'sql', chom: hocPhan(tinh.database.modules) },
    { slug: 'database-advanced', chom: hocPhan(tinh.database_advanced.modules) },
    { slug: 'machine-learning', chom: hocPhan(tinh.machine_learning.modules) },
  ];
}
const KHOA = bonKhoa();
const chomGia = (slug, n) => ({ slug, chom: Array.from({ length: n }, () => ({})) });

test('số sao của cả bốn khoá bằng số học phần thật, và mỗi khoá giữ đúng hình của nó', () => {
  const hinh = Object.fromEntries(KHOA.map((k) => [k.slug, hinhCua(k)]));
  assert.deepEqual(hinh, { python: 'song', sql: 'bang', 'database-advanced': 'cay', 'machine-learning': 'cum' });
  for (const k of KHOA) {
    const h = dangChom(k);
    assert.ok(k.chom.length >= 6, `${k.slug}: chỉ đọc được ${k.chom.length} học phần — bộ đọc hỏng thì ca này xanh vì rỗng`);
    assert.equal(h.d.length, k.chom.length, `${k.slug}: số sao ≠ số học phần`);
  }
  // Hình `song` là hình duy nhất co giãn: nó có đủ n−1 đoạn nối.
  assert.equal(dangChom(KHOA[0]).canh.length, KHOA[0].chom.length - 1);
});

test('mọi cạnh và nét chỉ tới sao có thật; nét đứt tới tâm cụm chỉ khi có tâm; toạ độ hữu hạn', () => {
  for (const k of KHOA) {
    const { d, canh, net, tam } = dangChom(k);
    const n = d.length;
    for (const [a, b] of canh) {
      assert.ok(Number.isInteger(a) && a >= 0 && a < n, `${k.slug}: cạnh ${a}`);
      assert.ok(Number.isInteger(b) && b >= 0 && b < n, `${k.slug}: cạnh ${b}`);
      assert.notEqual(a, b, `${k.slug}: cạnh nối một sao với chính nó`);
    }
    for (const [a, b] of net) {
      assert.ok(Number.isInteger(a) && a >= 0 && a < n, `${k.slug}: nét ${a}`);
      // số thứ hai âm = tâm cụm: -1 → tam[0], -2 → tam[1]
      const hopLe = b >= 0 ? b < n : Number.isInteger(b) && -b <= tam.length;
      assert.ok(hopLe, `${k.slug}: nét tới ${b} (có ${tam.length} tâm)`);
    }
    for (const p of [...d, ...tam]) assert.ok(p.length === 2 && p.every(Number.isFinite), `${k.slug}: toạ độ lạ ${p}`);
  }
  assert.equal(dangChom(KHOA[3]).tam.length, 2, 'Machine Learning có hai tâm cụm');
  assert.deepEqual(KHOA.slice(0, 3).map((k) => dangChom(k).tam.length), [0, 0, 0]);
});

test('tất định: gọi hai lần ra cùng kết quả, và kết quả không dùng chung bộ nhớ giữa hai lần gọi', () => {
  for (const k of KHOA) {
    const a = dangChom(k);
    const b = dangChom(k);
    assert.deepEqual(a, b, k.slug);
    assert.notEqual(a.d, b.d, `${k.slug}: hai lần gọi dùng chung một mảng`);
  }
});

test('số học phần lệch khỏi hình ghi cứng (13 / 12 / 6) thì rơi về một đường n sao, không vẽ thiếu hay thừa', () => {
  for (const [slug, dung] of [['sql', 13], ['database-advanced', 12], ['machine-learning', 6]]) {
    assert.notEqual(hinhCua(chomGia(slug, dung)), 'song', `${slug} với đúng ${dung} học phần phải giữ hình riêng`);
    for (const n of [dung - 1, dung + 1, 1, 0, 40]) {
      const k = chomGia(slug, n);
      assert.equal(hinhCua(k), 'song', `${slug} với ${n} học phần`);
      const h = dangChom(k);
      assert.equal(h.d.length, n, `${slug} với ${n} học phần: số sao`);
      assert.equal(h.canh.length, Math.max(0, n - 1));
      assert.deepEqual([h.net.length, h.tam.length], [0, 0], `${slug}: hình rơi về không còn nét đứt hay tâm cụm`);
      for (const p of h.d) assert.ok(p.every(Number.isFinite), `${slug} với ${n} học phần: toạ độ ${p}`);
    }
  }
  // khoá lạ (giáo trình thêm khoá mà bảng chưa khai) cũng không vỡ
  assert.equal(hinhCua(chomGia('khong-co', 5)), 'song');
  assert.equal(dangChom(chomGia('khong-co', 5)).d.length, 5);
});

test('hướng vùng trời và màu của bốn khoá: hợp lệ, và không hai khoá nào trùng nhau', () => {
  const ten = Object.keys(THONG_SO_KHOA);
  assert.deepEqual(ten.sort(), KHOA.map((k) => k.slug).sort(), 'bảng thông số phải đúng bốn khoá của Tủ sách');
  for (const [slug, t] of Object.entries(THONG_SO_KHOA)) {
    assert.match(t.mau, /^#[0-9A-F]{6}$/, slug);
    assert.ok(t.huong[0] >= -180 && t.huong[0] <= 180, `${slug}: phương vị ${t.huong[0]}`);
    assert.ok(t.huong[1] > 0 && t.huong[1] <= 90, `${slug}: độ cao ${t.huong[1]} (vùng trời phải ở trên đường chân trời)`);
  }
  const khac = (f) => new Set(Object.values(THONG_SO_KHOA).map(f)).size;
  assert.equal(khac((t) => t.mau), 4, 'hai khoá trùng màu');
  assert.equal(khac((t) => t.huong.join()), 4, 'hai khoá trùng hướng');
  assert.equal(khac((t) => t.hinh), 4, 'hai khoá trùng hình');
});
