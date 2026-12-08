/**
 * BẦU TRỜI CHUNG của Đài thiên văn (`src/lib/dai-thien-van/troi/`): các lời hứa đo được không cần card đồ hoạ. Số khung,
 * mili giây và hình thì đo bằng `scripts/dai-thien-van/do-troi.mjs` trên máy có card.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

import { CAU_HINH, chonBac, docMoiTruong } from '../../src/lib/dai-thien-van/troi/bac.ts';
import { khoiTaoTroi } from '../../src/lib/dai-thien-van/troi/khoi-tao.ts';
import { CUC, apM, huong, ngamDai, phoi, troiQua } from '../../src/lib/dai-thien-van/troi/khong-gian.ts';
import { HANG_MOI_KHUNG, boNung, duLieuChiTiet } from '../../src/lib/dai-thien-van/troi/nung.ts';
import { FS_NUNG } from '../../src/lib/dai-thien-van/troi/shader-nen.ts';

const THU_MUC = new URL('../../src/lib/dai-thien-van/troi/', import.meta.url);
const gan = (a, b, sai = 1e-6) => assert.ok(a.every((x, i) => Math.abs(x - b[i]) < sai), `${a} khác ${b}`);

/** WebGL2 giả: mọi lời gọi được ghi lại; hằng số trả chính tên nó. */
function glGia(nhatKy) {
  let dem = 0;
  const tra = { getProgramParameter: true, getSyncParameter: 'SIGNALED', getParameter: 'card giả', isContextLost: false };
  return new Proxy({}, {
    get(_, ten) {
      if (typeof ten !== 'string' || ten === 'then') return undefined;
      if (/^[A-Z0-9_]+$/.test(ten)) return ten;
      return (...ds) => {
        nhatKy.push([ten, ...ds]);
        if (ten.startsWith('create')) return { loai: ten.slice(6), so: (dem += 1) };
        return ten in tra ? tra[ten] : null;
      };
    },
  });
}

/* ── Chọn bậc ── */

const MAY_BAN = { giamChuyenDong: false, tietKiem: false, rong: 1440, cao: 900 };
const duoc = () => true;

test('màn rộng có card: Đầy đủ; người học hạ tay xuống Nhẹ hoặc Tĩnh được', () => {
  assert.equal(chonBac('tu', MAY_BAN, duoc), 'day');
  assert.equal(chonBac('day', MAY_BAN, duoc), 'day');
  assert.equal(chonBac('nhe', MAY_BAN, duoc), 'nhe');
  assert.equal(chonBac('tinh', MAY_BAN, duoc), 'anh');
});

test('giảm chuyển động, tiết kiệm dữ liệu, màn hẹp, máy yếu: lớp ảnh, kể cả khi người học chọn "Đầy đủ"', () => {
  const yeu = [
    [{ ...MAY_BAN, giamChuyenDong: true }, duoc],
    [{ ...MAY_BAN, tietKiem: true }, duoc],
    [{ ...MAY_BAN, rong: 1099 }, duoc],
    [{ ...MAY_BAN, cao: 559 }, duoc],
    [MAY_BAN, () => false],
  ];
  for (const [moiTruong, ve] of yeu) {
    for (const chon of ['tu', 'day', 'nhe']) assert.equal(chonBac(chon, moiTruong, ve), 'anh', JSON.stringify(moiTruong));
  }
});

test('đọc môi trường thật của trình duyệt: giảm chuyển động, tiết kiệm dữ liệu, cỡ cửa sổ', () => {
  const cu = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { connection: { saveData: true } } });
  Object.assign(globalThis, { matchMedia: (q) => ({ matches: q === '(prefers-reduced-motion: reduce)' }), innerWidth: 1280, innerHeight: 720 });
  try {
    assert.deepEqual(docMoiTruong(), { giamChuyenDong: true, tietKiem: true, rong: 1280, cao: 720 });
  } finally {
    Object.defineProperty(globalThis, 'navigator', cu);
    for (const k of ['matchMedia', 'innerWidth', 'innerHeight']) delete globalThis[k];
  }
});

test('điện thoại không phải tạo một ngữ cảnh WebGL chỉ để biết mình không dùng nó', () => {
  let hoi = 0;
  const ve = () => {
    hoi += 1;
    return true;
  };
  chonBac('tu', { ...MAY_BAN, rong: 390, cao: 844 }, ve);
  chonBac('tinh', MAY_BAN, ve);
  assert.equal(hoi, 0);
});

test('mặc định hỏi chính phép lọc máy của Vũ trụ 3D, không viết phép thứ hai', () => {
  const nguon = readFileSync(new URL('bac.ts', THU_MUC), 'utf8');
  assert.match(nguon, /import \{ veDuoc3d \} from '\.\.\/may-ve-duoc\.ts';/);
  assert.doesNotMatch(nguon.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''), /hardwareConcurrency|deviceMemory|swiftshader/);
});

/* ── Không thư viện 3D ── */

