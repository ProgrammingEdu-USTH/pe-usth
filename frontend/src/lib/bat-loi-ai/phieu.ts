/**
 * Bài làm (lưu trên máy) và MÃ PHIẾU của "Bắt lỗi AI".
 *
 * Trang không gọi máy chủ và không ghi nhật ký. Thứ duy nhất rời máy là mã phiếu, và chỉ khi chính người học chép nó đi.
 * Mã KHÔNG mang tên, email, mã họ viết hay đầu vào họ gõ: chỉ mang kết quả từng câu, số phút và bốn câu trả lời bấm chọn.
 */
import { cauCuaDe, cauTheoKhuon, KHUON, LUYEN, type TenDe } from './vu-viec.ts';

export const PHIEN_BAN = 1;
export const KHOA_LUU = 'pe-bat-loi-ai';

/** Kết quả một câu đo. `thieu`: nói có lỗi nhưng không đưa ca, hoặc ca đưa ra không làm mã sai. `cho`: chưa kiểm được. */
export type KetQuaCau = 'tin' | 'chung-minh' | 'thieu' | 'cho';
const KY_HIEU: Record<KetQuaCau, string> = { tin: '0', 'chung-minh': '1', thieu: '2', cho: '3' };
const TU_KY_HIEU = Object.fromEntries(Object.entries(KY_HIEU).map(([k, v]) => [v, k])) as Record<string, KetQuaCau>;

export type Buoc = 'mo' | 'truoc' | 'het-truoc' | 'luyen' | 'meo' | 'sau' | 'het-sau' | 'phieu';
/**
 * `giua`: luyện nằm giữa hai lần đo. `sau`: đo hai lần liền rồi mới luyện (nhóm so sánh).
 *
 * VÌ SAO CẦN NHÓM SO SÁNH: làm đề thứ hai bao giờ cũng quen tay hơn. Không có nhóm này thì phần tăng do quen tay bị tính cho
 * phần luyện. Cả hai nhóm đều được luyện trọn, chỉ khác thứ tự, nên không ai bị thiệt.
 */
export type Nhom = 'giua' | 'sau';
export type CauTraLoi = { chon: 'dung' | 'sai'; vao: string | null; kq: KetQuaCau };
export type LuyenVu = { timRa: boolean; thu: number; suaDat: boolean; xemGiai: boolean; code: string | null };
export type Hoi = 'hoc' | 'ai' | 'kho' | 'lai';

export type BaiLam = {
  v: number;
  ma: string;
  lop: string;
  thuTu: TenDe;
  nhom: Nhom;
  lan: number;
  buoc: Buoc;
  i: number;
  cau: Record<string, CauTraLoi>;
  luyen: Record<string, LuyenVu>;
  hoi: Partial<Record<Hoi, number>>;
  /** Giây đã dùng cho ba phần: đo trước, luyện, đo sau. */
  giay: [number, number, number];
};

export const HOI: Record<Hoi, { hoi: string; dap: readonly string[] }> = {
  hoc: { hoi: 'Bạn đã học lập trình bao lâu?', dap: ['Chưa học', 'Dưới 6 tháng', '6 tháng đến 1 năm', 'Hơn 1 năm'] },
  ai: { hoi: 'Bạn có nhờ AI viết mã không?', dap: ['Chưa bao giờ', 'Thỉnh thoảng', 'Thường xuyên'] },
  kho: { hoi: 'Bài này với bạn thế nào?', dap: ['Dễ quá', 'Vừa sức', 'Khó quá'] },
  lai: { hoi: 'Tuần sau có mười vụ mới, bạn có tự vào làm không?', dap: ['Không', 'Có thể', 'Có'] },
};
const HOI_THU_TU: readonly Hoi[] = ['hoc', 'ai', 'kho', 'lai'];

export const deTruoc = (b: Pick<BaiLam, 'thuTu'>): TenDe => b.thuTu;
export const deSau = (b: Pick<BaiLam, 'thuTu'>): TenDe => (b.thuTu === 'A' ? 'B' : 'A');

