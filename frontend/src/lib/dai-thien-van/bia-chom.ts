/**
 * BÌA SÁCH VẼ CHÒM — phần thuần của bìa trên Tủ sách khi người học đang xem "Đài thiên văn".
 *
 * Mỗi học phần là một sao của chòm (`dangChom`), quanh mỗi sao có MỘT chấm cho MỖI bài của học phần; chấm vàng là
 * bài người học đã xong. Hai điều không được bịa:
 *   · số chấm quanh một sao = số bài thật của học phần ấy (đọc từ danh mục, không đếm tay);
 *   · chấm vàng chỉ có khi tiến độ ĐÃ ĐỌC ĐƯỢC. Chưa có phiên hoặc đọc lỗi thì `daXong` là null: 0 chấm vàng, và dòng
 *     số in "—" thay cho số bài đã xong.
 * Chấm xong là BÀI CỤ THỂ (số thứ tự bài nằm trong tập đã xong), không phải "n chấm đầu": học nhảy cóc vẫn vẽ đúng.
 *
 * Vị trí chấm tất định theo hạt của từng khoá (cùng giáo trình thì cùng bìa, giữa hai lần ghé và giữa hai máy).
 * Hàm thuần, không DOM: test nạp thẳng tệp này.
 */
import { buildLessonHref } from '../../components/bookshelf/bookshelf-progress.ts';
import { dangChom, THONG_SO_KHOA, type Diem2 } from './dang-chom.ts';

/** Da bìa: sáng → giữa → sâu (bảng da đã duyệt ở TV-08; giữa và sâu trùng `--bs-cover`, `--bs-cover-deep` của theme). */
export type DaBia = readonly [string, string, string];
export const DA_BIA: Readonly<Record<string, DaBia>> = {
  python: ['#2A4C80', '#1F3A66', '#132646'],
  sql: ['#215F52', '#17493F', '#0D302A'],
  'database-advanced': ['#383F78', '#2B3160', '#1B1F42'],
  'machine-learning': ['#4E3270', '#3E2757', '#28183B'],
};

/** Mã hai chữ in trên bìa ("PY · 11 HỌC PHẦN"). */
const MA_KHOA: Readonly<Record<string, string>> = { python: 'PY', sql: 'DB', 'database-advanced': 'DA', 'machine-learning': 'ML' };
/** Hạt rải chấm của từng khoá (5 + 13 × thứ tự trên kệ). */
const HAT_KHOA: Readonly<Record<string, number>> = { python: 5, sql: 18, 'database-advanced': 31, 'machine-learning': 44 };

/** Bìa là khung 651 × 900; chòm đặt trong phần trên của khung, trên tấm nhãn (y ≥ 464). */
const GOC_X = 312;
const GOC_Y = 262;
const TY_LE_X = 15.5;
const TY_LE_Y = 21;
/** Chấm nằm trong vòng cách sao 12 → 28 đơn vị. */
const VONG_TRONG = 12;
const VONG_NGOAI = 16;

export type SaoBia = { cx: number; cy: number; r: number };
export type DoanBia = { x1: number; y1: number; x2: number; y2: number };
export type ChamBia = { cx: number; cy: number; xong: boolean };
export type HinhBia = {
  slug: string;
  da: DaBia;
  mau: string;
  sao: SaoBia[];
  canh: DoanBia[];
  net: DoanBia[];
  tam: { cx: number; cy: number }[];
  cham: ChamBia[];
  /** Số chấm vàng (bài đã xong). */
  soVang: number;
};

