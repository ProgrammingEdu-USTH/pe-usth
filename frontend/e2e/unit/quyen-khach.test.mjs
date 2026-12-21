/**
 * QUYỀN CỦA KHÁCH (T-03) — khách chỉ học thử 3 bài đầu khoá Python; mọi thứ khác đòi đăng nhập.
 *
 * Ba nhóm ca:
 *  1. `next` sau đăng nhập: CHỈ đường nội bộ (chống chuyển hướng mở), và mọi lời mời khoá gắn `next` theo cùng khuôn.
 *  2. Bài học thử: đúng tuyến công khai, KHÔNG token, KHÔNG gọi ghi; bài 4+ không gọi API nội dung nào.
 *  3. Mọi chỗ ở mục 4 của đề (khoá tĩnh, /ide, Đấu trường, /du-an, đề ôn, kiểm tra phần, app laptop) mở bằng cổng vai trò.
 *
 * ABLATE (số đỏ thật ghi ở báo cáo T-03):
 *  diaChiQuayLaiAnToan nhận cả `//…` / `\` / `http` → ca `next`; AuthView quay về '/' cứng → ca nguồn AuthView;
 *  SO_BAI_HOC_THU 3→4 → ca bài 4; bỏ cổng ở một trang khoá → ca cổng tương ứng.
 *
 * Chạy: cd frontend && npm run test:unit
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const FRONT = join(HERE, '..', '..');
const doc = (...p) => readFileSync(join(FRONT, ...p), 'utf8');
const boChuThich = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const Q = await import('../../src/lib/quyen-khach.ts');
const { diaChiQuayLaiAnToan, duongDangNhap, docDiaChiQuayLai, huongTaiBai, layBaiHocThu, laBaiHocThu, moDuocBai, SO_BAI_HOC_THU, KHOA_HOC_THU, LOI_MOI } = Q;

/* ───────── 1. `next` ───────── */

test('next: chỉ nhận đường NỘI BỘ bắt đầu bằng đúng một dấu "/" (kèm query và hash)', () => {
  for (const ok of ['/', '/quan-may#ep4', '/lesson/python_advanced?lesson=3', '/ide?x=1#code=abc', '/may-tinh']) {
    assert.equal(diaChiQuayLaiAnToan(ok), ok, `phải nhận ${ok}`);
  }
});

test('next: từ chối chuyển hướng mở — "//", "\\", "http", "javascript:", ký tự điều khiển, rỗng, quá dài', () => {
  const xau = [
    '//evil.com', '//evil.com/x', '/\\evil.com', '\\evil.com', '/a\\b', 'http://evil.com', 'https://evil.com/', 'evil.com',
    'javascript:alert(1)', '/\t/evil.com', '/\n/evil.com', '/\r/evil.com', '/a\u0000b', '', null, undefined, `/${'a'.repeat(600)}`,
  ];
  for (const x of xau) assert.equal(diaChiQuayLaiAnToan(x), null, `phải từ chối ${JSON.stringify(x)}`);
});

test('next: docDiaChiQuayLai đọc ?next= và lọc cùng luật; duongDangNhap mã hoá và bỏ next xấu', () => {
  assert.equal(docDiaChiQuayLai('?next=%2Fquan-may%23ep4'), '/quan-may#ep4');
  assert.equal(docDiaChiQuayLai('?next=%2F%2Fevil.com'), null);
  assert.equal(docDiaChiQuayLai('?next=https%3A%2F%2Fevil.com'), null);
  assert.equal(docDiaChiQuayLai(''), null);
  assert.equal(duongDangNhap('/quan-may#ep4', 'login'), '/login?next=%2Fquan-may%23ep4');
  assert.equal(duongDangNhap('/ide', 'register'), '/register?next=%2Fide');
  assert.equal(duongDangNhap('//evil.com', 'login'), '/login');
  assert.equal(duongDangNhap(null, 'register'), '/register');
});

