// Mỗi mục bên phải của Góc học sáng đúng MỘT đồ vật và hiện đúng MỘT nhãn.
//
// VÌ SAO CÓ CỔNG NÀY. 07/11/2026: mỗi cuốn sách trên kệ là một vùng bấm riêng, nên
// rê vào "Khoá học" hiện 28 nhãn chồng nhau. 01/12/2026: khoá học đã chuyển sang Tủ
// sách mới mà sách trong phòng vẫn mang từng bài; laptop vẫn mở màn học cũ; rê vào
// "Máy tính" và "Quán Mây" thì không vật nào sáng. Nay cả tủ là một đồ vật, laptop
// là lối vào máy tính, ngôi nhà ngoài cửa sổ là Quán Mây. Cốc cà phê giữ việc của
// nó (nghỉ 5 phút, kèm nhạc) và nhạc lofi có đồ vật riêng là cái loa trên bệ cửa.
//
// CỔNG NÀY CHẠY THẬT danh sách `GROUPS` cùng `setOn`/`lightRoute` bóc khỏi
// `engine.js`, và đọc mục menu từ `shell.js` — không chép tay hai thứ đó vào đây.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

import { DATA, QUAN_MAY, TU_SACH } from '../../src/components/goc-hoc/scene-data.js';
import { SHELL_HTML } from '../../src/components/goc-hoc/shell.js';

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const JS = readFileSync(join(GOC, 'src', 'components', 'goc-hoc', 'engine.js'), 'utf8');

/** Mã nguồn của `function <ten>(…){…}`, cắt bằng phép đếm ngoặc. */
function hamTen(src, ten) {
  const i = src.search(new RegExp('function\\s+' + ten + '\\s*\\('));
  if (i < 0) return null;
  const mo = src.indexOf('{', i);
  let sau = 1;
  for (let j = mo + 1; j < src.length; j++) {
    if (src[j] === '{') sau++;
    else if (src[j] === '}' && --sau === 0) return src.slice(i, j + 1);
  }
  return null;
}

/** Đoạn khai báo `const <ten> = …` tới hết dấu kết thúc cho trước. */
function khaiBao(ten, ket) {
  const i = JS.indexOf(`const ${ten} = `);
  assert.ok(i >= 0, `không thấy \`const ${ten}\` trong engine.js`);
  const j = JS.indexOf(ket, i);
  assert.ok(j > i, `không thấy chỗ kết của \`${ten}\``);
  return JS.slice(i, j + ket.length);
}

const MUC = [...SHELL_HTML.matchAll(/<(a|button) class="(?:mi glass|hero)"([^>]*)>/g)].map((m) => ({
  the: m[1],
  go: /data-go="([^"]+)"/.exec(m[2])?.[1] ?? null,
  href: /href="([^"]+)"/.exec(m[2])?.[1] ?? null,
}));

function el() {
  const o = { on: false };
  o.classList = { toggle: (ten, ep) => { if (ten === 'on') o.on = ep === undefined ? !o.on : !!ep; } };
  return o;
}

/** Cảnh giả dựng từ chính `GROUPS` của engine. */
function dungCanh() {
  const GROUPS = new Function('MODULES', 'TU_SACH', 'QUAN_MAY', `${khaiBao('GROUPS', '\n];')} return GROUPS;`)(
    new Array(11).fill({}), TU_SACH, QUAN_MAY);
  GROUPS.forEach((G) => { G.tag = el(); });
  const vat = {}; const lop = {};
  const lay = new Proxy(vat, { get: (_, k) => (vat[k] ||= el()) });
  const host = { querySelectorAll: (q) => {
    const g = /data-g="([^"]+)"/.exec(q)?.[1];
    return g ? [(lop[g] ||= el())] : [];
  } };
  const api = new Function('deps', `
    const EL = deps.EL, GEL = deps.GEL, host = deps.host, GROUPS = deps.GROUPS, steamG = deps.steamG;
    const route = null, busy = false;
    ${hamTen(JS, 'setOn')}
    ${hamTen(JS, 'lightRoute')}
    return { lightRoute };
  `)({ EL: lay, GEL: lay, host, GROUPS, steamG: { classList: { add() {}, remove() {} } } });
  const sang = () => [
    ...Object.entries(vat).filter(([, v]) => v.on).map(([k]) => k),
    ...Object.entries(lop).filter(([, v]) => v.on).map(([k]) => `lớp:${k}`),
  ].sort();
  return { ...api, GROUPS, sang, nhan: () => GROUPS.filter((G) => G.tag.on).map((G) => G.label) };
}

const VAT = {
  learn: ['lớp:courses'],
  courses: ['lớp:courses'],
  computer: ['laptop'],
  quanmay: ['lớp:quanmay'],
  roadmap: ['corkboard'],
  practice: ['notebook'],
  achievements: ['cupLow', 'cupTop', 'medalHang', 'medalLow', 'medalTop'],
  phone: ['phone'],
};

