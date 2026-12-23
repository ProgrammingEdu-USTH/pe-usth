/**
 * CÚP KỸ NĂNG ở trình duyệt (`lib/cup.ts`, `/cup`, kệ trong Góc học). Luật cấp cúp có ca riêng ở máy chủ
 * (`src/quizzes/cup.spec.ts`); ở đây canh ba chỗ giao diện nói sai được mà không ai thấy:
 *  · máy chủ không trả cúp (bản cũ, đang lỗi) mà màn vẽ kệ trống: người đang có cúp tưởng mình mất cúp;
 *  · việc tiếp theo gợi ý một thứ chưa làm được hôm nay, hoặc nêu lý do không có thật;
 *  · trang công khai gọi máy chủ khi máy chưa có phiên: mỗi bot một tài khoản khách.
 *
 * ABLATION (số ca đỏ) ghi trong commit.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { PHAN_CO_CUP, SO_NGAY_NGHI, bacCup, baiVuong, chuTrang, cupTrong, demCup, docCup, henCup, soCup, viecCup } from '../../src/lib/cup.ts';
import { HO_SO_TRONG, khoaBai, khoaBangChung } from '../../src/lib/ho-so/kieu.ts';
import { NUT_THEO_ID, baiCuaNut, hocPhanPython } from '../../src/lib/lo-trinh/tong.ts';
import { docKetQua } from '../../src/lib/review-quiz.ts';

const goc = (p) => readFileSync(new URL(`../../../${p}`, import.meta.url), 'utf8');
const doc = (p) => goc(`frontend/${p}`);
const GT = { python_advanced: { module: hocPhanPython(JSON.parse(doc('src/lib/curricula.json')).CURRICULA.python_advanced.modules) } };
const BAI = Object.fromEntries(PHAN_CO_CUP.map((id) => [id, baiCuaNut(NUT_THEO_ID[id], GT)]));

const mc = (unit, state, o = {}) => ({ unit, state, opens_on: null, question_count: 10, pass_mark: 8, first: null, second: null, attempts: 0, ...o });
const L1 = { score: 9, total: 10, on: '2026-12-10' };
const cups = (...x) => docCup(x);
const lanSai = (code, luc = 1) => ({ nguon: 'bai-hoc', muc: `${code}/bai-tap`, kieu: 'chay-ma', bai: [{ khoa: 'python_advanced', ma: code }], ketQua: 'chua-duoc', luc });
const hoSo = (o = {}) => ({ ...HO_SO_TRONG, ...o });

test('đọc được cả hai hình của máy chủ, và ra cùng một kết quả', () => {
  const phang = [mc('py-nen', 'earned', { first: L1, second: { score: 8, total: 10, on: '2026-12-18' }, attempts: 1 }), mc('py-numpy', 'waiting', { opens_on: '2026-12-30', first: L1 })];
  const long = phang.map(({ unit, ...cup }) => ({ unit, question_count: 3, pass_mark: 3, mastered: true, cup }));
  const a = docCup(phang);
  assert.deepEqual(docCup(long), a, '`units[].cup` phải đọc số câu của CÚP, không phải của bài kiểm tra cuối phần');
  assert.deepEqual(a.map((c) => [c.phan, c.trang, c.moTu]), [['py-nen', 'vang', null], ['py-numpy', 'cho', '2026-12-30']]);
  assert.deepEqual(a[0].lan2, { diem: 8, tong: 10, ngay: '2026-12-18' });
});

test('đạt lần một là có cúp, lần hai mới lên vàng: đếm, hình và chữ cùng nói một điều', () => {
  const ds = cups(mc('py-nen', 'earned', { first: L1, second: { score: 8, total: 10, on: '2026-12-18' } }), mc('py-numpy', 'waiting', { opens_on: '2099-12-30', first: L1 }),
    mc('py-pandas', 'open', { first: L1 }), mc('py-tkinter', 'none', { attempts: 0 }));
  assert.deepEqual(ds.map(bacCup), ['vang', 'cup', 'cup', 'chua']);
  assert.deepEqual(ds.map((c) => chuTrang(c).replace(/ \S*\d$/, '')), ['Cúp vàng từ', 'Có cúp, lần hai từ', 'Có cúp, làm được lần hai', 'Chưa có cúp']);
  assert.equal(soCup(ds), 3);
  assert.equal(demCup(ds), '3/4 cúp, 1 cúp vàng');
  assert.equal(demCup(ds.slice(1)), '2/3 cúp', 'chưa có cúp vàng nào thì không nhắc số 0');
  assert.deepEqual(cups(mc('py-nen', 'open')).map(bacCup), ['cup'], 'ngày của lần một đọc hỏng thì cúp vẫn còn');
  /* Hai màn vẽ cúp đều phải có đủ hai hình: thiếu tệp hay sai tên thì cúp vàng là một ô trống mà không ai thấy lỗi. */
  for (const css of ['src/components/cup/cup.module.css', 'src/components/goc-hoc/scene.css']) {
    const anh = doc(css).match(/data-bac='?vang'?\]::after\s*\{\s*background-image:\s*url\('?([^')]+)/)?.[1];
    assert.ok(anh && existsSync(new URL(`../../public${anh}`, import.meta.url)), `${css}: ${anh}`);
  }
});