/** Bộ sinh số giả ngẫu nhiên có hạt (mulberry32): không dùng `Math.random`, bìa phải y hệt giữa hai lần vẽ. */
export function hat(s0: number): () => number {
  let s = s0 | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lam = (v: number) => Math.round(v * 10) / 10;
const dx = (p: Diem2) => lam(GOC_X + p[0] * TY_LE_X);
const dy = (p: Diem2) => lam(GOC_Y - p[1] * TY_LE_Y);

/** Một học phần: chỉ cần số thứ tự của từng bài (cùng số với tiến độ). */
export type ChomBia = { lessons: readonly { no: number }[] };

/**
 * Dựng hình bìa. `chom` là các học phần của khoá theo thứ tự học (`stages` của danh mục); `daXong` là tập số thứ tự
 * bài đã xong, hoặc null khi chưa biết.
 */
export function dungBia(slug: string, chom: readonly ChomBia[], daXong: ReadonlySet<number> | null): HinhBia {
  const hinh = dangChom({ slug, chom });
  const toa = (i: number): { cx: number; cy: number } => ({ cx: dx(hinh.d[i]), cy: dy(hinh.d[i]) });
  const diemNet = (i: number) => (i < 0 ? hinh.tam[-i - 1] : hinh.d[i]);
  const rnd = hat(HAT_KHOA[slug] ?? 5);
  const cham: ChamBia[] = [];
  let soVang = 0;
  chom.forEach((hp, mi) => {
    const o = toa(mi);
    for (const bai of hp.lessons) {
      const goc = rnd() * Math.PI * 2;
      const ban = VONG_TRONG + rnd() * VONG_NGOAI;
      const xong = daXong !== null && daXong.has(bai.no);
      if (xong) soVang += 1;
      cham.push({ cx: lam(o.cx + Math.cos(goc) * ban), cy: lam(o.cy + Math.sin(goc) * ban), xong });
    }
  });
  return {
    slug,
    da: DA_BIA[slug] ?? DA_BIA.python,
    mau: THONG_SO_KHOA[slug]?.mau ?? THONG_SO_KHOA.python.mau,
    // Sao to theo căn số bài: học phần dài sáng hơn, nhưng không gấp đôi khi nhiều gấp đôi.
    sao: chom.map((hp, mi) => ({ ...toa(mi), r: lam(4 + Math.sqrt(hp.lessons.length) * 1.6) })),
    canh: hinh.canh.map(([a, b]) => ({ x1: dx(hinh.d[a]), y1: dy(hinh.d[a]), x2: dx(hinh.d[b]), y2: dy(hinh.d[b]) })),
    net: hinh.net.map(([a, b]) => ({ x1: dx(hinh.d[a]), y1: dy(hinh.d[a]), x2: dx(diemNet(b)), y2: dy(diemNet(b)) })),
    tam: hinh.tam.map((t) => ({ cx: dx(t), cy: dy(t) })),
    cham,
    soVang,
  };
}

/** Nhãn trên đuôi bìa: "PY · 11 HỌC PHẦN". */
export function nhanBia(slug: string, soHocPhan: number): string {
  return `${MA_KHOA[slug] ?? slug.toUpperCase()} · ${soHocPhan} HỌC PHẦN`;
}

/** Dòng số dưới bìa. `xong` null (chưa biết tiến độ) thì in "—": không in 0 thay cho "chưa biết". */
export function dongSo(soHocPhan: number, soBai: number, xong: number | null): string {
  return `${soHocPhan} học phần · ${soBai} bài · đã xong ${xong === null ? '—' : xong}`;
}

export type TienDoBia = { source: 'api' | 'unknown'; completedNos: readonly number[]; currentLessonNo: number | null };

/** Số bài đã xong, hoặc null khi tiến độ chưa đọc được. */
export function soXong(t: TienDoBia): number | null {
  return t.source === 'api' ? t.completedNos.length : null;
}

/**
 * Nút chính dưới bìa. Chưa đọc được tiến độ thì KHÔNG nói "Bắt đầu" (người đang học dở mà API lỗi sẽ bị nói sai):
 * nút là "Vào khoá" tới đường bài học không tham số, như trang khoá.
 */
export function nutChinh(
  khoa: { lessonBaseHref: string; lessonCount: number },
  t: TienDoBia,
): { nhan: string; href: string } {
  if (t.source !== 'api') return { nhan: 'Vào khoá', href: khoa.lessonBaseHref };
  if (t.completedNos.length === 0) return { nhan: 'Bắt đầu', href: buildLessonHref(khoa.lessonBaseHref, { index: 0 }) };
  // Xong hết thì không còn "bài kế": ôn lại từ bài đầu.
  if (t.currentLessonNo === null) return { nhan: 'Ôn lại', href: buildLessonHref(khoa.lessonBaseHref, { index: 0 }) };
  return { nhan: 'Học tiếp', href: buildLessonHref(khoa.lessonBaseHref, { index: t.currentLessonNo - 1 }) };
}
