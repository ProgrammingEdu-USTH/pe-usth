/**
 * BẦU TRỜI CHUNG của Đài thiên văn (`src/lib/dai-thien-van/troi/`): các lời hứa đo được không cần card đồ hoạ. Số khung,
 * mili giây và hình thì đo bằng `scripts/dai-thien-van/do-troi.mjs` trên máy có card.
 */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

import { CAU_HINH, chonBac, docMoiTruong } from '../../src/lib/dai-thien-van/troi/bac.ts';
import { SAO_MOI_KHUNG, khoiTaoTroi } from '../../src/lib/dai-thien-van/troi/khoi-tao.ts';
import { CUC, NGAN_N, VUNG, apM, cham, choHocPhan, huong, ngamDai, phoi, troiQua } from '../../src/lib/dai-thien-van/troi/khong-gian.ts';
import { mauNhiet, mauSao } from '../../src/lib/dai-thien-van/troi/mau-sao.ts';
import { HANG_MOI_KHUNG, boNung, duLieuChiTiet } from '../../src/lib/dai-thien-van/troi/nung.ts';
import { FLOAT_MOI_SAO, boSinhSao } from '../../src/lib/dai-thien-van/troi/sao.ts';
import { FS_NUNG } from '../../src/lib/dai-thien-van/troi/shader-nen.ts';
import { VS_SAO } from '../../src/lib/dai-thien-van/troi/shader-sao.ts';
import { soBaiThat } from '../../../scripts/dai-thien-van/may-chu-ts.mjs';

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

/* ── Sao ── */

test('màu sao theo nhiệt độ: lạnh thì đỏ, nóng thì xanh, kênh sáng nhất bằng 1', () => {
  const [lanh, trang, nong] = [3000, 6600, 20000].map(mauNhiet);
  assert.ok(lanh[0] === 1 && lanh[2] < 0.6, String(lanh));
  assert.ok(nong[2] === 1 && nong[0] < 0.8, String(nong));
  assert.ok(Math.min(...trang) > 0.9, String(trang));
  for (const c of [lanh, trang, nong]) assert.equal(Math.max(...c), 1);
});

test('mắt chỉ thấy màu ở sao sáng: sao mờ gần trắng hơn hẳn', () => {
  const lech = (c) => Math.max(...c) - Math.min(...c);
  assert.ok(lech(mauSao(3500, 0)) > lech(mauSao(3500, 6)) * 2);
});

const saoThu = (sinh, i) => [...sinh.du.subarray(i * FLOAT_MOI_SAO, (i + 1) * FLOAT_MOI_SAO)];

test('mỗi học phần một sao sáng, quanh nó đúng bằng số bài; khoá không có số thì không có sao', () => {
  const sinh = boSinhSao(0, 8.3, { python: [2, 3], sql: [1], 'machine-learning': [4, 4, 4, 4, 4, 4] });
  assert.equal(sinh.tong, (3 + 4) + 2 + 6 * 5);
  assert.equal(sinh.viet, sinh.tong);
  assert.equal(sinh.buoc(10), true);
  const dau = saoThu(sinh, 0);
  assert.ok(Math.abs(dau[6] - (2.6 - 1.25 * Math.log10(2))) < 1e-5);
  for (const i of [1, 2]) {
    const ban = saoThu(sinh, i);
    assert.ok(ban[6] >= 5.3 && ban[6] <= 6.8, `cấp ${ban[6]}`);
    assert.ok(cham(ban.slice(0, 3), dau.slice(0, 3)) > Math.cos(Math.PI / 180), 'sao bài phải nằm sát sao học phần');
  }
});

test('hình chòm đúng bản vẽ; số học phần khác bản vẽ thì đi theo đường học', () => {
  for (const [hinh, n] of [['bang', 13], ['cay', 12], ['cum', 6]]) {
    assert.equal(new Set(choHocPhan(hinh, n).map(String)).size, n, hinh);
    assert.deepEqual(choHocPhan(hinh, n + 1), choHocPhan('duong', n + 1));
  }
  assert.deepEqual(VUNG.map((v) => v.hinh), ['duong', 'bang', 'cay', 'cum']);
});

test('choHocPhan(hinh, n) luôn trả ĐÚNG n điểm hữu hạn, với mọi hình và mọi n (kể cả khác bản vẽ)', () => {
  // sao.ts đi `hocPhan[i]` theo i < n: thiếu điểm thì sao thành NaN, thừa điểm thì bị bỏ phí mà không ai thấy.
  for (const hinh of [...VUNG.map((v) => v.hinh), 'hinh-khong-co']) {
    for (let n = 0; n <= 20; n += 1) {
      const ra = choHocPhan(hinh, n);
      assert.equal(ra.length, n, `${hinh} với n=${n} ra ${ra.length} điểm`);
      assert.ok(ra.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), `${hinh} với n=${n} có điểm không hữu hạn`);
    }
  }
});

