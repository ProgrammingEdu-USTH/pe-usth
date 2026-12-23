// "ĐÃ VỮNG" và BÀI KIỂM TRA CUỐI PHẦN của bản đồ toàn khoá.
//
// VÌ SAO CÓ CỔNG NÀY. Thầy cố vấn đòi chuẩn đầu ra phải được kiểm bằng bài kiểm tra, và cho phép nhảy cóc bằng kiểm tra
// đầu vào. Ba chỗ dễ hỏng mà không ai thấy:
//  · Danh sách phần ở backend (`module-test-units.json`) chép từ bản đồ và giáo trình: đổi một bên mà quên bên kia thì
//    bài kiểm tra hỏi nhầm bài, hoặc một nút của bản đồ không có đề.
//  · "Đã vững" phải làm gợi ý học tiếp đi tiếp (đó là chỗ nhảy cóc có tác dụng), nhưng KHÔNG được đổi số bài đã học.
//  · Trang công khai chỉ được gọi API khi máy đã có phiên (nếu không, mỗi bot quét web sinh một tài khoản khách).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { NUT, NUT_THEO_ID, goiYHocTiep, hocPhanPython, tienDoNut } from '../../src/lib/lo-trinh/tong.ts';
import { docVung } from '../../src/lib/lo-trinh/vung.ts';

const goc = (p) => new URL(`../../../${p}`, import.meta.url);
const doc = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const CURRICULA = JSON.parse(doc('src/lib/curricula.json')).CURRICULA;
const MODS = hocPhanPython(CURRICULA.python_advanced.modules);

const unit = (o) => ({ unit: 'py-nen', question_count: 10, pass_mark: 8, can_take: true, mastered: false, attempts: 0, best_score: null, best_total: null, ...o });

test('docVung đọc response của máy chủ; hình dạng lạ thì null, mục hỏng bị bỏ chứ không làm hỏng cả bảng', () => {
  const r = docVung({ ok: true, units: [unit({ mastered: true, attempts: 2, best_score: 9, best_total: 10 }), unit({ unit: 'py-numpy' }), { unit: 'py-pandas' }, 'rác', null] });
  assert.deepEqual(Object.keys(r), ['py-nen', 'py-numpy'], 'mục thiếu số câu / ngưỡng bị bỏ');
  assert.deepEqual(r['py-nen'], { daVung: true, luot: 2, tot: { diem: 9, tong: 10 }, soCau: 10, coDe: true, diemDat: 8 });
  assert.deepEqual(r['py-numpy'], { daVung: false, luot: 0, tot: null, soCau: 10, coDe: true, diemDat: 8 });
  assert.equal(docVung(null), null);
  assert.equal(docVung({ ok: true }), null);
  assert.equal(docVung({ units: 'x' }), null);
  assert.deepEqual(docVung({ ok: true, units: [] }), {});
  // `mastered` chỉ tin khi đúng là true, không tin chuỗi "true" hay số 1
  assert.equal(docVung({ units: [unit({ mastered: 'true' })] })['py-nen'].daVung, false);
  assert.equal(docVung({ units: [unit({ mastered: 1 })] })['py-nen'].daVung, false);
  assert.equal(docVung({ units: [unit({ can_take: 'yes' })] })['py-nen'].coDe, false);
});

test('đã vững làm gợi ý học tiếp đi tiếp, nhưng không đổi số bài đã học', () => {
  const trong = Object.fromEntries(NUT.map((n) => [n.id, { xong: 0, tong: 10, trangThai: 'chua' }]));
  assert.deepEqual([...goiYHocTiep(trong)].sort(), ['db-bat-dau', 'py-nen']);

  // kiểm tra đầu vào: vững Python nền tảng mà chưa học bài nào → mở NumPy và Python ứng dụng
  const vung = { ...trong, 'py-nen': { xong: 0, tong: 18, trangThai: 'chua', vung: true } };
  const g = goiYHocTiep(vung);
  assert.ok(g.has('py-numpy') && g.has('py-ung-dung'), `gợi ý ${[...g]}`);
  assert.ok(!g.has('py-nen'), 'phần đã vững không còn được gợi ý học');
  assert.ok(!g.has('py-pandas'), 'chỉ nhảy một bậc: pandas vẫn cần NumPy');
  assert.equal(vung['py-nen'].xong, 0, 'đã vững không làm tăng số bài đã học');
  assert.equal(vung['py-nen'].trangThai, 'chua');

  // đang học dở một phần thì vẫn được gợi ý (chưa vững)
  const dang = { ...trong, 'py-nen': { xong: 5, tong: 18, trangThai: 'dang', vung: false } };
  assert.ok(goiYHocTiep(dang).has('py-nen'));
  // vững hai bậc liên tiếp mở bậc thứ ba
  const hai = { ...vung, 'py-numpy': { xong: 0, tong: 23, trangThai: 'chua', vung: true } };
  assert.ok(goiYHocTiep(hai).has('py-pandas'));
  // vững một phần Python không mở khoá nâng cao của khoá khác
  assert.ok(!goiYHocTiep(vung).has('ml-co-so'));
  // tienDoNut không tự đặt `vung`: cờ này chỉ do máy chủ báo
  assert.equal(tienDoNut([], new Set()).vung, undefined);
});

