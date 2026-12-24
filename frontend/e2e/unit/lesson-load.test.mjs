import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { la403ChuaGhiDanh } from '../../src/lib/lesson-load.ts';

const NGUON = readFileSync(
  new URL('../../src/components/python-studio/useLessonData.ts', import.meta.url),
  'utf8',
);

test('nhận 403 theo SỐ — ca backend không kèm message', () => {
  assert.equal(la403ChuaGhiDanh(new Error('Không thể kết nối (403).')), true);
});

test('nhận 403 theo CÂU của backend — ca có message', () => {
  assert.equal(la403ChuaGhiDanh(new Error('Bạn chưa đăng ký khóa học này')), true);
  assert.equal(la403ChuaGhiDanh(new Error('BẠN CHƯA ĐĂNG KÝ KHÓA HỌC NÀY')), true);
});

test('KHÔNG nuốt lỗi thật — đây là ca bắt lỗi', () => {
  for (const msg of [
    'Không thể kết nối (500).',
    'Không thể kết nối (404).',
    'Bài học này cần phiên đăng nhập hợp lệ từ API.',
    'Failed to fetch',
    'Không tìm thấy bài học',
  ]) {
    assert.equal(la403ChuaGhiDanh(new Error(msg)), false, msg);
  }
});

test('không khớp 403 nằm trong một con số khác', () => {
  assert.equal(la403ChuaGhiDanh(new Error('Không thể kết nối (4030).')), false);
  assert.equal(la403ChuaGhiDanh(new Error('lesson 4031 lỗi (500)')), false);
});

test('thứ không phải Error thì trả false, không ném', () => {
  for (const x of [null, undefined, '403', 403, {}, { message: '403' }]) {
    assert.equal(la403ChuaGhiDanh(x), false, String(x));
  }
});

test('BỐN lượt gọi lúc mở bài nằm trong MỘT Promise.all', () => {
  const m = /const \[profile, enrolledBody, contentDau, dongY\] = await Promise\.all\(\[([\s\S]*?)\]\);/
    .exec(NGUON);
  assert.ok(m, 'không thấy bốn lượt gọi trong một Promise.all — đã quay về tuần tự?');
  for (const can of [
    "json('/api/user')",
    "json('/api/enrolled')",
    'jsonChoPhep403(duongContent)',
    'napTrangThaiDongY()',
  ]) {
    assert.ok(m[1].includes(can), `thiếu ${can} trong Promise.all`);
  }
});

test('lượt content song song được DÙNG LẠI, không gọi lần hai vô cớ', () => {
  assert.match(NGUON, /let noiDung = contentDau;/);
  assert.match(NGUON, /const payload = noiDung \?\? \(await json\(duongContent\)\);/);
});

test('người mới: ghi danh xong thì đọc danh sách và nội dung CÙNG LÚC, lượt nội dung hỏng không chặn bài', () => {
  const sau = NGUON.slice(NGUON.indexOf('/enroll`'));
  assert.match(
    sau,
    /await Promise\.all\(\[\s*json\('\/api\/enrolled'\),\s*noiDung \?\? json\(duongContent\)\.catch\(\(\) => null\),\s*\]\)/,
  );
});
