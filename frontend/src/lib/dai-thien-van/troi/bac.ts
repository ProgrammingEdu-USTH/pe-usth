/**
 * Chọn bậc của bầu trời chung (thang đã chốt 08/12, theo D7: điện thoại và máy yếu KHÔNG có 3D sống).
 * `day` và `nhe` vẽ bằng WebGL; `anh` là lớp trời nhẹ (ảnh nung sẵn + CSS), không tạo ngữ cảnh vẽ nào.
 */
import { veDuoc3d } from '../may-ve-duoc.ts';

export type BacVe = 'day' | 'nhe';
export type Bac = BacVe | 'anh';
/** Lựa chọn của người học trong Cài đặt. */
export type LuaChon = 'tu' | 'day' | 'nhe' | 'tinh';

export const CAU_HINH = {
  // `sao` là sao NỀN; sao của khoá cộng thêm theo giáo trình. `lap` là độ lấp lánh.
  day: { dpr: 1.5, sao: 42000, magMax: 8.3, anh: 2048, lop: 2, lap: 1 },
  nhe: { dpr: 1, sao: 12000, magMax: 7.2, anh: 1024, lop: 1, lap: 0.6 },
} as const;

export type MoiTruong = { giamChuyenDong: boolean; tietKiem: boolean; rong: number; cao: number };

/**
 * Đọc môi trường THẬT của trình duyệt. Dùng `navigator`, `matchMedia`, `innerWidth` trực tiếp, nên CHỈ gọi được ở
 * client (trong effect hay sự kiện), không gọi lúc dựng ở máy chủ: ở đó các tên này không tồn tại và ném lỗi.
 */
export function docMoiTruong(): MoiTruong {
  const may = navigator as Navigator & { connection?: { saveData?: boolean } };
  return {
    giamChuyenDong: matchMedia('(prefers-reduced-motion: reduce)').matches,
    tietKiem: !!may.connection?.saveData,
    rong: innerWidth,
    cao: innerHeight,
  };
}

export function chonBac(chon: LuaChon, m: MoiTruong, veDuoc: () => boolean = veDuoc3d): Bac {
  // Thứ tự có nghĩa: mấy phép rẻ đứng trước `veDuoc`, vì nó tạo một ngữ cảnh WebGL để hỏi tên card.
  // Chọn tay "Đầy đủ" cũng không mở được 3D trên màn hẹp hay máy yếu: D7 là lời của chủ dự án, không phải mặc định.
  if (chon === 'tinh' || m.giamChuyenDong || m.tietKiem || m.rong < 1100 || m.cao < 560 || !veDuoc()) return 'anh';
  return chon === 'nhe' ? 'nhe' : 'day';
}
