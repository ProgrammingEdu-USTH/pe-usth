/**
 * CÚP KỸ NĂNG ở phía trình duyệt: đọc trạng thái máy chủ gửi về và chọn MỘT việc nên làm tiếp.
 *
 * Luật nằm trọn ở máy chủ (`src/quizzes/cup.ts`), chủ dự án chọn ngày 23/12/2026: đạt lần một thì có cúp, đạt lần hai bằng câu
 * khác sau ít nhất 7 ngày thì cúp lên vàng. Ở đây không có phép tính nào ra được một cúp, và không chỗ nào đọc XP hay chuỗi ngày.
 */
import { khoaBai, khoaBangChung, lanTheoBai, maConVuong, type HoSo } from './ho-so/kieu.ts';
import { NUT, type BaiNut } from './lo-trinh/tong.ts';

export type LanDat = { diem: number; tong: number; /** YYYY-MM-DD, ngày Việt Nam. */ ngay: string };
export type Cup = {
  /** id nút trên bản đồ lộ trình, cũng là id phần ở máy chủ. */
  phan: string;
  ten: string;
  /** chua: chưa có cúp · cho: có cúp, chưa tới ngày làm lần hai · mo: có cúp, làm được lần hai ngay · vang: cúp vàng. */
  trang: 'chua' | 'cho' | 'mo' | 'vang';
  /** Ngày làm được lần hai, chỉ có khi `cho`. */
  moTu: string | null;
  soCau: number;
  diemDat: number;
  lan1: LanDat | null;
  lan2: LanDat | null;
  /** Số lần đã nộp đề lần hai. */
  luot: number;
};

export const SO_NGAY_NGHI = 7;

/** Ngắn hơn tên trên bản đồ: tên này đứng dưới một cái cúp rộng khoảng 130px ở điện thoại. */
const TEN_NGAN: Readonly<Record<string, string>> = {
  'py-pandas': 'pandas',
  'py-ung-dung': 'Python ứng dụng',
  'py-he-dieu-hanh': 'Hệ điều hành',
  'py-tkinter': 'Tkinter',
};
const TEN = new Map(NUT.map((n) => [n.id, TEN_NGAN[n.id] ?? n.ten]));

/** Phần có đủ câu hỏi để có cúp. Dùng khi chưa có phiên nên không hỏi máy chủ; `cup.test.mjs` đối chiếu với kho câu. */
export const PHAN_CO_CUP = [
  'py-nen', 'py-numpy', 'py-pandas', 'py-truc-quan', 'py-ung-dung', 'py-he-dieu-hanh', 'py-tkinter', 'py-on-tap',
] as const;

export const cupTrong = (): Cup[] =>
  PHAN_CO_CUP.map((phan) => ({ phan, ten: TEN.get(phan) ?? phan, trang: 'chua', moTu: null, soCau: 10, diemDat: 8, lan1: null, lan2: null, luot: 0 }));

const banGhi = (x: unknown): Record<string, unknown> | null => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : null);
const so = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? Math.trunc(x) : null);
const ngay = (x: unknown): string | null => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null);
const TRANG = { none: 'chua', waiting: 'cho', open: 'mo', earned: 'vang' } as const;

function docLan(x: unknown): LanDat | null {
  const l = banGhi(x);
  const diem = so(l?.score), tong = so(l?.total), on = ngay(l?.on);
  return diem !== null && tong !== null && on ? { diem, tong, ngay: on } : null;
}

/**
 * Nhận cả hai hình máy chủ gửi: `units[].cup` của `/module-tests` và `cups[]` của `/api/me/overview`.
 *
 * `null` khi không có cúp nào đọc được: máy chủ bản cũ chưa có trường này, hoặc trả về hình lạ. Người gọi phải nói "chưa đọc
 * được", không được vẽ tám cúp trống: người đang có ba cúp sẽ tưởng mình mất cả ba.
 */
export function docCup(raw: unknown): Cup[] | null {
  if (!Array.isArray(raw)) return null;
  const ra: Cup[] = [];
  for (const item of raw) {
    const u = banGhi(item);
    const c = banGhi(u?.cup) ?? u;
    const phan = typeof u?.unit === 'string' ? u.unit : '';
    const trang = TRANG[c?.state as keyof typeof TRANG];
    const soCau = so(c?.question_count), diemDat = so(c?.pass_mark), moTu = ngay(c?.opens_on);
    if (!c || !trang || !TEN.has(phan) || soCau === null || diemDat === null || (trang === 'cho' && !moTu)) continue;
    ra.push({ phan, ten: TEN.get(phan)!, trang, moTu, soCau, diemDat, lan1: docLan(c.first), lan2: docLan(c.second), luot: so(c.attempts) ?? 0 });
  }
  return ra.length ? ra : null;
}

/** 30/12, hoặc 02/01/2027 khi khác năm hiện tại. */
export function chuNgay(iso: string, nam = new Date().getFullYear()): string {
  const [y, m, d] = iso.split('-');
  return Number(y) === nam ? `${d}/${m}` : `${d}/${m}/${y}`;
}

/** Một dòng ngắn dưới tên cúp. */
export function chuTrang(c: Cup): string {
  if (c.trang === 'vang') return c.lan2 ? `Cúp vàng từ ${chuNgay(c.lan2.ngay)}` : 'Cúp vàng';
  if (c.trang === 'mo') return 'Có cúp, làm được lần hai';
  if (c.trang === 'cho') return `Có cúp, lần hai từ ${chuNgay(c.moTu!)}`;
  return 'Chưa có cúp';
}

