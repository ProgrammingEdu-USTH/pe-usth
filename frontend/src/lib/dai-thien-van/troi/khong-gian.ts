/**
 * Hình học của bầu trời chung: toán nhỏ, thiên cầu (cực Bắc, mặt phẳng Ngân Hà, bốn vùng khoá) và chỗ ngắm.
 * Thuần, không DOM và không WebGL: bộ kiểm và công cụ nung ảnh nạp thẳng tệp này.
 */
export type V3 = [number, number, number];
/** Ma trận 3×3 xếp theo HÀNG. */
export type M3 = number[];

export const RAD = Math.PI / 180;

/** Số ngẫu nhiên CÓ HẠT (mulberry32): cùng hạt là cùng một trời, nên bản sống và ảnh nung sẵn không lệch nhau. */
export function hat(s: number): () => number {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const cong = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const nhan = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const cham = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cheo = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const chuan = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** Hướng từ phương vị (độ; 0 = trước mặt, dương = sang phải) và độ cao (độ). */
export const huong = (phuongVi: number, doCao: number): V3 => [
  Math.sin(phuongVi * RAD) * Math.cos(doCao * RAD),
  Math.sin(doCao * RAD),
  -Math.cos(phuongVi * RAD) * Math.cos(doCao * RAD),
];

/** Quay quanh một trục đơn vị (Rodrigues). */
export function quay([x, y, z]: V3, g: number): M3 {
  const c = Math.cos(g);
  const s = Math.sin(g);
  const k = 1 - c;
  return [x * x * k + c, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, y * y * k + c, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, z * z * k + c];
}
export const apM = (m: M3, v: V3): V3 => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];
export const nhanM = (a: M3, b: M3): M3 => a.map((_, n) => {
  const i = (n / 3) | 0;
  const j = n % 3;
  return a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
});
export const chuyenVi = (m: M3): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];

/* ── Thiên cầu ── */

/** Cực Bắc thiên cầu ở độ cao 21° (vĩ độ Hà Nội), sau lưng người xem. */
export const CUC = chuan([0, Math.sin(21 * RAD), Math.cos(21 * RAD)]);
/** Nhật động nhanh ~10 lần thật (0,04°/s, dưới 1 điểm ảnh mỗi giây ở màn 1440): đủ "thở", không ai thấy nó chạy. */
const QUAY_TROI = 0.04 * RAD;
/** Trời → thế giới, sau `t` giây. */
export const troiQua = (t: number): M3 => quay(CUC, -t * QUAY_TROI);

const TAM_NGAN = huong(44, 2);
export const NGAN_N = chuan(cheo(TAM_NGAN, huong(-42, 64)));
export const NGAN_C = chuan(cong(TAM_NGAN, nhan(NGAN_N, -cham(TAM_NGAN, NGAN_N))));
export const NGAN_E = cheo(NGAN_N, NGAN_C);
/** Một thiên hà xa (như M31): vệt mờ ai có trời tối cũng thấy. */
export const THIEN_HA = huong(-84, 22);

/**
 * Bốn vùng khoá. THỨ TỰ là hợp đồng với shader nung: vùng thứ i nhận tinh vân thứ i. `nhiet` là màu sao của khoá (độ K),
 * `hinh` là hình chòm lấy từ nội dung: đường học, hai bảng nối một khoá, cây B+, hai cụm K-means.
 */
export const VUNG: readonly { ma: string; tam: V3; nhiet: number; hinh: 'duong' | 'bang' | 'cay' | 'cum' }[] = [
  { ma: 'python', tam: huong(-62, 42), nhiet: 6200, hinh: 'duong' },
  { ma: 'sql', tam: huong(-26, 56), nhiet: 9800, hinh: 'bang' },
  { ma: 'database-advanced', tam: huong(30, 31), nhiet: 4300, hinh: 'cay' },
  { ma: 'machine-learning', tam: huong(58, 15), nhiet: 16000, hinh: 'cum' },
];

