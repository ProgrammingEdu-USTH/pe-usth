import type { GiaTriVao, VuViec } from './vu-viec.ts';

/** Danh sách dài hơn thế này không giúp tìm lỗi, chỉ làm phiếu và màn hình phình ra. */
export const TRAN_PHAN_TU = 20;

export type DocVao = { ok: true; giaTri: GiaTriVao } | { ok: false; loi: string };

const so = (tho: string) => {
  // Bàn phím điện thoại và Word hay tự đổi dấu trừ thành gạch ngang dài.
  const s = tho.replace(/[−–—]/g, '-').trim();
  return /^[+-]?\d{1,9}$/.test(s) ? Number(s) : null;
};

/** Đọc thứ người học gõ thành đầu vào của hàm. Bắt lỗi NGAY ở đây để họ không phải chờ Python rồi mới biết gõ sai. */
export function docDauVao(tho: string, thamSo: VuViec['thamSo']): DocVao {
  const chu = tho.normalize('NFC').trim();
  if (!chu) return { ok: false, loi: 'Bạn chưa nhập gì.' };
  const { kieu, tu = -1e9, den = 1e9 } = thamSo;
  const ngoai = (n: number) => n < tu || n > den;
  const loiNgoai = `Chỉ nhận số từ ${tu} đến ${den}, đúng với yêu cầu của quán.`;
  if (kieu === 'so') {
    const n = so(chu);
    if (n === null) return { ok: false, loi: 'Chỗ này cần đúng một số nguyên, ví dụ 25.' };
    return ngoai(n) ? { ok: false, loi: loiNgoai } : { ok: true, giaTri: n };
  }
  const phan = chu.replace(/^\[|\]$/g, '').split(kieu === 'ds_so' ? /[,;\s]+/ : /[,;]/)
    .map((p) => p.trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim()).filter(Boolean);
  if (!phan.length) return { ok: false, loi: 'Danh sách phải có ít nhất một phần tử.' };
  if (phan.length > TRAN_PHAN_TU) return { ok: false, loi: `Tối đa ${TRAN_PHAN_TU} phần tử là đủ.` };
  if (kieu === 'ds_chu') return { ok: true, giaTri: phan.map((p) => p.toLocaleLowerCase('vi').slice(0, 30)) };
  const cac = phan.map(so);
  if (cac.some((n) => n === null)) return { ok: false, loi: 'Chỉ gõ số nguyên, cách nhau bằng dấu phẩy, ví dụ 12, 7, 30.' };
  const ds = cac as number[];
  return ds.some(ngoai) ? { ok: false, loi: loiNgoai } : { ok: true, giaTri: ds };
}

/** Viết đầu vào đúng kiểu Python để hiện lại lời gọi hàm. */
export const nhuPython = (v: GiaTriVao): string =>
  typeof v === 'number' ? String(v) : `[${v.map((x) => (typeof x === 'number' ? x : JSON.stringify(x))).join(', ')}]`;

/** Chuỗi đặt sẵn trong ô nhập, để người học sửa thay vì gõ từ đầu. */
export const nhuGo = (v: GiaTriVao): string => (typeof v === 'number' ? String(v) : v.join(', '));
