/**
 * ĐỊA LÝ của Boong quan sát: chỗ đứng của mặt trời, hành tinh có vành, bốn mốc (bốn khoá) và máy quay.
 * Thuần, không DOM và không WebGL: bộ kiểm, bộ vẽ và công cụ chụp ảnh nền cùng đọc một tệp này.
 *
 * Luật bố cục (rút từ nghiên cứu 22/12, xem docs/giao-dien-thien-van.md): MỘT nguồn sáng mạnh; hành tinh lớn bị khung
 * hình cắt; bốn mốc khác hẳn nhau về dáng, và dáng nào cũng lấy từ nội dung khoá. Số vật quanh mốc là số chặng thật.
 */
import { RAD, cham, cheo, chuan, cong, hat, huong, nhan, type V3 } from '../troi/khong-gian.ts';

export type MaKhoa = 'python' | 'sql' | 'database-advanced' | 'machine-learning';

/** Mặt trời vừa ló khỏi rìa hành tinh. */
export const MAT_TROI: V3 = nhan(huong(0.5, 23.5), 325);
/**
 * Hướng ánh sáng rọi vào hành tinh và vành: KHÔNG tính từ chỗ mặt trời. Đúng hình học thì hành tinh chỉ còn một lưỡi
 * liềm; hướng này cho khoảng một phần ba mặt đĩa sáng, phần còn lại là khoảng tối để hai mốc bên phải nổi lên.
 */
export const ROI: V3 = chuan([-0.72, 0.55, -0.3]);
export const HANH_TINH = {
  tam: nhan(huong(31, 13), 230) as V3,
  banKinh: 108,
  /** Pháp tuyến mặt phẳng vành. */
  truc: chuan([-0.3, 0.92, 0.2]) as V3,
  vanhTrong: 1.32,
  vanhNgoai: 2.3,
};

export type Moc = { ma: MaKhoa; phuongVi: number; doCao: number; xa: number };
/** Thứ tự cùng với Tủ sách. `xa` khác nhau để lúc nhìn quanh các mốc trượt lệch nhau. */
export const MOC: readonly Moc[] = [
  { ma: 'python', phuongVi: -13, doCao: 4.5, xa: 21 },
  { ma: 'sql', phuongVi: -20, doCao: 19, xa: 37 },
  { ma: 'database-advanced', phuongVi: 19.3, doCao: 18.6, xa: 34 },
  { ma: 'machine-learning', phuongVi: 17.8, doCao: 4.6, xa: 27 },
];
export const tamMoc = (m: Moc): V3 => nhan(huong(m.phuongVi, m.doCao), m.xa);

/* ── hình của mốc, trong toạ độ riêng: x sang phải, y lên, z về phía người xem ── */

/** 0 đá/băng · 1 hành tinh có biển · 2 ngôi sao · 3 nút trạm. */
export type Kieu = 0 | 1 | 2 | 3;
export type Mau = readonly [number, number, number];
export type VatMoc = { p: V3; r: number; kieu: Kieu; a: Mau; b: Mau; /** Chặng thứ mấy (0-based) nếu vật này là một chặng. */ chang?: number };
export type NoiMoc = { a: V3; b: V3; mau: Mau; day: number };
export type HinhMoc = { vat: VatMoc[]; noi: NoiMoc[]; /** Nửa bề rộng và nửa bề cao để đặt nhãn và máy quay. */ nua: readonly [number, number]; /** Chặng xếp thành cột sát nhau: số đứng ngay trên nút, đứng dưới thì đè lên nút kế. */ soTaiCho?: boolean };

const CAT: Mau = [1, 0.72, 0.38];
/** Cỡ của một chặng theo số bài thật của nó. */
const coChang = (bai: number, goc: number) => goc * (0.8 + 0.09 * Math.sqrt(bai));

