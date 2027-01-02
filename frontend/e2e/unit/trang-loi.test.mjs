import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const NGUON = readFileSync(join(GOC, 'src/app/error.tsx'), 'utf8');
const CSS_THO = readFileSync(join(GOC, 'src/app/error.module.css'), 'utf8');
const CSS = CSS_THO.replace(/\/\*[\s\S]*?\*\//g, ' ');

function boChuThich(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');
}
const MA = boChuThich(NGUON);

const CHU = NGUON.replace(/\s+/g, ' ');

test('trang lỗi: phép đọc tìm được file và nội dung (tự kiểm)', () => {
  assert.ok(NGUON.length > 1000, `error.tsx chỉ ${NGUON.length} byte — đọc trượt?`);
  assert.ok(CSS_THO.length > 400, `error.module.css chỉ ${CSS_THO.length} byte`);
  assert.match(MA, /export default function/, 'không thấy component');
});

test('trang lỗi: là client component và nhận `reset` của Next', () => {
  assert.match(NGUON.trimStart(), /^'use client';/);
  assert.match(MA, /reset\s*\}\s*:/, 'không nhận prop `reset`');
  assert.match(MA, /onClick=\{reset\}/, 'nút Thử lại không gọi `reset`');
});

test('trang lỗi: KHÔNG gọi API — bot và người cùng rơi vào đây', () => {
  for (const xau of ['apiFetch', 'ensureGuest', 'fetch(']) {
    assert.ok(!MA.includes(xau), `trang lỗi không được gọi \`${xau}\``);
  }
});

test('trang lỗi: tự nạp CSS, vì layout gốc không import CSS global nào', () => {
  assert.match(MA, /<PageStyles\b/);
  assert.match(MA, /static\/css\/edu-theme\.css/);
});

test('trang lỗi: mọi đường về là route CÓ THẬT', () => {
  const APP = join(GOC, 'src/app');
  const route = new Set(['/']);
  const di = (d, tien) => {
    for (const t of readdirSync(d)) {
      const p = join(d, t);
      if (!statSync(p).isDirectory()) continue;
      const seg = /^\(.*\)$/.test(t) ? tien : `${tien}/${t}`;
      if (readdirSync(p).some((f) => /^page\.(tsx|ts|jsx|js)$/.test(f))) route.add(seg || '/');
      di(p, seg);
    }
  };
  di(APP, '');
  assert.ok(route.size >= 8, `phép quét route trượt, chỉ thấy ${route.size}`);
  assert.ok(route.has('/'), 'không thấy route gốc');

  const duong = [...MA.matchAll(/'(\/[^']*)'/g)].map((m) => m[1])
    .filter((d) => !d.startsWith('/static/'));
  assert.ok(duong.length >= 2, `chỉ thấy ${duong.length} đường về trong mã`);
  const CATALOG = readFileSync(join(GOC, 'src/lib/catalog.ts'), 'utf8');
  const maKhoa = [...CATALOG.matchAll(/^\s{4}id: '([^']+)',/gm)].map((m) => m[1])
    .filter((id) => !id.startsWith('db_design'));
  assert.ok(maKhoa.length >= 1, 'không bóc được mã khoá nào từ catalog.ts');
  const THAM_SO = { '[courseId]': maKhoa };
  const khop = (d) => [...route].some((r) => {
    const a = r.split('/');
    const b = d.split('/');
    return a.length === b.length
      && a.every((s, i) => (THAM_SO[s] ? THAM_SO[s].includes(b[i]) : s === b[i]));
  });
  for (const d of duong) {
    assert.ok(
      khop(d),
      `trang lỗi trỏ tới "${d}" nhưng src/app không có route đó — một trang lỗi `
      + 'dẫn sang 404 thì trông như có đường về mà không có.',
    );
  }
});

test('trang lỗi: xoá nháp dùng CHUNG khuôn khoá với bài học, không chép lại', () => {
  assert.match(MA, /from '@\/lib\/nhap-bai'/, 'không import từ lib dùng chung');
  for (const ten of ['khoaNhapCuaToi', 'soBaiTuTruyVan']) {
    assert.ok(MA.includes(ten), `không dùng \`${ten}\` của lib dùng chung`);
  }
  assert.ok(
    !MA.includes('pe-studio-lesson'),
    'ghi cứng tiền tố khoá nháp — import `TIEN_TO_NHAP` thay vì chép',
  );
  const hook = boChuThich(
    readFileSync(join(GOC, 'src/components/python-studio/useLessonDraft.ts'), 'utf8'),
  );
  assert.match(hook, /from '@\/lib\/nhap-bai'/);
  assert.ok(
    !hook.includes('pe-studio-lesson'),
    'useLessonDraft còn ghi cứng tiền tố — đó là bản chép thứ hai',
  );
});

test('trang lỗi: mọi lần chạm localStorage nằm trong try/catch', () => {
  const than = MA.split('localStorage');
  assert.ok(than.length - 1 >= 2, 'không thấy lần chạm localStorage nào');
  let mo = 0;
  let dong = 0;
  for (const [i, truoc] of than.slice(0, -1).entries()) {
    mo += (truoc.match(/\btry\b/g) ?? []).length;
    dong += (truoc.match(/\bcatch\b/g) ?? []).length;
    assert.ok(mo > dong, `lần chạm localStorage thứ ${i + 1} nằm NGOÀI try/catch`);
  }
});

