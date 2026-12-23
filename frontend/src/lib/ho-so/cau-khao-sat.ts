/**
 * SÁU CÂU KHẢO SÁT của /khao-sat: chữ hiện trên màn, và câu nào đứng sau câu nào. Mã trả lời trùng `POST /api/survey`.
 *
 * Mỗi câu nói rõ nó đổi điều gì. Câu nào không đổi được gì thì không được đứng ở đây.
 */
import { BAI_MOC, type Mang, type MucTieu, type ViecDaLam } from '../lo-trinh/ghep.ts';
import { TEN_MUC_TIEU } from './buoc-tiep.ts';
import type { KhaoSat, NamHoc, SoThich, ThoiGian } from './kieu.ts';
import { cauKe, duongHoc, thangTrenDuong, type TraLoi } from './thang.ts';

export const KHAO_SAT_TRONG: KhaoSat = { career_target: null, areas: [], skill_detail: [], time: null, interest: null, year: null };

export type LuaChon<T extends string = string> = { ma: T; ten: string; mo?: string };
export type BuocHoi = 'muc-tieu' | 'mang' | 'da-lam' | 'thoi-gian' | 'so-thich' | 'nam-hoc';
export type Buoc = BuocHoi | 'hoi' | 'ket-qua';

const mucTieu: LuaChon<MucTieu>[] = [
  { ma: 'du-lieu', ten: TEN_MUC_TIEU['du-lieu'], mo: 'Đọc bảng số, tính toán, vẽ biểu đồ, viết báo cáo' },
  { ma: 'ai', ten: TEN_MUC_TIEU.ai, mo: 'Từ Python và NumPy tới hồi quy, phân loại, mạng nơ-ron' },
  { ma: 'database', ten: TEN_MUC_TIEU.database, mo: 'Viết SQL, thiết kế bảng, tìm nhanh trong nhiều dữ liệu' },
  { ma: 'nhieu-mang', ten: 'Thử nhiều mảng rồi mới chọn', mo: 'Mỗi mảng một phần ngắn: dữ liệu, SQL, AI' },
  { ma: 'mon-hoc', ten: TEN_MUC_TIEU['mon-hoc'], mo: 'Chưa có lộ trình riêng cho từng môn, nên bạn sẽ đi đường chung' },
];
const mang: LuaChon<Mang>[] = [
  { ma: 'du-lieu', ten: 'Dữ liệu', mo: 'Bảng số và biểu đồ' },
  { ma: 'database', ten: 'SQL', mo: 'Hỏi một cơ sở dữ liệu và nhận câu trả lời' },
  { ma: 'ai', ten: 'AI', mo: 'Cách máy học từ ví dụ' },
];
const daLam: Record<ViecDaLam, string> = {
  'ham-vong-lap': 'Viết hàm và vòng lặp bằng Python',
  numpy: 'Tính trên mảng số bằng NumPy',
  pandas: 'Lọc và gộp nhóm một bảng bằng pandas',
  'sql-group-by': 'Viết câu SQL có GROUP BY',
};
const thoiGian: LuaChon<ThoiGian>[] = [
  { ma: 'duoi-2h', ten: 'Dưới 2 giờ' }, { ma: '2-4h', ten: '2 tới 4 giờ' }, { ma: '4-6h', ten: '4 tới 6 giờ' }, { ma: 'tren-6h', ten: 'Trên 6 giờ' },
];
const soThich: LuaChon<SoThich>[] = [
  { ma: 'music', ten: 'Âm nhạc' }, { ma: 'game', ten: 'Trò chơi' }, { ma: 'football', ten: 'Bóng đá' }, { ma: 'cafe', ten: 'Quán cà phê' },
];
const namHoc: LuaChon<NamHoc>[] = [
  { ma: '1', ten: 'Năm nhất' }, { ma: '2', ten: 'Năm hai' }, { ma: '3', ten: 'Năm ba' }, { ma: '4', ten: 'Năm tư trở lên' },
];

export type Cau = {
  hoi: string;
  /** Câu trả lời này đổi điều gì. */
  vi: string;
  /** Tên ngắn trong bảng "PE biết gì về bạn". */
  ten: string;
  /** mot: chọn là sang câu sau. nhieu: chọn nhiều rồi bấm Tiếp. xep: thứ tự bấm có nghĩa. */
  kieu: 'mot' | 'nhieu' | 'xep';
  truong: keyof KhaoSat;
};

