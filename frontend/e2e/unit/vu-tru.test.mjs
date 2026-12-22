/**
 * VŨ TRỤ KHOÁ HỌC (`/dai-thien-van/vu-tru`) — các lời hứa đo được không cần trình duyệt: mọi bài thật đều có một đường,
 * đường sai không được đoán hộ, bốn hệ ngang hàng, sao không chồng nhau ở màn hẹp nhất còn bản đồ, và mục lục chữ là
 * đường chính.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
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
import { boDieuToc, boNhipVe } from '../../src/lib/dai-thien-van/nhip.ts';
import { veDuoc3d } from '../../src/lib/dai-thien-van/may-ve-duoc.ts';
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
  // Tổng đọc lại thẳng từ hai tệp giáo trình, không ghi cứng: PR thêm bài không đụng gì tới đài. Sàn để ca không rỗng.
  const dem = (khoa) => khoa.modules.reduce((s, m) => s + m.lessons.length, 0);
  const tinh = json('src/lib/doc-courses.json');
  const tong = [json('src/lib/curricula.json').CURRICULA.python_advanced, tinh.database, tinh.database_advanced, tinh.machine_learning].reduce((s, k) => s + dem(k), 0);
  assert.ok(bai >= 100, `chỉ đọc được ${bai} bài`);
  assert.equal(bai, tong);
  assert.deepEqual(docViTri([], HE), { tang: 0 });
  const cuoi = HE[0].chom[2].sao.length - 1;
  assert.equal(duongCua({ tang: 3, he: 0, chom: 3, sao: cuoi }, HE), `${GOC_VU_TRU}/python/3/${HE[0].chom[2].sao[cuoi].ma}`);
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

test('bốn hệ ngang hàng: đủ chỗ cho đúng các khoá đang có, không hệ nào ở tâm', () => {
  // `shelfLine` là dòng dưới mỗi cuốn trên kệ, mỗi khoá đúng một (kệ bìa quay mặt 1dc33e0a đã bỏ nhãn gáy sách).
  const soSach = [...doc('src/components/bookshelf/bookshelf-catalog.ts').matchAll(/shelfLine: '/g)].length;
  assert.equal(soSach, 4);
  assert.equal(SO_CHO_HE, soSach, 'thêm khoá thì thêm chỗ trong vu-tru.ts');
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

test('chữ tiến độ không bịa số: chưa biết hoặc chưa xong bài nào thì chỉ nói số bài', () => {
  const sao = HE[0].chom[0].sao;
  assert.equal(chuTienDo(sao, null), `${sao.length} bài`);
  assert.equal(chuTienDo(sao, new Set()), `${sao.length} bài`);
  assert.equal(chuTienDo(sao, new Set([1, 2, 99999])), `xong 2/${sao.length} bài`);
});

/* ── bản đồ phẳng ── */