test('sao nền sinh theo mẻ ≤ 6 000; cùng hạt là cùng trời; hướng đơn vị, cấp sao trong khoảng', () => {
  const a = boSinhSao(20000, 8.3, {});
  const moc = [a.viet];
  while (!a.buoc(SAO_MOI_KHUNG)) moc.push(a.viet);
  moc.push(a.viet);
  assert.ok(SAO_MOI_KHUNG <= 6000);
  assert.ok(moc.every((v, i) => i === 0 || v - moc[i - 1] <= SAO_MOI_KHUNG), String(moc));
  assert.equal(a.viet, 20000);
  const b = boSinhSao(20000, 8.3, {});
  b.buoc(20000);
  assert.deepEqual(a.du, b.du);
  const gan = { sang: [0, 0], mo: [0, 0] };
  for (let i = 0; i < a.viet; i += 1) {
    const s = saoThu(a, i);
    assert.ok(Math.abs(Math.hypot(s[0], s[1], s[2]) - 1) < 1e-5);
    assert.ok(s[6] >= -1.3 - 1e-5 && s[6] <= 8.3 + 1e-5, `cấp ${s[6]}`);
    const o = s[6] > 6.5 ? gan.mo : s[6] < 3.5 ? gan.sang : null;
    if (!o) continue;
    o[1] += 1;
    if (Math.abs(cham(s.slice(0, 3), NGAN_N)) < Math.sin((10 * Math.PI) / 180)) o[0] += 1;
  }
  // Trời đều thì ~17% sao nằm trong ±10° quanh một mặt phẳng.
  assert.ok(gan.mo[0] / gan.mo[1] > 0.5, `sao mờ gần mặt phẳng ${gan.mo}`);
  assert.ok(gan.sang[0] / gan.sang[1] < 0.35, `sao sáng gần mặt phẳng ${gan.sang}`);
});

test('cường độ ∝ f^0,38 và lấp lánh chỉ khi có khí quyển', () => {
  assert.match(VS_SAO, /float I=min\(pow\(f,\.38\)\*2\.2,2\.8\)/);
  assert.match(VS_SAO, /float tw=uLap\*uKhi\*/);
});

/* ── Khởi tạo ── */

test('không xin được WebGL2 thì trả null để nơi gọi dùng lớp ảnh', async () => {
  assert.equal(await khoiTaoTroi({ getContext: () => null }, 'day'), null);
});

/** Dựng trời trên WebGL2 giả, màn 1440×900 mật độ 3. */
async function troiGia(bac, tuyChon, chay) {
  const cu = { raf: globalThis.requestAnimationFrame, dpr: globalThis.devicePixelRatio };
  globalThis.requestAnimationFrame = (f) => setImmediate(f);
  globalThis.devicePixelRatio = 3;
  try {
    const nhatKy = [];
    const gl = glGia(nhatKy);
    const canvas = { getContext: () => gl, addEventListener() {}, removeEventListener() {}, clientWidth: 1440, clientHeight: 900, width: 300, height: 150 };
    await chay(await khoiTaoTroi(canvas, bac, tuyChon), nhatKy, canvas);
  } finally {
    globalThis.requestAnimationFrame = cu.raf;
    globalThis.devicePixelRatio = cu.dpr;
  }
}

test('hâm máy vẽ nền và sao vào đúng khung của canvas; độ nét bị trần theo bậc', async () => {
  for (const [bac, rong] of [['day', 2160], ['nhe', 1440]]) {
    await troiGia(bac, {}, (troi, nhatKy, canvas) => {
      let dich = null;
      const veVaoCanvas = [];
      for (const [ten, , b] of nhatKy) {
        if (ten === 'bindFramebuffer') dich = b;
        if (ten === 'drawArrays' || ten === 'drawArraysInstanced') veVaoCanvas.push(dich === null);
      }
      assert.deepEqual(veVaoCanvas, [false, true, true], 'nung vào ô tạm; nền và sao vào khung canvas');
      assert.equal(troi.ten, 'card giả');
      troi.ve(ngamDai(1.6, CAU_HINH[bac].magMax), 0, 1);
      assert.equal(canvas.width, rong, bac);
    });
  }
});

test('trời đủ thì vẽ đúng số sao: nền theo bậc cộng sao khoá đếm từ giáo trình thật', async () => {
  const soBai = soBaiThat();
  const saoKhoa = Object.values(soBai).flat().reduce((s, n) => s + 1 + n, 0);
  assert.ok(saoKhoa > 300, `chỉ đếm được ${saoKhoa} sao khoá`);
  assert.deepEqual([CAU_HINH.day.sao, CAU_HINH.nhe.sao], [42000, 12000]);
  for (const bac of ['day', 'nhe']) {
    await troiGia(bac, { soBai }, (troi, nhatKy) => {
      while (!troi.buoc());
      troi.ve(ngamDai(1.6, CAU_HINH[bac].magMax), 0, 1);
      const sao = nhatKy.filter((v) => v[0] === 'drawArraysInstanced').at(-1);
      assert.equal(sao[4], CAU_HINH[bac].sao + saoKhoa);
      // Mỗi mẻ đẩy đúng phần mới, nối tiếp nhau, không hở.
      let tiep = 0;
      for (const [, , byte, , tu, so] of nhatKy.filter((v) => v[0] === 'bufferSubData')) {
        assert.deepEqual([byte, tu], [tiep * 4, tiep]);
        tiep += so;
      }
      assert.equal(tiep, (CAU_HINH[bac].sao + saoKhoa) * FLOAT_MOI_SAO);
    });
  }
});