export const CAU: Record<BuocHoi, Cau> = {
  'muc-tieu': { hoi: 'Bạn muốn học để làm gì?', ten: 'Mục tiêu', vi: 'Câu này quyết định bạn học những bài nào. Đổi lại lúc nào cũng được.', kieu: 'mot', truong: 'career_target' },
  mang: { hoi: 'Bạn tò mò mảng nào trước?', ten: 'Mảng tò mò', vi: 'Bấm theo thứ tự bạn thích. Mảng bấm trước sẽ được học trước.', kieu: 'xep', truong: 'areas' },
  'da-lam': { hoi: 'Việc nào bạn đã tự làm được?', ten: 'Việc đã làm được', vi: 'Không bài nào bị bỏ vì câu này. PE sẽ hỏi lại vài câu ngắn để tìm chỗ bắt đầu.', kieu: 'nhieu', truong: 'skill_detail' },
  'thoi-gian': { hoi: 'Mỗi tuần bạn học được bao lâu?', ten: 'Thời gian mỗi tuần', vi: 'Dùng để chọn số bài vừa sức cho một tuần.', kieu: 'mot', truong: 'time' },
  'so-thich': { hoi: 'Bạn thích chuyện nào nhất?', ten: 'Sở thích', vi: 'Chỉ đổi câu chuyện trong Quán Mây. Bài học giữ nguyên.', kieu: 'mot', truong: 'interest' },
  'nam-hoc': { hoi: 'Bạn đang học năm mấy?', ten: 'Năm học', vi: 'Quán Mây dùng để ước tính còn bao lâu tới kỳ thực tập.', kieu: 'mot', truong: 'year' },
};

const maDuong = (ks: KhaoSat) => duongHoc(ks).bai.map((b) => b.ma);

/** Các lựa chọn của một câu. "Đã làm được" chỉ hỏi việc có mặt trên đường tới mục tiêu: học SQL thì không hỏi pandas. */
export function luaChon(b: BuocHoi, ks: KhaoSat): LuaChon[] {
  if (b === 'da-lam') return thangTrenDuong(maDuong(ks)).flatMap((t) => (t.khai ? [{ ma: t.khai, ten: daLam[t.khai] }] : []));
  return { 'muc-tieu': mucTieu, mang, 'thoi-gian': thoiGian, 'so-thich': soThich, 'nam-hoc': namHoc }[b];
}

/**
 * "Mảng nào" chỉ có nghĩa khi người học chọn thử nhiều mảng. "Bao lâu mỗi tuần" chỉ có nghĩa khi bài trên đường có thời lượng:
 * khoá Database chưa có, nên câu trả lời sẽ không đổi được gì.
 */
export const cacCau = (ks: KhaoSat): BuocHoi[] => (Object.keys(CAU) as BuocHoi[]).filter((b) =>
  b === 'mang' ? ks.career_target === 'nhieu-mang' : b !== 'thoi-gian' || duongHoc(ks).bai.some((x) => x.phut !== null));

/** Lời khai có gì để hỏi lại không. */
export const conCauHoi = (ks: KhaoSat, tra: readonly TraLoi[], hoiTiep = false): boolean =>
  cauKe({ khai: ks.skill_detail, duong: maDuong(ks), tra, hoiTiep }) !== null;

/** Màn đứng sau một câu. `sua`: đang sửa một câu từ màn kết quả, nên xong là quay về đó chứ không đi hết khảo sát lần nữa. */
export function buocSau(b: BuocHoi, ks: KhaoSat, tra: readonly TraLoi[], sua: boolean): Buoc {
  const cac = cacCau(ks);
  const ke = cac[cac.indexOf(b) + 1];
  if (!sua) return ke ?? (conCauHoi(ks, tra) ? 'hoi' : 'ket-qua');
  if (b === 'muc-tieu' && ks.career_target === 'nhieu-mang') return 'mang';
  return b === 'da-lam' && conCauHoi(ks, tra) ? 'hoi' : 'ket-qua';
}

/** Chữ của câu trả lời, null khi chưa trả lời. */
export function chuTraLoi(b: BuocHoi, ks: KhaoSat): string | null {
  const v = ks[CAU[b].truong];
  const ma = Array.isArray(v) ? v : v ? [v] : [];
  if (!ma.length) return null;
  const ten = (m: string) => (Object.hasOwn(BAI_MOC, m) ? daLam[m as ViecDaLam] : luaChon(b, ks).find((c) => c.ma === m)?.ten ?? m);
  return ma.map(ten).join(', ');
}

/**
 * Màn đang mở nằm trên địa chỉ, để nút Quay lại của trình duyệt đi đúng từng câu và tải lại trang vẫn ở câu đó. `sua-`: mở từ
 * màn kết quả. Với phần hỏi nhanh thì `sua-hoi` là người học muốn hỏi thêm, nên hỏi cả phần chưa khai.
 */
export type Cho = { buoc: Buoc; sua: boolean };
export const chuCho = ({ buoc, sua }: Cho): string => `#${sua ? 'sua-' : ''}${buoc}`;

/** null là địa chỉ không nói gì, hoặc nói một câu mà người học này không có. */
export function docCho(hash: string, ks: KhaoSat): Cho | null {
  const [, sua, buoc] = /^#(sua-)?([a-z-]+)$/.exec(hash) ?? [];
  const cac: Buoc[] = [...cacCau(ks), 'hoi', 'ket-qua'];
  return cac.includes(buoc as Buoc) ? { buoc: buoc as Buoc, sua: Boolean(sua) } : null;
}