const CO_NGUON = existsSync(goc('src/quizzes/module-test-units.json')) && existsSync(goc('src/quizzes/post-test-bank.json'));

test('danh sách phần ở backend khớp bản đồ và giáo trình, từng mã bài một', { skip: !CO_NGUON }, () => {
  const file = JSON.parse(readFileSync(goc('src/quizzes/module-test-units.json'), 'utf8'));
  assert.equal(file.course_id, 'python_advanced');
  const mong = NUT.filter((n) => n.khoa === 'python_advanced').map((n) => ({ id: n.id, codes: n.phan.flatMap((p) => MODS[p - 1].map((b) => b.code)) }));
  assert.deepEqual(file.units, mong, 'module-test-units.json lệch bản đồ/giáo trình: dựng lại bằng đoạn lệnh trong commit "feat(quiz): end-of-unit tests"');
  assert.equal(file.units.length, 9);
  // không phần nào của khoá khác lọt vào
  for (const u of file.units) assert.ok(NUT_THEO_ID[u.id]?.khoa === 'python_advanced');
});

test('mọi phần Python có đủ câu để làm bài trừ phần thật sự chưa có kho; phần đó nói rõ ở giao diện', { skip: !CO_NGUON }, () => {
  const file = JSON.parse(readFileSync(goc('src/quizzes/module-test-units.json'), 'utf8'));
  const kho = JSON.parse(readFileSync(goc('src/quizzes/post-test-bank.json'), 'utf8'));
  const co = new Set(kho.lessons.map((l) => l.lesson_code));
  const thieu = file.units.filter((u) => u.codes.filter((c) => co.has(c)).length < 5).map((u) => u.id);
  // Chốt hiện trạng: chỉ phần "Thực hành số liệu thật" (TH01–TH07) chưa có câu. Thêm kho thì bỏ khỏi danh sách này.
  assert.deepEqual(thieu, ['py-thuc-hanh']);
  assert.match(doc('src/components/lo-trinh/KiemTraPhan.tsx'), /chưa có bài kiểm tra/);
});

// ───────────────────────── nối vào giao diện ─────────────────────────

test('đường gọi API: đúng route, nộp bằng route chấm chung, không XP, và chỉ gọi khi máy đã có phiên', () => {
  const kt = doc('src/components/lo-trinh/KiemTraPhan.tsx') + doc('src/components/lo-trinh/useDe.ts'), hook = doc('src/components/lo-trinh/useVung.ts'), ngan = doc('src/components/lo-trinh/NganNut.tsx'), view = doc('src/components/lo-trinh/TongView.tsx');
  assert.match(kt, /\/api\/courses\/python_advanced\/module-tests\/\$\{encodeURIComponent\(unit\)\}\/generate/);
  assert.match(kt, /\/api\/quizzes\/\$\{de\.quizId\}\/submit/, 'nộp bằng route chấm ở máy chủ, không có đường chấm thứ hai');
  assert.match(kt, /goiDapAn\(chon, de\.cauHoi\.length\)/);
  assert.match(kt, /diem >= diemDat/);
  assert.doesNotMatch(kt, /localStorage|setItem/, 'không có đường nào tự ghi "đã vững" ở máy người học');
  assert.match(hook, /hasStoredSession/);
  assert.match(hook, /const co = hasStoredSession\(/);
  assert.match(hook, /if \(co\) \{\s*try \{\s*const res = await apiFetch\(/, 'lời gọi API phải nằm TRONG nhánh đã có phiên');
  assert.match(hook, /module-tests/);
  assert.match(ngan, /nut\.khoa === 'python_advanced'/);
  assert.match(view, /useVung\(\)/);
  assert.match(view, /vung: vung\[n\.id\]\?\.daVung === true/);
});

test('con dấu "Vững" là chữ, có aria cho trình đọc màn hình, và thẻ tắt hiệu ứng hover ở màn cảm ứng không bị đụng', () => {
  const view = doc('src/components/lo-trinh/TongView.tsx'), css = doc('src/components/lo-trinh/lo-trinh.module.css');
  assert.match(view, /đã vững/);
  assert.match(view, /aria-hidden="true">Vững/);
  assert.match(css, /\.dauVung\s*\{/);
  assert.match(css, /\.ktNut,\s*\n\.ktPhu\s*\{[^}]*min-height: 44px/s, 'nút của bài kiểm tra phải cao ≥ 44px');
  assert.match(css, /\.ktChon\s*\{[^}]*min-height: 44px/s, 'mỗi phương án phải cao ≥ 44px');
});
