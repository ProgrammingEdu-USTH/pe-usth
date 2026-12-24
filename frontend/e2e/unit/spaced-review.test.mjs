import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BAC_GIAN_CACH_MS,
  datLaiCauOn,
  docHangCho,
  HAN_CHO_MS,
  khoaOn,
  layCauOn,
  themCauSai,
  TRAN_HANG_CHO,
  xoaCauOn,
} from '../../src/lib/spaced-review.ts';

function khoGia(batDau = {}) {
  const d = { ...batDau };
  return {
    getItem: (k) => d[k] ?? null,
    setItem: (k, v) => {
      d[k] = v;
    },
    removeItem: (k) => {
      delete d[k];
    },
    _raw: d,
  };
}

const cau = (n, lessonNo, luc) => ({
  maBai: `NP${String(n).padStart(2, '0')}`,
  lessonNo,
  key: `s2-mcq-${n}`,
  question: `câu ${n}?`,
  options: [{ text: 'a', correct: true }, { text: 'b' }],
  luc,
});

test('khoá theo KHOÁ HỌC, không theo bài', () => {
  assert.equal(khoaOn('python_advanced'), 'pe-on-gian-cach-v1:python_advanced');
  assert.notEqual(khoaOn('a'), khoaOn('b'));
});

test('thêm câu sai, đọc lại được; trùng khoá thì KHÔNG thêm hai lần', () => {
  const kho = khoGia();
  themCauSai('c', cau(1, 3, 100), kho);
  themCauSai('c', cau(1, 3, 200), kho);
  assert.equal(docHangCho('c', kho).length, 1);
});

test('KHÔNG hỏi câu của chính bài đang mở', () => {
  const kho = khoGia();
  themCauSai('c', cau(1, 3, 0), kho);
  assert.equal(layCauOn('c', 3, HAN_CHO_MS + 1, kho), null);
  assert.ok(layCauOn('c', 4, HAN_CHO_MS + 1, kho));
});

test('KHÔNG hỏi câu chưa quá HAN_CHO_MS — đây là ca bắt lỗi', () => {
  const kho = khoGia();
  themCauSai('c', cau(1, 3, 1000), kho);
  assert.equal(layCauOn('c', 9, 1000 + HAN_CHO_MS - 1, kho), null, 'hỏi quá sớm');
  assert.ok(layCauOn('c', 9, 1000 + HAN_CHO_MS, kho), 'đủ hạn mà vẫn không hỏi');
});

test('trả câu CŨ NHẤT trong số đủ điều kiện', () => {
  const kho = khoGia();
  themCauSai('c', cau(1, 3, 500), kho);
  themCauSai('c', cau(2, 4, 100), kho);
  themCauSai('c', cau(3, 5, 900), kho);
  assert.equal(layCauOn('c', 9, 10_000_000, kho).key, 's2-mcq-2');
});

test('quá trần thì bỏ câu CŨ NHẤT, không bỏ câu mới', () => {
  const kho = khoGia();
  for (let i = 0; i < TRAN_HANG_CHO + 5; i += 1) themCauSai('c', cau(i, 1, i), kho);
  const ds = docHangCho('c', kho);
  assert.equal(ds.length, TRAN_HANG_CHO);
  assert.equal(ds[ds.length - 1].key, `s2-mcq-${TRAN_HANG_CHO + 4}`, 'bỏ mất câu mới nhất');
  assert.equal(ds[0].key, 's2-mcq-5', 'không bỏ đúng câu cũ nhất');
});

test('xoá sau khi hỏi xong', () => {
  const kho = khoGia();
  themCauSai('c', cau(1, 3, 0), kho);
  themCauSai('c', cau(2, 4, 0), kho);
  xoaCauOn('c', 's2-mcq-1', kho);
  assert.deepEqual(docHangCho('c', kho).map((x) => x.key), ['s2-mcq-2']);
});

test('kho hỏng / không có thì coi như hàng chờ RỖNG, không ném', () => {
  assert.deepEqual(docHangCho('c', null), []);
  assert.equal(layCauOn('c', 1, 0, null), null);
  assert.doesNotThrow(() => themCauSai('c', cau(1, 2, 0), null));
  assert.doesNotThrow(() => xoaCauOn('c', 'k', null));

  const nem = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => {},
  };
  assert.deepEqual(docHangCho('c', nem), []);
  assert.doesNotThrow(() => themCauSai('c', cau(1, 2, 0), nem));
});

test('dữ liệu rác trong kho bị LỌC, không làm màn hình trắng', () => {
  const kho = khoGia({
    [khoaOn('c')]: JSON.stringify([
      { key: 'ok', question: 'q', options: [], lessonNo: 1, luc: 0 },
      { key: 'thieu-options', question: 'q', lessonNo: 1, luc: 0 },
      { question: 'khong-co-key', options: [], lessonNo: 1, luc: 0 },
      null,
      'chuoi',
    ]),
  });
  assert.deepEqual(docHangCho('c', kho).map((x) => x.key), ['ok']);

  const hong = khoGia({ [khoaOn('c')]: '{khong-phai-json' });
  assert.deepEqual(docHangCho('c', hong), []);
  const khongPhaiMang = khoGia({ [khoaOn('c')]: '{"a":1}' });
  assert.deepEqual(docHangCho('c', khongPhaiMang), []);
});

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const doc = (p) => readFileSync(join(ROOT, p), 'utf8');
const SRC_SL = doc('frontend/src/components/python-studio/StudioLesson.tsx');
const SRC_LIB = doc('frontend/src/lib/studio-lesson.ts');

