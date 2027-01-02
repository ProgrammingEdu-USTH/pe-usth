import { DU_AN } from '../lo-trinh/du-an.ts';
import { xepHang, type TuyChonXepHang } from './goi-y.ts';
import type { GoiY, HoSo, SoThich, UngVien } from './kieu.ts';
import { baiRef } from './thang.ts';

export type Muc = UngVien & { duong: (soThich: SoThich | null) => string };

const TAP: readonly [id: string, ten: string, luyen: readonly string[]][] = [
  ['ep2', 'Giờ cao điểm, một người pha', ['CT03', 'CT04', 'CT06']],
  ['ep3', 'Két tiền bị hụt', ['S04', 'S07', 'S12']],
  ['ep7', 'Tìm một đơn giữa trăm nghìn đơn', ['I04']],
  ['ep8', 'Ly miễn phí qua ô ghi chú', ['A05', 'S18']],
  ['ep9', 'Chuông báo động lúc nửa đêm', ['ML15', 'ML16']],
];

const quanMay: Muc[] = TAP.map(([id, ten, luyen]) => ({
  loai: 'quan-may', id, ten: `Quán Mây: ${ten}`, can: [], luyen: luyen.map(baiRef),
  duong: (soThich) => `/quan-may${soThich ? `?goi=${soThich}` : ''}#${id}`,
}));

const duAn: Muc[] = DU_AN.filter((d) => d.lam).map((d) => {
  const bai = d.manh.filter((m) => !m.chot).flatMap((m) => (m.bai ?? []).map(([khoa, ma]) => ({ khoa, ma })));
  return { loai: 'du-an', id: d.id, ten: `Dự án nhỏ: ${d.ten}`, can: bai, luyen: bai, duong: () => `/du-an/${d.id}` };
});

export const UNG_VIEN: readonly Muc[] = [...quanMay, ...duAn];

export function goiYThem(hoSo: HoSo, trenDuong: ReadonlySet<string>, tuyChon: TuyChonXepHang = {}, nhieuNhat = 2): (GoiY & { muc: Muc })[] {
  const ra: (GoiY & { muc: Muc })[] = [];
  for (const g of xepHang(hoSo, UNG_VIEN.filter((u) => u.luyen.some((b) => trenDuong.has(b.ma))), tuyChon)) {
    if (!g.thieu.length && ra.length < nhieuNhat && !ra.some((x) => x.loai === g.loai)) ra.push({ ...g, muc: UNG_VIEN.find((u) => u.loai === g.loai && u.id === g.id)! });
  }
  return ra;
}
