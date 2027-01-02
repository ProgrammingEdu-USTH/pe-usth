import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import { taoBoDanhThuc } from '../../src/lib/danh-thuc-may-chu.ts';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (...p) => readFileSync(join(GOC, ...p), 'utf8');
const boChuThich = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');

function luuTruGia(truocDo = {}) {
  const kho = { ...truocDo };
  return { getItem: (k) => kho[k] ?? null, setItem: (k, v) => { kho[k] = String(v); }, kho };
}
function fetchGia() {
  const goi = [];
  const f = (url, init) => { goi.push({ url, init }); return Promise.resolve({}); };
  return { f, goi };
}

test('đánh thức: gọi đúng MỘT lần mỗi phiên, dù bộ đánh thức được dựng lại (mount hai lần)', () => {
  const luuTru = luuTruGia();
  const { f, goi } = fetchGia();
  assert.equal(taoBoDanhThuc({ fetch: f, luuTru, origin: 'https://api.x' })(), true);
  assert.equal(taoBoDanhThuc({ fetch: f, luuTru, origin: 'https://api.x' })(), false);
  const mot = taoBoDanhThuc({ fetch: f, luuTru, origin: 'https://api.x' });
  assert.equal(mot(), false);
  assert.equal(goi.length, 1, `đã gọi ${goi.length} lần`);
});

test('đánh thức: URL là <origin>/health, không cookie, không header, không đọc phản hồi', () => {
  const { f, goi } = fetchGia();
  taoBoDanhThuc({ fetch: f, luuTru: luuTruGia(), origin: 'https://api.x///' })();
  assert.equal(goi[0].url, 'https://api.x/health');
  assert.equal(goi[0].init.mode, 'no-cors');
  assert.equal(goi[0].init.credentials, 'omit', 'không được gửi cookie phiên');
  assert.equal(goi[0].init.keepalive, true);
  assert.equal(goi[0].init.cache, 'no-store');
  assert.equal(goi[0].init.headers, undefined, 'không header nào — nhất là Authorization');
  assert.equal(goi[0].init.method, undefined, 'GET mặc định');
});

test('đánh thức: lượt hỏng (reject hoặc ném đồng bộ) và sessionStorage bị chặn đều im lặng', async () => {
  const ruiRo = [];
  const onRej = (e) => ruiRo.push(e);
  process.on('unhandledRejection', onRej);
  try {
    taoBoDanhThuc({ fetch: () => Promise.reject(new Error('mạng')), luuTru: luuTruGia(), origin: 'https://api.x' })();
    assert.doesNotThrow(() => taoBoDanhThuc({
      fetch: () => { throw new TypeError('URL hỏng'); }, luuTru: luuTruGia(), origin: 'https://api.x',
    })());
    const hong = { getItem: () => { throw new Error('chặn'); }, setItem: () => { throw new Error('chặn'); } };
    const { f, goi } = fetchGia();
    const bo = taoBoDanhThuc({ fetch: f, luuTru: hong, origin: 'https://api.x' });
    assert.equal(bo(), true, 'storage chặn thì vẫn bắn được lần đầu');
    assert.equal(bo(), false, 'và cờ trong bộ nhớ chặn lần hai của CÙNG bộ');
    assert.equal(goi.length, 1);
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(ruiRo, [], 'một lượt hỏng không được thành unhandledRejection');
  } finally {
    process.off('unhandledRejection', onRej);
  }
});

test('đánh thức: không có fetch thì không làm gì', () => {
  const sao = globalThis.fetch;
  try {
    delete globalThis.fetch;
    assert.equal(taoBoDanhThuc({ luuTru: luuTruGia(), origin: 'https://api.x' })(), false);
  } finally {
    globalThis.fetch = sao;
  }
});

test('đánh thức: có MOUNT ở trang chủ và Tủ sách; KHÔNG ở trang bài học', () => {
  const trangChu = boChuThich(doc('src', 'app', 'page.tsx'));
  const tuSach = boChuThich(doc('src', 'components', 'bookshelf', 'BookshelfExtras.tsx'));
  assert.match(trangChu, /import DanhThucMayChu from '@\/components\/DanhThucMayChu'/);
  assert.match(trangChu, /<DanhThucMayChu\s*\/>/, 'trang chủ phải dựng <DanhThucMayChu />');
  assert.match(tuSach, /import DanhThucMayChu from '@\/components\/DanhThucMayChu'/);
  assert.match(tuSach, /<DanhThucMayChu\s*\/>/, 'Tủ sách phải dựng <DanhThucMayChu />');
  assert.match(boChuThich(doc('src', 'app', 'bookshelf', 'page.tsx')), /<BookshelfExtras\s*\/>/, 'trang Tủ sách phải dựng <BookshelfExtras />');
  const trangBai = boChuThich(doc('src', 'app', '(standalone)', 'lesson', 'python_advanced', 'page.tsx'));
  assert.doesNotMatch(trangBai, /DanhThucMayChu/);
});

test('đánh thức: component và hàm KHÔNG dính apiFetch (nó tự tạo tài khoản khách khi gặp 401)', () => {
  const cmp = boChuThich(doc('src', 'components', 'DanhThucMayChu.tsx'));
  const lib = boChuThich(doc('src', 'lib', 'danh-thuc-may-chu.ts'));
  assert.doesNotMatch(cmp, /apiFetch|ensureGuest/);
  assert.doesNotMatch(lib, /apiFetch|ensureGuest/);
  assert.match(cmp, /import \{ apiOrigin \} from '@\/lib\/api'/);
  assert.doesNotMatch(lib, /^\s*import\s/m, 'lib/danh-thuc-may-chu.ts không được import gì');
  assert.match(cmp, /useEffect\(\(\) => \{[\s\S]*taoBoDanhThuc\(/);
});