/** Python, "con đường học": một hành tinh có người ở và con đường đèn đi vòng lên từ mặt đất. */
function hinhDuong(bai: readonly number[]): HinhMoc {
  const n = bai.length;
  const vat: VatMoc[] = [{ p: [-0.35, -0.35, 0], r: 1.55, kieu: 1, a: [0.03, 0.15, 0.27], b: [0.42, 0.34, 0.2] }];
  const noi: NoiMoc[] = [];
  // Đường đi vòng ở phía NGƯỜI XEM: vòng ra sau hành tinh thì vài chặng bị che mất.
  const cho = (u: number): V3 => {
    const g = (-172 + 312 * u) * RAD;
    const xa = 1.95 + 0.95 * u;
    return [-0.35 + Math.cos(g) * xa * 1.12, -0.35 + Math.sin(g) * xa * 0.86, 0.9 - 0.9 * Math.sin(g)];
  };
  const buoc = 6;
  for (let i = 0; i < n; i += 1) {
    vat.push({ p: cho(i / (n - 1)), r: coChang(bai[i], 0.115), kieu: 2, a: CAT, b: [1, 0.9, 0.7], chang: i });
    if (i === n - 1) break;
    for (let k = 0; k < buoc; k += 1) {
      noi.push({ a: cho((i + k / buoc) / (n - 1)), b: cho((i + (k + 1) / buoc) / (n - 1)), mau: CAT, day: 1.5 });
    }
  }
  return { vat, noi, nua: [3.2, 2.5] };
}

/** Database, "hai bảng nối một khoá": hai hành tinh băng, mỗi hàng là một dây nối ngang. Số lẻ thì một hàng không có cặp. */
function hinhBang(bai: readonly number[]): HinhMoc {
  const n = bai.length;
  const hang = Math.ceil(n / 2);
  const a: Mau = [0.3, 0.78, 0.86];
  const vat: VatMoc[] = [
    { p: [-3, 0, 0], r: 1.15, kieu: 0, a: [0.62, 0.82, 0.9], b: [0.13, 0.3, 0.42] },
    { p: [3, 0.1, 0], r: 1.0, kieu: 0, a: [0.86, 0.9, 0.95], b: [0.3, 0.36, 0.5] },
  ];
  const noi: NoiMoc[] = [];
  const y = (i: number) => (hang > 1 ? 2.1 - (4.2 * i) / (hang - 1) : 0);
  const cong2 = (yy: number) => 0.55 + 0.35 * Math.cos(yy * 0.7);
  for (let i = 0; i < n; i += 1) {
    const trai = i < hang;
    const k = trai ? i : i - hang;
    const yy = y(k);
    const p: V3 = [(trai ? -1 : 1) * 0.95, yy, cong2(yy)];
    vat.push({ p, r: coChang(bai[i], 0.11), kieu: 3, a, b: [0.08, 0.2, 0.26], chang: i });
    noi.push({ a: [trai ? -2.1 : 2.15, yy * 0.45, 0.35], b: p, mau: a, day: 1.2 });
    if (trai && k + hang < n) noi.push({ a: p, b: [0.95, yy, cong2(yy)], mau: a, day: 1.8 });
  }
  return { vat, noi, nua: [4, 2.3], soTaiCho: true };
}

