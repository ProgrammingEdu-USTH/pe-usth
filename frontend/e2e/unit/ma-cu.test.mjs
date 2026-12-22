// Mã bị một nút thay chỗ phải lấy lại được, kể cả sau vài lần thay liền nhau (lib/ma-cu.ts, dùng ở /ide và ở bài tập chấm).
import assert from 'node:assert/strict';
import test from 'node:test';

import { IDE_MA_CU_KEY, loadIdeMaCu, MAX_IDE_AUTOSAVE_CHARS, saveIdeMaCu } from '../../src/lib/ide-runner.ts';
import { catMa, layMaCu } from '../../src/lib/ma-cu.ts';

test('cất thêm một bản không đè bản đang giữ, bản mới nhất ra trước', () => {
  const ds = catMa(catMa([], 'cua toi'), 'ban sau');
  assert.deepEqual(layMaCu(ds, null), { ma: 'ban sau', conLai: ['cua toi'] });
  assert.deepEqual(catMa(ds, 'cua toi'), ['ban sau', 'cua toi'], 'bản trùng chữ thì chuyển lên, không nhân đôi');
  assert.equal(catMa(catMa(ds, 'c'), 'd').length, 3, 'không phình vô hạn trong localStorage');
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