test('trang lỗi: nút xoá nháp chỉ hiện khi THẬT có nháp, và nói ra cái mất', () => {
  assert.match(MA, /nhap\.length > 0 &&/, 'nút xoá nháp không có cổng "thật có nháp"');
  assert.match(CHU, /sẽ mất/, 'không nói ra rằng code đang viết sẽ mất');
  assert.ok(
    !/useEffect\([^)]*removeItem/s.test(MA),
    'không được tự xoá nháp trong effect — phải do học viên bấm',
  );
});

test('trang lỗi: setState HOÃN khỏi thân effect (React 19 cấm gọi đồng bộ)', () => {
  assert.ok(
    !/useEffect\(\(\)\s*=>\s*set[A-Z]/.test(MA),
    'gọi setState ĐỒNG BỘ trong thân effect — React 19 cấm; hoãn bằng setTimeout/cleanup',
  );
  assert.match(MA, /useState<string\[\]>\(\[\]\)/, 'state nháp phải khởi tạo RỖNG');
  assert.match(MA, /clearTimeout/, 'hoãn bằng timer thì phải dọn trong cleanup');
});

test('trang lỗi: đích bấm ≥ 44px và hàng nút xuống hàng ở khổ nhỏ', () => {
  const m = /min-height:\s*(\d+)px/.exec(CSS);
  assert.ok(m, 'không khai min-height cho nút');
  assert.ok(Number(m[1]) >= 44, `đích bấm ${m[1]}px < 44px`);
  assert.match(CSS, /flex-wrap:\s*wrap/, 'hàng nút không xuống hàng');
  assert.match(CSS, /padding:\s*48px 16px/, 'thiếu gutter 16px của khổ điện thoại');
});

test('trang lỗi: không dùng token brand (theme lofi đã chốt)', () => {
  for (const t of ['--edu-accent', '--edu-brand']) {
    assert.ok(!CSS.includes(t), `còn dùng token brand \`${t}\``);
  }
  assert.ok(!CSS.includes('--edu-card-border'), 'dùng --edu-card-border thay vì --edu-card-line');
});

test('nhap-bai: ánh xạ `?lesson=` → sort_order, mọi đầu vào rác về bài 1', async () => {
  const { soBaiTuTruyVan, hauToNhap, khoaNhap, TIEN_TO_NHAP } = await import(
    new URL('../../src/lib/nhap-bai.ts', import.meta.url).href
  );
  assert.equal(soBaiTuTruyVan('0'), 1, 'chỉ số 0-based đầu tiên là bài 1');
  assert.equal(soBaiTuTruyVan('11'), 12);
  assert.equal(soBaiTuTruyVan(undefined), 1);
  for (const rac of ['', 'abc', '-1', '1.5', '1e3', ' ']) {
    const r = soBaiTuTruyVan(rac);
    assert.ok(Number.isInteger(r) && r >= 1, `"${rac}" cho ${r}`);
  }
  assert.equal(hauToNhap('python_advanced', 12), ':python_advanced:12');
  assert.equal(khoaNhap(7, 'python_advanced', 12), `${TIEN_TO_NHAP}:7:python_advanced:12`);
  assert.ok(khoaNhap(7, 'c', 3).endsWith(hauToNhap('c', 3)));
});

test('nhap-bai: khoaNhapCuaToi chỉ trả khoá của ĐÚNG người đó, cho cả khoá Python lẫn khoá tĩnh', async () => {
  const { khoaNhapCuaToi, khoaNhap } = await import(new URL('../../src/lib/nhap-bai.ts', import.meta.url).href);
  const py = khoaNhapCuaToi('7', 'python_advanced', 12);
  assert.ok(py.includes(khoaNhap(7, 'python_advanced', 12)), 'khoá nháp Python của người 7');
  assert.ok(py.includes(`${khoaNhap(-1, 'python_advanced', 12)}:u7`), 'ngăn :u7 của khoá tĩnh');
  for (const k of py) assert.ok(!/:u?8(:|$)/.test(k), `lẫn khoá của người khác: ${k}`);
  assert.notDeepEqual(khoaNhapCuaToi('7', 'c', 3), khoaNhapCuaToi('8', 'c', 3));
});

test('trang lỗi (T-03): nút xoá nháp chỉ xoá nháp của NGƯỜI ĐANG ĐĂNG NHẬP; khách và người khác không bị đụng', () => {
  assert.ok(!/endsWith\(/.test(boChuThich(MA)), 'trang lỗi lại khớp khoá theo hậu tố — xoá nháp của người khác');
  assert.match(MA, /vaiTroTuToken\(access\) === 'nguoi-dung'/, 'khách mà vẫn có đường xoá nháp');
  assert.match(MA, /if \(sub === null\) return \[\]/, 'không có người đăng nhập thì không được xoá gì');
  assert.match(MA, /khoaNhapCuaToi\(sub,/);
});
