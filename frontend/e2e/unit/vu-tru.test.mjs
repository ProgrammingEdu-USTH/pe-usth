/**
 * VŨ TRỤ KHOÁ HỌC (`/dai-thien-van/vu-tru`) — các lời hứa đo được không cần trình duyệt: mọi bài thật đều có một đường,
 * đường sai không được đoán hộ, bốn hệ ngang hàng, sao không chồng nhau ở màn hẹp nhất còn bản đồ, mục lục là đường
 * chính, và ngân sách chuyển động.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  CHO_TRONG,
  GOC_VU_TRU,
  SO_CHO_HE,
  TAM_HE,
  VUNG_SAO,
  choCuaChom,
  choCuaHe,
  chuTienDo,
  doanCuaDuong,
  docViTri,
  duongCua,
  duongSao,
  khoaLop,
  saoTrongChum,
  tamBay,
  tangTren,
  thoiGianBay,
} from '../../src/lib/dai-thien-van/vu-tru.ts';
import { boChuThich, moiRule } from './_css-rule.mjs';

const GOC = new URL('../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const doc = (p) => readFileSync(`${GOC}${p}`, 'utf8').replace(/\r\n/g, '\n');
const json = (p) => JSON.parse(doc(p));
const TSX = doc('src/components/dai-thien-van/VuTru.tsx');
const CSS = boChuThich(doc('src/components/dai-thien-van/vu-tru.module.css'));

/** Hình dạng thật của bốn khoá (số chặng, số bài, mã bài) đọc từ đúng hai tệp mà Tủ sách đọc. */
function heThat() {
  const py = json('src/lib/curricula.json').CURRICULA.python_advanced.modules.map((m) => m.lessons.map((t) => t.split(/\s*[·:—-]\s+/)[0].trim()));
  const tinh = json('src/lib/doc-courses.json');
  const khoa = [
    ['python', py],
    ...[['sql', 'database'], ['database-advanced', 'database_advanced'], ['machine-learning', 'machine_learning']].map(([slug, id]) => [
      slug,
      tinh[id].modules.map((m) => m.lessons.map((l) => l.code)),
    ]),
  ];
  let no = 0;
  return khoa.map(([slug, chom]) => {
    no = 0;
    return {
      slug,
      courseId: slug,
      ten: slug,
      gioiThieu: '',
      chom: chom.map((ds, i) => ({ ten: `c${i}`, sao: ds.map((ma) => ({ no: (no += 1), ma, ten: ma, href: '/', moTa: '' })) })),
    };
  });
}
const HE = heThat();
const cach = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('mọi chặng và mọi bài của bốn khoá có đúng một đường, đọc ngược lại ra đúng chỗ', () => {
  let bai = 0;
  const thay = new Set();
  HE.forEach((h, he) => {
    h.chom.forEach((c, i) => {
      const chom = i + 1;
      for (const v of [{ tang: 2, he, chom }, ...c.sao.map((_, sao) => ({ tang: 3, he, chom, sao }))]) {
        const d = duongCua(v, HE);
        assert.deepEqual(docViTri(doanCuaDuong(d), HE), v, d);
        assert.ok(!thay.has(d), `hai chỗ chung một đường: ${d}`);
        thay.add(d);
      }
      bai += c.sao.length;
    });
  });
  assert.equal(bai, 388);
  assert.deepEqual(docViTri([], HE), { tang: 0 });
  assert.equal(duongCua({ tang: 3, he: 0, chom: 3, sao: 13 }, HE), `${GOC_VU_TRU}/python/3/PD14`);
});

test('đường không trỏ vào thứ có thật thì trả null (trang trả 404), không đoán hộ', () => {
  for (const d of [['khong-co'], ['python', '0'], ['python', '99'], ['python', '3x'], ['python', '03'], ['python', '3', 'XX99'], ['python', '3', 'PD14', 'them']]) {
    assert.equal(docViTri(d, HE), null, d.join('/'));
  }
});

