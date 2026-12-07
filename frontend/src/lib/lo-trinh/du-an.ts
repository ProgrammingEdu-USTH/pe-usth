/**
 * KIỂU "PROJECT Ở GIỮA" của /lo-trinh: chọn một sản phẩm muốn làm, xung quanh là các mảnh kiến thức cần để làm ra nó.
 * Bấm một mảnh để học đúng các bài của mảnh đó. Mảnh nào chưa có bài trên Programming EDU thì vẽ nét đứt và nói thật,
 * kèm đường tới tài liệu tự học ở bản đồ nghề Backend (`nghe` là id của một mục trong backend.ts).
 *
 * Bài trỏ bằng MÃ BÀI (giáo trình xếp lại thì liên kết vẫn đúng); `du-an.test` đỏ nếu mã không còn.
 * Hình học (xếp mảnh quanh tâm) nằm ở `xepVong`, thuần tính toán để kiểm ô nào đè ô nào.
 */
import type { BaiNut, GiaoTrinhTong, KhoaTong } from './tong.ts';

export type Manh = {
  id: string;
  ten: string;
  /** Từ khoá ngắn nói mảnh này dạy gì. */
  tu: string;
  bai?: ReadonlyArray<readonly [KhoaTong, string]>;
  /** Mảnh chốt: bài dự án của khoá. */
  chot?: true;
  /** Nút trên bản đồ toàn khoá chứa mảnh này. */
  nut?: string;
  /** Chưa có bài: mục của bản đồ nghề Backend để tự học. */
  nghe?: string;
  thucHanh?: ReadonlyArray<{ ten: string; href: string }>;
};

/**
 * Mini project tự chấm gắn với một project của bản đồ (trang `/du-an/<id>`). Đủ để bản đồ hiện tiến độ mà KHÔNG phải
 * nạp cả đề và ca thử; `du-an-lam.test.mjs` canh cho số liệu này khớp `lib/du-an/*`.
 */
export type LamDuAn = { id: string; phienBan: number; chang: ReadonlyArray<{ id: string }> };

export type DuAn = { id: string; ten: string; sanPham: string; moTa: string; manh: readonly Manh[]; lam?: LamDuAn };

const py = (...ma: string[]) => ma.map((m) => ['python_advanced', m] as const);
const db = (...ma: string[]) => ma.map((m) => ['database', m] as const);
const ml = (...ma: string[]) => ma.map((m) => ['machine_learning', m] as const);

