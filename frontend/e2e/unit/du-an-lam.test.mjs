// MINI PROJECT: lưu tiến độ trên máy, nối vào bản đồ và vào trang, không gọi mạng.
//
// VÌ SAO CÓ CỔNG NÀY. Hai điều im lặng dễ hỏng: (1) bản lưu cũ của người học bị chạy với đề mới rồi báo "đã xong" sai
// khi đề đổi; (2) số chặng/phiên bản mà bản đồ biết lệch với đề thật nên thẻ "x/6 chặng" nói sai. Và một lời hứa phải giữ:
// kết quả KHÔNG rời máy người học (ca thử nằm trong trang nên máy chủ không chấm lại được, ta không giả vờ có).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { BAO_CAO_DOANH_THU as DU, DU_AN_LAM } from '../../src/lib/du-an/bao-cao-doanh-thu.ts';
import { TRAN_CODE, changTiep, docTienDoLam, ghiTienDoLam, khoaLuu } from '../../src/lib/du-an/tien-do.ts';
import { DU_AN } from '../../src/lib/lo-trinh/du-an.ts';

const doc = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const kho = (dau = {}) => { const m = new Map(Object.entries(dau)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, m }; };

test('ghi rồi đọc lại đúng; mặc định trống', () => {
  const k = kho();
  assert.deepEqual(docTienDoLam(DU, k), { code: null, xong: [] });
  assert.equal(ghiTienDoLam(DU, { code: 'x = 1', xong: ['doc-bang', 'theo-mon'] }, k), true);
  assert.deepEqual(docTienDoLam(DU, k), { code: 'x = 1', xong: ['doc-bang', 'theo-mon'] });
  assert.ok(k.m.has(khoaLuu(DU.id)));
});

test('đổi phiên bản đề thì bản lưu cũ bị bỏ cả code lẫn chặng đã xong', () => {
  const k = kho();
  ghiTienDoLam(DU, { code: 'cũ', xong: ['doc-bang'] }, k);
  assert.deepEqual(docTienDoLam({ ...DU, phienBan: DU.phienBan + 1 }, k), { code: null, xong: [] });
});

test('dữ liệu hỏng, chặng đã gỡ, trùng lặp và code quá dài đều bị bỏ qua, không ném', () => {
  const dat = (v) => kho({ [khoaLuu(DU.id)]: v });
  for (const hong of ['', '{', 'null', '[]', '"x"', '42']) assert.deepEqual(docTienDoLam(DU, dat(hong)), { code: null, xong: [] });
  const r = docTienDoLam(DU, dat(JSON.stringify({ v: DU.phienBan, code: 'a', xong: ['doc-bang', 'doc-bang', 'khong-co', 7, null] })));
  assert.deepEqual(r, { code: 'a', xong: ['doc-bang'] });
  assert.equal(docTienDoLam(DU, dat(JSON.stringify({ v: DU.phienBan, code: 'x'.repeat(TRAN_CODE + 1), xong: [] }))).code, null);
  assert.equal(docTienDoLam(DU, dat(JSON.stringify({ v: DU.phienBan, code: 5, xong: 'rác' }))).code, null);
  // trình duyệt chặn lưu: ném lỗi ở getItem/setItem không làm sập, và `ghi` báo false để giao diện nói thật
  const chan = { getItem() { throw new Error('chặn'); }, setItem() { throw new Error('chặn'); } };
  assert.deepEqual(docTienDoLam(DU, chan), { code: null, xong: [] });
  assert.equal(ghiTienDoLam(DU, { code: 'a', xong: [] }, chan), false);
  assert.equal(ghiTienDoLam(DU, { code: 'a', xong: [] }, null), false);
  // ghi cắt code ở trần, không để một file khổng lồ phình localStorage
  const k = kho();
  ghiTienDoLam(DU, { code: 'y'.repeat(TRAN_CODE + 500), xong: [] }, k);
  assert.equal(JSON.parse(k.m.get(khoaLuu(DU.id))).code.length, TRAN_CODE);
});

test('chặng mở mặc định là chặng đầu tiên chưa xong; xong hết thì ở chặng cuối', () => {
  assert.equal(changTiep(DU, []), 0);
  assert.equal(changTiep(DU, ['doc-bang', 'theo-mon']), 2);
  assert.equal(changTiep(DU, ['theo-mon']), 0, 'không nhảy cóc qua chặng chưa xong');
  assert.equal(changTiep(DU, DU.chang.map((c) => c.id)), DU.chang.length - 1);
});

test('bản đồ biết đúng project và phiên bản: số liệu ở lo-trinh/du-an.ts khớp đề thật', () => {
  const co = DU_AN.filter((d) => d.lam);
  assert.deepEqual(co.map((d) => d.id), ['bao-cao-doanh-thu'], 'chỉ project 1 có mini project');
  for (const d of co) {
    const that = DU_AN_LAM[d.lam.id];
    assert.ok(that, `${d.id}: không có đề ở lib/du-an`);
    assert.equal(d.lam.phienBan, that.phienBan, 'phiên bản bản đồ biết lệch đề: thẻ tiến độ sẽ đọc nhầm bản lưu');
    assert.deepEqual(d.lam.chang.map((c) => c.id), that.chang.map((c) => c.id));
  }
});

test('trang và giao diện: route tĩnh có generateStaticParams, 404 cho id lạ, chấm bằng bộ chạy của bài học, KHÔNG gọi mạng', () => {
  const trang = doc('src/app/du-an/[id]/page.tsx'), view = doc('src/components/du-an/DuAnLamView.tsx'), ban = doc('src/components/lo-trinh/DuAnView.tsx'), css = doc('src/components/du-an/du-an.module.css');
  assert.match(trang, /generateStaticParams/);
  assert.match(trang, /dynamicParams = false/);
  assert.match(trang, /Object\.hasOwn\(DU_AN_LAM, id\)/);
  assert.match(trang, /notFound\(\)/);
  assert.match(view, /new PyodideRunner\(\)/);
  assert.match(view, /code: `\$\{code\}\\n\\n\\n\$\{chang\.noi\}`/, 'bộ nối của chặng phải được nối vào cuối file người học');
  assert.match(view, /dataFiles: du\.dataFiles/);
  assert.match(view, /!res\.error && res\.tests\.length === chang\.tests\.length && res\.tests\.every\(\(t\) => t\.passed\)/, 'chỉ đánh dấu xong khi mọi ca đạt và không lỗi');
  assert.doesNotMatch(view, /apiFetch|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/, 'kết quả không được rời máy người học');
  assert.match(view, /PHAN_HOI_CHAM/);
  assert.match(ban, /href=\{`\/du-an\/\$\{lam\.id\}`\}/);
  assert.match(css, /\.nutChay,\s*\n\.nutPhu\s*\{[^}]*min-height: 44px/s);
  assert.match(css, /\.phu summary\s*\{[^}]*min-height: 44px/s);
  assert.match(css, /\.nutChang\s*\{[^}]*min-height: 52px/s);
});
