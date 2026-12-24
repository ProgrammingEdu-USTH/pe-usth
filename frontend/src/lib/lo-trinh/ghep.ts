import DO_THI_JSON from './can-hoc-truoc.json' with { type: 'json' };
import { NUT_THEO_ID, type KhoaTong } from './tong.ts';

type DongBai = [string, number, number | null, string[]];
export type DoThiBai = Record<KhoaTong, DongBai[]>;

export const MUC_TIEU = ['du-lieu', 'ai', 'database', 'mon-hoc', 'nhieu-mang'] as const;
export type MucTieu = (typeof MUC_TIEU)[number];

export const MANG = ['du-lieu', 'database', 'ai'] as const;
export type Mang = (typeof MANG)[number];

export const VIEC_DA_LAM = ['ham-vong-lap', 'numpy', 'pandas', 'sql-group-by'] as const;
export type ViecDaLam = (typeof VIEC_DA_LAM)[number];

export const BAI_MOC: Record<ViecDaLam, string> = {
  'ham-vong-lap': 'PY18',
  numpy: 'NP16',
  pandas: 'PD14',
  'sql-group-by': 'S07',
};

export type Chang = {
  id: string;
  ten: string;
  dich: readonly string[];
  mang?: Mang;
};
export type Khuon = { id: MucTieu; ten: string; chang: readonly Chang[] };

export const KHUON: Partial<Record<MucTieu, Khuon>> = {
  'du-lieu': {
    id: 'du-lieu',
    ten: 'Làm việc với dữ liệu',
    chang: [{ id: 'du-lieu', ten: 'Dữ liệu', dich: ['TH07', 'VZ15', 'S08'] }],
  },
  'nhieu-mang': {
    id: 'nhieu-mang',
    ten: 'Biết nhiều mảng',
    chang: [
      { id: 'nen', ten: 'Nền chung', dich: ['PY18'] },
      { id: 'du-lieu', ten: 'Dữ liệu', dich: ['PD14', 'VZ04'], mang: 'du-lieu' },
      { id: 'database', ten: 'SQL', dich: ['S07'], mang: 'database' },
      { id: 'ai', ten: 'AI', dich: ['NP16', 'ML04', 'ML12'], mang: 'ai' },
    ],
  },
  ai: {
    id: 'ai',
    ten: 'Hiểu và xây mô hình AI',
    chang: [
      { id: 'nen', ten: 'Nền chung', dich: ['NP16'] },
      { id: 'ai', ten: 'AI', dich: ['ML06', 'ML11', 'ML12', 'ML14', 'ML16', 'ML18', 'ML22', 'ML24', 'ML25', 'ML27', 'ML28'] },
    ],
  },
  database: {
    id: 'database',
    ten: 'Làm việc với cơ sở dữ liệu',
    chang: [{ id: 'database', ten: 'Database', dich: ['S18', 'D09', 'I03'] }],
  },
};

export const KHUON_MAC_DINH: MucTieu = 'nhieu-mang';

export type DauVao = {
  mucTieu?: MucTieu | null;
  mang?: readonly Mang[];
  daLam?: readonly ViecDaLam[];
  daHoc?: Iterable<string>;
  phanVung?: Iterable<string>;
  phutMoiTuan?: number | null;
};

export type BaiLoTrinh = { ma: string; khoa: KhoaTong; phan: number; phut: number | null; chang: string };
export type NhomLoTrinh = { khoa: KhoaTong; phan: number; chang: string; bai: BaiLoTrinh[] };
export type LoTrinh = {
  khuon: MucTieu;
  duPhong: boolean;
  nhom: NhomLoTrinh[];
  soBai: number;
  soPhut: number | null;
  soTuan: number | null;
  boQua: { daHoc: number; daVung: number; daBiet: number };
};

const KHOA_THU_TU: readonly KhoaTong[] = ['python_advanced', 'database', 'database_advanced', 'machine_learning'];

type Bai = { ma: string; khoa: KhoaTong; phan: number; phut: number | null; can: string[]; thu: number };

export function docDoThi(raw: DoThiBai = DO_THI_JSON as DoThiBai): Map<string, Bai> {
  const ra = new Map<string, Bai>();
  let thu = 0;
  for (const khoa of KHOA_THU_TU) {
    for (const [ma, phan, phut, can] of raw[khoa] ?? []) ra.set(ma, { ma, khoa, phan, phut, can, thu: thu++ });
  }
  return ra;
}

const DO_THI = docDoThi();