test('bản đồ đứng sau mục lục trong DOM, ẩn với trình đọc và không vào thứ tự Tab', () => {
  const muc = TSX.indexOf('aria-label="Mục lục"');
  const troi = TSX.indexOf('className={css.troi} aria-hidden="true"');
  assert.ok(muc > 0 && troi > muc);
  const ve = TSX.slice(TSX.indexOf('const lopTroi'), TSX.indexOf('const mayQuay'));
  const lienKet = ve.split('<Link').slice(1);
  assert.equal(lienKet.length, 3, 'hệ, chòm, sao');
  for (const l of lienKet) assert.match(l.slice(0, l.indexOf('</Link>')), /tabIndex=\{-1\}/);
  assert.ok(moiRule(CSS).some((r) => r.media === null && r.sels.includes('.saoNut') && /width: 48px/.test(r.than) && /height: 48px/.test(r.than)), 'sao 48px');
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

test('màn hẹp của mã và của CSS là một, và ở đó không còn bản đồ; ảnh của bản đồ có thật và nhẹ', () => {
  const hep = TSX.match(/const MAN_HEP = '([^']+)';/)[1];
  assert.ok(CSS.includes(`@media ${hep}`), hep);
  assert.match(CSS.slice(CSS.indexOf(`@media ${hep}`)), /\.troi \{ display: none; \}/);
  const anh = [...new Set([...TSX.matchAll(/\$\{A\}\/([\w-]+\.webp)/g)].map((m) => m[1]))];
  assert.equal(anh.length, 3);
  const tong = anh.reduce((s, ten) => s + statSync(`${GOC}public/dai-thien-van/${ten}`).size, 0);
  assert.ok(tong <= 450 * 1024, `ba ảnh nặng ${Math.round(tong / 1024)} KB`);
});

/* ── mục lục bốn tầng ── */
const TRANG = doc('src/app/dai-thien-van/vu-tru/[[...duong]]/page.tsx');

test('mục lục là đường chính bằng chữ: mọi hàng là liên kết trong thứ tự Tab; đổi tầng không tải lại, Esc lùi một tầng', () => {
  assert.match(TSX, /<aside className=\{css\.cot\} aria-label="Mục lục"/);
  const muc = TSX.slice(TSX.indexOf('const hang = ('), TSX.indexOf('  return (\n    <main'));
  assert.ok(muc.split('<Link').length - 1 >= 4, 'hàng, chuyển bài, mở bài, cả chặng');
  assert.ok(!/tabIndex/.test(muc), 'một đích bấm của mục lục bị rút khỏi thứ tự Tab');
  assert.match(TSX, /window\.history\.pushState\(null, '', duongCua\(v, he\)\);/);
  assert.match(TSX, /if \(e\.key !== 'Escape' \|\| e\.defaultPrevented\) return;[\s\S]{0,200}const tren = tangTren\(vt\);\s*if \(tren\) toi\(tren\);/);
});

test('chữ tiến độ trên trang đi qua hook dùng chung với Tủ sách: chưa biết thì trống, không tự gọi API', () => {
  assert.equal([...TSX.matchAll(/useBookshelfProgress\(khai\[\d\]\)/g)].length, SO_CHO_HE, 'mỗi hệ một lượt hook');
  assert.match(TSX, /t\.source === 'api' \? new Set\(t\.completedNos\) : null/);
  assert.ok(!/apiFetch/.test(TSX), 'tiến độ chỉ đi qua hook dùng chung (hook đã chặn khi chưa có phiên)');
});

test('đường sai trả 404; màn mới của đợt 2 khai bề mặt "2"; phòng quan trắc và boong có lối vào vũ trụ', () => {
  assert.match(TRANG, /if \(!docViTri\(duong, he\)\) notFound\(\);/);
  assert.match(TRANG, /\.\.\.\(DAI_LA_TRANG_CHU && duong\.length < 2 \? \{\} : \{ robots: \{ index: false \} \}\)/);
  assert.match(TSX, /<main\s+className=\{css\.vt\}\s+data-tv-surface="2"/);
  assert.match(doc('src/app/dai-thien-van/phong/page.tsx'), /const LOI_RA = \{ ten: 'Vũ trụ khoá học', href: GOC_VU_TRU \};/);
  assert.match(doc('src/components/dai-thien-van/BoongQuanSat.tsx'), /\['Bản đồ mọi bài', GOC_VU_TRU\]/);
});

test('đích bấm của chữ và nút ≥ 44px, và CSS của vũ trụ chỉ chạm được chính nó', () => {
  const tat = moiRule(CSS);
  const rules = tat.filter((r) => r.media === null);
  for (const sel of ['.nutDau', '.hang', '.moBai', '.chuyen', '.vet a']) {
    const r = rules.find((x) => x.sels.includes(sel) && /min-height/.test(x.than));
    assert.ok(r, `${sel} không khai min-height`);
    assert.match(r.than, /min-height\s*:\s*(?:44px|max\(44px|4[4-9]px|5\dpx)/, `${sel}: sàn 44px`);
  }
  // Màn không đứng sau cổng bằng selector (máy chủ giữ cổng): selector nào cũng phải bám một lớp cục bộ của tệp,
  // không `:global`, thì nó không rò được sang màn khác.
  const sels = tat.flatMap((r) => r.sels).filter((s) => !/^(?:from|to|\d+%)$/.test(s) && !s.startsWith('@'));
  assert.ok(sels.length > 40, `chỉ bóc được ${sels.length} selector: bộ bóc hỏng thì ca này xanh vì rỗng`);
  assert.deepEqual(sels.filter((s) => !/\.[A-Za-z_]/.test(s) || s.includes(':global')), []);
});

/* ── bầu trời 3D ── */
const BA = doc('src/lib/dai-thien-van/canh-3d/index.ts');

/** Hỏi `veDuoc3d` trên một máy dựng giả: số nhân, số GB, tên bộ vẽ; `co: false` = không có WebGL 2. */
function hoiMay({ nhan = 8, nho = 8, ten = 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 Ti Direct3D11)', co = true } = {}) {
  const cu = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { hardwareConcurrency: nhan, deviceMemory: nho } });
  globalThis.document = {
    createElement: () => ({
      getContext: (loai, cach) => {
        assert.equal(loai, 'webgl2');
        assert.equal(cach.failIfMajorPerformanceCaveat, true);
        if (!co) return null;
        return {
          getExtension: (t) => (t === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : { loseContext() {} }),
          getParameter: () => ten,
        };
      },
    }),
  };
  try {
    return veDuoc3d();
  } finally {
    Object.defineProperty(globalThis, 'navigator', cu);
    delete globalThis.document;
  }
}

