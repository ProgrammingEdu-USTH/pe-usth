/**
 * VŨ TRỤ KHOÁ HỌC — phần thuần: đường dẫn bốn tầng và chỗ đứng của từng hệ, chòm, sao.
 *
 * Mỗi khoá là một HỆ ngang hàng (phản hồi 17/11: không khoá nào làm tâm để các khoá khác toả ra), mỗi học phần là một
 * CHÒM, mỗi bài là một SAO. Toạ độ TÍNH từ số lượng, không gõ tay, nên thêm khoá hay thêm bài không phải vẽ lại; và
 * tất định (không ngẫu nhiên) để một ngôi sao luôn ở đúng chỗ cũ giữa hai lần ghé.
 *
 * Mọi toạ độ nằm trong sân khấu 1440 × 740; CSS nhân với đơn vị `--u`.
 */

export type SaoVT = {
  /** Số thứ tự 1-based trong cả khoá — cùng số với tiến độ. */
  no: number;
  ma: string;
  ten: string;
  href: string;
  /** Dòng số của bài ("4 ca chấm · 11 màn"), rỗng nếu không có số thật. */
  moTa: string;
};
export type ChomVT = { ten: string; sao: SaoVT[] };
export type HeVT = { slug: string; courseId: string; ten: string; gioiThieu: string; chom: ChomVT[] };

/** Đang đứng ở đâu. `chom` đếm từ 1 (khớp "Chặng N"); `sao` là chỉ số trong chòm. */
export type ViTri =
  | { tang: 0 }
  | { tang: 1; he: number }
  | { tang: 2; he: number; chom: number }
  | { tang: 3; he: number; chom: number; sao: number };

export const GOC_VU_TRU = '/dai-thien-van/vu-tru';

/** Đọc phần đường sau gốc. Đường không trỏ vào thứ có thật → null (trang trả 404, không đoán hộ). */
export function docViTri(doan: readonly string[], ds: readonly HeVT[]): ViTri | null {
  if (doan.length === 0) return { tang: 0 };
  if (doan.length > 3) return null;
  const he = ds.findIndex((h) => h.slug === doan[0]);
  if (he < 0) return null;
  if (doan.length === 1) return { tang: 1, he };
  if (!/^[1-9]\d?$/.test(doan[1])) return null;
  const chom = Number(doan[1]);
  const c = ds[he].chom[chom - 1];
  if (!c) return null;
  if (doan.length === 2) return { tang: 2, he, chom };
  const sao = c.sao.findIndex((s) => s.ma === doan[2]);
  return sao < 0 ? null : { tang: 3, he, chom, sao };
}

/** Phần đường sau gốc của một `usePathname()`. */
export function doanCuaDuong(pathname: string): string[] {
  const sau = pathname.startsWith(GOC_VU_TRU) ? pathname.slice(GOC_VU_TRU.length) : '';
  return sau.split('/').filter(Boolean).map((d) => {
    try {
      return decodeURIComponent(d);
    } catch {
      return d;
    }
  });
}

export function duongCua(v: ViTri, ds: readonly HeVT[]): string {
  if (v.tang === 0) return GOC_VU_TRU;
  const h = ds[v.he];
  if (v.tang === 1) return `${GOC_VU_TRU}/${h.slug}`;
  if (v.tang === 2) return `${GOC_VU_TRU}/${h.slug}/${v.chom}`;
  return `${GOC_VU_TRU}/${h.slug}/${v.chom}/${encodeURIComponent(h.chom[v.chom - 1].sao[v.sao].ma)}`;
}

/** Tầng ngay trên; đứng ở vũ trụ thì không còn tầng nào. */
export function tangTren(v: ViTri): ViTri | null {
  if (v.tang === 0) return null;
  if (v.tang === 1) return { tang: 0 };
  if (v.tang === 2) return { tang: 1, he: v.he };
  return { tang: 2, he: v.he, chom: v.chom };
}

export type Diem = { x: number; y: number };

/** Bốn chỗ cho bốn hệ, so le, không chỗ nào ở tâm; chỗ cuối để trống cho khoá sau. */
const CHO_HE: readonly Diem[] = [
  { x: 610, y: 235 },
  { x: 955, y: 160 },
  { x: 1245, y: 340 },
  { x: 760, y: 530 },
  { x: 1140, y: 590 },
];
export const SO_CHO_HE = CHO_HE.length - 1;
export const choCuaHe = (i: number): Diem => CHO_HE[i];
export const CHO_TRONG: Diem = CHO_HE[CHO_HE.length - 1];

