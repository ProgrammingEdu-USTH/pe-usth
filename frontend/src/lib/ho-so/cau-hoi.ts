import CAU_JSON from './cau-hoi.json' with { type: 'json' };

export type BangCauHoi = { ten: string; cot: string[]; hang: (string | number | null)[][] };
export type CauHoi = {
  id: string;
  bai: string;
  loai: 'python' | 'sql' | 'tinh';
  de: string;
  ma: string;
  bang: BangCauHoi[];
  dapAn: string;
  giaiThich: string;
  saiHayGap: { dapAn: string; vi: string }[];
};

export const KHO_CAU = CAU_JSON as CauHoi[];

export function chonCau(ma: string, lan: 0 | 1, luot = 0): CauHoi {
  const hai = KHO_CAU.filter((c) => c.bai === ma);
  return hai[(lan + luot) % hai.length];
}

function chuan(go: string): string | number {
  const s = go.normalize('NFC').trim().replace(/^(["'`])([^]*)\1$/, '$2').trim().replace(/\s+/g, ' ').replace(/−/g, '-');
  const so = s.match(/[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)/g);
  return so?.length === 1 ? Number(so[0].replace(',', '.')) : s.toLocaleLowerCase('vi');
}

export type KetQuaCau = { dung: boolean; vi: string | null };

export function chamCau(cau: CauHoi, go: string): KetQuaCau {
  const x = chuan(go);
  if (x === chuan(cau.dapAn)) return { dung: true, vi: null };
  return { dung: false, vi: cau.saiHayGap.find((s) => chuan(s.dapAn) === x)?.vi ?? null };
}
