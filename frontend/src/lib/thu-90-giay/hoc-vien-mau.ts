/**
 * HỌC VIÊN MẪU của màn "Thử 90 giây" (/thu-90-giay).
 *
 * Màn đó cho người lạ thấy một điều: một lần làm sai đổi việc mà các phần khác của web mời làm tiếp. Nên ở đây KHÔNG có câu gợi ý
 * nào viết sẵn: ba ô bên phải đều do đúng hàm mà Góc học, Đấu trường và Kệ cúp đang gọi tính ra, từ một hồ sơ dựng trong bộ nhớ.
 * Sửa một trong ba phần đó thì màn này đổi theo, và `thu-90-giay.test.mjs` đỏ khi ba ô thôi không đổi nữa.
 *
 * Không đọc và không ghi gì ở `localStorage`: máy ở gian trưng bày có thể đang mang tiến độ của người khác.
 */
import type { BaiNut } from '../lo-trinh/tong.ts';
import { cupTrong, viecCup } from '../cup.ts';
import { baiKeCua } from '../ho-so/bai-ke.ts';
import { dungBanChup, type BanChup } from '../ho-so/chup.ts';
import { ghepHoSo } from '../ho-so/doc.ts';

/** Mười lăm bài đầu: vừa học xong `for` và `while`, đủ bài để làm đề `MA_DE`. */
export const SO_BAI = 15;
export const MA_DE = 'PY14-di-tre';
/** Bản sai có sẵn của đề (`moc-thua`): chọn nó vì ai không biết lập trình cũng hiểu chỗ sai, "đúng 15 phút thì đã trễ chưa". */
export const MA_SAI = 'tre = 0\nfor phut in den:\n    if phut >= 15:\n        tre += 1';
export const CHO_SAI = { cu: 'phut >= 15', moi: 'phut > 15' };

/** Một dòng của sổ Đấu trường, đúng khuôn `ghi()` trong nhat-ky.js. */
export type DongSo = { k: 'tu-lam' | 'sai-lan-dau' | 'chua-duoc'; luc: number; lan: number; xong?: 1 };

/** Lần chạy vừa xong đổi dòng trong sổ thế nào. Cùng luật với `ghi()`; bản đó ghi thẳng vào máy nên không gọi được ở đây. */
export function ghiThu(cu: DongSo | null, dat: boolean, luc: number): DongSo {
  const lan = (cu?.lan ?? 0) + 1;
  if (!dat) return { k: 'chua-duoc', luc, lan, ...(cu?.xong ? { xong: 1 } : {}) };
  return { k: cu && cu.k !== 'tu-lam' ? 'sai-lan-dau' : 'tu-lam', luc, lan, xong: 1 };
}

type DaHoc = Record<string, unknown>;
/** Hai hàm của Đấu trường, nạp lúc chạy từ `public/goc-hoc/may-tinh/arena/chon-de.js`. */
export type ChonDe = {
  daHoc(x: { chup: BanChup }): DaHoc;
  xepDe(loai: 'viet', x: DaHoc): { de: { ten: string }; lyDo: string }[];
};

export type OGoiY = { noi: 'goc-hoc' | 'dau-truong' | 'cup'; ten: string; viec: string; lyDo: string };

/** Ba phần của web đang mời học viên mẫu làm gì. `dong`: kết quả của em ở đề `MA_DE`, `null` là chưa làm. */
export function baGoiY(dong: DongSo | null, { daHoc, xepDe }: ChonDe, baiCuaPhan: Record<string, BaiNut[]>, luc: number): OGoiY[] {
  const muc = dong ? { [`viet/${MA_DE}`]: dong } : {};
  const hoSo = ghepHoSo({
    chu: null,
    kho: { length: 0, key: () => null, setItem() {}, removeItem() {}, getItem: (k) => (k === 'pe-dau-truong-v1' && dong ? JSON.stringify({ v: 1, muc }) : null) },
    mayChu: {
      chu: null, xongPython: Array.from({ length: SO_BAI }, (_, i) => i + 1), phanVung: [],
      khaoSat: { career_target: 'du-lieu', areas: [], skill_detail: [], time: null, interest: null, year: null }, daHoi: true, lucKhaoSat: 1, coKhaoSat: true,
    },
  });
  const goc = baiKeCua(hoSo);
  const [de] = xepDe('viet', { ...daHoc({ chup: dungBanChup(hoSo, [], luc) }), so: muc });
  const cup = viecCup(cupTrong(), baiCuaPhan, hoSo);
  return [
    { noi: 'goc-hoc', ten: 'Góc học', viec: goc ? `${goc.nhan}: ${goc.ten}` : '', lyDo: goc?.lyDo ?? '' },
    { noi: 'dau-truong', ten: 'Đấu trường', viec: `Đề “${de.de.ten}”`, lyDo: de.lyDo },
    { noi: 'cup', ten: 'Kệ cúp', viec: cup?.nut ?? '', lyDo: cup?.lyDo ?? '' },
  ];
}

export const soDoi = (a: readonly OGoiY[], b: readonly OGoiY[]): number => a.filter((x, i) => x.viec !== b[i].viec).length;
