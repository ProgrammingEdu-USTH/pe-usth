/**
 * Hình từng phần của hệ thống trên bản vẽ ở bảng ghim: khối hộp nhìn xiên, vẽ bằng tính toán chứ không bằng ảnh, nên phóng to
 * không vỡ và cả bộ chỉ vài KB. Chỉ có toạ độ và màu tô; nét mực, độ đậm nhạt do CSS quyết theo số bài đã đi qua.
 */
import type { MaVat } from './cua-ban.ts';

export type Khoi = {
  /** Mặt có tô màu: [đường, màu]. */
  mat: ReadonlyArray<readonly [string, string]>;
  /** Nét mực vẽ thêm lên trên các mặt. */
  net: readonly string[];
};
type Ba = readonly [string, string, string];
type Mat = (u: number, v: number) => string;

const lam = (v: number) => Math.round(v * 10) / 10;
/** Từ (ngang, sâu, cao) ra toạ độ trên giấy. */
const O = (x: number, y: number, z = 0) => `${lam((x - y) * 0.87)} ${lam((x + y) * 0.42 - z)}`;
const net = (...p: string[]) => `M${p.join('L')}`;
const kin = (...p: string[]) => `${net(...p)}z`;
const tron = (x: number, y: number, rx: number, ry = rx) => `M${lam(x - rx)} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
const so = (p: string) => p.split(' ').map(Number) as [number, number];

/** Khối hộp: đường viền ba mặt nhìn thấy, và hàm đổi (u, v) trong 0..1 của từng mặt ra toạ độ để vẽ lên mặt đó. */
function hop(w: number, d: number, h: number, x = 0, y = 0, z = 0) {
  return {
    tren: kin(O(x, y, z + h), O(x + w, y, z + h), O(x + w, y + d, z + h), O(x, y + d, z + h)),
    trai: kin(O(x, y + d, z + h), O(x + w, y + d, z + h), O(x + w, y + d, z), O(x, y + d, z)),
    phai: kin(O(x + w, y + d, z + h), O(x + w, y, z + h), O(x + w, y, z), O(x + w, y + d, z)),
    T: ((u, v) => O(x + u * w, y + v * d, z + h)) as Mat,
    L: ((u, v) => O(x + u * w, y + d, z + h - v * h)) as Mat,
    R: ((u, v) => O(x + w, y + d - u * d, z + h - v * h)) as Mat,
  };
}
const o = (F: Mat, u: number, v: number, a: number, b: number) => kin(F(u, v), F(u + a, v), F(u + a, v + b), F(u, v + b));
const ke = (F: Mat, ...p: ReadonlyArray<readonly [number, number]>) => net(...p.map(([u, v]) => F(u, v)));
const baMat = (k: ReturnType<typeof hop>, c: Ba): Array<[string, string]> => [[k.trai, c[1]], [k.phai, c[2]], [k.tren, c[0]]];

/* Mỗi bảng ba màu: mặt trên sáng, mặt trước, mặt bên tối. */
const NAU: Ba = ['#e9b27a', '#c98552', '#a5653f'], NGOC: Ba = ['#a9cfd0', '#6fa3ab', '#4f7f8c'], TIM: Ba = ['#cbbbe8', '#9a86c4', '#7a67a6'];
const KEM: Ba = ['#fbf0d8', '#ecd6b0', '#d2b48c'], DO: Ba = ['#eba08a', '#cf6b5a', '#a94d48'], LUC: Ba = ['#bcd4a0', '#86a86f', '#688a57'], VANG: Ba = ['#ffe3a0', '#f0b95c', '#cf9240'];

/** Hình trụ của kho dữ liệu. */
const tru = (x: number, y: number, r: number, h: number, c: Ba): Khoi => {
  const e = lam(r * 0.42), vong = (t: number) => `M${x - r} ${lam(y - h * t)}a${r} ${e} 0 0 0 ${2 * r} 0`;
  return { mat: [[`M${x - r} ${y - h}V${y}a${r} ${e} 0 0 0 ${2 * r} 0V${y - h}z`, c[1]], [tron(x, y - h, r, e), c[0]]], net: [vong(0.66), vong(0.33)] };
};

function dung(): Record<MaVat, Khoi> {
  const vitri = hop(46, 9, 86), usecase = hop(84, 60, 6), ma = hop(88, 9, 62), hoi = hop(80, 62, 5), api = hop(56, 50, 92), sodo = hop(92, 64, 5);
  const quyen = hop(74, 14, 82), [kx, ky] = so(quyen.L(0.5, 0.52));
  const dunglan = hop(84, 60, 5), donggoi = hop(62, 56, 56), dongho = hop(62, 16, 70), [dx, dy] = so(dongho.L(0.5, 0.42));
  const chimuc = hop(74, 34, 78), ke3 = hop(92, 34, 20), doTren = [0, 1, 2].map((i) => hop(18, 16, 28, 8 + i * 29, 9, 20));
  const bang = hop(124, 26, 12), kien = [0, 1, 2].map((i) => hop(22, 18, 22, 8 + i * 40, 4, 12));
  const may = [hop(34, 34, 64, 0, 52), hop(34, 34, 64, 62, 0)], sau = tru(34, 6, 27, 50, TIM), truoc = tru(-18, 32, 27, 50, NGOC);
  const dat = hop(108, 66, 10), nha = [hop(24, 24, 26, 8, 30, 10), hop(26, 26, 58, 42, 10, 10), hop(22, 24, 38, 78, 26, 10)];
  const toaNha = hop(50, 44, 62), mai = hop(58, 52, 8, -4, -4, 62);
  return {
    vitri: {
      mat: [...baMat(vitri, TIM), [o(vitri.L, 0.12, 0.1, 0.76, 0.76), '#fff3d6'], [o(vitri.L, 0.22, 0.2, 0.56, 0.2), DO[0]]],
      net: [ke(vitri.L, [0.22, 0.5], [0.78, 0.5]), ke(vitri.L, [0.22, 0.6], [0.6, 0.6]), o(vitri.L, 0.3, 0.7, 0.4, 0.09)],
    },
    usecase: {
      mat: [...baMat(usecase, NAU), [o(usecase.T, 0.08, 0.12, 0.24, 0.34), VANG[0]], [o(usecase.T, 0.4, 0.12, 0.24, 0.34), DO[0]], [o(usecase.T, 0.7, 0.3, 0.22, 0.34), NGOC[0]], [o(usecase.T, 0.2, 0.58, 0.26, 0.32), LUC[0]]],
      net: [ke(usecase.T, [0.46, 0.74], [0.7, 0.55]), ke(usecase.T, [0.12, 0.24], [0.27, 0.24]), ke(usecase.T, [0.44, 0.24], [0.58, 0.24])],
    },
    ma: {
      mat: [...baMat(ma, TIM), [o(ma.L, 0.06, 0.1, 0.88, 0.8), '#fdf3dc']],
      net: [ke(ma.L, [0.13, 0.25], [0.2, 0.33], [0.13, 0.41]), ke(ma.L, [0.28, 0.41], [0.5, 0.41]), ke(ma.L, [0.13, 0.57], [0.62, 0.57]), ke(ma.L, [0.22, 0.72], [0.8, 0.72])],
    },
    dulieu: tru(0, 30, 40, 74, NGOC),
    hoi: {
      mat: [...baMat(hoi, KEM), [o(hoi.T, 0.1, 0.42, 0.8, 0.18), VANG[0]], [tron(26, 24, 21, 19), '#dff1f3'], ['M41 38l24 20l-7 7l-24 -21z', NAU[1]]],
      net: [ke(hoi.T, [0.1, 0.2], [0.9, 0.2]), ke(hoi.T, [0.36, 0.08], [0.36, 0.9])],
    },
    api: {
      mat: [...baMat(api, DO), ...[0.1, 0.34, 0.58].map((v): [string, string] => [o(api.L, 0.12, v, 0.76, 0.17), KEM[0]])],
      net: [...[0.185, 0.425, 0.665].flatMap((v) => [ke(api.L, [0.42, v], [0.78, v]), tron(...so(api.L(0.24, v)), 2.6)]), ke(api.R, [0.2, 0.2], [0.8, 0.2]), ke(api.R, [0.2, 0.32], [0.8, 0.32])],
    },
    sodo: {
      mat: [...baMat(sodo, KEM), [o(sodo.T, 0.1, 0.16, 0.22, 0.26), NGOC[0]], [o(sodo.T, 0.62, 0.12, 0.24, 0.26), DO[0]], [o(sodo.T, 0.4, 0.6, 0.24, 0.26), LUC[0]]],
      net: [ke(sodo.T, [0.32, 0.28], [0.62, 0.25]), ke(sodo.T, [0.24, 0.42], [0.42, 0.62]), ke(sodo.T, [0.74, 0.38], [0.6, 0.6])],
    },
    quyen: {
      mat: [...baMat(quyen, TIM), [o(quyen.L, 0.18, 0.18, 0.64, 0.82), NAU[1]], [`M${lam(kx - 12)} ${ky}l24 11.6v21l-24 -11.6z`, VANG[1]]],
      net: [`M${lam(kx - 7)} ${ky + 3}v-10c0 -12 14 -6 14 5v11`, ke(quyen.L, [0.5, 0.18], [0.5, 0.42]), ke(quyen.L, [0.5, 0.82], [0.5, 1])],
    },
    dunglan: {
      mat: [...baMat(dunglan, LUC), [o(dunglan.T, 0.08, 0.12, 0.34, 0.74), KEM[0]], [o(dunglan.T, 0.54, 0.12, 0.34, 0.74), KEM[0]]],
      net: [ke(dunglan.T, [0.14, 0.3], [0.36, 0.3]), ke(dunglan.T, [0.14, 0.48], [0.36, 0.48]), ke(dunglan.T, [0.14, 0.64], [0.22, 0.76], [0.38, 0.56]), ke(dunglan.T, [0.54, 0.12], [0.88, 0.86]), ke(dunglan.T, [0.88, 0.12], [0.54, 0.86])],
    },
    donggoi: {
      mat: [...baMat(donggoi, NAU), [o(donggoi.T, 0.4, 0, 0.2, 1), KEM[1]], [o(donggoi.L, 0.4, 0, 0.2, 0.3), KEM[1]], [o(donggoi.L, 0.62, 0.62, 0.28, 0.24), KEM[0]]],
      net: [ke(donggoi.R, [0.2, 0.75], [0.6, 0.75])],
    },
    do: {
      mat: [...baMat(dongho, TIM), [tron(dx, dy, 21, 22), KEM[0]]],
      net: [`M${dx} ${dy + 3}l9 -13`, `M${lam(dx - 14)} ${dy + 5}a15 15 0 0 1 28 4`, ke(dongho.L, [0.2, 0.86], [0.8, 0.86])],
    },
    chimuc: {
      mat: [...baMat(chimuc, NAU), ...[0, 1, 2].flatMap((c) => [0, 1, 2].map((r): [string, string] => [o(chimuc.L, 0.07 + c * 0.3, 0.07 + r * 0.31, 0.25, 0.25), c === 1 && r === 1 ? VANG[0] : KEM[1]]))],
      net: [],
    },
    cache: { mat: [...baMat(ke3, NAU), ...doTren.flatMap((k, i) => baMat(k, [DO, VANG, LUC][i]))], net: [ke(ke3.L, [0.08, 0.5], [0.92, 0.5])] },
    hangdoi: { mat: [...baMat(bang, NGOC), ...kien.flatMap((k) => baMat(k, NAU))], net: [0.1, 0.3, 0.5, 0.7, 0.9].map((u) => tron(...so(bang.L(u, 0.5)), 3.4)) },
    nhieumay: { mat: may.flatMap((k): Array<[string, string]> => [...baMat(k, DO), [o(k.L, 0.14, 0.12, 0.72, 0.2), KEM[0]], [o(k.L, 0.14, 0.42, 0.72, 0.2), KEM[0]]]), net: [] },
    bansao: { mat: [...sau.mat, ...truoc.mat], net: truoc.net },
    chonha: { mat: [...baMat(dat, LUC), ...baMat(nha[0], NAU), ...baMat(nha[1], NGOC), ...baMat(nha[2], TIM)], net: [0.2, 0.45, 0.7].map((v) => ke(nha[1].L, [0.2, v], [0.8, v])) },
    dichvu: {
      mat: [...baMat(toaNha, KEM), ...baMat(mai, NAU), [o(toaNha.L, 0.36, 0.5, 0.28, 0.5), NAU[1]], [o(toaNha.R, 0.18, 0.28, 0.64, 0.26), VANG[0]]],
      net: [ke(toaNha.L, [0.16, 0.34], [0.84, 0.34])],
    },
  };
}

export const KHOI: Readonly<Record<MaVat, Khoi>> = dung();

/** Ô bao [x, y, rộng, cao] của từng hình, đo bằng `getBBox` trên trình duyệt; sửa hình nào thì đo lại hình đó. */
export const O_BAO: Readonly<Record<MaVat, readonly [number, number, number, number]>> = {
  vitri: [-8, -86, 48, 109], usecase: [-52, -6, 125, 67], ma: [-8, -62, 84, 103], dulieu: [-40, -61, 80, 108], hoi: [-54, -5, 124, 70],
  api: [-43, -92, 92, 137], sodo: [-56, -5, 136, 71], quyen: [-12, -82, 77, 119], dunglan: [-52, -5, 125, 66], donggoi: [-49, -56, 103, 106],
  do: [-14, -70, 68, 103], chimuc: [-30, -78, 94, 123], cache: [-30, -41, 110, 94], hangdoi: [-23, -29, 131, 92], nhieumay: [-75, -42, 158, 97],
  bansao: [-45, -55, 106, 99], chonha: [-57, -46, 151, 119], dichvu: [-45, -73, 96, 113],
};
