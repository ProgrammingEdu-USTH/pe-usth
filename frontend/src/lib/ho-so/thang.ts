import { bao, BAI_MOC, docDoThi, ghepLoTrinh, type ViecDaLam } from '../lo-trinh/ghep.ts';
import type { BaiRef, HoSo, KhaoSat } from './kieu.ts';

export type MangHoi = 'python' | 'numpy' | 'pandas' | 'bieu-do' | 'sql' | 'hoc-may';
export type Moc = { ma: string; ten: string };
export type Thang = {
  id: MangHoi;
  ten: string;
  khai: ViecDaLam | null;
  toi: string | null;
  sau: MangHoi | null;
  moc: readonly Moc[];
};

export const THANG: readonly Thang[] = [
  {
    id: 'python', ten: 'Python', khai: 'ham-vong-lap', toi: 'PY16', sau: null,
    moc: [{ ma: 'PY06', ten: 'chuỗi và ký tự' }, { ma: 'PY12', ten: 'danh sách và từ điển' }, { ma: 'PY16', ten: 'hàm' }, { ma: 'PY18', ten: 'xử lý lỗi' }],
  },
  {
    id: 'numpy', ten: 'NumPy', khai: 'numpy', toi: 'NP16', sau: 'python',
    moc: [{ ma: 'NP08', ten: 'xếp lại mảng số' }, { ma: 'NP16', ten: 'trung bình có trọng số' }, { ma: 'NP22', ten: 'số ngẫu nhiên' }],
  },
  {
    id: 'pandas', ten: 'pandas', khai: 'pandas', toi: 'PD14', sau: 'python',
    moc: [
      { ma: 'PD08', ten: 'ô trống trong bảng' }, { ma: 'PD14', ten: 'gộp theo nhóm' }, { ma: 'PD16', ten: 'nối hai bảng' },
      { ma: 'PD24', ten: 'cửa sổ trượt' }, { ma: 'PD32', ten: 'kiểm lại một báo cáo' },
    ],
  },
  {
    id: 'bieu-do', ten: 'Biểu đồ', khai: null, toi: null, sau: 'pandas',
    moc: [{ ma: 'VZ04', ten: 'biểu đồ cột' }, { ma: 'VZ15', ten: 'vẽ từ bảng' }],
  },
  {
    id: 'sql', ten: 'SQL', khai: 'sql-group-by', toi: 'S07', sau: null,
    moc: [{ ma: 'S06', ten: 'lọc và sắp thứ tự' }, { ma: 'S07', ten: 'đếm và gộp nhóm' }, { ma: 'S08', ten: 'nối bảng' }],
  },
  {
    id: 'hoc-may', ten: 'Học máy', khai: null, toi: null, sau: 'numpy',
    moc: [{ ma: 'ML01', ten: 'dữ liệu dạng bảng số' }, { ma: 'ML04', ten: 'đường thẳng khớp nhất' }, { ma: 'ML12', ten: 'láng giềng gần nhất' }],
  },
];

export const MOC_THEO_MA: Readonly<Record<string, { thang: Thang; moc: Moc }>> = Object.fromEntries(
  THANG.flatMap((t) => t.moc.map((m) => [m.ma, { thang: t, moc: m }])),
);

export type TraLoi = { id: string; ma: string; dung: boolean | null; luc: number };

export type TrangThaiMoc = 'chua-hoi' | 'dung' | 'dung-lan-hai' | 'cho-cau-hai' | 'vap';

export function trangThaiMoc(ma: string, tra: readonly TraLoi[]): TrangThaiMoc {
  const cua = tra.filter((t) => t.ma === ma);
  if (!cua.length) return 'chua-hoi';
  const at = cua.findIndex((t) => t.dung === true);
  if (at >= 0) return at === 0 ? 'dung' : 'dung-lan-hai';
  return cua.length >= 2 || cua.some((t) => t.dung === null) ? 'vap' : 'cho-cau-hai';
}

const daQua = (s: TrangThaiMoc) => s === 'dung' || s === 'dung-lan-hai';