test('bầu trời chung không kéo three, React hay Next vào chunk của nó', () => {
  const tep = readdirSync(THU_MUC).filter((t) => t.endsWith('.ts'));
  assert.ok(tep.length >= 5, `chỉ thấy ${tep.length} tệp`);
  const nhap = tep.flatMap((t) => [...readFileSync(new URL(t, THU_MUC), 'utf8').matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)'([^']+)'/g)].map((m) => `${t}: ${m[1]}`));
  assert.ok(nhap.length >= 4, `chỉ thấy ${nhap.length} lời nhập`);
  assert.deepEqual(nhap.filter((d) => !/: (\.\/[\w-]+\.ts|\.\.\/may-ve-duoc\.ts)$/.test(d)), []);
});

/* ── Hình học ── */

test('trời quay quanh cực Bắc: cực đứng yên, sao khác đổi chỗ, giây 0 chưa quay', () => {
  gan(apM(troiQua(500), CUC), CUC);
  gan(apM(troiQua(0), huong(30, 40)), huong(30, 40));
  assert.ok(Math.abs(apM(troiQua(500), huong(30, 40))[0] - huong(30, 40)[0]) > 0.05);
});

test('chỗ ngắm ở đài: hướng nhìn rơi đúng giữa màn, và màn dọc được mở góc rộng hơn', () => {
  const ngam = ngamDai(1.6, 8.3);
  const ph = phoi(ngam, 0, 1.6);
  gan(apM(ph.troiSangCam, ngam.f), [0, 0, -1]);
  gan(apM(ph.camSangTheGioi, [0, 0, -1]), ngam.f);
  assert.ok(ngamDai(0.5, 8.3).goc > ngam.goc);
});

/* ── Nung ảnh ── */

test('nung theo dải: mỗi khung không quá 64 hàng, phủ đúng một lần mọi hàng', () => {
  const nhatKy = [];
  const nung = boNung(glGia(nhatKy), {}, {}, CAU_HINH.day.anh);
  let khung = 1;
  while (!nung.buoc()) khung += 1;
  const dai = nhatKy.filter((v) => v[0] === 'scissor').map(([, , y, , cao]) => [y, cao]);
  assert.equal(khung, CAU_HINH.day.anh / 2 / HANG_MOI_KHUNG);
  assert.equal(dai.length, khung);
  let ke = 0;
  for (const [y, cao] of dai) {
    assert.equal(y, ke);
    assert.ok(cao > 0 && cao <= 64);
    ke += cao;
  }
  assert.equal(ke, CAU_HINH.day.anh / 2);
  assert.equal(nung.buoc(), true);
  assert.equal(nhatKy.filter((v) => v[0] === 'scissor').length, khung, 'nung xong rồi còn vẽ tiếp');
});

test('nhiễu của shader nung đọc từ kết cấu 3D, không băm số học', () => {
  assert.match(FS_NUNG, /uniform highp sampler3D uNhieu;\s*float n3\(vec3 x\)\{[^}]*texture\(uNhieu,/);
  assert.equal([...FS_NUNG.matchAll(/43758\.5453/g)].length, 1, 'phép băm chỉ được dùng cho rung màu, một lần');
});

test('kết cấu chi tiết lặp liền mép và lần nào cũng như lần nào', () => {
  const a = duLieuChiTiet();
  assert.deepEqual(a, duLieuChiTiet());
  const lech = (x1, x2) => Array.from({ length: 256 }, (_, y) => Math.abs(a[y * 256 + x1] - a[y * 256 + x2])).reduce((s, v) => s + v, 0) / 256;
  const trong = lech(100, 101);
  assert.ok(trong > 0 && lech(255, 0) < trong * 2, `mép ${lech(255, 0)}, trong ${trong}`);
});

/* ── Khởi tạo ── */

test('không xin được WebGL2 thì trả null để nơi gọi dùng lớp ảnh', async () => {
  assert.equal(await khoiTaoTroi({ getContext: () => null }, 'day'), null);
});

test('hâm máy vẽ nền vào đúng khung của canvas; độ nét bị trần theo bậc', async () => {
  const cu = { raf: globalThis.requestAnimationFrame, dpr: globalThis.devicePixelRatio };
  globalThis.requestAnimationFrame = (f) => setImmediate(f);
  globalThis.devicePixelRatio = 3;
  try {
    for (const [bac, rong] of [['day', 2160], ['nhe', 1440]]) {
      const nhatKy = [];
      const gl = glGia(nhatKy);
      const canvas = { getContext: () => gl, addEventListener() {}, removeEventListener() {}, clientWidth: 1440, clientHeight: 900, width: 300, height: 150 };
      const troi = await khoiTaoTroi(canvas, bac);
      const ct = nhatKy.filter((v) => v[0] === 'useProgram').map((v) => v[1]);
      let khungBuoc = null;
      const veVaoCanvas = [];
      for (const [ten, a, b] of nhatKy) {
        if (ten === 'bindFramebuffer') khungBuoc = b;
        if (ten === 'useProgram') veVaoCanvas.push([a, khungBuoc === null]);
      }
      assert.deepEqual(veVaoCanvas.map((v) => v[1]), [false, true], 'nung vào ô tạm, nền vào khung canvas');
      assert.notEqual(ct[0], ct[1]);
      assert.equal(troi.ten, 'card giả');
      troi.ve(ngamDai(1.6, CAU_HINH[bac].magMax), 0, 1);
      assert.equal(canvas.width, rong, bac);
    }
  } finally {
    globalThis.requestAnimationFrame = cu.raf;
    globalThis.devicePixelRatio = cu.dpr;
  }
});
