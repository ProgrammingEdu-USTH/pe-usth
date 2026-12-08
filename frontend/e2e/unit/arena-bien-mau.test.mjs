/**
 * MÀU CỦA ĐẤU TRƯỜNG đi qua biến (`public/goc-hoc/may-tinh/arena/*.css`).
 *
 * VÌ SAO CÓ TỆP NÀY: giao diện Đài thiên văn đổi Đấu trường bằng cách ghi đè biến. Một màu cứng sót lại là một chỗ giữ
 * màu lofi giữa phòng đêm; một `var()` gõ sai thì cả khai báo mất hiệu lực, mà phần lớn màn (phòng thi, kết quả, hộp
 * đối chiếu) không nằm trong ảnh đối chứng nào.
 *
 * ABLATION (số ca đỏ) ghi trong commit.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const doc = (ten) =>
  readFileSync(new URL(`../../public/goc-hoc/may-tinh/arena/${ten}`, import.meta.url), 'utf8')
    .replace(/\r/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');
const CSS = `${doc('arena-base.css')}\n${doc('arena.css')}`;

const KHAI_BAO = /--[a-z0-9-]+\s*:[^;{}]*(?=[;}]|\n)/g;

test('màu cứng chỉ nằm ở chỗ khai báo biến', () => {
  // `::backdrop` của trình duyệt cũ không thừa hưởng biến từ hộp thoại nên giữ màu làm dự phòng trong var().
  const dung = CSS.replace(KHAI_BAO, '').replace(/var\(--ar-backdrop,rgba\([^)]*\)\)/, '');
  assert.deepEqual(dung.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d[^)]*\)/g), null);
});

test('mọi biến được dùng đều được khai trong hai tệp của Đấu trường', () => {
  const khai = new Set([...CSS.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const dung = [...CSS.matchAll(/var\(\s*(--[a-z0-9-]+)\s*(,?)/g)];
  assert.ok(dung.length > 150, `chỉ thấy ${dung.length} lời gọi var()`);
  const thieu = dung.filter(([, ten, duPhong]) => !duPhong && !khai.has(ten)).map(([, ten]) => ten);
  assert.deepEqual([...new Set(thieu)], []);
});
