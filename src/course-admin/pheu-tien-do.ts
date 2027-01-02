export type HangGhiDanh = {
  userId: number;
  email: string;
};

export type HangHoanThanh = {
  userId: number;
  sortOrder: number;
};

export type OPheu = {
  sortOrder: number;
  soTaiKhoan: number | null;
  phanTram: number | null;
  cheVìÍt: boolean;
};

export type KetQuaPheu = {
  donVi: 'tài khoản khách';
  daGhiDanh: number;
  ghiDanhKhongHoanThanh: number | null;
  o: OPheu[];
  gioiHan: string[];
};

export const O_TOI_THIEU = 5;

export const HAU_TO_KHACH = '@guest.local';

export const CHI_SO_KHAI_TRUOC = [
  'số tài khoản khách đã ghi danh',
  'số tài khoản khách hoàn thành ít nhất một bài',
  'số tài khoản khách hoàn thành bài thứ N',
  'tỉ lệ tài khoản khách còn lại ở bài thứ N so với số đã ghi danh',
] as const;

const CAM = ['người dùng', 'nguoi dung', 'user', 'học viên', 'hoc vien'];

export function kiemTenChiSo(ten: string): string | null {
  const t = ten.toLowerCase();
  for (const c of CAM) {
    if (t.includes(c)) {
      return (
        `tên chỉ số "${ten}" chứa "${c}" — đơn vị thật là TÀI KHOẢN, không phải ` +
        'người. Khách 30 ngày nên một người quay lại đếm thành hai tài khoản.'
      );
    }
  }
  if (!t.includes('tài khoản')) {
    return `tên chỉ số "${ten}" không nói ra đơn vị — phải có chữ "tài khoản".`;
  }
  return null;
}

export function dungPheu(
  ghiDanh: HangGhiDanh[],
  hoanThanh: HangHoanThanh[],
  tongBai: number,
  chiKhach = true,
): KetQuaPheu {
  for (const ten of CHI_SO_KHAI_TRUOC) {
    const loi = kiemTenChiSo(ten);
    if (loi) throw new Error(`CHI_SO_KHAI_TRUOC không hợp lệ: ${loi}`);
  }

  const tapKhach = new Set(
    ghiDanh
      .filter((g) => !chiKhach || g.email.endsWith(HAU_TO_KHACH))
      .map((g) => g.userId),
  );
  const daGhiDanh = tapKhach.size;

  const theoBai = new Map<number, Set<number>>();
  const coItNhatMot = new Set<number>();
  for (const h of hoanThanh) {
    if (!tapKhach.has(h.userId)) continue;
    coItNhatMot.add(h.userId);
    let s = theoBai.get(h.sortOrder);
    if (!s) {
      s = new Set();
      theoBai.set(h.sortOrder, s);
    }
    s.add(h.userId);
  }

  const o: OPheu[] = [];
  for (let i = 1; i <= tongBai; i += 1) {
    const n = theoBai.get(i)?.size ?? 0;
    const chePhepDo = n > 0 && n < O_TOI_THIEU;
    o.push({
      sortOrder: i,
      soTaiKhoan: chePhepDo ? null : n,
      phanTram:
        chePhepDo || daGhiDanh === 0
          ? null
          : Math.round((1000 * n) / daGhiDanh) / 10,
      cheVìÍt: chePhepDo,
    });
  }

  const roiNgay = daGhiDanh - coItNhatMot.size;

  return {
    donVi: 'tài khoản khách',
    daGhiDanh,
    ghiDanhKhongHoanThanh:
      roiNgay > 0 && roiNgay < O_TOI_THIEU ? null : roiNgay,
    o,
    gioiHan: GIOI_HAN,
  };
}

export const GIOI_HAN = [
  'ĐƠN VỊ LÀ TÀI KHOẢN KHÁCH, KHÔNG PHẢI NGƯỜI. Refresh token của khách sống ' +
    '30 ngày; hết hạn là cấp tài khoản MỚI. Người quay lại sau 30 ngày đếm ' +
    'thành hai tài khoản, nên mọi tỉ lệ "còn lại" ở đây là GIỚI HẠN DƯỚI. ' +
    'ĐỪNG gọi nó là tỉ lệ bỏ học.',
  'MẪU SỐ LÀ "ĐÃ GHI DANH", và ghi danh xảy ra TỰ ĐỘNG khi mở bài đầu tiên. ' +
    'Nên nó đếm cả người mở một bài rồi đóng ngay — kể cả bot. Không có cách ' +
    'nào phân biệt bằng dữ liệu đang có.',
  'TỬ SỐ LÀ HOÀN THÀNH, KHÔNG PHẢI MỞ. `lesson_progress` chỉ được ghi ở ' +
    '`completeLesson`, nên người đọc hết bài 7 mà không bấm "Hoàn thành" không ' +
    'xuất hiện ở ô 7. Phễu này đo việc NỘP, không đo việc ĐỌC.',
  `Ô dưới ${O_TOI_THIEU} tài khoản in "·" thay cho số: một tỉ lệ tính từ vài ` +
    'quan sát không phải một tỉ lệ.',
  'KHÔNG có dấu thời gian trong bảng — một tài khoản ghi danh hôm qua chưa kịp ' +
    'học hết 179 bài, nên các ô cuối LUÔN thấp vì lý do cơ học. So hai lần chạy ' +
    'cách nhau vài tuần thì phải nhớ điều đó.',
];
