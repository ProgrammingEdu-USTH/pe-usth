// Bấm một nút mà thứ vừa đổi nằm ngoài màn thì trên điện thoại cú bấm trông như không ăn (soát 22/12/2026, mười chỗ).
// Ca ở đây giữ luật cuộn dùng chung; việc từng màn có gọi nó hay không do e2e/dien-thoai.spec.ts canh trên trang thật.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement as h } from 'react';

import { doKeoVaoMan } from '../../src/lib/keo-vao-man.ts';
import { khoangDauDong } from '../../src/lib/khoang-dau-dong.ts';
import { mepKhuat } from '../../src/lib/mep-khuat.ts';

// 390×664: thanh trên 56px, thanh nút bắt đầu ở 575px.
const MAN = { tren: 56, duoi: 575 };
const sauCuon = (k, d) => ({ top: k.top - d, bottom: k.bottom - d });

test('khối nằm dưới thanh nút thì kéo lên vừa đủ, khối đã thấy thì đứng yên', () => {
  const the = { top: 640, bottom: 760 };
  const d = doKeoVaoMan(the, MAN, { canThay: Infinity });
  const sau = sauCuon(the, d);
  assert.ok(sau.bottom <= MAN.duoi && sau.bottom > MAN.duoi - 20, `đáy thẻ ở ${sau.bottom}, phải sát trên ${MAN.duoi}`);
  assert.equal(doKeoVaoMan({ top: 300, bottom: 500 }, MAN, { canThay: Infinity }), 0, 'thấy trọn rồi mà vẫn giật màn');
});

test('khối cao hơn màn thì cho thấy từ đầu khối, không cuộn quá', () => {
  const the = { top: 640, bottom: 2000 };
  const sau = sauCuon(the, doKeoVaoMan(the, MAN, { canThay: Infinity }));
  assert.ok(sau.top >= MAN.tren && sau.top < MAN.tren + 40, `đầu khối ở ${sau.top}`);
});

test('khối nằm phía TRÊN màn (đề chặng mới, điểm đề ôn) thì kéo xuống dưới thanh trên', () => {
  const the = { top: -900, bottom: -300 };
  const sau = sauCuon(the, doKeoVaoMan(the, MAN, { tuDau: true }));
  assert.ok(sau.top >= MAN.tren && sau.top < MAN.tren + 40, `đầu khối ở ${sau.top}, thanh trên hết ở ${MAN.tren}`);
  // Đầu khối bị che nhưng thân vẫn còn trong màn: chỉ `tuDau` mới kéo.
  assert.equal(doKeoVaoMan({ top: -100, bottom: 500 }, MAN), 0);
  assert.notEqual(doKeoVaoMan({ top: -100, bottom: 500 }, MAN, { tuDau: true }), 0);
});

test('dải cuộn ngang báo đúng phía còn nội dung khuất', () => {
  const khung = (scrollLeft) => mepKhuat({ scrollLeft, clientWidth: 300, scrollWidth: 600 });
  assert.deepEqual([khung(0), khung(150), khung(300)], ['phai', 'hai', 'trai']);
  assert.equal(mepKhuat({ scrollLeft: 0, clientWidth: 300, scrollWidth: 302 }), undefined, 'lệch 2px không phải là còn khuất');
});

test('đếm khoảng trắng đầu dòng của dòng code đã tô màu', () => {
  assert.equal(khoangDauDong('    x = 1'), 4);
  assert.equal(khoangDauDong(['  ', h('b', null, '  for'), ' i']), 4);
  assert.equal(khoangDauDong([h('b', null, 'def'), '   f():']), 0, 'khoảng trắng giữa dòng không phải thụt đầu dòng');
});