/** Mặt trời của hệ đang đứng. */
export const TAM_HE: Diem = { x: 900, y: 372 };

/** Chòm thứ `i` (0-based) trên vành elip quanh mặt trời, bắt đầu từ đỉnh, theo chiều kim đồng hồ. */
export function choCuaChom(i: number, n: number): Diem {
  const g = -Math.PI / 2 + (i / n) * Math.PI * 2;
  return { x: TAM_HE.x + Math.cos(g) * 410, y: TAM_HE.y + Math.sin(g) * 262 };
}

/** Sao thứ `i` của một chòm nhìn từ xa: xoắn góc vàng, không hai sao chồng nhau. */
export function saoTrongChum(i: number): Diem {
  const r = 7.2 * Math.sqrt(i + 0.6);
  const g = i * 2.399963;
  return { x: Math.cos(g) * r, y: Math.sin(g) * r };
}

/** Vùng trời bên phải cột mục lục. */
export const VUNG_SAO = { trai: 470, phai: 1390, tren: 110, duoi: 650 };

/** Các sao của một chòm nhìn gần: đường chữ chi theo thứ tự học, lệch nhẹ cho ra dáng chòm sao. */
export function duongSao(n: number): Diem[] {
  const cot = Math.min(n, Math.max(3, Math.ceil(Math.sqrt(n * 1.9))));
  const hang = Math.ceil(n / cot);
  const rong = (VUNG_SAO.phai - VUNG_SAO.trai) / cot;
  const cao = Math.min(170, (VUNG_SAO.duoi - VUNG_SAO.tren) / hang);
  const dinh = (VUNG_SAO.tren + VUNG_SAO.duoi) / 2 - (cao * hang) / 2;
  return Array.from({ length: n }, (_, i) => {
    const h = Math.floor(i / cot);
    const trong = i % cot;
    const c = h % 2 === 0 ? trong : cot - 1 - trong;
    return {
      x: VUNG_SAO.trai + (c + 0.5) * rong + Math.sin(i * 2.7) * Math.min(14, rong * 0.12),
      y: dinh + (h + 0.5) * cao + Math.sin(i * 1.9 + 1) * Math.min(18, cao * 0.16),
    };
  });
}

/** Số bài đã xong trong một tập sao; null khi chưa biết tiến độ (không bịa số 0). */
export function demXong(sao: readonly SaoVT[], daXong: ReadonlySet<number> | null): number | null {
  return daXong ? sao.filter((s) => daXong.has(s.no)).length : null;
}

export function chuTienDo(sao: readonly SaoVT[], daXong: ReadonlySet<number> | null): string {
  const x = demXong(sao, daXong);
  return x === null || x === 0 ? `${sao.length} bài` : `xong ${x}/${sao.length} bài`;
}

/** Cú bay: lần đầu trong phiên 800 ms, các lần sau 600 ms. */
export function thoiGianBay(daBay: boolean): number {
  return daBay ? 600 : 800;
}

/** Khoá của lớp trời: tầng chòm và tầng sao dùng chung một lớp (máy quay chỉ tiến lại gần). */
export function khoaLop(v: ViTri): string {
  if (v.tang === 0) return '0';
  if (v.tang === 1) return `1:${v.he}`;
  return `2:${v.he}:${v.chom}`;
}

/** Điểm máy quay nhắm vào khi bay giữa hai tầng: chỗ của thứ ở tầng sâu hơn, nhìn từ tầng nông hơn. */
export function tamBay(a: ViTri, b: ViTri, ds: readonly HeVT[]): Diem {
  const sau = a.tang > b.tang ? a : b;
  const nong = a.tang > b.tang ? b : a;
  if (sau.tang === 0) return TAM_HE;
  if (nong.tang === 0) return choCuaHe(sau.he);
  if (nong.tang === 1 && sau.tang >= 2) {
    const s = sau as Extract<ViTri, { tang: 2 | 3 }>;
    return choCuaChom(s.chom - 1, ds[s.he].chom.length);
  }
  return TAM_HE;
}
