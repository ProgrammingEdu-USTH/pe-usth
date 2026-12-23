/**
 * HAI TRỤC: "đã đi qua" (tiến độ khoá học) và "làm được" (kỹ năng). Hàm thuần, chỉ đọc hồ sơ chung.
 *
 * Vì sao tách: hôm nay đúng 8/10 câu trắc nghiệm là cả phần được đánh dấu "đã vững", và mã chạy sai sau đó không đổi được dấu
 * ấy. Đi qua bài và viết được mã là hai chuyện, nên ở đây không có con số nào gộp hai thứ.
 *
 *  · Đã đi qua: bài đã học xong trên số bài của phần. Chỉ tăng. Không nói gì về việc hiểu.
 *  · Làm được: theo KỸ NĂNG, chỉ tính mã đã chạy. Mỗi mức mang tên đúng việc đã xảy ra, không dùng chữ "vững" hay "thành thạo":
 *      chua-toi   chưa học bài nào, chưa thử lần nào
 *      dang-tap   đã học hoặc đã thử, chưa tự giải được đề lạ nào
 *      de-la      tự giải được ít nhất một đề KHÔNG có trong bài học, chấm bằng đầu vào ngẫu nhiên
 *      nho-lau    giải được thêm một đề lạ khác, sau lần đầu ít nhất 7 ngày
 *
 * Bài tập trong bài học không đủ để lên `de-la`: nó chỉ có 3 tới 5 ca cố định, mã chép đúng các ca đó cũng qua (đo 8/8).
 * Sai vài lần rồi làm được vẫn là làm được. Mức không tụt theo thời gian và không tụt khi sai; chỗ đang vướng đứng riêng.
 * Cách viết không bao giờ vào mức: vòng `for`, `sum()` hay `while` đều như nhau khi cho cùng kết quả.
 */
import { khoaBai, khoaBangChung, maConVuong, type BaiRef, type BangChung, type HoSo } from '../ho-so/kieu.ts';

export type KyNang = { id: string; ten: string; bai: readonly BaiRef[] };
export const MUC = ['chua-toi', 'dang-tap', 'de-la', 'nho-lau'] as const;
export type Muc = (typeof MUC)[number];

/** `lucDau`: lần đầu làm được. Chưa nguồn nào ghi; thiếu thì dùng `luc`, và làm lại đề cũ có thể làm mất khoảng cách 7 ngày. */
export type LanLam = BangChung & { lucDau?: number };

export type TrangThaiKyNang = {
  id: string;
  muc: Muc;
  /** Bài đã đi qua và tổng số bài. Đứng cạnh `muc`, không tham gia tính `muc`. */
  xong: number;
  tong: number;
  /** Mã (`khoaBangChung`) của những lần làm sinh ra mức này, để màn hình chỉ lại được. */
  trongBai: string[];
  deLa: string[];
  /** Đã tìm ra lỗi trong mã người khác viết. Dấu thêm, không phải điều kiện của mức nào. */
  docMa: string[];
  vuong: string[];
  /** Chỉ có ở mức `de-la`: từ lúc này, một đề lạ khác sẽ đưa lên `nho-lau`. 0 là không biết lần đầu làm lúc nào. */
  henLai: number | null;
};

export const BAY_NGAY = 7 * 24 * 3600 * 1000;

const lamDuoc = (b: BangChung) => b.ketQua === 'tu-lam' || b.ketQua === 'sai-lan-dau';
const laDeLa = (b: BangChung) => b.kieu === 'chay-ma' && !b.muc.startsWith('bat/') && (b.nguon === 'dau-truong' || b.nguon === 'playground' || b.nguon === 'quan-may');
const laDocMa = (b: BangChung) => (b.nguon === 'dau-truong' && b.muc.startsWith('bat/')) || (b.nguon === 'quan-may' && b.muc.startsWith('soat/'));
const lanDau = (b: LanLam) => b.lucDau ?? b.luc;

export function xemKyNang(k: KyNang, hoSo: Pick<HoSo, 'bai' | 'bangChung'>): TrangThaiKyNang {
  const cua = new Set(k.bai.map((b) => khoaBai(b.khoa, b.ma)));
  const ds = (hoSo.bangChung as readonly LanLam[]).filter((b) => b.bai.some((r) => cua.has(khoaBai(r.khoa, r.ma))));
  const xong = k.bai.filter((b) => hoSo.bai[khoaBai(b.khoa, b.ma)]?.xong).length;
  const deLa = ds.filter((b) => laDeLa(b) && lamDuoc(b)).sort((a, b) => lanDau(a) - lanDau(b));
  const coGio = deLa.filter((b) => lanDau(b) > 0);
  const cach = coGio.length > 1 ? lanDau(coGio[coGio.length - 1]) - lanDau(coGio[0]) : 0;
  const muc: Muc = cach >= BAY_NGAY ? 'nho-lau' : deLa.length ? 'de-la' : ds.length || xong ? 'dang-tap' : 'chua-toi';
  const vuong = k.bai.flatMap((b) => maConVuong(ds.filter((x) => x.bai.some((r) => r.khoa === b.khoa && r.ma === b.ma))));
  return {
    id: k.id, muc, xong, tong: k.bai.length,
    trongBai: ds.filter((b) => b.nguon === 'bai-hoc' && b.kieu === 'chay-ma' && lamDuoc(b)).map(khoaBangChung),
    deLa: deLa.map(khoaBangChung),
    docMa: ds.filter((b) => laDocMa(b) && lamDuoc(b)).map(khoaBangChung),
    vuong: [...new Set(vuong.map(khoaBangChung))],
    henLai: muc === 'de-la' ? (coGio.length ? lanDau(coGio[0]) + BAY_NGAY : 0) : null,
  };
}

/** Phần mà chưa có máy chấm đề lạ thì chỉ được nói "đã đi qua", không được nói "làm được". */
export const coMayCham = (k: KyNang, deLaCoSan: readonly { bai: readonly BaiRef[] }[]): boolean =>
  deLaCoSan.some((d) => d.bai.some((r) => k.bai.some((b) => b.khoa === r.khoa && b.ma === r.ma)));

const py = (...so: number[]): BaiRef[] => so.map((n) => ({ khoa: 'python_advanced', ma: `PY${String(n).padStart(2, '0')}` }));
/** [ĐỀ XUẤT] Tám việc của phần Python nền tảng. PY02, PY03 (cài đặt, notebook) không có việc viết mã nên không thuộc kỹ năng nào. */
export const PYTHON_NEN: readonly KyNang[] = [
  { id: 'tinh', ten: 'Tính toán và đổi kiểu dữ liệu', bai: py(1, 4, 5) },
  { id: 'chuoi', ten: 'Cắt, dọn và ghép chuỗi', bai: py(6, 7, 8) },
  { id: 're-nhanh', ten: 'Cho máy tự chọn theo điều kiện', bai: py(9) },
  { id: 'day', ten: 'Cất và lấy dữ liệu trong list, tuple', bai: py(10, 11) },
  { id: 'tra', ten: 'Tra cứu và lọc trùng bằng dictionary, set', bai: py(12, 13) },
  { id: 'duyet', ten: 'Đi qua từng dòng rồi gom kết quả', bai: py(14, 15) },
  { id: 'ham', ten: 'Chia chương trình thành hàm', bai: py(16, 17) },
  { id: 'hong', ten: 'Xử lý dữ liệu nhập sai', bai: py(18) },
];
