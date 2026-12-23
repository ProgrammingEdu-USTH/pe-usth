/**
 * Những thứ ngoài bài học mà gợi ý chọn được: tập Quán Mây và mini project. Mỗi mục trỏ bằng mã bài, `khao-sat.test.mjs`
 * đối chiếu với `public/quan-may/concepts.js` và `du-an.ts`, nên đổi bên kia mà quên bên này là đỏ.
 *
 * Mỗi phần tự khai danh sách của mình rồi thêm vào `UNG_VIEN`; điều kiện và thứ tự do `xepHang` quyết, không đặt ở đây.
 */
import { DU_AN } from '../lo-trinh/du-an.ts';
import { xepHang, type TuyChonXepHang } from './goi-y.ts';
import type { GoiY, HoSo, SoThich, UngVien } from './kieu.ts';
import { baiRef } from './thang.ts';

export type Muc = UngVien & { duong: (soThich: SoThich | null) => string };

/** Tập có bài của khoá đứng sau. Tập chưa gắn bài nào (1, 4, 5, 6, 10) thì không có căn cứ để gợi ý theo hồ sơ. */
const TAP: readonly [id: string, ten: string, luyen: readonly string[]][] = [
  ['ep2', 'Giờ cao điểm, một người pha', ['CT03', 'CT04', 'CT06']],
  ['ep3', 'Két tiền bị hụt', ['S04', 'S07', 'S12']],
  ['ep7', 'Tìm một đơn giữa trăm nghìn đơn', ['I04']],
  ['ep8', 'Ly miễn phí qua ô ghi chú', ['A05', 'S18']],
  ['ep9', 'Chuông báo động lúc nửa đêm', ['ML15', 'ML16']],
];

const quanMay: Muc[] = TAP.map(([id, ten, luyen]) => ({
  loai: 'quan-may', id, ten: `Quán Mây: ${ten}`, can: [], luyen: luyen.map(baiRef),
  /* `?goi=` chỉ đổi câu chuyện cho lần mở này, không ghi đè gói người học đã tự chọn trong Quán Mây. */
  duong: (soThich) => `/quan-may${soThich ? `?goi=${soThich}` : ''}#${id}`,
}));

/** Chỉ project có trang làm và tự chấm. Bài chốt của khoá không tính là bài phải học trước. */
const duAn: Muc[] = DU_AN.filter((d) => d.lam).map((d) => {
  const bai = d.manh.filter((m) => !m.chot).flatMap((m) => (m.bai ?? []).map(([khoa, ma]) => ({ khoa, ma })));
  return { loai: 'du-an', id: d.id, ten: `Dự án nhỏ: ${d.ten}`, can: bai, luyen: bai, duong: () => `/du-an/${d.id}` };
});

export const UNG_VIEN: readonly Muc[] = [...quanMay, ...duAn];

/**
 * Vài mục nên thử thêm, mỗi loại tối đa một, và chỉ mục làm được ngay. Mục phải luyện ít nhất một bài nằm trên đường của
 * người học: gợi ý một thứ chẳng liên quan tới mục tiêu vừa chọn thì người học hết tin vào gợi ý.
 */
export function goiYThem(hoSo: HoSo, trenDuong: ReadonlySet<string>, tuyChon: TuyChonXepHang = {}, nhieuNhat = 2): (GoiY & { muc: Muc })[] {
  const ra: (GoiY & { muc: Muc })[] = [];
  for (const g of xepHang(hoSo, UNG_VIEN.filter((u) => u.luyen.some((b) => trenDuong.has(b.ma))), tuyChon)) {
    if (!g.thieu.length && ra.length < nhieuNhat && !ra.some((x) => x.loai === g.loai)) ra.push({ ...g, muc: UNG_VIEN.find((u) => u.loai === g.loai && u.id === g.id)! });
  }
  return ra;
}
