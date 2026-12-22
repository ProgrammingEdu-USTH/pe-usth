/**
 * MÁY TÍNH GÓC HỌC: app nào cũng phải có HÌNH.
 *
 * VÌ SAO FILE NÀY TỒN TẠI: `main` bỏ Arena giả (eaeb9d8) và xoá luôn `ICON.arena`; commit Arena thật của nhánh
 * `test` (f481e60) lại coi hình đó còn nguyên, nên git ghép không báo xung đột. `renderIcons()` nối thẳng
 * `${ICON[k]}` vào HTML, thiếu hình thì ra chữ "undefined" ở biểu tượng trên màn và ở Dock (chủ dự án báo
 * 02/12/2026). Ca dưới đọc `mac.js` và đòi mọi khoá của `APPS` có trong `ICON`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const MAC = readFileSync(join(HERE, '..', '..', 'public', 'goc-hoc', 'may-tinh', 'mac.js'), 'utf8').replace(/\r/g, '');

test('mọi app trong APPS của máy tính đều có hình SVG trong ICON (không in "undefined")', () => {
  const apps = MAC.match(/^const APPS=\{([^}]*)\};/m);
  assert.ok(apps, 'không tìm thấy dòng `const APPS={…};` trong mac.js');
  const khoaApp = [...apps[1].matchAll(/(\w+):"/g)].map((m) => m[1]);
  assert.ok(khoaApp.length >= 4, `APPS chỉ có ${khoaApp.length} khoá — regex đọc sai?`);

  const khoiIcon = MAC.match(/^const ICON=\{\n([\s\S]*?)\};$/m);
  assert.ok(khoiIcon, 'không tìm thấy khối `const ICON={…};` trong mac.js');
  const khoaIcon = [...khoiIcon[1].matchAll(/^ (\w+):`<svg /gm)].map((m) => m[1]);

  const thieu = khoaApp.filter((k) => !khoaIcon.includes(k));
  assert.deepEqual(thieu, [], `app thiếu hình: ${thieu.join(', ')} — biểu tượng và Dock sẽ in chữ "undefined"`);
  assert.ok(khoaApp.includes('arena'), 'Đấu trường phải có trong APPS');
});

test('Sổ Học: nút tên bài mở đúng bài đó trong giáo trình', () => {
  const khoa = JSON.parse(readFileSync(join(HERE, '..', '..', '..', 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8')).lessons;
  const thuTu = new Map(khoa.map((l) => [l.lesson_code, l.sort_order - 1]));
  const dau = Function(`return ${MAC.match(/^const BAI_DAU=(\{[^}]*\});/m)[1]}`)();
  const tuDien = MAC.slice(MAC.indexOf('const DICT'), MAC.indexOf('const SUBJECTS'));
  const ma = [...tuDien.matchAll(/"([A-Z]{2})(\d\d) · [^"]*"\]/g)];
  assert.ok(ma.length >= 40, `chỉ đọc được ${ma.length} mục từ điển`);
  for (const [, phan, so] of ma) assert.equal(dau[phan] + Number(so) - 1, thuTu.get(phan + so), `${phan}${so} mở nhầm bài`);
});
