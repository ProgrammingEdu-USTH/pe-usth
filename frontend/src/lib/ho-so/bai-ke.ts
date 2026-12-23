/**
 * Bài nên mở tiếp, viết sẵn chữ cho ô "Học tiếp" của Góc học. Nạp bằng `import()`: kéo theo cả bảng tên bài.
 *
 * Trả `tiep: null` thì Góc học giữ luật cũ của nó, bài chưa xong nhỏ nhất của khoá Python. Đó là khi chưa có mục tiêu và cũng
 * không có chỗ nào đang vướng, tức hồ sơ chưa biết gì hơn thứ tự khoá học.
 */
import { buocTiep } from './buoc-tiep.ts';
import { docHoSo } from './doc.ts';
import { veDuong } from './duong-hoc.ts';
import type { BaiRef, HoSo } from './kieu.ts';
import { tenBai, thongTinBai } from './ten-bai.ts';

export type BaiKe = {
  nhan: string;
  ten: string;
  phan: string;
  href: string;
  lyDo: string;
  /** Bài học tiếp cho người không muốn quay lại hay ôn. */
  ke: { ten: string; href: string } | null;
  /** Số bài đã học trên đường tới mục tiêu. */
  xong: number;
  tong: number;
};
export type GocHocHoSo = { tiep: BaiKe | null; daHoi: boolean };

export function baiKeCua(hoSo: HoSo): BaiKe | null {
  if (hoSo.tatGoiY) return null;
  const b = buocTiep(hoSo, tenBai);
  const lui = b.loai === 'on-lai' || b.loai === 'quay-lai';
  const t = b.bai && thongTinBai(b.bai);
  if (!t || (!hoSo.khaoSat?.career_target && !lui)) return null;
  const { phan, tong } = veDuong(hoSo);
  const cua = (r: BaiRef | null) => { const x = r && thongTinBai(r); return x ? { ten: x.ten, href: x.href } : null; };
  const xong = phan.reduce((s, p) => s + p.bai.filter((x) => x.o === 'xong').length, 0);
  return {
    nhan: b.loai === 'on-lai' ? 'Ôn lại' : b.loai === 'quay-lai' ? 'Quay lại' : xong ? 'Học tiếp' : 'Bắt đầu học',
    ten: t.ten, href: t.href, phan: phan.find((p) => p.batDau)?.ten ?? 'Bài nền', lyDo: b.lyDo, ke: cua(b.ke), xong, tong,
  };
}

export function hoSoChoGocHoc(): GocHocHoSo {
  const hoSo = docHoSo();
  return { tiep: baiKeCua(hoSo), daHoi: hoSo.daHoi };
}
