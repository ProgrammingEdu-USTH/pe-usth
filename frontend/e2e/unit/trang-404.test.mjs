import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const TRANG = join(GOC, 'src/app/not-found.tsx');
const CSS = join(GOC, 'src/app/not-found.module.css');
const APP = join(GOC, 'src/app');

const nguon = readFileSync(TRANG, 'utf8');
const css = readFileSync(CSS, 'utf8');

function boChuThich(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
}

function moiRoute(dir = APP, duong = '') {
  const ra = [];
  for (const ten of readdirSync(dir)) {
    const p = join(dir, ten);
    if (statSync(p).isDirectory()) {
      const tiep = /^\(.*\)$/.test(ten) ? duong : `${duong}/${ten}`;
      ra.push(...moiRoute(p, tiep));
    } else if (ten === 'page.tsx') {
      ra.push(duong === '' ? '/' : duong);
    }
  }
  return ra;
}

test('404: tệp của dự án tồn tại và là server component', () => {
  assert.match(nguon, /export default function NotFound/);
  assert.ok(!/['"]use client['"]/.test(nguon), 'trang 404 không cần client component');
});

test('404: chữ là tiếng Việt, không còn câu mặc định của Next', () => {
  const than = boChuThich(nguon);
  assert.ok(
    !/This page could not be found/i.test(than),
    'còn câu tiếng Anh mặc định — đó là chính thứ bản sửa này thay',
  );
  const gon = than.replace(/\s+/g, ' ');
  assert.match(gon, /Không có trang này/);
  assert.match(gon, /Tiến độ học của bạn vẫn còn nguyên/);
});

test('404: có đường về, và mỗi đường về là route CÓ THẬT', () => {
  const than = boChuThich(nguon);
  const hrefs = [...than.matchAll(/DUONG_VE = \[([^\]]+)\]/g)]
    .flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  assert.ok(hrefs.length >= 1, 'trang 404 phải có ít nhất một đường về');

  const routes = new Set(moiRoute());
  assert.ok(routes.size >= 8, `phép quét route trượt, chỉ thấy ${routes.size}`);
  assert.ok(routes.has('/'), 'phép quét route không thấy trang chủ');

  for (const h of hrefs) {
    const co = routes.has(h)
      || [...routes].some((r) => {
        const a = r.split('/');
        const b = h.split('/');
        return a.length === b.length
          && a.every((seg, i) => seg === b[i] || /^\[.*\]$/.test(seg));
      });
    assert.ok(co, `đường về ${h} KHÔNG khớp route nào trong src/app — một trang `
      + '404 trỏ sang một 404 khác tệ hơn không có đường về');
  }

  for (let i = 0; i < hrefs.length; i += 1) {
    assert.match(than, new RegExp(`href=\\{DUONG_VE\\[${i}\\]\\}`),
      `DUONG_VE[${i}] khai mà không có <Link> nào dùng`);
  }
});

test('404: tự nạp edu-theme.css — layout gốc không import CSS global nào', () => {
  const than = boChuThich(nguon);
  assert.match(than, /PageStyles/);
  assert.match(than, /\/static\/css\/edu-theme\.css/);
  const layout = readFileSync(join(APP, 'layout.tsx'), 'utf8');
  assert.ok(
    !/^import .*\.css['"];?$/m.test(layout),
    'layout gốc nay CÓ import CSS global — đọc lại ca này',
  );
});

test('404: KHÔNG gọi API (apiFetch gặp 401 là tự tạo tài khoản khách)', () => {
  const than = boChuThich(nguon);
  assert.ok(!/apiFetch|ensureGuest|fetch\(/.test(than),
    'trang 404 là trang công khai — mỗi lượt bot quét sẽ sinh một tài khoản khách');
});

test('404: CSS không dùng token brand xanh–đỏ', () => {
  const than = boChuThich(css);
  for (const t of ['--edu-accent', '--edu-accent-2', '--edu-brand', '--edu-sheen']) {
    assert.ok(!than.includes(t), `CSS trang 404 còn dùng token brand ${t}`);
  }
  assert.ok(!than.includes('--edu-card-border'),
    'dùng --edu-card-line, không phải --edu-card-border (trắng trên trắng)');
  assert.match(than, /--edu-card-line/);
  assert.match(than, /min-height:\s*44px/);
});