test('máy chủ bản cũ, đang lỗi hay trả hình lạ: null, không phải kệ trống', () => {
  for (const x of [undefined, null, {}, [], 'x', [null, 'rác'], [{ unit: 'py-nen', question_count: 10, pass_mark: 8, mastered: true }]]) {
    assert.equal(docCup(x), null, JSON.stringify(x));
  }
  assert.deepEqual(cups(mc('py-nen', 'none'), mc('la', 'none'), mc('py-numpy', 'unavailable'), mc('py-pandas', 'waiting')).map((c) => c.phan), ['py-nen'],
    'phần lạ, phần không có cúp và cúp "chờ" mà không có ngày đều bị bỏ, phần còn lại vẫn đọc được');
  const view = doc('src/components/cup/KeCupView.tsx');
  assert.match(view, /cup \?\? \(coPhien === false \? cupTrong\(\) : null\)/, 'kệ trống chỉ dành cho máy chắc chắn chưa có phiên');
  assert.match(doc('src/components/goc-hoc/engine.js'), /USER\.cups \?\? \(CO_PHIEN \? null : cupTrong\(\)\)/);
});

test('tám cúp của trình duyệt là đúng những phần có câu hỏi ở máy chủ; số ngày nghỉ khớp', () => {
  const kho = JSON.parse(goc('src/quizzes/post-test-bank.json'));
  const maCoCau = new Set(kho.lessons.map((l) => l.lesson_code));
  assert.ok(maCoCau.size > 100, `đọc sai hình của kho câu: ${maCoCau.size} bài`);
  const phan = JSON.parse(goc('src/quizzes/module-test-units.json')).units;
  const coCau = phan.filter((p) => p.codes.filter((m) => maCoCau.has(m)).length >= 8).map((p) => p.id);
  assert.deepEqual([...PHAN_CO_CUP].sort(), coCau.sort());
  assert.ok(PHAN_CO_CUP.length >= 5);
  assert.deepEqual(cupTrong().map((c) => c.trang), PHAN_CO_CUP.map(() => 'chua'));
  assert.match(goc('src/quizzes/cup.ts'), new RegExp(`SO_NGAY_CUP = ${SO_NGAY_NGHI};`));
});

test('việc tiếp theo: lần hai đang mở đứng trước mọi thứ, mở lâu nhất trước', () => {
  const ds = cups(mc('py-nen', 'none'), mc('py-numpy', 'open', { first: { ...L1, on: '2026-12-12' } }), mc('py-pandas', 'open', { first: L1 }), mc('py-tkinter', 'waiting', { opens_on: '2026-12-30', first: L1 }));
  const v = viecCup(ds, BAI, hoSo());
  assert.deepEqual([v.cup.phan, v.href, v.vi], ['py-pandas', '#py-pandas', []]);
  assert.match(v.lyDo, /10\/12/);
});

test('việc tiếp theo: chưa có lần hai nào mở thì chọn phần đã học được nhiều nhất, và nói đúng con số', () => {
  const ds = cups(mc('py-nen', 'none'), mc('py-numpy', 'none'), mc('py-tkinter', 'waiting', { opens_on: '2026-12-30', first: L1 }));
  const xong = (ma) => [khoaBai('python_advanced', ma), { xong: true }];
  const v = viecCup(ds, BAI, hoSo({ bai: Object.fromEntries(BAI['py-numpy'].slice(0, 5).map((b) => xong(b.code))) }));
  assert.deepEqual([v.cup.phan, v.lyDo], ['py-numpy', `Bạn đã học 5/${BAI['py-numpy'].length} bài của phần này.`]);
  assert.equal(viecCup(ds, BAI, hoSo()).cup.phan, 'py-nen');
  assert.equal(viecCup(cups(mc('py-tkinter', 'waiting', { opens_on: '2026-12-30', first: L1 })), BAI, hoSo()), null, 'chỉ còn chờ ngày thì không bịa ra việc');
});

