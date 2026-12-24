import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  countdownSeconds,
  needsLinkConfirm,
  IDE_AUTOSAVE_KEY,
  IDE_COUNTDOWN_FROM_MS,
  IDE_RUN_TIMEOUT_MS,
  MAX_IDE_AUTOSAVE_CHARS,
  clearIdeCode,
  loadIdeCode,
  pickIdeOpeningCode,
  saveIdeCode,
} from '../../src/lib/ide-runner.ts';

const MAC_DINH = 'print("Xin chào")\n';

function khoGia(banDau = {}) {
  const o = { ...banDau };
  return {
    o,
    getItem: (k) => (k in o ? o[k] : null),
    setItem: (k, v) => {
      o[k] = String(v);
    },
    removeItem: (k) => {
      delete o[k];
    },
  };
}

const khoNem = {
  getItem() {
    throw new DOMException('The operation is insecure.', 'SecurityError');
  },
  setItem() {
    throw new DOMException('QuotaExceededError', 'QuotaExceededError');
  },
  removeItem() {
    throw new DOMException('The operation is insecure.', 'SecurityError');
  },
};

test('đếm ngược: còn sớm thì KHÔNG hiện gì', () => {
  assert.equal(countdownSeconds(0), null);
  assert.equal(countdownSeconds(3_000), null);
  assert.equal(countdownSeconds(IDE_RUN_TIMEOUT_MS - IDE_COUNTDOWN_FROM_MS - 1), null);
});

test('đếm ngược: bật đúng tại mốc 5 giây cuối', () => {
  assert.equal(countdownSeconds(IDE_RUN_TIMEOUT_MS - IDE_COUNTDOWN_FROM_MS), 5);
});

test('đếm ngược: nửa giây cuối hiện 1, không hiện 0', () => {
  assert.equal(countdownSeconds(IDE_RUN_TIMEOUT_MS - 500), 1);
  assert.equal(countdownSeconds(IDE_RUN_TIMEOUT_MS - 1), 1);
});

test('đếm ngược: quá giờ thì kẹp về 0, không bao giờ âm', () => {
  assert.equal(countdownSeconds(IDE_RUN_TIMEOUT_MS), 0);
  assert.equal(countdownSeconds(IDE_RUN_TIMEOUT_MS + 4_000), 0);
});

test('đếm ngược: đồng hồ cho số rác thì im, không đoán', () => {
  assert.equal(countdownSeconds(Number.NaN), null);
  assert.equal(countdownSeconds(-1), null);
  assert.equal(countdownSeconds(Number.POSITIVE_INFINITY), null);
});

test('đếm ngược: trần riêng cho người gọi vẫn được tôn trọng', () => {
  assert.equal(countdownSeconds(1_000, 5_000), 4);
  assert.equal(countdownSeconds(1_000, 30_000), null);
});

test('mốc đếm ngược phải NGẮN HƠN trần chạy, không thì đếm suốt cả lần chạy', () => {
  assert.ok(
    IDE_COUNTDOWN_FROM_MS < IDE_RUN_TIMEOUT_MS,
    `${IDE_COUNTDOWN_FROM_MS} phải nhỏ hơn ${IDE_RUN_TIMEOUT_MS}`,
  );
});

test('`#code=` THẮNG bản tự lưu — nút "Thử ngay trong IDE" phải cho ra mã của BÀI', () => {
  const r = pickIdeOpeningCode({
    hashCode: 'print("mã của bài học")',
    savedCode: 'print("mã cũ của tôi")',
    defaultCode: MAC_DINH,
  });
  assert.equal(r.code, 'print("mã của bài học")');
  assert.equal(r.source, 'hash');
});

test('`#code=` thắng kể cả khi bản tự lưu dài hơn / mới hơn', () => {
  const r = pickIdeOpeningCode({
    hashCode: 'x = 1',
    savedCode: 'y = 2\n'.repeat(500),
    defaultCode: MAC_DINH,
  });
  assert.equal(r.code, 'x = 1');
  assert.equal(r.source, 'hash');
});

test('hash méo (ide-handoff trả null) thì tới lượt bản tự lưu', () => {
  const r = pickIdeOpeningCode({ hashCode: null, savedCode: 'a = 1', defaultCode: MAC_DINH });
  assert.equal(r.code, 'a = 1');
  assert.equal(r.source, 'autosave');
});

test('hash rỗng / chỉ khoảng trắng KHÔNG tính là có bàn giao', () => {
  for (const h of ['', '   \n\t ']) {
    const r = pickIdeOpeningCode({ hashCode: h, savedCode: 'a = 1', defaultCode: MAC_DINH });
    assert.equal(r.source, 'autosave', `hash ${JSON.stringify(h)} lại thắng`);
  }
});

test('bản tự lưu TRÙNG ví dụ mặc định thì không phải "khôi phục"', () => {
  const r = pickIdeOpeningCode({ hashCode: null, savedCode: MAC_DINH, defaultCode: MAC_DINH });
  assert.equal(r.code, MAC_DINH);
  assert.equal(r.source, 'default');
});

