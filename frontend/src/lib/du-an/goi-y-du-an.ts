import { xepHang } from '../ho-so/goi-y.ts';
import type { Chu, Kho } from '../ho-so/kho.ts';
import type { BaiRef, HoSo, SoThich, UngVien } from '../ho-so/kieu.ts';
import { DU_AN_THEO_ID } from '../lo-trinh/du-an.ts';
import type { MucTieu } from '../lo-trinh/ghep.ts';
import { DU_AN_NAM_BUOC, TEN_BUOC_5 } from './nam-buoc.ts';
import { dangO5, docTienDo5 } from './nam-buoc-tien-do.ts';
import { DU_AN_NHO } from './nho.ts';
import { buocCua, docTienDoNho } from './nho-tien-do.ts';
import { docTienDoLam } from './tien-do.ts';

type DuAnGoiY = { id: string; ten: string; sanPham: string; phut: number; soThich: SoThich | null; can: readonly string[]; luyen: readonly string[] };

const BAO_CAO: DuAnGoiY = {
  id: 'bao-cao-doanh-thu', ten: 'Báo cáo doanh thu của quán', sanPham: 'Báo cáo từ 2623 dòng bán hàng thật: món nào bán chạy, giờ nào đông nhất',
  phut: 90, soThich: null, can: ['PD06', 'PD12', 'PD14', 'PD21'], luyen: ['PD14', 'PD21'],
};
export const DU_AN_GOI_Y: readonly DuAnGoiY[] = [
  ...DU_AN_NHO.map((d) => ({ id: d.id, ten: d.ten, sanPham: d.sanPham, phut: d.phut, soThich: d.soThich, can: d.can, luyen: d.ham.map((h) => h.bai) })),
  { ...DU_AN_NAM_BUOC, soThich: null },
  BAO_CAO,
];

export const TEN_BUOC = ['Tìm chỗ hỏng', 'Sửa lại', 'Viết thêm một hàm', 'Chạy thử'] as const;

export type DangO = string | null;

export function dangODau(chu: Chu, kho: Kho | null): Record<string, DangO> {
  const ra: Record<string, DangO> = {};
  for (const d of DU_AN_NHO) {
    const t = docTienDoNho(d, chu, kho);
    const b = buocCua(t);
    ra[d.id] = b === 4 ? 'xong' : b === 1 ? null : `ở bước "${TEN_BUOC[b - 1]}"`;
  }
  ra[DU_AN_NAM_BUOC.id] = dangO5(docTienDo5(chu, kho), TEN_BUOC_5);
  const lam = DU_AN_THEO_ID[BAO_CAO.id]?.lam;
  const n = lam ? docTienDoLam(lam, kho).xong.length : 0;
  ra[BAO_CAO.id] = lam && n === lam.chang.length ? 'xong' : n ? `đã xong ${n} trên ${lam!.chang.length} chặng` : null;
  return ra;
}

const THICH: Record<SoThich, string> = { music: 'âm nhạc', game: 'trò chơi', football: 'bóng đá', cafe: 'quán cà phê' };

export const HOP_MUC_TIEU: Partial<Record<MucTieu, { goi: string; vi: Readonly<Record<string, string>> }>> = {
  'du-lieu': {
    goi: 'làm việc với dữ liệu',
    vi: {
      'bao-cao-doanh-thu': 'đọc một bảng thật rồi viết báo cáo',
      'diem-mua-giai': 'gộp nhiều dòng số thành một kết quả',
    },
  },
  database: { goi: 'học cơ sở dữ liệu', vi: { 'diem-mua-giai': 'cộng mọi dòng lại, việc mà SQL gọi là SUM' } },
  ai: { goi: 'học AI', vi: { 'doan-so-nong-lanh': 'đo xem đoán lệch bao nhiêu, thứ máy cũng cần khi học', 'mo-them-mot-gio': 'giao việc cho AI rồi tự tìm chỗ AI làm sai' } },
};

function mucTieuDuAn(hoSo: HoSo) {
  const k = hoSo.tatGoiY ? null : hoSo.khaoSat;
  const m = k?.career_target === 'nhieu-mang' ? k.areas?.[0] : k?.career_target;
  return m ? HOP_MUC_TIEU[m] : undefined;
}

const CAN_DU_BAI: readonly string[] = [DU_AN_NAM_BUOC.id, BAO_CAO.id];
const ref = (ma: string): BaiRef => ({ khoa: 'python_advanced', ma });

export type GoiYDuAn = Pick<DuAnGoiY, 'id' | 'ten' | 'sanPham' | 'phut'> & {
  lyDo: string;
  vi: string[];
  hocTruoc: string | null;
  dangDo: boolean;
};

export function goiYDuAn(hoSo: HoSo, dangO: Record<string, DangO>, tenBai: (ma: string) => string): GoiYDuAn[] {
  const thich = hoSo.tatGoiY ? null : (hoSo.khaoSat?.interest ?? null);
  const hop = (d: DuAnGoiY) => thich !== null && d.soThich === thich;
  const muc = mucTieuDuAn(hoSo);
  const hopMuc = Object.keys(muc?.vi ?? {});
  const bac = (d: DuAnGoiY) => (hopMuc.includes(d.id) ? hopMuc.indexOf(d.id) : hopMuc.length + Number(!hop(d)));
  const con = DU_AN_GOI_Y.filter((d) => dangO[d.id] !== 'xong');
  const theoKhaoSat = [...con].sort((a, b) => bac(a) - bac(b));
  const xep = xepHang(
    hoSo,
    theoKhaoSat.map((d): UngVien => ({ loai: 'du-an', id: d.id, ten: d.ten, can: d.can.map(ref), luyen: d.luyen.map(ref), phut: d.phut })),
    { tenBai: (b) => tenBai(b.ma) },
  );
  const theoId = new Map(xep.map((g) => [g.id, g]));
  const thieu = theoKhaoSat.filter((d) => theoId.get(d.id)!.thieu.length);
  const thuTu = [...xep.filter((g) => !g.thieu.length), ...thieu.filter((d) => !CAN_DU_BAI.includes(d.id)), ...DU_AN_GOI_Y.filter((d) => CAN_DU_BAI.includes(d.id) && thieu.includes(d))].map((x) => x.id);
  const ds = thuTu.map((id): GoiYDuAn => {
    const d = con.find((x) => x.id === id)!;
    const g = theoId.get(id)!;
    const dangDo = Boolean(dangO[id]);
    const hocTruoc = g.thieu[0]?.ma ?? null;
    const nho = !CAN_DU_BAI.includes(id);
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