export const DU_AN: readonly DuAn[] = [
  {
    id: 'bao-cao-doanh-thu', ten: 'Báo cáo doanh thu của quán', sanPham: 'Python · pandas · biểu đồ',
    lam: { id: 'bao-cao-doanh-thu', phienBan: 1, chang: [{ id: 'doc-bang' }, { id: 'theo-mon' }, { id: 'gio-cao-diem' }, { id: 'theo-thang' }, { id: 'ti-le-the' }, { id: 'bao-cao' }] },
    moTa: 'Nhận bảng bán hàng, làm sạch, tổng hợp theo món và theo giờ, vẽ biểu đồ và chốt thành một trang báo cáo có thể đối chiếu.',
    manh: [
      { id: 'lam-sach', ten: 'Đọc và làm sạch bảng', tu: 'CSV, ô thiếu, dòng trùng', bai: py('PD12', 'PD08', 'PD09', 'PD10'), nut: 'py-pandas' },
      { id: 'gom-nhom', ten: 'Gom nhóm và tổng hợp', tu: 'groupby', bai: py('PD14'), nut: 'py-pandas' },
      { id: 'ghep-bang', ten: 'Ghép nhiều bảng', tu: 'merge', bai: py('PD16', 'PD17'), nut: 'py-pandas' },
      { id: 'thoi-gian', ten: 'Ngày giờ và theo thời gian', tu: 'datetime, theo ngày', bai: py('PD21', 'PD22'), nut: 'py-pandas' },
      { id: 'quy-trinh', ten: 'Quy trình có kiểm tra', tu: 'đối chiếu, tái lập', bai: py('PD30', 'PD32'), nut: 'py-pandas' },
      { id: 've-bieu-do', ten: 'Vẽ biểu đồ', tu: 'Matplotlib, pandas plotting', bai: py('VZ03', 'VZ04', 'VZ15'), nut: 'py-truc-quan' },
      { id: 'chot-bao-cao', ten: 'Chốt: báo cáo thật', tu: 'dự án cuối khoá', bai: py('VZ26', 'TH07'), chot: true, nut: 'py-thuc-hanh' },
    ],
  },
  {
    id: 'co-so-du-lieu-dat-mon', ten: 'Cơ sở dữ liệu đặt món', sanPham: 'SQL · thiết kế · giao dịch',
    moTa: 'Thiết kế các bảng cho một quán đặt món, viết truy vấn báo cáo, ghi dữ liệu an toàn, đo hiệu năng và chống SQL injection.',
    manh: [
      { id: 'mo-hinh', ten: 'Mô hình quan hệ và khoá', tu: 'schema, khoá', bai: db('C02'), nut: 'db-quan-he' },
      { id: 'truy-van', ten: 'Truy vấn nền', tu: 'SELECT, WHERE, NULL', bai: db('S04', 'S05', 'S06'), nut: 'db-sql', thucHanh: [{ ten: 'Quán Mây tập 3: két hụt tiền', href: '/quan-may#ep3' }] },
      { id: 'bao-cao', ten: 'Gom nhóm và nối bảng', tu: 'GROUP BY, JOIN', bai: db('S07', 'S08', 'S09'), nut: 'db-sql', thucHanh: [{ ten: 'Phòng thực hành SQL AD01', href: '/lab-sql/ad01.html' }] },
      { id: 'thiet-ke', ten: 'Thiết kế ERD, chuẩn hoá', tu: 'ERD, 3NF', bai: db('D01', 'D02', 'D03', 'D05'), nut: 'db-thiet-ke' },
      { id: 'ghi', ten: 'Ghi dữ liệu và giao dịch', tu: 'INSERT, ACID', bai: db('S12', 'T01', 'T03'), nut: 'db-giao-dich' },
      { id: 'chi-muc', ten: 'Chỉ mục và hiệu năng', tu: 'B+ tree, EXPLAIN', bai: db('I04', 'Q04'), nut: 'db-luu-tru' },
      { id: 'an-toan', ten: 'An toàn và quyền', tu: 'SQL injection, quyền', bai: db('A05', 'S13'), nut: 'db-ung-dung', thucHanh: [{ ten: 'Quán Mây tập 8: hộp góp ý', href: '/quan-may#ep8' }] },
      { id: 'chot-csdl', ten: 'Chốt: dự án CSDL', tu: 'schema + báo cáo', bai: db('Z01', 'Z02'), chot: true, nut: 'db-du-an' },
    ],
  },
  {
    id: 'du-doan-doanh-thu', ten: 'Dự đoán doanh thu', sanPham: 'Hồi quy · đánh giá mô hình',
    moTa: 'Đi từ bảng số trong NumPy tới một mô hình hồi quy dự đoán doanh thu, đo sai số và tránh quá khớp.',
    manh: [
      { id: 'numpy', ten: 'NumPy cho bảng số', tu: 'array, cắt lát, CSV', bai: py('NP01', 'NP09', 'NP21'), nut: 'py-numpy' },
      { id: 'du-lieu', ten: 'Dữ liệu và chuẩn hoá', tu: 'thống kê, chuẩn hoá', bai: ml('ML01', 'ML02', 'ML03'), nut: 'ml-co-so' },
      { id: 'hoi-quy', ten: 'Hồi quy tuyến tính', tu: 'mất mát, Gradient Descent', bai: ml('ML04', 'ML05'), nut: 'ml-hoi-quy', thucHanh: [{ ten: 'Từ phương trình đến hồi quy', href: '/static/courses/machine_learning/interactive/phuong-trinh-den-hoi-quy.html' }] },
      { id: 'da-bien', ten: 'Nhiều đặc trưng', tu: 'đa biến, đa thức', bai: ml('ML07', 'ML08'), nut: 'ml-hoi-quy' },
      { id: 'danh-gia', ten: 'Đo sai số', tu: 'train/test, MAE, RMSE', bai: ml('ML13', 'ML14'), nut: 'ml-danh-gia' },
      { id: 'qua-khop', ten: 'Quá khớp và phạt L2', tu: 'underfitting, L2', bai: ml('ML17', 'ML18'), nut: 'ml-danh-gia' },
      { id: 'chot-ml', ten: 'Chốt: pipeline định giá', tu: 'từ dữ liệu tới đánh giá', bai: ml('ML28'), chot: true, nut: 'ml-cay' },
    ],
  },
  {
    id: 'he-thong-dat-mon', ten: 'Hệ thống đặt món trọn vẹn', sanPham: 'Backend · API · web',
    moTa: 'Một hệ thống đặt món có máy chủ, dữ liệu, đăng nhập và giao diện. Phần máy chủ và dữ liệu đã có bài; API, web và vận hành còn là tài liệu tự học.',
    manh: [
      { id: 'oop', ten: 'Python phía máy chủ', tu: 'class, gói chương trình', bai: py('SY05', 'SY12'), nut: 'py-ung-dung' },
      { id: 'luu', ten: 'Lưu và khôi phục dữ liệu', tu: 'JSON, pickle, tệp', bai: py('SY21', 'SY25', 'SY28'), nut: 'py-ung-dung' },
      { id: 'sql', ten: 'Dữ liệu và SQL', tu: 'SELECT, JOIN, GROUP BY', bai: db('S04', 'S07', 'S08'), nut: 'db-sql' },
      { id: 'dat-don', ten: 'Giao dịch đặt đơn', tu: 'ACID, cô lập', bai: db('T01', 'T03'), nut: 'db-giao-dich' },
      { id: 'chong-tan-cong', ten: 'Chống SQL injection', tu: 'truy vấn tham số', bai: db('A05'), nut: 'db-ung-dung' },
      { id: 'quay', ten: 'Màn hình nhận đơn tại quầy', tu: 'Tkinter', bai: py('GU12'), nut: 'py-tkinter' },
      { id: 'api', ten: 'API nhận đơn', tu: 'REST, JSON', nghe: 'rest' },
      { id: 'dang-nhap', ten: 'Đăng nhập', tu: 'phiên, JWT', nghe: 'phien' },
      { id: 'web', ten: 'Web: màn đặt món', tu: 'trình duyệt, HTML', nghe: 'trinh-duyet' },
      { id: 've-van-hanh', ten: 'Đưa lên chạy thật', tu: 'Docker, CI/CD', nghe: 'chay-that' },
    ],
  },
];

