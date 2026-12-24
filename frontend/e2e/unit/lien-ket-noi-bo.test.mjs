import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const FE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(FE, 'src');
const APP = join(SRC, 'app');
const PUBLIC = join(FE, 'public');

function tep(goc, loc) {
  const out = [];
  const di = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) di(p);
      else if (loc(e.name)) out.push(p);
    }
  };
  di(goc);
  return out;
}

const ROUTES = tep(APP, (n) => /^(page|route)\.(tsx|ts|js)$/.test(n)).map((p) => {
  const doan = relative(APP, dirname(p)).split(sep).filter((s) => s && !/^\(.*\)$/.test(s));
  return '/' + doan.join('/');
});

function khopRoute(u, routes = ROUTES) {
  const segs = u.split('/').filter(Boolean);
  return routes.some((r) => {
    const rs = r.split('/').filter(Boolean);
    if (rs.some((s) => /^\[\.\.\..*\]$/.test(s))) {
      const dau = rs.findIndex((s) => /^\[\.\.\..*\]$/.test(s));
      return segs.length >= dau + 1 && rs.slice(0, dau).every((s, i) => /^\[.*\]$/.test(s) || s === segs[i]);
    }
    return rs.length === segs.length && rs.every((s, i) => /^\[.*\]$/.test(s) || s === segs[i]);
  });
}

const boChuThich = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .filter((d) => !/^\s*(\/\/|\*)/.test(d))
    .join('\n');

const BO_QUA = /^\/(api|static|_next|pyodide)(\/|$)/;

function khopTep(tho) {
  if (!tho.includes('${')) return existsSync(join(PUBLIC, tho));
  const cat = tho.lastIndexOf('/');
  const [thuMuc, ten] = [tho.slice(0, cat), tho.slice(cat + 1)];
  if (thuMuc.includes('${') || !/\.\w+$/.test(ten) || !existsSync(join(PUBLIC, thuMuc))) return false;
  const mau = new RegExp(`^${ten.split(/\$\{[^}]*\}/).map((x) => x.replace(/[.*+?^()|[\]\\]/g, '\\$&')).join('.+')}$`);
  return readdirSync(join(PUBLIC, thuMuc)).some((t) => mau.test(t));
}

function lienKet() {
  const out = [];
  for (const p of tep(SRC, (n) => /\.(tsx|ts|jsx|js|mjs)$/.test(n))) {
    const s = boChuThich(readFileSync(p, 'utf8').replace(/\r/g, ''));
    const re = /(?:\bhref\s*[=:]\s*\{?\s*|router\.(?:push|replace)\(\s*|location\.href\s*=\s*|location\.assign\(\s*|\bredirect\(\s*)(["'`])(\/[^"'`\s#?]*)/g;
    for (const m of s.matchAll(re)) {
      const tho = m[2];
      if (tho.startsWith('//')) continue;
      const u = tho.replace(/\$\{[^}]*\}/g, 'x').replace(/\/$/, '') || '/';
      if (BO_QUA.test(u)) continue;
      out.push({ tep: relative(FE, p), u, tho });
    }
  }
  return out;
}

const LK = lienKet();

test('phép quét có răng: đọc ra route và liên kết thật', () => {
  assert.ok(ROUTES.includes('/') && ROUTES.includes('/ide'), `không đọc ra route gốc — đọc được: ${ROUTES.join(' ')}`);
  assert.ok(LK.length >= 8, `chỉ bắt được ${LK.length} liên kết nội bộ — phép quét hỏng thì ca dưới xanh vì không xét gì.`);
});

test('phép khớp route không dễ dãi', () => {
  assert.equal(khopRoute('/'), true);
  assert.equal(khopRoute('/card/abc'), true, '`[cardId]` phải khớp một đoạn');
  assert.equal(khopRoute('/practice'), false, 'route đã gỡ lại được coi là có');
  assert.equal(khopRoute('/card'), false, '`/card/[cardId]` không được khớp `/card` trần');
  assert.equal(khopRoute('/ide/thua'), false, 'thừa một đoạn mà vẫn khớp');
  assert.equal(khopTep('/tu-sach/sach-${slug}.webp'), true);
  assert.equal(khopTep('/tu-sach/khong-co-${slug}.webp'), false, 'tên tệp động không khớp tệp nào mà vẫn qua');
  assert.equal(khopTep('/practice/${id}'), false, 'đường dẫn trang động không được tính là tệp');
});

test('mọi liên kết nội bộ trong src/ trỏ tới trang có thật hoặc tệp trong public/', () => {
  const chet = LK.filter(({ u, tho }) => !khopRoute(u) && !khopTep(tho));
  assert.deepEqual(
    chet.map(({ tep: t, u }) => `${t} → ${u}`),
    [],
    'liên kết tới trang KHÔNG có trong src/app — người dùng bấm vào là 404.',
  );
});