test('Back và Esc lùi đúng một tầng; chòm và sao chung một lớp trời; cú bay 800 ms rồi 600 ms', () => {
  const sao = { tang: 3, he: 1, chom: 2, sao: 1 };
  assert.deepEqual(tangTren(sao), { tang: 2, he: 1, chom: 2 });
  assert.deepEqual(tangTren(tangTren(sao)), { tang: 1, he: 1 });
  assert.deepEqual(tangTren({ tang: 1, he: 1 }), { tang: 0 });
  assert.equal(tangTren({ tang: 0 }), null);
  assert.equal(khoaLop(sao), khoaLop(tangTren(sao)));
  assert.notEqual(khoaLop(sao), khoaLop({ tang: 1, he: 1 }));
  assert.deepEqual(tamBay({ tang: 0 }, { tang: 1, he: 2 }, HE), choCuaHe(2));
  assert.deepEqual(tamBay(sao, { tang: 1, he: 1 }, HE), choCuaChom(1, HE[1].chom.length));
  assert.deepEqual([thoiGianBay(false), thoiGianBay(true)], [800, 600]);
});

test('bốn hệ ngang hàng: đủ chỗ cho đúng các khoá đang có, không hệ nào ở tâm, không đường nối giữa các hệ', () => {
  // `shelfLine` là dòng dưới mỗi cuốn trên kệ, mỗi khoá đúng một (kệ bìa quay mặt 1dc33e0a đã bỏ nhãn gáy sách).
  const soSach = [...doc('src/components/bookshelf/bookshelf-catalog.ts').matchAll(/shelfLine: '/g)].length;
  assert.equal(soSach, 4);
  assert.equal(SO_CHO_HE, soSach, 'thêm khoá thì thêm chỗ trong vu-tru.ts và một lượt hook trong VuTru.tsx');
  assert.equal([...TSX.matchAll(/useBookshelfProgress\(khai\[\d\]\)/g)].length, soSach);
  const cho = [...Array.from({ length: soSach }, (_, i) => choCuaHe(i)), CHO_TRONG];
  const tam = { x: cho.reduce((s, p) => s + p.x, 0) / cho.length, y: cho.reduce((s, p) => s + p.y, 0) / cho.length };
  assert.ok(cho.every((p) => cach(p, tam) > 150), 'một hệ đứng giữa sẽ đọc thành khoá gốc');
  for (let i = 0; i < cho.length; i += 1) for (let j = i + 1; j < cho.length; j += 1) assert.ok(cach(cho[i], cho[j]) > 270, `hệ ${i} và ${j} sát nhau`);
});

test('sao không chồng nhau: ngay ở bản đồ hẹp nhất (1100 px) hai đích bấm vẫn rời nhau', () => {
  const toiThieu = 48 / (1100 / 1440); // đích 48 px màn hình đổi ra đơn vị sân khấu
  const soBai = [...new Set(HE.flatMap((h) => h.chom.map((c) => c.sao.length)))];
  for (const n of soBai) {
    const ds = duongSao(n);
    assert.equal(ds.length, n);
    for (const p of ds) assert.ok(p.x >= VUNG_SAO.trai && p.x <= VUNG_SAO.phai && p.y >= VUNG_SAO.tren && p.y <= VUNG_SAO.duoi, `${n} bài: sao ra ngoài vùng`);
    for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) assert.ok(cach(ds[i], ds[j]) >= toiThieu, `${n} bài: sao ${i} và ${j} cách ${cach(ds[i], ds[j]).toFixed(0)}`);
    assert.deepEqual(duongSao(n), ds, 'tất định: sao ở đúng chỗ cũ giữa hai lần ghé');
    // chấm trong chòm nhìn từ xa (bán kính 3,2) không đè nhau
    const chum = Array.from({ length: n }, (_, i) => saoTrongChum(i));
    for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) assert.ok(cach(chum[i], chum[j]) > 6.4);
  }
  for (const n of new Set(HE.map((h) => h.chom.length))) {
    const ds = Array.from({ length: n }, (_, i) => choCuaChom(i, n));
    for (let i = 0; i < n; i += 1) {
      for (let j = i + 1; j < n; j += 1) assert.ok(Math.abs(ds[i].x - ds[j].x) >= 156 || Math.abs(ds[i].y - ds[j].y) >= 60, `${n} chòm: ${i} và ${j} chồng`);
      assert.ok(cach(ds[i], TAM_HE) > 240);
    }
  }
});