/** Database Advanced, "cây B+": gốc, tầng giữa, dãy lá nối tay nhau. Mỗi lá là một chặng. */
function hinhCay(bai: readonly number[]): HinhMoc {
  const n = bai.length;
  const m: Mau = [0.34, 1, 0.66];
  const toi: Mau = [0.05, 0.2, 0.15];
  const giua = Math.max(1, Math.ceil(n / 3));
  const la = (i: number): V3 => {
    const u = n > 1 ? i / (n - 1) - 0.5 : 0;
    return [u * 8, -1.35 + 0.5 * u * u, 0.9 - 1.6 * u * u];
  };
  const nhanh = (k: number): V3 => {
    const u = giua > 1 ? k / (giua - 1) - 0.5 : 0;
    return [u * 5.6, 0.45, 0.5 - 2.2 * u * u];
  };
  const goc: V3 = [0, 2.1, 0];
  const vat: VatMoc[] = [{ p: goc, r: 0.5, kieu: 2, a: m, b: [0.85, 1, 0.92] }];
  const noi: NoiMoc[] = [];
  for (let k = 0; k < giua; k += 1) {
    vat.push({ p: nhanh(k), r: 0.27, kieu: 3, a: m, b: toi });
    noi.push({ a: goc, b: nhanh(k), mau: m, day: 2 });
  }
  for (let i = 0; i < n; i += 1) {
    vat.push({ p: la(i), r: coChang(bai[i], 0.15), kieu: 3, a: m, b: toi, chang: i });
    noi.push({ a: nhanh(Math.min(giua - 1, Math.floor(i / 3))), b: la(i), mau: m, day: 1.4 });
    if (i) noi.push({ a: la(i - 1), b: la(i), mau: [0.3, 0.72, 0.95], day: 1 });
  }
  return { vat, noi, nua: [4, 2.3] };
}

/** Machine Learning, "hai cụm K-means": hai tâm cụm, mỗi tâm một đám sao; chặng là những sao sáng nối về tâm của nó. */
function hinhCum(bai: readonly number[]): HinhMoc {
  const n = bai.length;
  const nua = Math.ceil(n / 2);
  const r = hat(2027);
  const chuong = () => Math.sqrt(-2 * Math.log(Math.max(1e-6, r()))) * Math.cos(6.2831853 * r());
  const cum: { tam: V3; mau: Mau }[] = [
    { tam: [-1.75, 0.45, 0], mau: [1, 0.36, 0.62] },
    { tam: [1.85, -0.35, 0.2], mau: [0.5, 0.52, 1] },
  ];
  const vat: VatMoc[] = [];
  const noi: NoiMoc[] = [];
  cum.forEach(({ tam, mau }, c) => {
    for (let i = 0; i < 64; i += 1) {
      const p: V3 = cong(tam, [chuong() * 0.72, chuong() * 0.6, chuong() * 0.65]);
      vat.push({ p, r: 0.018 + 0.04 * r() * r(), kieu: 2, a: mau, b: [1, 0.95, 1] });
    }
    vat.push({ p: tam, r: 0.3, kieu: 2, a: mau, b: [1, 0.96, 1] });
    const tu = c === 0 ? 0 : nua;
    const den = c === 0 ? nua : n;
    for (let i = tu; i < den; i += 1) {
      const g = ((i - tu) / (den - tu)) * 2 * Math.PI + (c ? 0.5 : 2.2);
      const p: V3 = cong(tam, [Math.cos(g) * 1.35, Math.sin(g) * 1.05, Math.sin(g * 1.7) * 0.5]);
      vat.push({ p, r: coChang(bai[i], 0.12), kieu: 2, a: mau, b: [1, 0.95, 1], chang: i });
      noi.push({ a: tam, b: p, mau, day: 1.3 });
    }
  });
  return { vat, noi, nua: [3.3, 1.9] };
}

export function hinhMoc(ma: MaKhoa, bai: readonly number[]): HinhMoc {
  if (ma === 'python') return hinhDuong(bai);
  if (ma === 'sql') return hinhBang(bai);
  return ma === 'database-advanced' ? hinhCay(bai) : hinhCum(bai);
}

/** Ba trục riêng của mốc (sang phải, lên, về phía boong) và phép đổi sang toạ độ thế giới. */
export function heTruc(m: Moc) {
  const ra = huong(m.phuongVi, m.doCao);
  const phai = chuan(cheo(ra, [0, 1, 0]));
  const len = cheo(phai, ra);
  const ve = nhan(ra, -1);
  const tam = tamMoc(m);
  return { phai, len, ve, tam, doi: ([x, y, z]: V3): V3 => cong(tam, cong(nhan(phai, x), cong(nhan(len, y), nhan(ve, z)))) };
}

