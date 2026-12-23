// Mã bị một nút thay chỗ phải lấy lại được, kể cả sau vài lần thay liền nhau (lib/ma-cu.ts, dùng ở /ide và ở bài tập chấm).
import assert from 'node:assert/strict';
import test from 'node:test';

import { coDauLa, decodeIdeCode, ideCodeHref, readIdeCodeFromHash, themDauLa } from '../../src/lib/ide-handoff.ts';
import { docDauLa, ghiDauLa, IDE_MA_CU_KEY, loadIdeMaCu, MAX_IDE_AUTOSAVE_CHARS, saveIdeMaCu } from '../../src/lib/ide-runner.ts';
import { catMa, gopMaCu, layMaCu } from '../../src/lib/ma-cu.ts';

test('cất thêm một bản không đè bản đang giữ, bản mới nhất ra trước', () => {
  const ds = catMa(catMa([], 'cua toi'), 'ban sau');
  assert.deepEqual(layMaCu(ds, null), { ma: 'ban sau', conLai: ['cua toi'] });
  assert.deepEqual(catMa(ds, 'cua toi'), ['ban sau', 'cua toi'], 'bản trùng chữ thì chuyển lên, không nhân đôi');
  // Bản đầu là bài tự viết; mỗi lần sửa một chữ trong lời giải rồi xem lại là thêm một bản, từng đẩy bài đó ra ngoài.
  const giai = Array.from({ length: 20 }, (_, i) => `loi giai ${i}`);
  const nhieu = giai.reduce(catMa, ['cua toi']);
  assert.deepEqual([nhieu[0], nhieu.at(-1), nhieu.length], ['cua toi', 'loi giai 19', 10], 'giữ bản đầu, không phình vô hạn');
  assert.equal(layMaCu([], 'dang mo'), null);
});

test('bấm "Lấy lại" nhiều lần thì đi vòng qua mọi bản, không cú bấm nào làm mất chữ', () => {
  const tatCa = new Set(['a', 'b', 'dang sua']);
  let dang = 'dang sua';
  let ds = ['a', 'b'];
  const daThay = [];
  for (let i = 0; i < 3; i++) {
    const r = layMaCu(ds, dang);
    [dang, ds] = [r.ma, r.conLai];
    daThay.push(dang);
    assert.deepEqual(new Set([dang, ...ds]), tatCa, `mất chữ ở lần bấm ${i + 1}`);
  }
  assert.deepEqual(daThay, ['b', 'a', 'dang sua']);
  // Chỗ cất đã đầy, lấy lại một, hai lần để xem rồi lại chọn ví dụ: bản vừa rời ô từng là bản bị đẩy ra ngoài.
  for (const soLan of [1, 2]) {
    let [o, cat] = ['moi viet', Array.from({ length: 10 }, (_, i) => `v${i}`)];
    for (let i = 0; i < soLan; i++) ({ ma: o, conLai: cat } = layMaCu(cat, o));
    assert.ok(catMa(cat, o).includes('moi viet'), `${soLan} lần`);
  }
});

test('các bản đã cất ở /ide sống qua lần tải lại; kho hỏng hay dữ liệu lạ thì coi như không có', () => {
  const o = {};
  const kho = { getItem: (k) => o[k] ?? null, setItem: (k, v) => void (o[k] = v), removeItem: (k) => void delete o[k] };
  saveIdeMaCu(['x = 1', 'y = 2'], kho);
  assert.deepEqual(loadIdeMaCu(kho), ['x = 1', 'y = 2']);
  saveIdeMaCu([], kho);
  assert.equal(IDE_MA_CU_KEY in o, false, 'hết bản nào thì dọn khoá, không để lại "[]"');

  for (const rac of ['{hỏng', '"chuoi"', 'null', '[1, null, "  "]', JSON.stringify(['x'.repeat(MAX_IDE_AUTOSAVE_CHARS + 1)])]) {
    o[IDE_MA_CU_KEY] = rac;
    assert.deepEqual(loadIdeMaCu(kho), [], rac.slice(0, 20));
  }
  const nem = () => { throw new Error('bị chặn'); };
  assert.deepEqual(loadIdeMaCu({ getItem: nem, setItem: nem, removeItem: nem }), []);
  assert.doesNotThrow(() => saveIdeMaCu(['x'], { getItem: nem, setItem: nem, removeItem: nem }));
});

test('mã từ link lạ mang dấu theo cả hai đường: chỗ lưu trên máy và địa chỉ trang', () => {
  for (const la of [true, false]) assert.deepEqual(docDauLa(ghiDauLa('x = 1', la)), { ma: 'x = 1', la });
  const href = ideCodeHref('x = 1');
  const hash = (h) => h.slice(h.indexOf('#'));
  assert.equal(coDauLa(hash(href)), false);
  assert.equal(coDauLa(hash(themDauLa(href))), true);
  assert.equal(readIdeCodeFromHash(hash(themDauLa(href))), 'x = 1', 'dấu không được làm hỏng đoạn mã đi cùng');
  // Link không tự mang dấu vào trong mã được, nên không giả làm mã đã được đánh dấu hay bỏ dấu.
  assert.equal(decodeIdeCode(Buffer.from('\u0001x = 1').toString('base64url')), null);
});

test('hai thẻ /ide cùng mở: bản thẻ kia vừa cất không bị danh sách của thẻ này ghi đè', () => {
  assert.deepEqual(gopMaCu(['cua toi', 'the kia'], ['cua toi', 'the nay']), ['cua toi', 'the kia', 'the nay']);
  assert.deepEqual(gopMaCu(['cua toi', 'the kia'], ['cua toi']), ['the kia', 'cua toi'], '"Lấy lại" trả bản của thẻ này');
  assert.deepEqual(gopMaCu([], ['cua toi']), ['cua toi']);
  assert.deepEqual(gopMaCu(['the kia'], []), ['the kia']);
});
