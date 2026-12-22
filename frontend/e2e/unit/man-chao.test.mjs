// Màn chào của trang chủ (lib/man-chao.ts, components/man-chao, quyết định #106 điểm 3).
//
// Ba thứ hỏng IM LẶNG nếu không ai canh:
//  1. Script trước-paint chép tay luật "có phiên" của `hasStoredSession`. Lệch là người đã đăng nhập bị hỏi "viết dòng
//     code đầu tiên", hoặc người mới không bao giờ gặp màn chào. Không trang nào báo lỗi.
//  2. Bốn tệp (script, ManChao.tsx, engine.js, scene.css) nói với nhau bằng CHUỖI `data-chao` và `pe:bat-den`. Đổi một
//     nơi thì phòng tối mãi hoặc cột điều khiển biến mất.
//  3. Chương trình HIỆN trên màn phải là chương trình CHẠY. Người mới gõ tên có dấu ngoặc kép là gãy cú pháp ngay ở dòng
//     code đầu đời.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

import { hasStoredSession } from '../../src/lib/course-progress.ts';
import {
  baiDauKhoa,
  DONG_1,
  DONG_SAU,
  KHOA_DA_CHAO,
  lamSachTen,
  maChay,
  SCRIPT_MAN_CHAO,
  SU_KIEN_BAT_DEN,
  TEN_DAI_NHAT,
  TEN_MAC_DINH,
  THUOC_TINH_CHAO,
} from '../../src/lib/man-chao.ts';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (p) => readFileSync(join(GOC, p), 'utf8');
const boCt = (s) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^\s*\/\/.*$/gm, ' ');

/** Chạy script như trình duyệt chạy nó; trả về giá trị của `data-chao` (null = không mở). */
function moMan({ kho = {}, cookie = '', search = '', hash = '', pathname = '/', chan = false } = {}) {
  let ra = null;
  vm.runInNewContext(SCRIPT_MAN_CHAO, {
    localStorage: { getItem: (k) => { if (chan) throw new Error('SecurityError'); return kho[k] ?? null; }, setItem: (k, v) => { kho[k] = v; } },
    location: { search, hash, pathname },
    document: { cookie, documentElement: { setAttribute: (k, v) => { assert.equal(k, THUOC_TINH_CHAO); ra = v; } } },
  });
  return ra;
}

test('màn chào: chỉ mở cho máy chưa có phiên, chưa qua màn chào, và không tới bằng liên kết tới một màn', () => {
  assert.equal(moMan(), 'toi');
  assert.equal(moMan({ kho: { [KHOA_DA_CHAO]: '1' } }), null, 'đã qua màn chào mà vẫn bị chào lại');
  assert.equal(moMan({ pathname: '/goc-hoc' }), null, '/goc-hoc là lối vào phòng, không phải trang đầu');
  assert.equal(moMan({ hash: '#practice' }), null, 'liên kết tới một màn của góc học bị màn chào che');
  assert.equal(moMan({ kho: { pe_access: 'x', [KHOA_DA_CHAO]: '1' }, search: '?chao=1' }), 'toi', '?chao=1 phải mở lại được để xem');
  assert.equal(moMan({ kho: { [KHOA_DA_CHAO]: '1' }, search: '?chao=10' }), null);
  assert.equal(moMan({ chan: true }), null, 'lưu trữ bị chặn thì về căn phòng, không ném lỗi trước khi vẽ');
});

test('màn chào: luật "có phiên" trong script trùng `hasStoredSession` trên mọi tổ hợp', () => {
  let coPhien = 0;
  for (const a of [undefined, '', '  ', 'tok']) for (const r of [undefined, '', 'cu']) for (const c of ['', 'a=1', 'pe_has_session=1', 'x=1; pe_has_session=1']) {
    const kho = {};
    if (a !== undefined) kho.pe_access = a;
    if (r !== undefined) kho.pe_refresh = r;
    const that = hasStoredSession({ access: kho.pe_access, legacyRefresh: kho.pe_refresh, cookie: c });
    coPhien += that ? 1 : 0;
    assert.equal(moMan({ kho, cookie: c }), that ? null : 'toi', `access=${a} refresh=${r} cookie=${c}`);
    // Từng có phiên trên máy này: đăng xuất rồi quay lại thì không bị chào như người mới.
    assert.equal(moMan({ kho: { [KHOA_DA_CHAO]: kho[KHOA_DA_CHAO] } }), that ? null : 'toi');
  }
  assert.ok(coPhien > 5 && coPhien < 48, `bộ dữ liệu không phân biệt được gì: ${coPhien}/48 có phiên`);
});

test('chương trình của người mới: tên nào cũng ra Python đúng cú pháp, và số ký tự in ra là số chữ nhìn thấy', () => {
  assert.equal(maChay(TEN_MAC_DINH), 'ten = "tân sinh viên"\nprint("Xin chào,", ten)\nprint("Số ký tự:", len(ten))');
  for (const tho of ['An"; import os', 'a\\', 'x\ny', '"""', '\u0000B', 'Nguyễn Thị Ánh']) {
    const [dong1, ...sau] = maChay(tho).split('\n');
    assert.match(dong1, /^ten = "[^"\\\p{Cc}]*"$/u, `tên ${JSON.stringify(tho)} làm gãy chuỗi`);
    assert.deepEqual(sau, [...DONG_SAU]);
  }
  assert.equal([...lamSachTen('ế'.normalize('NFD'))].length, 1, '"ế" gõ dạng tổ hợp phải đếm là một');
  const dai = lamSachTen('a'.repeat(TEN_DAI_NHAT - 1) + '🙂🙂');
  assert.equal([...dai].length, TEN_DAI_NHAT);
  assert.ok(dai.isWellFormed(), 'cắt đôi emoji: Python không mã hoá được chuỗi này');
});