test('bản tự lưu rỗng / chỉ khoảng trắng → ví dụ mặc định, không mở editor trắng', () => {
  for (const s of [null, undefined, '', '  \n  ']) {
    const r = pickIdeOpeningCode({ hashCode: null, savedCode: s, defaultCode: MAC_DINH });
    assert.equal(r.code, MAC_DINH, `savedCode ${JSON.stringify(s)} ra mã rỗng`);
    assert.equal(r.source, 'default');
  }
});

test('vòng ghi → đọc hoạt động thật (nếu ca này đạt mà ca "ném" cũng đạt thì mới có nghĩa)', () => {
  const kho = khoGia();
  saveIdeCode('for i in range(3): print(i)', kho);
  assert.equal(kho.o[IDE_AUTOSAVE_KEY], 'for i in range(3): print(i)');
  assert.equal(loadIdeCode(kho), 'for i in range(3): print(i)');
  clearIdeCode(kho);
  assert.equal(loadIdeCode(kho), null);
});

test('localStorage ném lúc ĐỌC: trả null, không ném ra ngoài', () => {
  assert.equal(loadIdeCode(khoNem), null);
});

test('localStorage ném lúc GHI: im lặng, không ném ra ngoài', () => {
  assert.doesNotThrow(() => saveIdeCode('x = 1', khoNem));
});

test('localStorage ném lúc XOÁ: im lặng, không ném ra ngoài', () => {
  assert.doesNotThrow(() => clearIdeCode(khoNem));
});

test('không có localStorage (kho = null) thì trang vẫn chạy, chỉ là không nhớ', () => {
  assert.equal(loadIdeCode(null), null);
  assert.doesNotThrow(() => saveIdeCode('x = 1', null));
  assert.doesNotThrow(() => clearIdeCode(null));
});

test('mã dài quá trần: KHÔNG ghi, và XOÁ bản cũ', () => {
  const kho = khoGia({ [IDE_AUTOSAVE_KEY]: 'x = 1' });
  saveIdeCode('#'.repeat(MAX_IDE_AUTOSAVE_CHARS + 1), kho);
  assert.equal(loadIdeCode(kho), null);
  assert.equal(IDE_AUTOSAVE_KEY in kho.o, false);
});

test('bản lưu dài quá trần (do bản code khác ghi) thì không tin', () => {
  const kho = khoGia({ [IDE_AUTOSAVE_KEY]: '#'.repeat(MAX_IDE_AUTOSAVE_CHARS + 1) });
  assert.equal(loadIdeCode(kho), null);
});

test('đúng trần thì vẫn lưu được — trần là trần, không phải trần trừ một', () => {
  const kho = khoGia();
  const vuaDu = '#'.repeat(MAX_IDE_AUTOSAVE_CHARS);
  saveIdeCode(vuaDu, kho);
  assert.equal(loadIdeCode(kho), vuaDu);
});

test('needsLinkConfirm: hỏi khi mã đến TỪ LINK LẠ', () => {
  assert.equal(needsLinkConfirm('hash', 'https://ke-la.example/bai'), true);
});

test('needsLinkConfirm: KHÔNG hỏi về mã của chính người học', () => {
  for (const nguon of ['autosave', 'default']) {
    assert.equal(
      needsLinkConfirm(nguon, 'https://ke-la.example/bai'),
      false,
      `source=${nguon} là mã của chính họ, hỏi là làm phiền vô cớ`,
    );
  }
});

const DAY = 'https://www.programmingedu.io.vn';
globalThis.location = { origin: DAY };

test('needsLinkConfirm: link TỪ CHÍNH origin này thì không hỏi — ca bắt lỗi', () => {
  const day = DAY;
  assert.equal(needsLinkConfirm('hash', `${day}/lesson/python_advanced?lesson=5`), false);
  assert.equal(needsLinkConfirm('hash', `${day}/`), false);
});

test('needsLinkConfirm: referrer RỖNG vẫn hỏi', () => {
  for (const rong of ['', null, undefined]) {
    assert.equal(needsLinkConfirm('hash', rong), true, `referrer=${String(rong)}`);
  }
});

test('needsLinkConfirm: so bằng ORIGIN chuẩn hoá, không bằng startsWith', () => {
  const host = DAY.replace(/^https?:\/\//, '');
  for (const gia of [
    `https://${host}.ke-tan-cong.com/bai`,
    `https://ke-tan-cong.com/?x=${DAY}`,
    'khong-phai-url',
    'javascript:void 0',
  ]) {
    assert.equal(needsLinkConfirm('hash', gia), true, `referrer=${gia}`);
  }
});

test('TryItButton phải để `rel="noopener"`, không `noreferrer`', () => {
  const src = readFileSync(
    new URL('../../src/components/lesson-chrome/TryItButton.tsx', import.meta.url),
    'utf8',
  );
  const m = /rel="([^"]*)"/.exec(src);
  assert.ok(m, 'không tìm thấy thuộc tính rel của nút');
  assert.equal(m[1], 'noopener');
});