/** Hai trục tiếp tuyến của thiên cầu tại `tam`. */
export function coSo(tam: V3) {
  const ngang = chuan(cheo(tam, [0, 1, 0]));
  return { ngang, doc: cheo(ngang, tam) };
}
/** Điểm cách `tam` một góc (x ngang, y dọc), tính bằng độ. */
export const lechGoc = (tam: V3, { ngang, doc }: ReturnType<typeof coSo>, x: number, y: number): V3 =>
  chuan(cong(tam, cong(nhan(ngang, Math.tan(x * RAD)), nhan(doc, Math.tan(y * RAD)))));

type O = readonly [number, number];
const HINH: Record<string, readonly O[]> = {
  bang: [[-9.1, 4.6], [-5.1, 4.6], [-9.1, 0.9], [-5.1, 0.9], [-9.1, -2.8], [-5.1, -2.8], [4.9, 5.6], [9.2, 5.6], [4.9, 2], [9.2, 2], [4.9, -1.6], [9.2, -1.6], [4.9, -5.2]],
  cay: [[0, 7.2], [-8, 2.6], [0, 2.6], [8, 2.6], ...Array.from({ length: 8 }, (_, i): O => [-12.25 + i * 3.5, -3.4])],
  cum: [[-9.5, 3.8], [-4.2, 5], [-6.8, -1.6], [3.6, 1.2], [9.4, 2.4], [6.6, -4.8]],
};

/** Chỗ của `n` học phần trong vùng (độ). Số học phần khác bản vẽ của hình thì đi theo đường học. */
export function choHocPhan(hinh: string, n: number): O[] {
  const ve = HINH[hinh];
  if (ve?.length === n) return [...ve];
  return Array.from({ length: n }, (_, i): O => {
    const u = i / Math.max(1, n - 1);
    return [-13 + 26 * u, 5.6 * Math.sin(u * 6.9 - 1.1) + ((i % 3) - 1) * 0.5];
  });
}

/* ── Chỗ ngắm ── */

export type ChoNgam = {
  /** Hướng nhìn và phương trên, trong toạ độ thế giới. */
  f: V3;
  tren: V3;
  /** Góc nhìn dọc (độ). */
  goc: number;
  /** Lệch tâm trên màn, theo toạ độ chuẩn hoá -1..1. */
  lech: [number, number];
  /** 0..1: có khí quyển và mặt đất không (đứng ở đài: có; nhìn qua kính: không). */
  khi: number;
  /** Cấp sao giới hạn. */
  lim: number;
};

/** Khung dọc thì mở rộng góc nhìn, kẻo dải Ngân Hà bị cắt mất hai đầu. */
const gocTheoKhung = (goc: number, tiLe: number) =>
  (2 * Math.atan(Math.tan((goc * RAD) / 2) * Math.pow(Math.max(1, 1.6 / tiLe), 0.36))) / RAD;

/** Đứng ở đài: mắt thường nhìn ra phía trước, hơi ngẩng. */
export const ngamDai = (tiLe: number, magMax: number): ChoNgam => ({
  f: huong(0, 26),
  tren: [0, 1, 0],
  goc: gocTheoKhung(72, tiLe),
  lech: [0, 0],
  khi: 1,
  lim: magMax - 1.2,
});

/** Các ma trận của một khung hình. */
export function phoi(c: ChoNgam, t: number, tiLe: number) {
  const f = chuan(c.f);
  const r = chuan(cheo(f, c.tren));
  const u = cheo(r, f);
  const nhin: M3 = [r[0], r[1], r[2], u[0], u[1], u[2], -f[0], -f[1], -f[2]];
  const troi = troiQua(t);
  const k = 1 / Math.tan((c.goc * RAD) / 2);
  return {
    camSangTheGioi: chuyenVi(nhin),
    theGioiSangTroi: chuyenVi(troi),
    troiSangTheGioi: troi,
    troiSangCam: nhanM(nhin, troi),
    /** Phép chiếu 4×4 đã xếp theo CỘT cho WebGL. */
    P: new Float32Array([k / tiLe, 0, 0, 0, 0, k, 0, 0, -c.lech[0], -c.lech[1], -1.0002, -1, 0, 0, -0.2, 0]),
    tanX: tiLe / k,
    tanY: 1 / k,
  };
}