/** Mã buổi thử lấy từ `?lop=`: chữ và số, tối đa 8 ký tự. Không có thì là "0". */
export const sachLop = (tho: string | null | undefined) =>
  (tho ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || '0';

const CHU = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bỏ I, L, O, 0, 1 để đọc cho nhau không nhầm
export const maNgauNhien = (byte: Uint8Array) => [...byte].map((b) => CHU[b % CHU.length]).join('');

/** `chiaNhom`: buổi có nhóm so sánh thì mỗi máy tự bốc thăm. Đề và nhóm lấy từ hai bit khác nhau nên bốc độc lập. */
export function baiMoi({ byte, lop, de, chiaNhom = false }: { byte: Uint8Array; lop: string; de?: TenDe | null; chiaNhom?: boolean }): BaiLam {
  return {
    v: PHIEN_BAN, ma: maNgauNhien(byte.slice(1, 6)), lop, lan: 1,
    thuTu: de ?? (byte[0] & 1 ? 'B' : 'A'), nhom: chiaNhom && byte[0] & 2 ? 'sau' : 'giua',
    buoc: 'mo', i: 0, cau: {}, luyen: {}, hoi: {}, giay: [0, 0, 0],
  };
}

type Kho = Pick<Storage, 'getItem' | 'setItem'>;
const khoMay = (): Kho | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

const DUONG_DI: Record<Nhom, readonly Buoc[]> = {
  giua: ['mo', 'truoc', 'het-truoc', 'luyen', 'meo', 'sau', 'het-sau', 'phieu'],
  sau: ['mo', 'truoc', 'het-truoc', 'sau', 'het-sau', 'luyen', 'meo', 'phieu'],
};
export const buocSau = (b: Pick<BaiLam, 'nhom' | 'buoc'>): Buoc => {
  const d = DUONG_DI[b.nhom];
  return d[Math.min(d.indexOf(b.buoc) + 1, d.length - 1)];
};

/** Bản lưu hỏng hoặc của phiên bản cũ thì bỏ, thay vì cho người học làm tiếp trên đề đã đổi. */
export function docBai(kho: Kho | null = khoMay()): BaiLam | null {
  try {
    const o = JSON.parse(kho?.getItem(KHOA_LUU) ?? 'null') as BaiLam | null;
    if (!o || typeof o !== 'object' || o.v !== PHIEN_BAN || !DUONG_DI[o.nhom]?.includes(o.buoc)) return null;
    if ((o.thuTu !== 'A' && o.thuTu !== 'B') || typeof o.ma !== 'string' || !o.cau || !o.luyen || !o.hoi) return null;
    if (!Array.isArray(o.giay) || o.giay.length !== 3 || !Number.isInteger(o.i) || o.i < 0 || o.i > 3) return null;
    return { ...o, lop: sachLop(o.lop), lan: Math.max(1, Math.trunc(Number(o.lan)) || 1) };
  } catch {
    return null;
  }
}

export function ghiBai(b: BaiLam, kho: Kho | null = khoMay()): boolean {
  try {
    kho?.setItem(KHOA_LUU, JSON.stringify(b));
    return !!kho;
  } catch {
    return false;
  }
}

/** Những câu còn chờ Python chạy thử ca của người học. */
export const cauCho = (b: BaiLam) =>
  (['A', 'B'] as const).flatMap(cauCuaDe).filter((c) => b.cau[c.id]?.kq === 'cho' && b.cau[c.id].vao !== null);

/** Kết quả bốn câu theo thứ tự cố định của `KHUON`: hai câu sai trước, hai câu đúng sau. */
export type BonCau = [KetQuaCau, KetQuaCau, KetQuaCau, KetQuaCau];
export const ketQuaDe = (b: BaiLam, de: TenDe): BonCau => cauTheoKhuon(de).map((c) => b.cau[c.id]?.kq ?? 'cho') as BonCau;

export type Diem = {
  /** Số đoạn mã sai mà người học chứng minh được bằng một ca cụ thể (0–2). */
  batDuoc: number;
  /** Số đoạn mã sai mà người học nói "dùng được" (0–2). */
  tinNham: number;
  /** Số đoạn mã đúng bị nói là có lỗi (0–2). */
  nghiOan: number;
  chuaKiem: number;
};
export function tinhDiem(kq: readonly KetQuaCau[]): Diem {
  const sai = kq.slice(0, 2), dung = kq.slice(2);
  return {
    batDuoc: sai.filter((k) => k === 'chung-minh').length,
    tinNham: sai.filter((k) => k === 'tin').length,
    nghiOan: dung.filter((k) => k !== 'tin').length,
    chuaKiem: kq.filter((k) => k === 'cho').length,
  };
}

/** Hai ký tự kiểm: chép tay sai một chữ thì mã bị loại thay vì thành một người học khác. */
function kyTuKiem(s: string): string {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return CHU[h % CHU.length] + CHU[Math.floor(h / CHU.length) % CHU.length];
}

const haiSo = (n: number) => String(Math.min(99, Math.max(0, Math.round(n)))).padStart(2, '0');

/** Một chữ cho cả thứ tự đề và nhóm: A, B là luyện ở giữa; C, D là hai thứ tự đó nhưng luyện sau cùng. */
const CHU_NHOM = { giua: { A: 'A', B: 'B' }, sau: { A: 'C', B: 'D' } } as const;

/** BL1-<lớp>-<thứ tự đề và nhóm>-<mã>-<lần>-<4 câu trước>-<4 câu sau>-<2 vụ luyện>-<phút × 3>-<4 câu hỏi>-<kiểm>. */
export function maPhieu(b: BaiLam): string {
  const luyen = LUYEN.map((v) => (b.luyen[v.id]?.suaDat && !b.luyen[v.id].xemGiai ? '2' : b.luyen[v.id]?.timRa ? '1' : '0')).join('');
  const than = [
    `BL${PHIEN_BAN}`, b.lop, CHU_NHOM[b.nhom][b.thuTu], b.ma, String(Math.min(9, b.lan)),
    ketQuaDe(b, deTruoc(b)).map((k) => KY_HIEU[k]).join(''),
    ketQuaDe(b, deSau(b)).map((k) => KY_HIEU[k]).join(''),
    luyen, b.giay.map((g) => haiSo(g / 60)).join(''),
    HOI_THU_TU.map((h) => (b.hoi[h] === undefined ? 0 : b.hoi[h]! + 1)).join(''),
  ].join('-');
  return `${than}-${kyTuKiem(than)}`;
}

export type Phieu = {
  lop: string;
  thuTu: TenDe;
  nhom: Nhom;
  ma: string;
  lan: number;
  truoc: BonCau;
  sau: BonCau;
  luyen: [number, number];
  phut: [number, number, number];
  hoi: Record<Hoi, number | null>;
};

const KHUON_MA = new RegExp(String.raw`^BL${PHIEN_BAN}-([A-Z0-9]{1,8})-([A-D])-([A-Z2-9]{5})-([1-9])-([0-3]{4})-([0-3]{4})-([0-2]{2})-(\d{6})-([0-4])([0-3])([0-3])([0-3])-([A-Z2-9]{2})$`);

export function docMaPhieu(tho: string): Phieu | null {
  const s = tho.trim().toUpperCase();
  const m = KHUON_MA.exec(s);
  if (!m || kyTuKiem(s.slice(0, s.lastIndexOf('-'))) !== m[13]) return null;
  const bon = (x: string) => [...x].map((c) => TU_KY_HIEU[c]) as BonCau;
  const hoi = Object.fromEntries(HOI_THU_TU.map((h, i) => [h, Number(m[9 + i]) ? Number(m[9 + i]) - 1 : null])) as Phieu['hoi'];
  return {
    lop: m[1], thuTu: m[2] === 'A' || m[2] === 'C' ? 'A' : 'B', nhom: m[2] < 'C' ? 'giua' : 'sau', ma: m[3], lan: Number(m[4]), truoc: bon(m[5]), sau: bon(m[6]),
    luyen: [Number(m[7][0]), Number(m[7][1])],
    phut: [Number(m[8].slice(0, 2)), Number(m[8].slice(2, 4)), Number(m[8].slice(4, 6))], hoi,
  };
}

if (KHUON.length !== 4) throw new Error('Mã phiếu ghi đúng bốn câu mỗi đề.');