export function bao(dich: Iterable<string>, doThi: Map<string, Bai> = DO_THI): Set<string> {
  const ra = new Set<string>();
  const ngan = [...dich];
  while (ngan.length) {
    const ma = ngan.pop() as string;
    if (ra.has(ma)) continue;
    const b = doThi.get(ma);
    if (!b) throw new Error(`lộ trình: bài ${ma} không có trong bốn khoá`);
    ra.add(ma);
    ngan.push(...b.can);
  }
  return ra;
}

function sapXep(ma: Set<string>, doThi: Map<string, Bai>): Bai[] {
  const conLai = new Map<string, number>();
  for (const m of ma) conLai.set(m, doThi.get(m)!.can.filter((c) => ma.has(c)).length);
  const san = [...ma].filter((m) => conLai.get(m) === 0).map((m) => doThi.get(m)!);
  const ra: Bai[] = [];
  while (san.length) {
    san.sort((a, b) => a.thu - b.thu);
    const b = san.shift()!;
    ra.push(b);
    for (const m of ma) {
      if (!doThi.get(m)!.can.includes(b.ma)) continue;
      const n = conLai.get(m)! - 1;
      conLai.set(m, n);
      if (n === 0) san.push(doThi.get(m)!);
    }
  }
  if (ra.length !== ma.size) throw new Error('lộ trình: quan hệ học trước có vòng');
  return ra;
}

export function chonKhuon(mucTieu: MucTieu | null | undefined): { khuon: Khuon; duPhong: boolean } {
  const rieng = mucTieu ? KHUON[mucTieu] : undefined;
  if (rieng) return { khuon: rieng, duPhong: false };
  return { khuon: KHUON[KHUON_MAC_DINH]!, duPhong: Boolean(mucTieu) };
}

function xepChang(khuon: Khuon, mang: readonly Mang[]): Chang[] {
  const hang = (c: Chang) => {
    const i = c.mang ? mang.indexOf(c.mang) : -1;
    return i < 0 ? mang.length : i;
  };
  const coMang = khuon.chang.filter((c) => c.mang).sort((a, b) => hang(a) - hang(b));
  let k = 0;
  return khuon.chang.map((c) => (c.mang ? coMang[k++] : c));
}

export function ghepLoTrinh(vao: DauVao = {}, doThi: Map<string, Bai> = DO_THI): LoTrinh {
  const { khuon, duPhong } = chonKhuon(vao.mucTieu);
  const daHoc = new Set(vao.daHoc ?? []);
  const vung = new Set<string>();
  for (const id of vao.phanVung ?? []) {
    const nut = NUT_THEO_ID[id];
    if (!nut) continue;
    for (const b of doThi.values()) if (b.khoa === nut.khoa && nut.phan.includes(b.phan)) vung.add(b.ma);
  }
  const daBiet = bao((vao.daLam ?? []).map((v) => BAI_MOC[v]).filter(Boolean), doThi);

  const boQua = { daHoc: 0, daVung: 0, daBiet: 0 };
  const daXep = new Set<string>();
  const bai: BaiLoTrinh[] = [];
  for (const chang of xepChang(khuon, vao.mang ?? [])) {
    const can = new Set([...bao(chang.dich, doThi)].filter((m) => !daXep.has(m)));
    for (const b of sapXep(can, doThi)) {
      daXep.add(b.ma);
      if (daHoc.has(b.ma)) { boQua.daHoc++; continue; }
      if (vung.has(b.ma)) { boQua.daVung++; continue; }
      if (daBiet.has(b.ma)) { boQua.daBiet++; continue; }
      bai.push({ ma: b.ma, khoa: b.khoa, phan: b.phan, phut: b.phut, chang: chang.id });
    }
  }

  const nhom: NhomLoTrinh[] = [];
  for (const b of bai) {
    const cuoi = nhom[nhom.length - 1];
    if (cuoi && cuoi.khoa === b.khoa && cuoi.phan === b.phan && cuoi.chang === b.chang) cuoi.bai.push(b);
    else nhom.push({ khoa: b.khoa, phan: b.phan, chang: b.chang, bai: [b] });
  }

  const soPhut = bai.every((b) => b.phut !== null) ? bai.reduce((s, b) => s + (b.phut as number), 0) : null;
  const pmt = vao.phutMoiTuan;
  const soTuan = soPhut !== null && typeof pmt === 'number' && pmt > 0 ? Math.ceil(soPhut / pmt) : null;
  return { khuon: khuon.id, duPhong, nhom, soBai: bai.length, soPhut, soTuan, boQua };
}