test('mọi mục bên phải đều trỏ vào một đồ vật (`data-go`), kể cả hai mục là liên kết', () => {
  assert.equal(MUC.length, 8, `đọc được ${MUC.length} mục (hero + 7), phép bóc shell.js hỏng hoặc menu đã đổi`);
  assert.deepEqual(MUC.filter((m) => !m.go), [], 'có mục rê vào mà không vật nào sáng');
  assert.deepEqual(MUC.map((m) => m.go).sort(), Object.keys(VAT).sort());
});

test('rê vào từng mục: đúng đồ vật của nó sáng, đúng MỘT nhãn; rời ra thì tắt hết', () => {
  for (const { go } of MUC) {
    const c = dungCanh();
    c.lightRoute(go, true);
    assert.deepEqual(c.sang(), [...VAT[go]].sort(), `mục "${go}" sáng sai vật`);
    assert.equal(c.nhan().length, 1, `mục "${go}" hiện ${c.nhan().length} nhãn`);
    c.lightRoute(go, false);
    assert.deepEqual(c.sang(), [], `rời mục "${go}" mà đồ vật còn sáng`);
    assert.deepEqual(c.nhan(), [], `rời mục "${go}" mà nhãn còn kẹt`);
  }
});

test('cả tủ sách là một đồ vật, không còn vùng bấm theo từng bài', () => {
  const { GROUPS } = dungCanh();
  assert.equal(GROUPS.filter((G) => G.route === 'courses').length, 1);
  assert.deepEqual(GROUPS.filter((G) => /Bài \d/.test(G.label)), []);
  assert.deepEqual(GROUPS.flatMap((G) => G.keys).filter((k) => /^(book|pb|tb)\d/.test(k)), []);
});

test('cốc cà phê là chỗ nghỉ, loa là chỗ bật nhạc — không đồ nào trong hai dẫn đi trang khác', () => {
  const { GROUPS } = dungCanh();
  const theo = (g) => GROUPS.filter((G) => G.g === g);
  assert.equal(theo('mug').length, 1);
  assert.match(theo('mug')[0].label, /Nghỉ 5 phút/);
  assert.deepEqual(theo('mug')[0].keys, ['mug']);
  assert.equal(theo('speaker').length, 1);
  assert.deepEqual(theo('speaker')[0].keys, ['speaker']);
  assert.ok(DATA.meta.speaker && DATA.hits.speaker, 'loa chưa có hộp ảnh hay vùng bấm');
  assert.match(hamTen(JS, 'activate'), /'mug'\) return sipMug\(\)/);
  assert.match(hamTen(JS, 'activate'), /'speaker'\) return batNhac\(!lofi\.playing\)/);
  const nghi = hamTen(JS, 'sipMug');
  assert.ok(nghi.indexOf('batNhac(true)') >= 0 && nghi.indexOf('batNhac(true)') < nghi.indexOf('await'),
    'bật nhạc sau `await` là ra khỏi cú bấm, trình duyệt sẽ chặn tiếng');
});

test('bảng ghim, laptop và ngôi nhà Quán Mây mở đúng trang mà mục menu cùng tên mở', () => {
  const TRANG = new Function(`${khaiBao('TRANG', '};')} return TRANG;`)();
  const lienKet = Object.fromEntries(MUC.filter((m) => m.the === 'a').map((m) => [m.go, m.href]));
  assert.deepEqual(TRANG, lienKet);
  assert.deepEqual(TRANG, { roadmap: '/lo-trinh', computer: '/may-tinh', quanmay: '/quan-may?ds=1' });
});

/** Cỡ ảnh WebP có kênh trong suốt: khối VP8X ghi (rộng − 1) ở byte 24, (cao − 1) ở byte 27. */
function coAnh(tep) {
  const anh = readFileSync(join(GOC, 'public', 'goc-hoc', 'items', tep));
  assert.equal(anh.toString('ascii', 12, 16), 'VP8X', tep);
  return [anh.readUIntLE(24, 3) + 1, anh.readUIntLE(27, 3) + 1];
}

test('viền sáng, biển và vùng bấm khớp cỡ ảnh của tủ sách, Quán Mây và loa', () => {
  for (const [ten, vat, tep] of [['tủ sách', TU_SACH, 'bookcase-g.webp'], ['Quán Mây', QUAN_MAY, 'quanmay-g.webp']]) {
    const [x, y, w, h] = vat.box;
    for (const [px, py] of vat.hits.flat()) {
      assert.ok(px > x && px < x + w && py > y && py < y + h, `${ten}: điểm ${px},${py} ngoài hộp`);
    }
    assert.deepEqual(coAnh(tep), [w, h], ten);
  }
  /* biển có chữ nên vẽ gấp đôi hộp của nó, để phóng vào vẫn nét */
  assert.deepEqual(coAnh('quanmay.webp'), QUAN_MAY.sign.slice(2).map((v) => v * 2));
  const [x, y, w, h] = DATA.meta.speaker;
  assert.deepEqual(coAnh('speaker.webp'), [w, h]);
  assert.deepEqual(coAnh('speaker-g.webp'), [w, h]);
  for (const [px, py] of DATA.hits.speaker.flat()) assert.ok(px > x && px < x + w && py > y && py < y + h);
});