/** Hình của cúp trên kệ. Chỉ đọc `trang`: máy chủ trả ngày lần một thiếu hay hỏng thì cúp vẫn còn đó. */
export const bacCup = (c: Pick<Cup, 'trang'>): 'chua' | 'cup' | 'vang' => (c.trang === 'cho' || c.trang === 'mo' ? 'cup' : c.trang);

/** Số cúp đã có, cả thường lẫn vàng. */
export const soCup = (cups: readonly Cup[]): number => cups.filter((c) => c.trang !== 'chua').length;

/** "3/8 cúp, 1 cúp vàng". */
export function demCup(cups: readonly Cup[]): string {
  const vang = cups.filter((c) => c.trang === 'vang').length;
  return `${soCup(cups)}/${cups.length} cúp${vang ? `, ${vang} cúp vàng` : ''}`;
}

/** Một câu cho lịch ở Góc học: lần hai đang chờ làm, không thì lần hẹn gần nhất. `null` khi không có hẹn nào. */
export function henCup(cups: readonly Cup[] | null): string | null {
  const mo = cups?.find((c) => c.trang === 'mo');
  if (mo) return `Hôm nay làm được lần hai của cúp ${mo.ten}.`;
  const cho = cups?.filter((c) => c.trang === 'cho').sort((a, b) => a.moTu!.localeCompare(b.moTu!))[0];
  return cho ? `Hẹn làm lần hai của cúp ${cho.ten}: từ ${chuNgay(cho.moTu!)}.` : null;
}

export type ViecCup = {
  cup: Cup;
  /** Chữ trên nút và đích. */
  nut: string;
  href: string;
  lyDo: string;
  /** Mã những lần làm sinh ra gợi ý này; rỗng khi gợi ý không dựa vào lần làm nào. */
  vi: string[];
};

/** Bài của phần này còn mã chưa chạy đúng, kèm mã các lần làm đó. */
export function baiVuong(bai: readonly BaiNut[], hoSo: HoSo): { bai: BaiNut; vi: string[] }[] {
  const lan = lanTheoBai(hoSo.bangChung);
  return bai.flatMap((b) => {
    const vuong = maConVuong(lan.get(khoaBai(b.khoa, b.code)) ?? []);
    return vuong.length ? [{ bai: b, vi: vuong.map(khoaBangChung) }] : [];
  });
}

/**
 * MỘT việc nên làm tiếp trên kệ cúp, kèm lý do. Lần hai đang mở đứng trước, vì để lâu là quên thêm; rồi tới phần đã học được nhiều
 * nhất. Phần đó còn bài viết mã chưa chạy đúng thì sửa bài trước: đề hỏi đúng những thứ bài ấy dạy. Phần đang chờ ngày mà còn mã
 * như vậy thì đứng ngay sau lần hai đang mở: tuần chờ là lúc sửa tốt nhất, mời sang phần khác lúc đó là bỏ phí nó.
 *
 * `null` khi không có việc nào làm được hôm nay (mọi cúp đã vàng, hoặc chỉ còn chờ ngày và không vướng gì), và khi người học tắt gợi ý.
 */
export function viecCup(cups: readonly Cup[], bai: Record<string, BaiNut[]>, hoSo: HoSo): ViecCup | null {
  if (hoSo.tatGoiY) return null;
  const chuSua = (c: Cup, sau: string): ViecCup | null => {
    const v = baiVuong(bai[c.phan] ?? [], hoSo)[0];
    return v ? { cup: c, nut: `Mở bài “${v.bai.ten}”`, href: v.bai.href, vi: v.vi,
      lyDo: `Bài này còn ${v.vi.length} bài viết mã chưa chạy đúng. ${sau}` } : null;
  };
  const suaXong = (c: Cup) => `Sửa xong rồi hãy làm đề của phần ${c.ten}.`;
  const mo = cups.filter((c) => c.trang === 'mo').sort((a, b) => (a.lan1?.ngay ?? '').localeCompare(b.lan1?.ngay ?? ''))[0];
  if (mo) {
    return chuSua(mo, suaXong(mo)) ?? { cup: mo, nut: `Làm lần hai: ${mo.ten}`, href: `#${mo.phan}`, vi: [],
      lyDo: mo.lan1 ? `Bạn đạt lần một ngày ${chuNgay(mo.lan1.ngay)}. Đã đủ ${SO_NGAY_NGHI} ngày: đạt thêm lần này thì cúp lên vàng.` : 'Đã tới ngày làm lần hai.' };
  }
  const cho = cups.filter((c) => c.trang === 'cho').sort((a, b) => a.moTu!.localeCompare(b.moTu!));
  for (const c of cho) {
    const sua = chuSua(c, `Nên sửa trong lúc chờ: lần hai của phần ${c.ten} mở từ ${chuNgay(c.moTu!)}.`);
    if (sua) return sua;
  }
  const xong = (c: Cup) => (bai[c.phan] ?? []).filter((b) => hoSo.bai[khoaBai(b.khoa, b.code)]?.xong).length;
  const chua = cups.filter((c) => c.trang === 'chua').map((c) => ({ c, xong: xong(c), tong: (bai[c.phan] ?? []).length }));
  const nhat = chua.filter((x) => x.tong > 0).sort((a, b) => b.xong / b.tong - a.xong / a.tong)[0];
  if (!nhat) return null;
  return chuSua(nhat.c, suaXong(nhat.c)) ?? { cup: nhat.c, nut: `Làm lần một: ${nhat.c.ten}`, href: `#${nhat.c.phan}`, vi: [],
    lyDo: nhat.xong === nhat.tong ? 'Bạn đã học hết phần này.' : nhat.xong > 0 ? `Bạn đã học ${nhat.xong}/${nhat.tong} bài của phần này.`
      : 'Phần đầu tiên của khoá. Chưa học cũng làm thử được, để biết mình đang ở đâu.' };
}
