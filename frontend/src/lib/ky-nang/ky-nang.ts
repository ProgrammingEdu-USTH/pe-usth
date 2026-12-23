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
/* Đề đã tự làm được một lần thì vẫn tính, kể cả khi lần làm lại gần nhất bỏ dở. */
const daTungLam = (b: BangChung) => lamDuoc(b) || !!b.lucDau;
const lanDau = (b: BangChung) => b.lucDau ?? b.luc;

export function xemKyNang(k: KyNang, hoSo: Pick<HoSo, 'bai' | 'bangChung'>): TrangThaiKyNang {
  const cua = new Set(k.bai.map((b) => khoaBai(b.khoa, b.ma)));
  const ds = hoSo.bangChung.filter((b) => b.bai.some((r) => cua.has(khoaBai(r.khoa, r.ma))));
  const xong = k.bai.filter((b) => hoSo.bai[khoaBai(b.khoa, b.ma)]?.xong).length;
  const deLa = ds.filter((b) => laDeLa(b) && daTungLam(b)).sort((a, b) => lanDau(a) - lanDau(b));
  const coGio = deLa.filter((b) => lanDau(b) > 0);
  const cach = coGio.length > 1 ? lanDau(coGio[coGio.length - 1]) - lanDau(coGio[0]) : 0;
  const muc: Muc = cach >= BAY_NGAY ? 'nho-lau' : deLa.length ? 'de-la' : ds.length || xong ? 'dang-tap' : 'chua-toi';
  const vuong = k.bai.flatMap((b) => maConVuong(ds.filter((x) => x.bai.some((r) => r.khoa === b.khoa && r.ma === b.ma))));
  return {
    id: k.id, muc, xong, tong: k.bai.length,
    trongBai: ds.filter((b) => b.nguon === 'bai-hoc' && b.kieu === 'chay-ma' && lamDuoc(b)).map(khoaBangChung),
    deLa: deLa.map(khoaBangChung),
    docMa: ds.filter((b) => laDocMa(b) && daTungLam(b)).map(khoaBangChung),
    vuong: [...new Set(vuong.map(khoaBangChung))],
    henLai: muc === 'de-la' ? (coGio.length ? lanDau(coGio[0]) + BAY_NGAY : 0) : null,
  };
}

/** Đề ngoài bài học. `can` là mọi bài đề đó cần tới. */
export type DeLa = { ma: string; bai: string; can: readonly string[]; ten: string };
export type ViecThu = { loai: 'lam-tiep' | 'thu'; de: DeLa } | { loai: 'cho-bai'; ma: string } | null;

/**
 * Đề nên mời thử cho một việc: đề còn dở trước, rồi đề chưa làm được đầu tiên mà mọi bài nó cần đã học. Chưa đủ bài thì nói
 * còn chờ bài nào, đừng mời đề mà người học không có cách nào làm. null: đã làm hết đề của việc này.
 */
export function chonDe(k: KyNang, t: TrangThaiKyNang, hoSo: Pick<HoSo, 'bai'>, de: readonly DeLa[]): ViecThu {
  const id = (d: DeLa) => `dau-truong:viet/${d.ma}`;
  const con = de.filter((d) => k.bai.some((b) => b.ma === d.bai) && !t.deLa.includes(id(d)));
  const thieu = (d: DeLa) => d.can.filter((ma) => !hoSo.bai[khoaBai('python_advanced', ma)]?.xong);
  const dangDo = con.find((d) => t.vuong.includes(id(d)));
  if (dangDo) return { loai: 'lam-tiep', de: dangDo };
  const duoc = con.find((d) => !thieu(d).length);
  if (duoc) return { loai: 'thu', de: duoc };
  const gan = con.map(thieu).sort((a, b) => a.length - b.length)[0];
  return gan ? { loai: 'cho-bai', ma: gan.at(-1)! } : null;
}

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
