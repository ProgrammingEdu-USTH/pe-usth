/**
 * Playground nên gợi ý dự án nào, và vì sao. Xếp hạng dùng chung `xepHang()` của hồ sơ người học; tệp này chỉ khai ứng viên, đưa
 * dự án làm dở lên đầu, và viết câu cho người chưa học đủ bài.
 *
 * Không dùng thời gian ngồi máy: người học chưa đồng ý cho dùng nhật ký để gợi ý (#105), và ngồi lâu không phải là làm được.
 */
import { xepHang } from '../ho-so/goi-y.ts';
import type { Chu, Kho } from '../ho-so/kho.ts';
import type { BaiRef, HoSo, SoThich, UngVien } from '../ho-so/kieu.ts';
import { DU_AN_THEO_ID } from '../lo-trinh/du-an.ts';
import type { MucTieu } from '../lo-trinh/ghep.ts';
import { DU_AN_NHO } from './nho.ts';
import { buocCua, docTienDoNho } from './nho-tien-do.ts';
import { docTienDoLam } from './tien-do.ts';

type DuAnGoiY = { id: string; ten: string; sanPham: string; phut: number; soThich: SoThich | null; can: readonly string[]; luyen: readonly string[] };

/** Đứng cuối vì nó cần pandas; dự án nhỏ thì bước đầu ai cũng làm được. */
const BAO_CAO: DuAnGoiY = {
  id: 'bao-cao-doanh-thu', ten: 'Báo cáo doanh thu của quán', sanPham: 'Báo cáo từ 2623 dòng bán hàng thật: món nào bán chạy, giờ nào đông nhất',
  phut: 90, soThich: null, can: ['PD06', 'PD12', 'PD14', 'PD21'], luyen: ['PD14', 'PD21'],
};
export const DU_AN_GOI_Y: readonly DuAnGoiY[] = [
  ...DU_AN_NHO.map((d) => ({ id: d.id, ten: d.ten, sanPham: d.sanPham, phut: d.phut, soThich: d.soThich, can: d.can, luyen: d.ham.map((h) => h.bai) })),
  BAO_CAO,
];

export const TEN_BUOC = ['Tìm chỗ hỏng', 'Sửa lại', 'Viết thêm một hàm', 'Chạy thử'] as const;

/** Chữ nói dự án đang dở ở đâu; `null` là chưa bắt đầu, `'xong'` là đã làm hết. */
export type DangO = string | null;

export function dangODau(chu: Chu, kho: Kho | null): Record<string, DangO> {
  const ra: Record<string, DangO> = {};
  for (const d of DU_AN_NHO) {
    const t = docTienDoNho(d, chu, kho);
    const b = buocCua(t);
    ra[d.id] = b === 4 ? 'xong' : b === 1 ? null : `ở bước "${TEN_BUOC[b - 1]}"`;
  }
  const lam = DU_AN_THEO_ID[BAO_CAO.id]?.lam;
  const n = lam ? docTienDoLam(lam, kho).xong.length : 0;
  ra[BAO_CAO.id] = lam && n === lam.chang.length ? 'xong' : n ? `đã xong ${n} trên ${lam!.chang.length} chặng` : null;
  return ra;
}

const THICH: Record<SoThich, string> = { music: 'âm nhạc', game: 'trò chơi', football: 'bóng đá', cafe: 'quán cà phê' };

/**
 * Dự án nào dính tới mục tiêu nào, và dính ở chỗ nào. Bài Python của dự án nằm trong gần như mọi lộ trình nên không phân được
 * các mục tiêu; thứ phân được là VIỆC mà dự án bắt làm. Chỉ khai khi câu ở đây đúng với chính mã của dự án: mục tiêu không có
 * dòng nào (môn học trên trường) thì để sở thích quyết, đừng nghĩ ra một mối liên hệ.
 */
export const HOP_MUC_TIEU: Partial<Record<MucTieu, { goi: string; vi: Readonly<Record<string, string>> }>> = {
  'du-lieu': {
    goi: 'làm việc với dữ liệu',
    vi: {
      'bao-cao-doanh-thu': 'đọc một bảng thật rồi viết báo cáo',
      'diem-mua-giai': 'gộp nhiều dòng số thành một kết quả',
    },
  },
  database: { goi: 'học cơ sở dữ liệu', vi: { 'diem-mua-giai': 'cộng mọi dòng lại, việc mà SQL gọi là SUM' } },
  ai: { goi: 'học AI', vi: { 'doan-so-nong-lanh': 'đo xem đoán lệch bao nhiêu, thứ máy cũng cần khi học' } },
};