test('máy yếu không chạy 3D: ít nhân, ít bộ nhớ, không có WebGL 2, hoặc chỉ vẽ được bằng CPU', () => {
  assert.equal(hoiMay(), true);
  assert.equal(hoiMay({ nho: undefined, ten: 'Apple M2' }), true, 'trình duyệt không khai bộ nhớ thì không bị loại');
  assert.equal(hoiMay({ nhan: 4 }), false);
  assert.equal(hoiMay({ nho: 4 }), false);
  assert.equal(hoiMay({ co: false }), false);
  for (const ten of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)']) {
    assert.equal(hoiMay({ ten }), false, ten);
  }
});

test('three chỉ nằm sau một lần nạp lười: màn hẹp và máy yếu bị chặn trước đó, không tệp nào khác import tĩnh', () => {
  const tai = TSX.indexOf("import('@/lib/dai-thien-van/canh-3d')");
  assert.ok(tai > 0);
  for (const chan of ['if (hep.matches) {', 'if (!veDuoc3d()) {']) {
    const i = TSX.indexOf(chan);
    assert.ok(i > 0 && i < tai, `thiếu phép chặn trước khi tải: ${chan}`);
  }
  const ngoai = readdirSync(`${GOC}src`, { recursive: true })
    .map((f) => f.replace(/\\/g, '/'))
    .filter((f) => /\.tsx?$/.test(f) && !f.startsWith('lib/dai-thien-van/canh-3d/'))
    .filter((f) => /^import (?!type )[^;]*from '(?:three(?:\/[^']*)?|[^']*canh-3d(?:\/[^']*)?)';/m.test(doc(`src/${f}`)));
  assert.deepEqual(ngoai, [], 'import tĩnh kéo three.js vào cả điện thoại và các trang khác');
  const goi = json('package.json');
  assert.match(goi.dependencies.three, /^\d+\.\d+\.\d+$/, 'three ghim đúng một bản');
  assert.equal(goi.devDependencies['@types/three'], goi.dependencies.three);
});

