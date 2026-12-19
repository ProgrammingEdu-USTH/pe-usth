/**
 * TỐI ƯU ẢNH TRANG CHỦ TRÊN ĐIỆN THOẠI (Issue #22).
 *
 * Trước khi sửa, khung 375×812 tải ~60–62 ảnh (~884 KB), gồm room.webp 2752px
 * (gấp ~2,7× cỡ hiển thị ~1004px), toàn bộ 34 đồ vật ngoài màn (gồm corkboard
 * và mặt nạ CSS .shine của 5 cúp) và 2 lớp làm mờ room-blur.webp ẩn ban đầu.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROOT, 'src', 'components', 'goc-hoc');
const PUB = join(ROOT, 'public', 'goc-hoc');

const doc = (f) => readFileSync(join(SRC, f), 'utf8').replace(/\r/g, '');
const ROOM = doc('StudyRoom.tsx');
const SHELL = doc('shell.js');
const ENGINE = doc('engine.js');

test('ảnh đáp ứng: đủ biến thể room-1024, room-1600, front-580 và nhẹ hơn bản gốc', () => {
  const f = (name) => join(PUB, name);
  for (const name of ['room.webp', 'room-1024.webp', 'room-1600.webp', 'front.webp', 'front-580.webp']) {
    assert.ok(existsSync(f(name)), `thiếu ${name}`);
  }
  const s1024 = statSync(f('room-1024.webp')).size;
  const s1600 = statSync(f('room-1600.webp')).size;
  const sRoom = statSync(f('room.webp')).size;
  assert.ok(s1024 < s1600 && s1600 < sRoom, `kích thước room sai: ${s1024} / ${s1600} / ${sRoom}`);
  assert.ok(statSync(f('front-580.webp')).size < statSync(f('front.webp')).size, 'front-580 phải nhẹ hơn front');
});

test('ảnh LCP (.gh-cho-phong và #roomImg): đồng bộ srcset/sizes, không tải lười', () => {
  const choTag = /<img[^>]*className="gh-cho-phong"[^>]*\/>/.exec(ROOM)?.[0] || '';
  const canhTag = /<img id="roomImg"[^>]*>/.exec(SHELL)?.[0] || '';
  assert.ok(choTag && canhTag, 'không tìm thấy thẻ .gh-cho-phong hoặc #roomImg');

  const choSet = /srcSet="([^"]+)"/.exec(choTag)?.[1];
  const canhSet = /srcset="([^"]+)"/.exec(canhTag)?.[1];
  const choSizes = /sizes="([^"]+)"/.exec(choTag)?.[1];
  const canhSizes = /sizes="([^"]+)"/.exec(canhTag)?.[1];

  assert.equal(choSet, canhSet, 'srcset giữa khung giữ chỗ và #roomImg phải khớp nhau');
  assert.equal(choSizes, canhSizes, 'sizes giữa khung giữ chỗ và #roomImg phải khớp nhau');
  assert.match(canhSet || '', /room-1024\.webp 1024w/);
  assert.match(canhSet || '', /room-1600\.webp 1600w/);
  assert.doesNotMatch(choTag, /loading="lazy"/, 'khung giữ chỗ LCP không được tải lười');
  assert.doesNotMatch(canhTag, /loading="lazy"/, '#roomImg LCP không được tải lười');
  assert.match(choTag, /fetchPriority="high"/);
  assert.match(canhTag, /fetchpriority="high"/);
});

test('front dùng srcset; blurHole/blurFull hoãn tải; quanSign không tải lười', () => {
  const frontTag = /<img id="front"[^>]*>/.exec(SHELL)?.[0] || '';
  assert.match(frontTag, /srcset="[^"]*front-580\.webp 580w[^"]*"/);
  assert.match(frontTag, /sizes="[^"]+"/);

  for (const id of ['blurHole', 'blurFull']) {
    const tag = new RegExp(`<img id="${id}"[^>]*>`).exec(SHELL)?.[0] || '';
    assert.ok(tag, `thiếu #${id}`);
    assert.match(tag, /data-blur-src="\/goc-hoc\/room-blur\.webp"/);
    assert.match(tag, /loading="lazy"/);
    assert.doesNotMatch(tag, /\ssrc=/, `#${id} không được tải room-blur.webp ngay`);
  }

  const quanTag = /<img id="quanSign"[^>]*>/.exec(SHELL)?.[0] || '';
  assert.ok(quanTag, 'thiếu #quanSign');
  assert.doesNotMatch(quanTag, /loading="lazy"/, '#quanSign nằm trong khung nhìn, không tải lười');
});

test('engine.js: tải lười đồ vật và mặt nạ cúp, tách khỏi data-src quầng sáng', () => {
  assert.match(ENGINE, /<img data-item-src="\/goc-hoc\/items\/\$\{k\}\.webp" loading="lazy" alt="">/);
  assert.match(ENGINE, /<div class="shine" data-mask-src="\/goc-hoc\/items\/\$\{k\}\.webp"><\/div>/);
  assert.match(ENGINE, /function layout\(\)\{[\s\S]*?napVatTrongMan\(true\);/);
  assert.match(ENGINE, /new IntersectionObserver\(ds => ds\.forEach\(d => \{\s*if \(!d\.isIntersecting\) return;\s*napAnhVat\(d\.target, false\);/);
  assert.match(ENGINE, /async function go\(r, o=\{\}\)\{[\s\S]*?napAnhMo\(\);/);
  assert.match(ENGINE, /async function sipMug\(\)\{[\s\S]*?napAnhMo\(\);/);
  assert.match(ENGINE, /async function peekCal\(\)\{[\s\S]*?napAnhMo\(\);/);
});