/** Chọn "thử nhiều mảng" thì theo mảng chọn đầu tiên, đúng thứ tự mà lộ trình của họ đang xếp. */
function mucTieuDuAn(hoSo: HoSo) {
  const k = hoSo.tatGoiY ? null : hoSo.khaoSat;
  const m = k?.career_target === 'nhieu-mang' ? k.areas?.[0] : k?.career_target;
  return m ? HOP_MUC_TIEU[m] : undefined;
}

const ref = (ma: string): BaiRef => ({ khoa: 'python_advanced', ma });

export type GoiYDuAn = Pick<DuAnGoiY, 'id' | 'ten' | 'sanPham' | 'phut'> & {
  lyDo: string;
  /** Lần làm mà lý do đang nói tới (`khoaBangChung`). */
  vi: string[];
  /** Mã bài nên học trước, bài đầu tiên còn thiếu. null là làm được cả dự án ngay. */
  hocTruoc: string | null;
  dangDo: boolean;
};

export function goiYDuAn(hoSo: HoSo, dangO: Record<string, DangO>, tenBai: (ma: string) => string): GoiYDuAn[] {
  const thich = hoSo.tatGoiY ? null : (hoSo.khaoSat?.interest ?? null);
  const hop = (d: DuAnGoiY) => thich !== null && d.soThich === thich;
  const muc = mucTieuDuAn(hoSo);
  const hopMuc = Object.keys(muc?.vi ?? {});
  /** Mục tiêu trước, sở thích sau: mục tiêu nói học để làm gì, sở thích chỉ đổi câu chuyện. */
  const bac = (d: DuAnGoiY) => (hopMuc.includes(d.id) ? hopMuc.indexOf(d.id) : hopMuc.length + Number(!hop(d)));
  const con = DU_AN_GOI_Y.filter((d) => dangO[d.id] !== 'xong');
  /* `xepHang` giữ thứ tự đưa vào khi hoà điểm, nên khảo sát chỉ quyết khi bằng chứng không phân được. */
  const theoKhaoSat = [...con].sort((a, b) => bac(a) - bac(b));
  const xep = xepHang(
    hoSo,
    theoKhaoSat.map((d): UngVien => ({ loai: 'du-an', id: d.id, ten: d.ten, can: d.can.map(ref), luyen: d.luyen.map(ref), phut: d.phut })),
    { tenBai: (b) => tenBai(b.ma) },
  );
  const theoId = new Map(xep.map((g) => [g.id, g]));
  /* Chưa đủ bài cho dự án nào thì đừng xếp theo số bài còn thiếu: bước đầu không cần bài nào, nên khảo sát quyết. Riêng báo cáo
     thì bước đầu đã cần pandas, nên thiếu bài là đứng cuối. */
  const thieu = theoKhaoSat.filter((d) => theoId.get(d.id)!.thieu.length);
  const thuTu = [...xep.filter((g) => !g.thieu.length), ...thieu.filter((d) => d.id !== BAO_CAO.id), ...thieu.filter((d) => d.id === BAO_CAO.id)].map((x) => x.id);
  const ds = thuTu.map((id): GoiYDuAn => {
    const d = con.find((x) => x.id === id)!;
    const g = theoId.get(id)!;
    const dangDo = Boolean(dangO[id]);
    const hocTruoc = g.thieu[0]?.ma ?? null;
    const nho = id !== BAO_CAO.id;
    const theo = hocTruoc && nho && !g.vi.length ? 'Bước đầu chỉ cần gõ số rồi xem kết quả, chưa cần biết viết mã.' : g.lyDo;
    const khaoSat = muc?.vi[id] ? `Hợp với mục tiêu ${muc.goi}: ${muc.vi[id]}. ` : hop(d) ? `Bạn thích ${THICH[thich!]}. ` : '';
    return {
      id, ten: d.ten, sanPham: d.sanPham, phut: d.phut, hocTruoc, dangDo,
      lyDo: dangDo ? `Bạn đang làm dở, ${dangO[id]}.` : khaoSat + theo,
      vi: dangDo ? [] : g.vi,
    };
  });
  return [...ds.filter((d) => d.dangDo), ...ds.filter((d) => !d.dangDo)];
}