test('một lần viết mã chưa chạy đúng đổi được việc tiếp theo, và gợi ý mang đúng mã của lần đó; lần làm ở phần khác thì không', () => {
  const ds = cups(mc('py-numpy', 'open', { first: L1 }));
  const bai = BAI['py-numpy'][3], lan = lanSai(bai.code);
  const v = viecCup(ds, BAI, hoSo({ bangChung: [lan] }));
  assert.deepEqual([v.href, v.vi], [bai.href, [khoaBangChung(lan)]]);
  assert.match(v.nut, new RegExp(bai.ten.slice(0, 8)));
  assert.deepEqual(baiVuong(BAI['py-numpy'], hoSo({ bangChung: [lan] })).map((x) => x.bai.code), [bai.code]);
  const khac = hoSo({ bangChung: [lanSai(BAI['py-tkinter'][0].code)] });
  assert.deepEqual(viecCup(ds, BAI, khac), viecCup(ds, BAI, hoSo()));
  assert.equal(viecCup(ds, BAI, hoSo({ bangChung: [lan], tatGoiY: true })), null, 'người học đã tắt gợi ý');

  /* Đang chờ ngày làm lần hai mà vướng mã ở chính phần đó: đứng trước phần chưa làm, nhưng sau lần hai đang mở của phần khác. */
  const cho = mc('py-numpy', 'waiting', { opens_on: `${new Date().getFullYear()}-12-30`, first: L1 });
  const c = viecCup(cups(mc('py-nen', 'none'), cho), BAI, hoSo({ bangChung: [lan] }));
  assert.deepEqual([c.cup.phan, c.href, c.vi], ['py-numpy', bai.href, [khoaBangChung(lan)]]);
  assert.match(c.lyDo, /trong lúc chờ.*mở từ 30\/12/);
  assert.equal(viecCup(cups(mc('py-tkinter', 'open', { first: L1 }), cho), BAI, hoSo({ bangChung: [lan] })).cup.phan, 'py-tkinter');
  assert.equal(viecCup(cups(mc('py-nen', 'none'), cho), BAI, hoSo()).cup.phan, 'py-nen', 'không vướng gì thì không nhắc phần đang chờ');
});

test('chữ trên kệ và dòng hẹn trên lịch', () => {
  const nam = new Date().getFullYear();
  const [cho, mo, chua] = cups(mc('py-nen', 'waiting', { opens_on: `${nam}-12-30`, first: L1 }), mc('py-numpy', 'open', { first: L1 }), mc('py-pandas', 'none'));
  assert.deepEqual([chuTrang(cho), chuTrang(mo), chuTrang(chua)], ['Có cúp, lần hai từ 30/12', 'Có cúp, làm được lần hai', 'Chưa có cúp']);
  assert.match(henCup([cho, chua]), /Python nền tảng: từ 30\/12/);
  assert.match(henCup([cho, mo]), /Hôm nay.*NumPy/);
  assert.equal(henCup([chua]), null);
  assert.equal(henCup(null), null);
});

test('sau khi chấm biết câu nào của bài nào; máy chủ bản cũ không gửi mã bài thì là null', () => {
  const ct = (o) => ({ question: 'q', given: 0, correct: 1, is_correct: false, explanation: null, lesson_id: 5, ...o });
  assert.deepEqual(docKetQua({ score: 0, total: 2, detail: [ct({ lesson_code: 'NP04' }), ct({})] }).chiTiet.map((c) => c.maBai), ['NP04', null]);
});

test('không XP, không chuỗi ngày; phát đề ở máy chủ, chấm bằng route chung, không tự ghi cúp ở máy người học', () => {
  const ma = ['src/lib/cup.ts', 'src/components/cup/KeCupView.tsx', 'src/components/cup/LanHai.tsx'].map(doc).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(ma, /\.xp\b|streak|localStorage|setItem|apiFetch/);
  assert.match(ma, /\/api\/courses\/python_advanced\/cups\/\$\{encodeURIComponent\(cup\.phan\)\}\/generate/);
  assert.match(doc('src/components/lo-trinh/useDe.ts'), /\/api\/quizzes\/\$\{de\.quizId\}\/submit/);
  assert.match(goc('src/quizzes/quizzes.controller.ts'), /courses\/:id\/cups\/:unit\/generate/);
});