test('chữ tiến độ không bịa số', () => {
  const sao = HE[0].chom[0].sao;
  assert.equal(chuTienDo(sao, null), '18 bài');
  assert.equal(chuTienDo(sao, new Set()), '18 bài');
  assert.equal(chuTienDo(sao, new Set([1, 2, 99])), 'xong 2/18 bài');
  assert.match(TSX, /t\.source === 'api' \? new Set\(t\.completedNos\) : null/);
  assert.ok(!/apiFetch/.test(TSX), 'tiến độ chỉ đi qua hook dùng chung (hook đã chặn khi chưa có phiên)');
});

test('mục lục là đường chính: đứng trước bầu trời trong DOM; bầu trời ẩn với trình đọc và không vào thứ tự Tab', () => {
  const muc = TSX.indexOf('aria-label="Mục lục"');
  const troi = TSX.indexOf('className={css.troi} aria-hidden="true"');
  assert.ok(muc > 0 && troi > muc);
  const ve = TSX.slice(TSX.indexOf('const lopTroi'), TSX.indexOf('const mayQuay'));
  const lienKet = ve.split('<Link').slice(1);
  assert.equal(lienKet.length, 3, 'hệ, chòm, sao');
  for (const l of lienKet) assert.match(l.slice(0, l.indexOf('</Link>')), /tabIndex=\{-1\}/);
});