test('ô ôn đứng NGOÀI luồng màn — KHÔNG thêm một ScreenKind mới', () => {
  const khoi = SRC_LIB.split('export type ScreenKind =')[1].split(';')[0];
  assert.ok(!/'spaced'|'onGianCach'/.test(khoi), 'đã thêm ScreenKind cho ô ôn');
  assert.ok(/<OnGianCach/.test(SRC_SL), 'StudioLesson không dựng ô ôn');
});

test('chỉ hiện ở MÀN ĐẦU của bài', () => {
  assert.ok(/d\.step === 1 && cauOn/.test(SRC_SL), 'ô ôn không khoá vào màn đầu');
});

test('chỉ ghi câu sai ở LẦN ĐẦU chấm', () => {
  assert.ok(
    /!v\.correct && d\.score\?\.firstTry\?\.\[scr\.key\] === undefined/.test(SRC_SL),
    'ghi cả lần chấm lại, không chỉ lần đầu',
  );
});

test('đọc phương án bằng optionText/optionDetail, KHÔNG đọc thẳng `.text`', () => {
  const vung = SRC_SL.slice(SRC_SL.indexOf('themCauSai('), SRC_SL.indexOf('themCauSai(') + 1400);
  assert.ok(/optionText\(o\)/.test(vung) && /optionDetail\(o\)/.test(vung));
  assert.ok(!/text: o\.text/.test(vung), 'đọc thẳng o.text');
});

test('hỏi xong thì XOÁ khỏi hàng chờ', () => {
  assert.ok(/xoaCauOn\(courseId, cauOn\.key\)/.test(SRC_SL), 'không xoá sau khi hỏi xong');
});

const NGAY = 24 * 60 * 60 * 1000;

test('sai ở màn ôn: câu ở LẠI hàng chờ, và chưa hỏi lại trước 1 ngày', () => {
  const kho = khoGia();
  themCauSai('c', cau(1, 3, 0), kho, 0);
  datLaiCauOn('c', 's2-mcq-1', kho, HAN_CHO_MS);
  const ds = docHangCho('c', kho);
  assert.equal(ds.length, 1, 'câu sai ở màn ôn phải ở lại hàng chờ');
  assert.equal(ds[0].lan, 1);
  assert.equal(ds[0].han, BAC_GIAN_CACH_MS[1]);
  assert.equal(layCauOn('c', 9, HAN_CHO_MS + NGAY - 1, kho), null, 'chưa đủ 1 ngày thì chưa hỏi lại');
  assert.ok(layCauOn('c', 9, HAN_CHO_MS + NGAY, kho), 'đủ 1 ngày thì hỏi lại');
});

test('sai lần thứ hai ở màn ôn: giãn lên 3 ngày; sai lần thứ ba thì BỎ', () => {
  const kho = khoGia();
  themCauSai('c', cau(1, 3, 0), kho, 0);
  datLaiCauOn('c', 's2-mcq-1', kho, 1000);
  datLaiCauOn('c', 's2-mcq-1', kho, 2000);
  assert.equal(docHangCho('c', kho)[0].han, BAC_GIAN_CACH_MS[2]);
  assert.equal(layCauOn('c', 9, 2000 + 3 * NGAY - 1, kho), null);
  datLaiCauOn('c', 's2-mcq-1', kho, 3000);
  assert.equal(docHangCho('c', kho).length, 0, 'sai ba lần ở màn ôn thì thôi, không hỏi mãi');
});

test('hàng của bản trước (không có lan/han) vẫn dùng HAN_CHO_MS', () => {
  const kho = khoGia();
  themCauSai('c', cau(1, 3, 0), kho, 0);
  assert.equal(docHangCho('c', kho)[0].han, undefined);
  assert.equal(layCauOn('c', 9, HAN_CHO_MS - 1, kho), null);
  assert.ok(layCauOn('c', 9, HAN_CHO_MS, kho));
  datLaiCauOn('c', 'khong-co-key', kho, 5);
  assert.equal(docHangCho('c', kho).length, 1);
});

test('nơi gọi: ĐÚNG thì xoá, SAI thì xếp lại (không xoá luôn)', () => {
  assert.ok(/onXong=\{\(dung\) =>/.test(SRC_SL), 'StudioLesson phải nhận kết quả đúng/sai từ ô ôn');
  assert.ok(/if \(dung\) xoaCauOn\(courseId, cauOn\.key\)/.test(SRC_SL), 'đúng thì xoá');
  assert.ok(/else datLaiCauOn\(courseId, cauOn\.key\)/.test(SRC_SL), 'sai thì xếp lại');
  const og = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../src/components/python-studio/OnGianCach.tsx'), 'utf8');
  assert.ok(/onClick=\{\(\) => onXong\(dung\)\}/.test(og), 'OnGianCach phải truyền dung/sai cho nơi gọi');
});