export function thangTrenDuong(duong: readonly string[]): Thang[] {
  const cho = new Map(duong.map((ma, i) => [ma, i]));
  return THANG.map((t) => ({ ...t, moc: t.moc.filter((m) => cho.has(m.ma)) }))
    .filter((t) => t.moc.length > 0)
    .sort((a, b) => cho.get(a.moc[0].ma)! - cho.get(b.moc[0].ma)!);
}

export type HoiCau = { thang: Thang; moc: Moc; lan: 0 | 1 };

export function cauKe({ khai, duong, tra, hoiTiep = false }: {
  khai: readonly string[];
  duong: readonly string[];
  tra: readonly TraLoi[];
  hoiTiep?: boolean;
}): HoiCau | null {
  const cac = thangTrenDuong(duong);
  const nenCua = (t: Thang) => cac.find((x) => x.id === t.sau);
  const mocKhai = (t: Thang) => t.moc.slice(0, t.moc.findIndex((m) => m.ma === t.toi) + 1 || t.moc.length);
  const nenOn = (t: Thang): boolean => {
    const nen = nenCua(t);
    return !nen || (mocKhai(nen).every((m) => daQua(trangThaiMoc(m.ma, tra))) && nenOn(nen));
  };
  const thu: Thang[] = [];
  const them = (t: Thang | undefined) => {
    if (!t || thu.includes(t)) return;
    them(nenCua(t));
    thu.push(t);
  };
  cac.filter((t) => hoiTiep || (t.khai && khai.includes(t.khai))).forEach(them);
  for (const t of thu) {
    if (!nenOn(t)) continue;
    for (const m of hoiTiep ? t.moc : mocKhai(t)) {
      const s = trangThaiMoc(m.ma, tra);
      if (s === 'chua-hoi') return { thang: t, moc: m, lan: 0 };
      if (s === 'cho-cau-hai') return { thang: t, moc: m, lan: 1 };
      if (s === 'vap') break;
    }
  }
  return null;
}

export type MocDaHoi = { thang: Thang; moc: Moc; dat: boolean; coSai: boolean };

export function mocDaHoi(hoSo: HoSo): MocDaHoi[] {
  const theo = new Map(hoSo.bangChung.filter((b) => b.nguon === 'hoi-nhanh').map((b) => [b.muc, b.ketQua]));
  return THANG.flatMap((t) => t.moc.flatMap((m) => {
    const kq = theo.get(m.ma);
    return kq ? [{ thang: t, moc: m, dat: kq === 'tu-lam' || kq === 'sai-lan-dau', coSai: kq !== 'tu-lam' }] : [];
  }));
}

export function baiDaChoThay(hoSo: HoSo): Set<string> {
  return bao(mocDaHoi(hoSo).filter((m) => m.dat).map((m) => m.moc.ma));
}

export function baiConKhai(hoSo: HoSo): Set<string> {
  const hoi = mocDaHoi(hoSo);
  const vap = hoi.filter((m) => !m.dat).map((m) => m.thang.id);
  const theoId = new Map(THANG.map((t) => [t.id, t]));
  const hong = (t: Thang | undefined): boolean => !!t && (vap.includes(t.id) || hong(t.sau ? theoId.get(t.sau) : undefined));
  const con = (hoSo.khaoSat?.skill_detail ?? []).filter((v) => Object.hasOwn(BAI_MOC, v) && !hong(THANG.find((t) => t.khai === v)));
  return new Set([...bao(con.map((v) => BAI_MOC[v as ViecDaLam])), ...baiDaChoThay(hoSo)]);
}

const DO_THI = docDoThi();

export const baiRef = (ma: string): BaiRef => ({ khoa: DO_THI.get(ma)!.khoa, ma });
export const canTrucTiep = (ma: string): string[] => DO_THI.get(ma)?.can ?? [];

export function duongHoc(khaoSat: Pick<KhaoSat, 'career_target' | 'areas'> | null) {
  const lt = ghepLoTrinh({ mucTieu: khaoSat?.career_target, mang: khaoSat?.areas });
  return { bai: lt.nhom.flatMap((n) => n.bai), khuon: lt.khuon, duPhong: lt.duPhong };
}
