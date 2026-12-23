/**
 * Bài nên mở tiếp, viết sẵn chữ cho ô "Học tiếp" của Góc học. Nạp bằng `import()`: kéo theo cả bảng tên bài.
 *
 * Trả `tiep: null` thì Góc học giữ cách viết cũ của nó cho bài chưa xong nhỏ nhất của khoá Python. Đó là khi chưa có mục tiêu
 * và cũng chưa có lần làm nào để dựa vào. `baiKeChung()` trả đúng bài đó, nên màn khác gọi nó thì vẫn khớp với Góc học.
 */
import { baiKeChung } from './buoc-tiep.ts';
import { docHoSo } from './doc.ts';
import { tenPhan, veDuong } from './duong-hoc.ts';
import type { BaiRef, HoSo } from './kieu.ts';
import { tenBai, thongTinBai } from './ten-bai.ts';

export type BaiKe = {
  nhan: string;
  ten: string;
  phan: string;
  href: string;
  lyDo: string;
  /** Mã những lần làm mà `lyDo` nói tới. Màn hình ghi ra `data-vi`, để máy kiểm được lời nhắc dựa vào đúng lần nào. */
  vi: string[];
  /** Bài học tiếp cho người không muốn quay lại hay ôn. */
  ke: { ten: string; href: string } | null;
  /** Số bài đã học trên đường tới mục tiêu. */
  xong: number;
  tong: number;
};
export type GocHocHoSo = { tiep: BaiKe | null; daHoi: boolean };

export function baiKeCua(hoSo: HoSo): BaiKe | null {
  if (hoSo.tatGoiY) return null;
  const b = baiKeChung(hoSo, tenBai);
  const t = b.bai && thongTinBai(b.bai);
  if (!t || (!hoSo.khaoSat?.career_target && !b.vi.length)) return null;
  const { phan, tong } = veDuong(hoSo);
  const cua = (r: BaiRef | null) => { const x = r && thongTinBai(r); return x ? { ten: x.ten, href: x.href } : null; };
  const xong = phan.reduce((s, p) => s + p.bai.filter((x) => x.o === 'xong').length, 0);
  return {
    nhan: b.loai === 'on-lai' ? 'Ôn lại' : b.loai === 'quay-lai' ? 'Quay lại' : xong ? 'Học tiếp' : 'Bắt đầu học',
    ten: t.ten, href: t.href, phan: phan.find((p) => p.bai.some((x) => x.ma === b.bai!.ma))?.ten ?? tenPhan(b.bai!), lyDo: b.lyDo, vi: b.vi, ke: cua(b.ke), xong, tong,
  };
}

export function hoSoChoGocHoc(): GocHocHoSo {
  const hoSo = docHoSo();
  return { tiep: baiKeCua(hoSo), daHoi: hoSo.daHoi };
}