test('đích bấm của chữ và nút ≥ 44px, sao 48px', () => {
  const rules = moiRule(CSS).filter((r) => r.media === null);
  for (const sel of ['.nutDau', '.hang', '.moBai', '.chuyen', '.vet a']) {
    const r = rules.find((x) => x.sels.includes(sel) && /min-height/.test(x.than));
    assert.ok(r, `${sel} không khai min-height`);
    assert.match(r.than, /min-height\s*:\s*(?:44px|max\(44px|4[4-9]px|5\dpx)/, `${sel}: sàn 44px`);
  }
  assert.ok(rules.some((r) => r.sels.includes('.saoNut') && /width: 48px/.test(r.than) && /height: 48px/.test(r.than)));
});

test('ngân sách chuyển động: 2 hoạt ảnh vô hạn, cú bay chỉ đổi transform và opacity, giảm chuyển động thì không bay', () => {
  const vh = moiRule(CSS).filter((r) => r.media === null && /\binfinite\b/.test(r.than)).flatMap((r) => r.sels);
  assert.deepEqual(vh, ['.lap b']);
  assert.match(TSX, /\{\[0, 1\]\.map\(\(l\) => \(/, '2 lớp sao');
  const khung = [...CSS.matchAll(/@keyframes\s+(\w+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)];
  assert.ok(khung.length >= 5);
  for (const [, ten, than] of khung) {
    for (const [, thuocTinh] of than.matchAll(/([a-z-]+)\s*:/g)) assert.ok(['opacity', 'transform'].includes(thuocTinh), `${ten} đổi ${thuocTinh}`);
  }
  const rm = CSS.slice(CSS.indexOf('@media (prefers-reduced-motion: reduce)'));
  assert.match(rm, /\.raGan, \.raXa \{ display: none; \}/);
  assert.match(rm, /\.lap b \{ animation: none;/);
  assert.match(CSS, /\.vt\[data-tinh\] \.lap b \{ animation-play-state: paused; \}/);
});

/* ── bầu trời 3D ── */
const BA = doc('src/lib/dai-thien-van/canh-3d.ts');

test('bầu trời 3D chỉ được tải khi máy vẽ nổi: không import tĩnh, màn hẹp và máy không có WebGL 2 bị chặn trước đó', () => {
  const tinh = [...TSX.matchAll(/^import (?!type )[^;]*canh-3d';/gm)];
  assert.equal(tinh.length, 0, 'import tĩnh kéo three.js vào cả điện thoại');
  const tai = TSX.indexOf("import('@/lib/dai-thien-van/canh-3d')");
  assert.ok(tai > 0);
  for (const chan of ['if (hep.matches) {', 'if (!veDuoc3d()) {']) {
    const i = TSX.indexOf(chan);
    assert.ok(i > 0 && i < tai, `thiếu phép chặn trước khi tải: ${chan}`);
  }
  assert.match(TSX, /getContext\('webgl2', \{ failIfMajorPerformanceCaveat: true \}\)/);
  const loc = new RegExp(TSX.match(/return !\/(swiftshader[^/]+)\/i\.test\(ten\);/)[1], 'i');
  for (const ten of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)']) assert.match(ten, loc);
  for (const ten of ['ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11)', 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 Ti Direct3D11)', 'Apple M2', '']) assert.doesNotMatch(ten || 'khong ro', loc);
  assert.match(json('package.json').dependencies.three, /^\d+\.\d+\.\d+$/, 'three ghim đúng một bản');
});

test('màn hẹp của mã và của CSS là một: ngưỡng lệch thì có bề rộng vừa không có bản đồ vừa không có danh sách', () => {
  const hep = TSX.match(/const MAN_HEP = '([^']+)';/)[1];
  assert.ok(CSS.includes(`@media ${hep}`), hep);
  const phuKin = moiRule(CSS).filter((r) => r.sels.some((s) => s.startsWith(".vt:not([data-ba='khong'])")));
  assert.equal(phuKin.length, 2);
  for (const r of phuKin) assert.match(r.media ?? '', /min-width: 1100px\) and \(min-height: 560px/, 'phủ kín chỉ ở màn rộng');
});

test('bầu trời 3D đứng yên khi được bảo, ngừng khi tab ẩn, và trả card đồ hoạ khi rời trang', () => {
  assert.match(BA, /if \(!song \|\| document\.hidden\) return;/);
  assert.match(BA, /if \(!dungYen \|\| bay\) raf = requestAnimationFrame\(lap\);/, 'tạm dừng thì chỉ vẽ khi có thay đổi');
  assert.match(BA, /bay = \{ tu, t0: performance\.now\(\), ms: dungYen \? 0 : ms \};/, 'giảm chuyển động: tới đích ngay');
  assert.match(TSX, /window\.matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/);
  const huy = BA.slice(BA.indexOf('    huy() {\n      song = false;'));
  const sau = huy.indexOf('void daDich.finally(');
  assert.ok(sau > 0 && huy.indexOf('ve.forceContextLoss()') > sau, 'trả card SAU khi shader dịch xong');
  assert.match(TSX, /onHong: \(\) => \{[\s\S]{0,120}setBa\('khong'\)/, 'mất ngữ cảnh WebGL thì về bản đồ phẳng');
});

test('vật trong cảnh 3D vẫn đi bằng liên kết ngoài thứ tự Tab, và chữ chỉ hiện khi máy quay tới nơi', () => {
  const nhan = TSX.slice(TSX.indexOf('const nhan3d'), TSX.indexOf('const cacNhan'));
  assert.equal(nhan.split('<Link').length - 1, 1);
  assert.match(nhan, /tabIndex=\{-1\}/);
  assert.match(CSS, /\.vt\[data-bay\] \.lopNhan \{ opacity: 0; transition: none; \}/);
  const r = moiRule(CSS).filter((x) => x.media === null);
  assert.ok(r.some((x) => x.sels.includes('.nhan3') && /min-height: 44px/.test(x.than)));
  assert.ok(r.some((x) => x.sels.includes('.nhanMa::after') && /width: 48px; height: 48px/.test(x.than)));
});
