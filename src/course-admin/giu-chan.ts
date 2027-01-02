import { HAU_TO_KHACH, kiemTenChiSo, O_TOI_THIEU } from './pheu-tien-do';

export type HangGhiDanhGC = { userId: number; email: string; ghiDanhLuc: Date };
export type HangHoanThanhGC = { userId: number; luc: Date };

export const MOC_NGAY = [1, 7, 30] as const;

const MS_NGAY = 86_400_000;
const LECH_VN_MS = 7 * 3_600_000;

export function ngayVN(d: Date): number {
  return Math.floor((d.getTime() + LECH_VN_MS) / MS_NGAY);
}

export const CHI_SO_KHAI_TRUOC_GC = [
  'số tài khoản khách đủ tuổi (đã qua trọn ngày thứ N) làm mẫu số',
  'tỉ lệ tài khoản khách hoàn thành bài mới ĐÚNG ngày thứ N sau ngày ghi danh',
  'tỉ lệ tài khoản khách còn hoàn thành bài mới từ ngày thứ N trở đi',
] as const;

export type OGiuChan = {
  moc: number;
  mauSo: number;
  chuaDuTuoi: number;
  che: boolean;
  dungNgay: number | null;
  tuNgay: number | null;
  phanTramDungNgay: number | null;
  phanTramTuNgay: number | null;
};

export type KetQuaGiuChan = {
  donVi: string;
  daGhiDanh: number;
  o: OGiuChan[];
  gioiHan: string[];
};

export const GIOI_HAN_GC = [
  'ĐƠN VỊ LÀ TÀI KHOẢN KHÁCH, KHÔNG PHẢI NGƯỜI. Refresh token của khách sống 30 ngày; hết hạn là cấp tài ' +
    'khoản MỚI, nên người quay lại sau 30 ngày đếm thành hai tài khoản và mọi tỉ lệ "còn lại" ở đây là ' +
    'GIỚI HẠN DƯỚI. ĐỪNG gọi nó là tỉ lệ bỏ học.',
  'TỬ SỐ LÀ HOÀN THÀNH BÀI MỚI, KHÔNG PHẢI MỞ BÀI. `lesson_progress` chỉ ghi ở `completeLesson`, và ' +
    '`completed_at` là LẦN ĐẦU hoàn thành một bài. Người quay lại đọc lại bài cũ hoặc đọc dở mà chưa bấm ' +
    '"Hoàn thành" KHÔNG xuất hiện. Con số này đo việc NỘP, không đo việc ĐỌC — nó thấp hơn thực tế.',
  'MẪU SỐ LÀ "ĐÃ GHI DANH", và ghi danh xảy ra TỰ ĐỘNG khi mở bài đầu tiên: nó đếm cả người mở một bài ' +
    'rồi đóng ngay, kể cả bot. Không có cách phân biệt bằng dữ liệu đang có.',
  'NGÀY TÍNH THEO UTC+7. Một lượt hoàn thành lúc 00:30 giờ Việt Nam thuộc ngày hôm sau, dù lúc 17:30 UTC.',
  `Mẫu số dưới ${O_TOI_THIEU} tài khoản thì che mọi con số của mốc đó: một tỉ lệ tính từ vài quan sát không ` +
    'phải một tỉ lệ.',
  'KHÔNG phân biệt nhóm (ai vào từ đâu, ai có hỗ trợ): đây là con số của cả khoá, không phải của một ' +
    'can thiệp. Muốn so trước/sau một thay đổi thì phải chạy hai lần cách nhau và nhớ rằng cohort khác nhau.',
];

export function dungGiuChan(
  ghiDanh: HangGhiDanhGC[],
  hoanThanh: HangHoanThanhGC[],
  bayGio: Date,
  chiKhach = true,
): KetQuaGiuChan {
  for (const ten of CHI_SO_KHAI_TRUOC_GC) {
    const loi = kiemTenChiSo(ten);
    if (loi) throw new Error(loi);
  }
  const hom = ngayVN(bayGio);

  const ngay0 = new Map<number, number>();
  for (const g of ghiDanh) {
    if (chiKhach && !g.email.endsWith(HAU_TO_KHACH)) continue;
    if (!ngay0.has(g.userId)) ngay0.set(g.userId, ngayVN(g.ghiDanhLuc));
  }

  const ngayHoatDong = new Map<number, Set<number>>();
  for (const h of hoanThanh) {
    if (!ngay0.has(h.userId)) continue;
    let s = ngayHoatDong.get(h.userId);
    if (!s) ngayHoatDong.set(h.userId, (s = new Set()));
    s.add(ngayVN(h.luc));
  }

  const o: OGiuChan[] = MOC_NGAY.map((moc) => {
    let mauSo = 0;
    let chuaDuTuoi = 0;
    let dungNgay = 0;
    let tuNgay = 0;
    for (const [userId, d0] of ngay0) {
      if (d0 + moc >= hom) {
        chuaDuTuoi += 1;
        continue;
      }
      mauSo += 1;
      const s = ngayHoatDong.get(userId);
      if (!s) continue;
      if (s.has(d0 + moc)) dungNgay += 1;
      for (const ng of s) {
        if (ng >= d0 + moc) {
          tuNgay += 1;
          break;
        }
      }
    }
    const che = mauSo < O_TOI_THIEU;
    return {
      moc,
      mauSo,
      chuaDuTuoi,
      che,
      dungNgay: che ? null : dungNgay,
      tuNgay: che ? null : tuNgay,
      phanTramDungNgay: che ? null : (dungNgay / mauSo) * 100,
      phanTramTuNgay: che ? null : (tuNgay / mauSo) * 100,
    };
  });

  return {
    donVi: chiKhach ? 'tài khoản khách' : 'tài khoản (gồm cả tài khoản thật)',
    daGhiDanh: ngay0.size,
    o,
    gioiHan: [...GIOI_HAN_GC],
  };
}