/* ── máy quay ── */

export type MayQuay = { o: V3; f: V3; /** Góc nhìn dọc (độ). */ goc: number };

/** Kéo tối đa bấy nhiêu độ quanh hướng chính diện: sau lưng không có gì để xem nên không cho quay tới. */
export const GIOI_HAN = { ngang: 46, xuong: -7, len: 30 };
export const HUONG_DAU = { ngang: 0, doc: 7 };
const kep = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Phần khung không bị cột chữ che mà hẹp thì mở rộng góc nhìn, để cả bốn mốc vẫn nằm trọn bề ngang. */
export const gocBoong = (tiLe: number) => (tiLe >= 1.2 ? 46 : Math.min(74, (2 * Math.atan((Math.tan(23 * RAD) * 1.2) / tiLe)) / RAD));

/** Đứng ở boong, nhìn theo phương vị và độ cao. */
export function mayBoong(ngang: number, doc: number, tiLe: number, phong = 1): MayQuay {
  const x = kep(ngang, -GIOI_HAN.ngang, GIOI_HAN.ngang);
  const y = kep(doc, GIOI_HAN.xuong, GIOI_HAN.len);
  return { o: [0, 0, 0], f: huong(x, y), goc: gocBoong(tiLe) / phong };
}

/** Ở gần một mốc: đi vòng quanh nó. `ngang`/`doc` là độ lệch (độ) so với hướng từ boong tới. */
export function mayMoc(m: Moc, h: HinhMoc, ngang: number, doc: number, tiLe: number, phong = 1): MayQuay {
  const { tam } = heTruc(m);
  const goc = gocBoong(tiLe);
  const t = Math.tan((goc / 2) * RAD);
  // Lùi vừa đủ để cả mốc nằm trọn khung, chừa chỗ cho nhãn.
  const xa = Math.max(h.nua[1] / (t * 0.62), h.nua[0] / (t * Math.min(tiLe, 1.45) * 0.74)) / phong;
  const f = huong(m.phuongVi + 10 + kep(ngang, -38, 38), m.doCao - 9 + kep(doc, -24, 24));
  return { o: cong(tam, nhan(f, -xa)), f, goc };
}

/** Giữa hai chỗ đứng; `k` đã làm mượt. */
export function giuaHai(a: MayQuay, b: MayQuay, k: number): MayQuay {
  return { o: cong(nhan(a.o, 1 - k), nhan(b.o, k)), f: chuan(cong(nhan(a.f, 1 - k), nhan(b.f, k))), goc: a.goc + (b.goc - a.goc) * k };
}
export const muot = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x * x * x * (x * (x * 6 - 15) + 10));

/** Chuyến bay: lần đầu trong phiên 1,5 giây, các lần sau 0,9 giây. */
export const thoiGianBoong = (daBay: boolean) => (daBay ? 900 : 1500);

/** Chiếu một điểm lên khung (điểm ảnh CSS). `lech` là tâm hình dời khỏi giữa khung, theo toạ độ -1..1. */
export function chieu(p: V3, c: MayQuay, rong: number, cao: number, lech: readonly [number, number]) {
  const r = chuan(cheo(c.f, [0, 1, 0]));
  const u = cheo(r, c.f);
  const d: V3 = [p[0] - c.o[0], p[1] - c.o[1], p[2] - c.o[2]];
  const z = cham(d, c.f);
  const k = 1 / Math.tan((c.goc / 2) * RAD);
  const zz = Math.max(z, 1e-3);
  const x = ((cham(d, r) * k * (cao / rong)) / zz + lech[0]) * 0.5 + 0.5;
  const y = 0.5 - ((cham(d, u) * k) / zz + lech[1]) * 0.5;
  return { x: x * rong, y: y * cao, z, /** Bán kính 1 đơn vị ở đó dài bao nhiêu điểm ảnh. */ tiLe: (k * cao) / (2 * zz) };
}
