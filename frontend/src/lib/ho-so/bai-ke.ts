import { baiKeChung } from './buoc-tiep.ts';
import { docHoSo } from './doc.ts';
import { tenPhan, veDuong } from './duong-hoc.ts';
import { khoaBai, type BaiRef, type HoSo } from './kieu.ts';
import { tenBai, thongTinBai } from './ten-bai.ts';

export type BaiKe = {
  nhan: string;
  ten: string;
  phan: string;
  href: string;
  lyDo: string;
  vi: string[];
  ke: { ten: string; href: string } | null;
  xong: number;
  tong: number;
  chang: { xong: boolean; day: boolean }[];
};
export type GocHocHoSo = { tiep: BaiKe | null; daHoi: boolean };

export function baiKeCua(hoSo: HoSo): BaiKe | null {
  if (hoSo.tatGoiY) return null;
  const b = baiKeChung(hoSo, tenBai);
  const t = b.bai && thongTinBai(b.bai);
  if (!t || (!hoSo.khaoSat?.career_target && !b.vi.length)) return null;
  const { phan, tong } = veDuong(hoSo);
  const cua = (r: BaiRef | null) => { const x = r && thongTinBai(r); return x ? { ten: x.ten, href: x.href } : null; };
  const chang = phan.find((p) => p.bai.some((x) => x.ma === b.bai!.ma));
  const xong = phan.reduce((s, p) => s + p.bai.filter((x) => x.o === 'xong').length, 0);
  return {
    nhan: b.loai === 'on-lai' ? 'Ôn lại' : b.loai === 'quay-lai' ? 'Quay lại' : xong ? 'Học tiếp' : 'Bắt đầu học',
    ten: t.ten, href: t.href, phan: chang?.ten ?? tenPhan(b.bai!), lyDo: b.lyDo, vi: b.vi, ke: cua(b.ke), xong, tong,
    chang: chang?.bai.map((x) => ({ xong: x.o === 'xong' || Boolean(hoSo.bai[khoaBai(chang.khoa, x.ma)]?.xong), day: x.ma === b.bai!.ma })) ?? [],
  };
}

export function hoSoChoGocHoc(): GocHocHoSo {
  const hoSo = docHoSo();
  return { tiep: baiKeCua(hoSo), daHoi: hoSo.daHoi };
}