test('máy không theo nổi: 90 khung > 26 ms thì bớt nét, vẫn > 33 ms thêm 90 khung thì thôi 3D; đạt một lần thì thôi đo', () => {
  const chay = (...doan) => {
    const bac = [];
    const do1 = boDieuToc((b) => bac.push(b));
    for (const [soKhung, ms] of doan) for (let i = 0; i < soKhung; i += 1) do1(ms / 1000);
    return bac;
  };
  assert.deepEqual(chay([89, 80]), [], 'chưa đủ 90 khung');
  assert.deepEqual(chay([90, 16], [900, 80]), [], 'đã đạt thì không đo nữa');
  assert.deepEqual(chay([90, 30]), [1]);
  assert.deepEqual(chay([90, 30], [90, 30], [900, 80]), [1], 'bậc 1 chịu được tới 33 ms');
  assert.deepEqual(chay([90, 40], [90, 40], [900, 80]), [1, 2]);
  assert.match(BA, /if \(!dungYen && !bay && nhipVe\.deu\(\)\) doNhip\(dt\);/, 'không đo lúc đang bay hay đứng yên');
  assert.match(BA, /if \(bac === 2\) \{\s*op\.onHong\(\);/);
  assert.match(BA, /Math\.min\(window\.devicePixelRatio \|\| 1, 1\.6\)/);
});

test('cửa sổ bị che (mỗi giây một lượt gọi) không bị tính là máy yếu; card yếu thật thì có', () => {
  const gl = (xong) => ({ SYNC_STATUS: 1, UNSIGNALED: 2, fenceSync: () => ({}), getSyncParameter: () => (xong() ? 3 : 2), deleteSync() {}, flush() {} });
  const biChe = boNhipVe(gl(() => true));
  const deu = [0, 7, 14, 1014, 2014, 2028, 2042].map((t) => {
    if (biChe.ban(t)) return null;
    biChe.daVe(t);
    return biChe.deu();
  });
  assert.deepEqual(deu, [false, null, true, false, false, true, true]);
  // Card cần 300 ms một khung nhưng trình duyệt vẫn gọi đều: phải được đo để hạ bậc.
  let gio = 0;
  let den = 0;
  const yeu = boNhipVe(gl(() => gio >= den));
  const ra = [];
  for (; gio < 1300; gio += 7) {
    if (yeu.ban(gio)) continue;
    yeu.daVe(gio);
    den = gio + 300;
    ra.push(yeu.deu());
  }
  assert.deepEqual(ra, [false, true, true, true, true]);
});

test('màn 144 Hz với card tích hợp: không đưa khung mới khi card còn bận, và không dày quá 72 khung mỗi giây', () => {
  // Card giả: mỗi khung mất `ms`; tới giờ thì rào báo xong.
  const chay = (ms, hz) => {
    let gio = 0;
    let xongLuc = 0;
    const gl = {
      SYNC_STATUS: 1, UNSIGNALED: 2, SIGNALED: 3, SYNC_GPU_COMMANDS_COMPLETE: 4,
      fenceSync: () => ({ xong: (xongLuc = Math.max(xongLuc, gio) + ms) }),
      getSyncParameter: (r) => (gio >= r.xong ? 3 : 2),
      deleteSync() {},
      flush() {},
    };
    const nhip = boNhipVe(gl);
    let khung = 0;
    let treo = 0;
    for (let i = 0; i < hz * 4; i += 1) {
      gio = (i * 1000) / hz;
      if (nhip.ban(gio)) continue;
      nhip.daVe(gio);
      khung += 1;
      treo = Math.max(treo, xongLuc - gio); // việc đang chờ card, ms
    }
    return { moiGiay: khung / 4, treo };
  };
  assert.deepEqual([chay(5, 60).moiGiay, chay(5, 120).moiGiay, chay(5, 144).moiGiay], [60, 60, 72]);
  for (const ms of [10, 18, 40]) assert.ok(chay(ms, 144).treo < ms + 0.01, `card ${ms} ms một khung: hàng chờ dồn lên`);
  assert.ok(chay(18, 144).moiGiay >= 48);
  assert.match(BA, /if \(nhipVe\.ban\(t\)\) \{\s*raf = requestAnimationFrame\(lap\);\s*return;\s*\}\s*mot\(t\);\s*nhipVe\.daVe\(t\);/);
});

test('màn rộng mới phủ kín cửa sổ: dưới ngưỡng, danh sách vẫn là danh sách', () => {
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
  assert.match(BA, /addEventListener\('webglcontextlost', hong\)/);
  assert.match(TSX, /onHong: \(\) => \{\s*boCuoc = true;[\s\S]{0,80}setBa\('khong'\)/, 'mất ngữ cảnh thì về bản đồ phẳng và ở lại đó');
  assert.match(TSX, /if \(canh3d\.current \|\| boCuoc\) return;/);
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

const LO = doc('src/lib/dai-thien-van/canh-3d/lo-ve.ts');

test('dịch shader không chặn khung: mọi chương trình được dịch bằng compileAsync TRƯỚC lần vẽ đầu', () => {
  assert.match(LO, /for \(const m of chat\.values\(\)\) \{[^}]*const xong = ve\.compileAsync\(san, may\);[^}]*await xong;\s*\}\s*for \(const v of viec\)/, 'lò ảnh: dịch hết rồi mới nung');
  // cảnh vẽ vào bộ đệm của hậu kỳ nên phải dịch đúng biến thể ấy, không dịch bản vẽ thẳng ra màn
  assert.match(BA, /await lo\.nung\(\);\s*if \(!song\) return;[\s\S]{0,200}ve\.setRenderTarget\(hau \? hau\.readBuffer : null\);\s*const xong = ve\.compileAsync\(canh, may\);\s*ve\.setRenderTarget\(null\);\s*await Promise\.all\(\[xong, hau && dichHauKy\(ve, hau\.readBuffer, quangHau, xuat\)\]\);/, 'cảnh chính và hậu kỳ: nung ảnh rồi dịch');
  assert.ok(BA.indexOf('await Promise.all([xong,') < BA.indexOf('sanSang = true;'));
  // hậu kỳ: quầng sáng dịch cho bộ đệm; xuất màu dịch cho màn với đúng define OutputPass sẽ đặt theo tone mapping đang dùng
  assert.match(BA, /ve\.setRenderTarget\(dem\);\s*const a = ve\.compileAsync\(canhCua\(\[quang\.materialHighPassFilter, \.\.\.quang\.separableBlurMaterials, quang\.compositeMaterial, quang\.blendMaterial\]\), may\);\s*ve\.setRenderTarget\(null\);/);
  assert.match(BA, /xuat\.material\.defines = \{ SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' \};\s*const b = ve\.compileAsync\(canhCua\(\[xuat\.material\]\), may\);/);
  assert.match(BA, /ve\.toneMapping = THREE\.ACESFilmicToneMapping;/);
  assert.match(BA, /\n {2}hinh\.deleteAttribute\('normal'\);/, 'dịch bằng hình có pháp tuyến là dịch nhầm biến thể');
  assert.match(BA, /if \(sanSang && song && !raf && !document\.hidden\)/, 'chưa sẵn sàng thì chưa vẽ');
});

test('ảnh nung: mỗi loại một chương trình shader, không vẽ bằng CPU, và được trả lại khi rời trang', () => {
  assert.match(LO, /let m = chat\.get\(manh\);\s*if \(!m\) \{/);
  assert.ok(!/getContext\('2d'\)|tamVe\(/.test(LO), 'tinh vân và mặt hành tinh vẽ bằng canvas 2D từng làm trang đứng 2,3 giây');
  assert.equal([...LO.matchAll(/return lo\.anh\(/g)].length, 2);
  assert.match(LO, /viec\.forEach\(\(v\) => v\.dich\.dispose\(\)\);/);
  assert.match(BA, /void daDich\.finally\(\(\) => \{\s*lo\.huy\(\);/);
});

const CHOM = doc('src/lib/dai-thien-van/canh-3d/chom.ts');

test('bậc 1 bỏ quầng sáng hậu kỳ và trả bộ đệm của nó; không còn hậu kỳ thì vẽ thẳng', () => {
  assert.match(BA, /quangHau\.dispose\(\);\s*hau\?\.dispose\(\);\s*hau = null;\s*tiLe = 1;/);
  assert.match(BA, /if \(hau\) hau\.render\(dt\);\s*else ve\.render\(canh, may\);/);
});

test('chòm sao bài học: dựng trước khi bay, xếp như bản đồ phẳng, bỏ khi đã ra ngoài, trả ảnh khi rời trang', () => {
  const toi = BA.slice(BA.indexOf('    toi(v, ms) {'), BA.indexOf('    ketThucBay() {'));
  assert.ok(toi.indexOf('chom.dung(s, muon({ tang: 2,') > 0 && toi.indexOf('chom.dung(') < toi.indexOf('bay = {'), 'dựng chòm trước cú bay');
  assert.match(BA, /bay = null;\s*if \(tang\.tang < 2\) chom\.bo\(\);/);
  assert.match(BA, /if \(chom\.viTri\(a, v3\)\) v3\.y -= 3\.4;/, 'nhãn mã bài bám ngôi sao của nó');
  assert.match(CHOM, /duongSao\(bai\.length\)\.map\(/, 'cùng cách xếp đã được canh không chồng nhau');
  assert.match(CHOM, /if \(chom\?\.khoa === khoa\) return;\s*bo\(\);/, 'đổi chặng thì chòm cũ đi trước');
  assert.match(CHOM, /huy\(\) \{\s*bo\(\);\s*Object\.values\(saoTex\)\.forEach\(\(t\) => t\.dispose\(\)\);/);
  assert.match(BA, /lo\.huy\(\);\s*chom\.huy\(\);/);
});