test('màn hình vẽ đúng chương trình sẽ chạy: ManChao đọc DONG_1 và DONG_SAU, không gõ lại mã', () => {
  const tsx = boCt(doc('src/components/man-chao/ManChao.tsx'));
  assert.match(tsx, /runInBrowser\(maChay\(ten\)/);
  assert.match(tsx, /DONG_SAU\.map/);
  assert.equal((tsx.match(/DONG_1\[/g) ?? []).length, 2);
  assert.doesNotMatch(tsx, /print\(/, 'mã gõ tay trong TSX sẽ trôi khỏi mã được chạy');
  assert.equal(DONG_1[0], 'ten = "'); // `ten = ` gõ tay ở span bên cạnh dấu ngoặc
  assert.match(tsx, /aria-hidden="true">ten = </);
});

test('màn chào không gọi API và không tự tải Python lúc mở trang', () => {
  const tsx = boCt(doc('src/components/man-chao/ManChao.tsx'));
  assert.doesNotMatch(tsx, /apiFetch|\bfetch\(|\/api\//);
  // warmIdeRunner chỉ được nằm trong onFocus: tải khoảng 6 MB cho người chỉ ghé qua là quá đắt trên 4G.
  assert.equal((tsx.match(/warmIdeRunner\(\)/g) ?? []).length, 1);
  assert.match(tsx, /onFocus=\{\(e\) => \{\s*warmIdeRunner\(\);/);
});

test('bốn tệp nói cùng một tiếng: thuộc tính data-chao, giá trị toi/sang, sự kiện bật đèn', () => {
  const engine = boCt(doc('src/components/goc-hoc/engine.js'));
  const scene = boCt(doc('src/components/goc-hoc/scene.css'));
  const css = boCt(doc('src/components/man-chao/man-chao.module.css'));
  const trang = doc('src/app/page.tsx');
  assert.ok(engine.includes(`getAttribute('${THUOC_TINH_CHAO}')==='toi') choDen()`), 'engine không giữ phòng tối');
  assert.ok(engine.includes(`on(window,'${SU_KIEN_BAT_DEN}'`), 'engine không nghe sự kiện bật đèn');
  assert.ok(scene.includes(`html[${THUOC_TINH_CHAO}] :is(#side`), 'cột điều khiển của phòng không nhường chỗ');
  assert.ok(css.includes(`:global(html[${THUOC_TINH_CHAO}]) .man`));
  // Script đứng TRƯỚC căn phòng trong HTML, nếu không người mới thấy phòng nháy lên rồi mới tới màn chào.
  const iScript = trang.indexOf('__html: SCRIPT_MAN_CHAO');
  assert.ok(iScript > 0 && iScript < trang.indexOf('<StudyRoom'), 'script phải đứng trước <StudyRoom>');
});

test('ba bài đầu lấy từ giáo trình thật: đúng tên, đúng phút, đúng địa chỉ', () => {
  const { modules } = JSON.parse(doc('src/lib/curricula.json')).CURRICULA.python_advanced;
  const ba = baiDauKhoa(modules, [{ code: 'PY01', minutes: 16 }], '/lesson/python_advanced');
  assert.deepEqual(ba.map((b) => b.href), [0, 1, 2].map((i) => `/lesson/python_advanced?lesson=${i}`));
  assert.deepEqual(ba.map((b) => b.no), [1, 2, 3]);
  assert.equal(ba[0].minutes, 16);
  for (const b of ba) assert.ok(b.title.length > 3 && !/^[A-Z]{2}\d\d/.test(b.title), `tên bài còn dính mã: ${b.title}`);
});

test('góc học của người mới: `.moi` giấu ô đếm nhưng GIỮ đường học, đăng nhập và góp ý', () => {
  const engine = boCt(doc('src/components/goc-hoc/engine.js'));
  const scene = boCt(doc('src/components/goc-hoc/scene.css'));
  assert.ok(engine.includes("classList.toggle('moi', CO_PHIEN ? USER.lessonsDone === 0 : true)"),
    'có phiên mà chưa đọc được số (null) thì KHÔNG phải người mới: giấu số của họ là nói dối');
  const giau = [...scene.matchAll(/([^{}]+)\{display:none\}/g)].map((m) => m[1]).filter((s) => s.includes('.moi')).join(',');
  assert.match(giau, /\.moi \.today>:not\(\.fb\)/);
  for (const giu of ['#accRow', '.fb{', '#courseLink', 'data-go="path"', 'data-go="courses"', '.hero{', '#play']) {
    assert.ok(!giau.includes(giu), `người mới mất ${giu}`);
  }
});

test('bìa sách: nút chính đi thẳng vào bài, "Mở sách" còn nguyên', () => {
  const bia = doc('src/components/bookshelf/BookCoverStage.tsx');
  assert.match(bia, /<Link href=\{directLessonHref\}/);
  assert.match(bia, /currentLessonNo === null \? 'Vào bài 1' : `Học tiếp bài \$\{currentLessonNo\}`/);
  assert.match(bia, />\s*Mở sách\s*</);
  // Trong ĐÚNG thẻ BookCoverStage: tệp này còn truyền cùng giá trị cho hai component khác.
  const the = /<BookCoverStage[^/]*\/>/.exec(doc('src/components/bookshelf/CourseBookView.tsx'))?.[0] ?? '';
  assert.match(the, /currentLessonNo=\{progress\.currentLessonNo\}/);
  assert.match(the, /directLessonHref=\{directLessonHref\}/);
});
