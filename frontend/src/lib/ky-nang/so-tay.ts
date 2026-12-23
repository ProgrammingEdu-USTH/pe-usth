/**
 * CHỮ CỦA CUỐN SỔ (/so-tay, và trang trái của cuốn sổ ở Góc học). Luật nằm ở `ky-nang.ts`; ở đây chỉ đổi kết quả thành câu.
 *
 * Người học đọc màn này để yên tâm học tiếp, nên không câu nào chê, giục hay đếm phần còn thiếu.
 */
import type { BaiRef, BangChung, HoSo } from '../ho-so/kieu.ts';
import { khoaBangChung } from '../ho-so/kieu.ts';
import { BAY_NGAY, PYTHON_NEN, xemKyNang, type KyNang, type Muc, type TrangThaiKyNang } from './ky-nang.ts';

/** Tên và đường dẫn của từng mục có thể thành bằng chứng, trang dựng sẵn ở máy chủ. Khoá là `khoaBangChung`. */
export type TenMuc = Readonly<Record<string, { ten: string; href: string }>>;
export type DongSo = { chu: string; /** Điều sổ ghi nhận (chấm đặc) hay chỉ để biết thêm (chấm rỗng). */ dam: boolean; vi: string; href?: string };

const NGAY = BAY_NGAY / 7;
/** 0 là không biết lúc nào: bỏ hẳn ngày, đừng in 1/1/1970. */
export const chuNgay = (luc: number): string =>
  luc > 0 ? new Date(luc).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }) : '';

export const tuLamDuoc = (m: Muc): boolean => m === 'de-la' || m === 'nho-lau';

const lucDau = (b: BangChung) => b.lucDau ?? b.luc;
const theoMa = (hoSo: Pick<HoSo, 'bangChung'>) => new Map(hoSo.bangChung.map((b) => [khoaBangChung(b), b]));

export function chuMuc(t: TrangThaiKyNang, hoSo: Pick<HoSo, 'bangChung'>): string {
  if (t.muc === 'nho-lau') {
    const ma = theoMa(hoSo);
    const luc = t.deLa.map((x) => lucDau(ma.get(x)!)).filter((x) => x > 0);
    return `Còn nhớ sau ${Math.floor((Math.max(...luc) - Math.min(...luc)) / NGAY)} ngày`;
  }
  return { 'chua-toi': 'Chưa tới', 'dang-tap': 'Đang tập', 'de-la': 'Làm được đề lạ' }[t.muc];
}

const soBai = (b: BaiRef) => Number(b.ma.slice(2));

/** Vì sao sổ ghi như vậy: mỗi lần làm một dòng, chỉ đúng lần đó. */
export function dongSo(t: TrangThaiKyNang, hoSo: Pick<HoSo, 'bangChung'>, ten: TenMuc): DongSo[] {
  const ma = theoMa(hoSo);
  const goi = (x: string) => (ten[x] ? `“${ten[x].ten}”` : `ở bài ${soBai(ma.get(x)!.bai[0])}`);
  const luc = (x: string) => { const n = chuNgay(lucDau(ma.get(x)!)); return n && ` ngày ${n}`; };
  const dong = (vi: string, chu: string, dam: boolean): DongSo => ({ chu, dam, vi, ...(ten[vi] ? { href: ten[vi].href } : {}) });
  return [
    ...t.deLa.map((x) => dong(x, `Tự giải đề ${goi(x)}${luc(x)}${ma.get(x)!.ketQua === 'sai-lan-dau' ? ', sau vài lần sửa' : ''}.`, true)),
    ...t.docMa.map((x) => dong(x, `Tìm ra lỗi trong mã người khác viết, đề ${goi(x)}.`, true)),
    ...(t.trongBai.length ? [dong(t.trongBai[0], `Làm đúng bài tập viết mã trong bài học ${t.trongBai.map((x) => soBai(ma.get(x)!.bai[0])).join(', ')}.`, false)] : []),
    ...t.vuong.map((x) => dong(x, ma.get(x)!.nguon === 'bai-hoc' ? `Còn dở bài tập viết mã của bài ${soBai(ma.get(x)!.bai[0])}.` : `Còn dở đề ${goi(x)}.`, false)),
  ];
}

/** Câu cuối của mỗi việc: điều gì sẽ làm dòng này đổi. */
export function chuTiep(t: TrangThaiKyNang, luc: number): string {
  if (t.muc === 'nho-lau') return 'Việc này bạn làm được và còn nhớ. Không cần làm gì thêm.';
  if (t.muc === 'de-la') {
    if (t.henLai && t.henLai > luc) return `Từ ngày ${chuNgay(t.henLai)}, một đề khác sẽ cho biết bạn còn nhớ không.`;
    return 'Một đề khác sẽ cho biết bạn còn nhớ không.';
  }
  return t.muc === 'dang-tap' ? 'Một đề ngoài bài học sẽ cho biết bạn tự làm được chưa.' : 'Chưa có gì ở đây, và cũng không cần vội.';
}

/** Bản rút gọn cho cuốn sổ ở Góc học. */
export type TomTatSo = { viec: { ten: string; muc: Muc }[]; duoc: number };
export function tomTatSo(hoSo: Pick<HoSo, 'bai' | 'bangChung'>, viec: readonly KyNang[] = PYTHON_NEN): TomTatSo {
  const ds = viec.map((k) => ({ ten: k.ten, muc: xemKyNang(k, hoSo).muc }));
  return { viec: ds, duoc: ds.filter((x) => tuLamDuoc(x.muc)).length };
}