test('next: AuthView đọc ?next= qua bộ lọc, giữ nó khi đổi tab, và không còn quay về "/" cứng', () => {
  const ma = boChuThich(doc('src', 'components', 'auth', 'AuthView.tsx'));
  assert.match(ma, /docDiaChiQuayLai\(/, 'AuthView không đọc next');
  assert.match(ma, /quayLai/, 'không dùng địa chỉ quay lại');
  assert.match(ma, /window\.location\.assign\(quayLai\)/, 'đăng nhập xong không đi tới quayLai');
  assert.match(ma, /const quayLai = docDiaChiQuayLai\(/, 'quayLai không qua bộ lọc next');
  assert.ok(!/location\.assign\(\s*(?:next|giaTriNext)\b/.test(ma), 'điều hướng thẳng giá trị chưa lọc');
});

test('next: trang /login và /register tồn tại; mọi lời mời khoá đi qua duongDangNhap (cùng khuôn next)', () => {
  assert.ok(statSync(join(FRONT, 'src', 'app', 'login', 'page.tsx')).isFile());
  assert.ok(statSync(join(FRONT, 'src', 'app', 'register', 'page.tsx')).isFile());
  const moi = boChuThich(doc('src', 'components', 'auth', 'LoiMoiDangNhap.tsx'));
  assert.match(moi, /duongDangNhap\(dich, 'login'\)/);
  assert.match(moi, /duongDangNhap\(dich, 'register'\)/);
  // Trang tĩnh (laptop, Đấu trường) không import được TS: chúng tự dựng ?next= nhưng phải encodeURIComponent.
  for (const f of [['public', 'goc-hoc', 'may-tinh', 'mac.js'], ['public', 'goc-hoc', 'may-tinh', 'arena-page.js']]) {
    const m = doc(...f);
    assert.match(m, /\?next=\$\{(?:encodeURIComponent\(back\)|next)\}/, `${f.at(-1)}: next không được mã hoá`);
    assert.match(m, /target="_top"/, `${f.at(-1)}: liên kết đăng nhập phải thoát khỏi iframe`);
  }
});

/* ───────── 2. Bài học thử ───────── */

test('học thử: chỉ bài 1..3 của python_advanced; hằng số ở MỘT chỗ', () => {
  assert.equal(KHOA_HOC_THU, 'python_advanced');
  assert.equal(SO_BAI_HOC_THU, 3);
  for (const n of [1, 2, 3]) assert.equal(laBaiHocThu(KHOA_HOC_THU, n), true);
  for (const n of [0, 4, 5, 179, -1, 1.5, NaN]) assert.equal(laBaiHocThu(KHOA_HOC_THU, n), false, `bài ${n}`);
  assert.equal(laBaiHocThu('database', 1), false, 'chỉ khoá Python');
  assert.equal(laBaiHocThu('machine_learning', 2), false);
  assert.equal(moDuocBai('nguoi-dung', 'database', 50), true);
  assert.equal(moDuocBai('khach', 'database', 1), false);
  assert.equal(moDuocBai('khach', KHOA_HOC_THU, 4), false);
  for (const f of ['useLessonData.ts', 'StudioLesson.tsx']) {
    assert.ok(!/SO_BAI_HOC_THU\s*=/.test(doc('src', 'components', 'python-studio', f)), `${f} tự định nghĩa lại SO_BAI_HOC_THU`);
  }
});

test('huongTaiBai: người dùng đi đường đầy đủ; khách chỉ học thử 1..3, còn lại bị chặn kèm lý do', () => {
  assert.equal(huongTaiBai('nguoi-dung', 'database', 9, true), 'nguoi-dung');
  assert.equal(huongTaiBai('nguoi-dung', KHOA_HOC_THU, 50, false), 'nguoi-dung');
  for (const n of [1, 2, 3]) assert.equal(huongTaiBai('khach', KHOA_HOC_THU, n, false), 'hoc-thu');
  assert.deepEqual(huongTaiBai('khach', KHOA_HOC_THU, 4, false), { chan: 'bai-tiep' });
  assert.deepEqual(huongTaiBai('khach', KHOA_HOC_THU, 1, true), { chan: 'khoa-tinh' });
  assert.deepEqual(huongTaiBai('khach', 'database', 1, true), { chan: 'khoa-tinh' });
  assert.ok(LOI_MOI['bai-tiep'] && LOI_MOI['khoa-tinh'], 'thiếu lời mời');
});

function fetchGhi(tra) {
  const goi = [];
  const f = async (url, init) => { goi.push({ url: String(url), init }); return tra(String(url)); };
  return { f, goi };
}
const json = (st, b) => new Response(JSON.stringify(b), { status: st });

test('học thử: lấy bài bằng ĐÚNG MỘT GET công khai — không Authorization, không credentials, không phương thức ghi', async () => {
  for (const n of [1, 2, 3]) {
    const { f, goi } = fetchGhi(() => json(200, { lesson: { contentJson: { x: n }, title: 'T' } }));
    const kq = await layBaiHocThu('http://api.test', n, f);
    assert.equal(kq.trangThai, 'ok');
    assert.equal(goi.length, 1);
    assert.equal(goi[0].url, `http://api.test/api/hoc-thu/lessons/${n}/content`);
    assert.equal(goi[0].init, undefined, 'có tuỳ chọn (header/credentials/method) đi kèm');
  }
});

test('học thử: 403 là "bài khoá" chứ không phải lỗi; 5xx là lỗi', async () => {
  assert.deepEqual(await layBaiHocThu('http://a', 4, fetchGhi(() => json(403, { error: { code: 'LOGIN_REQUIRED' } })).f), { trangThai: 'khoa' });
  assert.deepEqual(await layBaiHocThu('http://a', 1, fetchGhi(() => json(503, {})).f), { trangThai: 'loi', status: 503 });
});

test('học thử: useLessonData cho khách KHÔNG gọi /api/user, /api/enrolled, ghi danh, hoàn thành, sự kiện, đồng ý', () => {
  const ma = boChuThich(doc('src', 'components', 'python-studio', 'useLessonData.ts'));
  assert.match(ma, /huongTaiBai\(/, 'không rẽ nhánh theo vai trò');
  assert.match(ma, /layBaiHocThu\(/, 'không dùng tuyến học thử');
  // Phần thân của nhánh khách = từ `taiBaiHocThu` tới hết hàm đó.
  const a = ma.indexOf('taiBaiHocThu');
  assert.ok(a >= 0);
  const than = ma.slice(a, a + 2500);
  for (const cam of ['/api/user', '/api/enrolled', '/enroll', 'apiFetch', 'datBoiCanhBai', 'luuSuKien', 'ghiSuKien']) {
    assert.ok(!than.includes(cam), `nhánh khách chạm "${cam}"`);
  }
  assert.match(ma, /setHocThu\(true\)/);
});

test('học thử: hoàn thành bài của khách chỉ ở bộ nhớ (không gọi API) và bài sau bài 3 dẫn tới lời mời đăng nhập', () => {
  const ma = boChuThich(doc('src', 'components', 'python-studio', 'useLessonData.ts'));
  assert.match(ma, /hocThu/);
  const st = boChuThich(doc('src', 'components', 'python-studio', 'StudioLesson.tsx'));
  assert.match(st, /<LoiMoiDangNhap tinhNang=\{khoaKhach\}/, 'khách bị chặn mà không hiện lời mời');
  assert.match(st, /data-hoc-thu/);
});

test('học thử: nháp của khách không ghi xuống trình duyệt (chủ nháp 0 = không lưu)', () => {
  const ma = boChuThich(doc('src', 'components', 'python-studio', 'useLessonDraft.ts'));
  assert.match(ma, /if \(!chu\) return null;/, 'chủ nháp 0 (khách) mà vẫn có kho để ghi');
  assert.match(ma, /if \(!kho\) return;/, 'tự lưu không dừng khi không có kho');
});

test('không còn đường tạo hay nâng cấp tài khoản khách ở frontend', () => {
  const quet = (dir) => {
    for (const ten of readdirSync(dir)) {
      const p = join(dir, ten);
      if (statSync(p).isDirectory()) { if (ten !== 'vendor' && ten !== 'node_modules' && ten !== 'monaco') quet(p); continue; }
      if (!/\.(ts|tsx|js|mjs)$/.test(ten)) continue;
      const m = boChuThich(readFileSync(p, 'utf8'));
      assert.ok(!/['"`][^'"`\n]*\/auth\/guest/.test(m), `${p} còn gọi /auth/guest`);
      assert.ok(!/['"`][^'"`\n]*auth\/upgrade/.test(m), `${p} còn gọi /auth/upgrade`);
    }
  };
  quet(join(FRONT, 'src'));
  quet(join(FRONT, 'public', 'static', 'js'));
  quet(join(FRONT, 'public', 'goc-hoc'));
});

/* ───────── 3. Cổng cho từng tính năng ───────── */

test('cổng vai trò: /ide, /du-an/[id] đóng với khách và mở với người dùng', () => {
  const ide = boChuThich(doc('src', 'app', 'ide', 'page.tsx'));
  assert.match(ide, /<CongNguoiDung tinhNang="ide"[^>]*>\s*<IdeClient/);
  const da = boChuThich(doc('src', 'app', 'du-an', '[id]', 'page.tsx'));
  assert.match(da, /<CongNguoiDung tinhNang="du-an"[^>]*>\s*<DuAnLamView/);
  const cong = boChuThich(doc('src', 'components', 'auth', 'CongNguoiDung.tsx'));
  assert.match(cong, /vt === null\) return null/, 'chưa biết vai trò mà đã render con (lộ nội dung / nháy)');
  assert.match(cong, /vt === 'khach'/);
  assert.match(cong, /LoiMoiDangNhap/);
});

test('cổng vai trò: đề ôn và kiểm tra cuối phần hiện lời mời cho khách, không gọi API', () => {
  const on = boChuThich(doc('src', 'components', 'python-studio', 'ReviewQuiz.tsx'));
  assert.match(on, /tinhNang="de-on"/);
  assert.match(on, /vaiTro\(/);
  const kt = boChuThich(doc('src', 'components', 'lo-trinh', 'KiemTraPhan.tsx'));
  assert.match(kt, /tinhNang="kiem-tra-phan"/);
});

test('cổng vai trò: máy tính Góc học khoá cả bốn app và Đấu trường khoá cả khi mở thẳng; khách không gọi API', () => {
  const mac = doc('public', 'goc-hoc', 'may-tinh', 'mac.js');
  assert.match(mac, /if\(laKhach\(\)\)mountKhoa\(wins\[k\]\.body,k\)/);
  assert.match(mac, /if\(k==="arena"&&!laKhach\(\)\)return openArena\(\)/, 'khách vẫn mở được Đấu trường');
  const idx = doc('public', 'goc-hoc', 'may-tinh', 'index.html');
  assert.ok(idx.indexOf('vai-tro.js') !== -1 && idx.indexOf('vai-tro.js') < idx.indexOf('mac.js'));
  assert.ok(idx.indexOf('kho-hoc.js') < idx.indexOf('mac.js'));
  const ar = doc('public', 'goc-hoc', 'may-tinh', 'arena.html');
  assert.ok(ar.includes('/static/js/vai-tro.js'));
  const ap = doc('public', 'goc-hoc', 'may-tinh', 'arena-page.js');
  assert.match(ap, /PE_VAI_TRO\.vaiTro\(\) === 'nguoi-dung'[\s\S]*mount\(/);
  assert.match(ap, /else \{\s*moiDangNhap\(\)/);
});

test('cổng vai trò: ba khoá tĩnh và Tủ sách — khách thấy ổ khoá, bài mở ra là lời mời, không đọc tệp nội dung', () => {
  const ma = boChuThich(doc('src', 'components', 'python-studio', 'useLessonData.ts'));
  assert.match(ma, /isStaticCourse/);
  assert.match(boChuThich(doc('src', 'components', 'bookshelf', 'BookshelfCabinet.tsx')), /Cần đăng nhập/);
  assert.match(boChuThich(doc('src', 'components', 'bookshelf', 'BookLessonsSpread.tsx')), /Cần đăng nhập/);
  // Khoá tĩnh: nhánh khách phải đứng TRƯỚC nhánh tải nội dung tĩnh trong load().
  const iKhach = ma.indexOf('huongTaiBai(');
  const iTinh = ma.indexOf('tải nội dung khoá tĩnh') >= 0 ? ma.indexOf('tải nội dung khoá tĩnh') : ma.indexOf('loadStaticLesson');
  if (iTinh >= 0) assert.ok(iKhach < iTinh, 'khách đi qua nhánh tải khoá tĩnh trước khi bị chặn');
});

test('cổng vai trò: layout gốc gắn hộp hỏi dữ liệu cũ; hộp chỉ hiện cho người dùng, "Không" nhớ trong sessionStorage', () => {
  const lay = boChuThich(doc('src', 'app', 'layout.tsx'));
  assert.match(lay, /<HoiDuLieuCu \/>/);
  const hop = boChuThich(doc('src', 'components', 'auth', 'HoiDuLieuCu.tsx'));
  assert.match(hop, /const s = subHienTai\(\)/, 'khách mà vẫn bị hỏi');
  assert.match(hop, /sessionStorage\.setItem\(khoaBoQua\(sub\)/);
  assert.match(hop, /Máy này có tiến độ chưa gắn với tài khoản nào\. Đây có phải của bạn không\?/);
  assert.match(hop, /nhanKhoaCu\(sub\)/);
});
