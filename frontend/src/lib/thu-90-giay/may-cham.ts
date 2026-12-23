/**
 * Bộ chấm của Đấu trường, nạp thẳng từ `public/` lúc trang chạy. Không chép lại và không đóng gói: màn 90 giây phải chấm bằng
 * đúng thứ người học gặp ở Đấu trường, và worker của nó tìm tệp theo địa chỉ của chính `grader.js`.
 */
import type { ChonDe } from './hoc-vien-mau.ts';

type GiaTri = { json?: string; hien?: string; loi?: string };
type Ca = { vao: unknown[]; cua: GiaTri; can: GiaTri };
export type KetQuaCham =
  | { loai: 'khong-chay'; loi: { loi?: string; message?: string; dong?: number } }
  | { loai: 'dat'; daThu: number }
  | { loai: 'sai'; daThu: number; dung: number; tong: number; ca: Ca; vi: { giang: string } | null };
export type De = { ma: string; ten: string; de: string; vao: { ten: string }[]; ra: string; loi: { ma: string; code?: string }[] };
type Soi = (ma: string[], khuon: unknown, ds: unknown[]) => Promise<unknown>;

export type MayCham = {
  chonDe: ChonDe;
  de: De;
  cham(code: string): Promise<KetQuaCham>;
  dienLoi(loi: { loi?: string; message?: string; dong?: number }): { goc: string | null; cau: string | null };
  hienPy(v: unknown): string;
  bo(): void;
};

const GOC = '/goc-hoc/may-tinh/arena/';
const nap = <T>(tep: string) => import(/* turbopackIgnore: true */ /* webpackIgnore: true */ `${GOC}${tep}`) as Promise<T>;

/** Trả về khi Python ĐÃ chạy được, nên từ lúc đó ngắt mạng cũng không sao. Tải hỏng thì ném lỗi. */
export async function napMayCham(maDe: string): Promise<MayCham> {
  const [g, c, s, chonDe, kho] = await Promise.all([
    nap<{ warmUp(): Promise<boolean>; soi: Soi; boSoi(): void }>('grader.js'),
    nap<{ chamBai(de: De, code: string, soi: Soi): Promise<KetQuaCham>; dienLoi(l: object, de: De): { goc: string | null; cau: string | null } }>('cham.js'),
    nap<{ hienPy(v: unknown): string }>('soi.js'),
    nap<ChonDe>('chon-de.js'),
    nap<{ DE: De[] }>('de-theo-bai.js'),
  ]);
  const de = kho.DE.find((d) => d.ma === maDe);
  if (!de || !(await g.warmUp())) throw new Error('Không tải được Python');
  return {
    chonDe, de, cham: (code) => c.chamBai(de, code, g.soi), dienLoi: (l) => c.dienLoi(l, de), hienPy: (v) => s.hienPy(v), bo: () => g.boSoi(),
  };
}