export const DU_AN_THEO_ID: Record<string, DuAn> = Object.fromEntries(DU_AN.map((d) => [d.id, d]));

/** Bài của một mảnh theo đúng mã; mã không còn trong giáo trình thì ném lỗi lúc dựng trang. */
export function baiCuaManh(m: Manh, gt: GiaoTrinhTong): BaiNut[] {
  return (m.bai ?? []).map(([khoa, ma]) => {
    const b = gt[khoa].module.flat().find((x) => x.code === ma);
    if (!b) throw new Error(`project: mảnh "${m.id}" trỏ bài ${ma} không có trong ${khoa}`);
    return { khoa, no: b.no, code: b.code, ten: b.ten, href: `/lesson/${khoa}?lesson=${b.no - 1}` };
  });
}

// ───────────────────────── hình học ─────────────────────────

export const KHUNG = { rong: 1180, cao: 900 };
export const TAM = { cx: 590, cy: 470, w: 330, h: 250 };
export const MANH = { w: 200, h: 78 };

export type ViTriManh = { id: string; x: number; y: number; w: number; h: number; tuX: number; tuY: number; denX: number; denY: number };

/** Xếp các mảnh trên một vòng elip quanh tâm, bắt đầu từ đỉnh, đi theo chiều kim đồng hồ. */
export function xepVong(manh: readonly Manh[]): ViTriManh[] {
  const n = manh.length;
  return manh.map((m, i) => {
    const goc = -Math.PI / 2 + (2 * Math.PI * i) / n;
    const px = TAM.cx + 410 * Math.cos(goc), py_ = TAM.cy + 320 * Math.sin(goc);
    const r = (v: number) => Math.round(v * 10) / 10;
    return {
      id: m.id, x: r(px - MANH.w / 2), y: r(py_ - MANH.h / 2), w: MANH.w, h: MANH.h,
      tuX: r(TAM.cx + (TAM.w / 2) * Math.cos(goc) * 0.95), tuY: r(TAM.cy + (TAM.h / 2) * Math.sin(goc) * 0.95), denX: r(px), denY: r(py_),
    };
  });
}
