/**
 * Gộp các mã phiếu của một buổi thử thành số liệu dùng được. Chạy trong trình duyệt của người tổ chức, không gửi đi đâu.
 *
 * LUẬT ĐỌC SỐ, đặt trước khi có dữ liệu:
 *  · đơn vị là NGƯỜI, không phải lượt trả lời: hai câu của cùng một người không phải hai bằng chứng độc lập;
 *  · tỉ lệ nào cũng đi kèm số đếm và khoảng tin cậy Wilson 95%;
 *  · so trước và sau theo TỪNG người (tăng, giữ, giảm) cùng phép thử dấu, không so hai trung bình rời;
 *  · buổi có nhóm so sánh thì kết luận dựa trên chênh lệch giữa hai nhóm, không dựa trên riêng nhóm luyện;
 *  · chỉ tính lượt làm đầu tiên; người làm lại đã biết đáp án;
 *  · phiếu còn câu chưa kiểm được thì bỏ khỏi phép so, và nói ra bao nhiêu phiếu bị bỏ.
 */
import { docMaPhieu, HOI, tinhDiem, type Diem, type Hoi, type KetQuaCau, type Phieu } from './phieu.ts';

/** Dưới mức này thì không in tỉ lệ: một người đổi ý là con số nhảy hàng chục điểm, và nhóm nhỏ quá dễ đoán ra ai. */
export const TOI_THIEU = 5;

export type TiLe = { x: number; n: number; thap: number; cao: number };

/** Khoảng tin cậy Wilson 95%. n = 30, x = 15 cho 33,2%–66,8% (khớp ví dụ trong từ điển chỉ số pilot). */
export function wilson(x: number, n: number): TiLe {
  if (n <= 0) return { x, n, thap: 0, cao: 1 };
  const z = 1.959964, p = x / n, z2 = z * z;
  const giua = (p + z2 / (2 * n)) / (1 + z2 / n);
  const nua = (z / (1 + z2 / n)) * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n));
  return { x, n, thap: Math.max(0, giua - nua), cao: Math.min(1, giua + nua) };
}

/** Phép thử dấu hai phía: chỉ những người có thay đổi mới nói lên điều gì. */
export function phepThuDau(tang: number, giam: number): number {
  const n = tang + giam;
  if (!n) return 1;
  let c = 1, duoi = 0;
  for (let k = 0; k <= Math.min(tang, giam); k++) {
    if (k) c = (c * (n - k + 1)) / k;
    duoi += c;
  }
  return Math.min(1, (2 * duoi) / 2 ** n);
}

/** Phép thử Fisher chính xác hai phía cho bảng 2×2 [a, b; c, d]: hợp với vài chục người, không cần xấp xỉ. */
export function fisher(a: number, b: number, c: number, d: number): number {
  const lnGt = [0];
  for (let i = 1; i <= a + b + c + d; i++) lnGt[i] = lnGt[i - 1] + Math.log(i);
  const h1 = a + b, h2 = c + d, c1 = a + c, n = h1 + h2;
  const xs = (x: number) =>
    Math.exp(lnGt[h1] + lnGt[h2] + lnGt[c1] + lnGt[n - c1] - lnGt[n] - lnGt[x] - lnGt[h1 - x] - lnGt[c1 - x] - lnGt[h2 - c1 + x]);
  const goc = xs(a) * (1 + 1e-9);
  let p = 0;
  for (let x = Math.max(0, c1 - h2); x <= Math.min(h1, c1); x++) if (xs(x) <= goc) p += xs(x);
  return Math.min(1, p);
}

const trungVi = (ds: number[]) => {
  if (!ds.length) return null;
  const s = [...ds].sort((a, b) => a - b), g = s.length >> 1;
  return s.length % 2 ? s[g] : (s[g - 1] + s[g]) / 2;
};
const tb = (ds: number[]) => (ds.length ? ds.reduce((a, b) => a + b, 0) / ds.length : 0);

export type MotLan = { tinNham: TiLe; batHet: TiLe; nghiOan: TiLe; tbBat: number };
type SoDoi = { tang: number; giu: number; giam: number; p: number };
/** Số của một nhóm: đo lần một, đo lần hai, và từng người đổi ra sao. */
export type MotNhom = { n: number; truoc: MotLan; sau: MotLan; doi: SoDoi };
export type TongHop = {
  doc: { hopLe: number; hong: string[]; trung: number; lamLai: number; chuaKiem: number };
  lop: { ten: string; so: number }[];
  /** Mọi người làm trọn bài, cả hai nhóm. */
  tong: number;
  /** Nhóm luyện giữa hai lần đo. */
  luyenGiua: MotNhom;
  /** Nhóm so sánh; `n` bằng 0 nếu buổi không chia nhóm. `p`: phép thử Fisher trên số người bắt được nhiều lỗi hơn. */
  soSanh: MotNhom & { p: number };
  theoThuTu: { thuTu: 'A' | 'B'; n: number; truoc: number; sau: number }[];
  luyen: { timRa: number; tuSua: number; tong: number };
  phut: { truoc: number | null; luyen: number | null; sau: number | null; tong: number | null };
  hoi: Record<Hoi, number[]>;
};

const motLan = (ds: Diem[]): MotLan => ({
  tinNham: wilson(ds.filter((d) => d.tinNham > 0).length, ds.length),
  batHet: wilson(ds.filter((d) => d.batDuoc === 2).length, ds.length),
  nghiOan: wilson(ds.filter((d) => d.nghiOan > 0).length, ds.length),
  tbBat: tb(ds.map((d) => d.batDuoc)),
});

type Cap = { p: Phieu; t: Diem; s: Diem };
function motNhom(cap: Cap[]): MotNhom {
  const tang = cap.filter((c) => c.s.batDuoc > c.t.batDuoc).length;
  const giam = cap.filter((c) => c.s.batDuoc < c.t.batDuoc).length;
  return {
    n: cap.length, truoc: motLan(cap.map((c) => c.t)), sau: motLan(cap.map((c) => c.s)),
    doi: { tang, giu: cap.length - tang - giam, giam, p: phepThuDau(tang, giam) },
  };
}

/** Nhận cả đoạn văn bản dán vào (cột trong bảng tính, tin nhắn…) và tự nhặt mã ra. */
export function docNhieuPhieu(vanBan: string) {
  const tho = vanBan.toUpperCase().match(/BL\d-[A-Z0-9-]+/g) ?? [];
  const phieu: Phieu[] = [], hong: string[] = [], thay = new Set<string>();
  let trung = 0;
  for (const s of tho) {
    const p = docMaPhieu(s);
    if (!p) hong.push(s);
    else if (thay.has(`${p.ma}-${p.lan}`)) trung += 1;
    else {
      thay.add(`${p.ma}-${p.lan}`);
      phieu.push(p);
    }
  }
  return { phieu, hong, trung };
}

const conCho = (kq: readonly KetQuaCau[]) => kq.includes('cho');

export function tongHop(vanBan: string, chiLop: string | null = null): TongHop {
  const { phieu, hong, trung } = docNhieuPhieu(vanBan);
  const dem = new Map<string, number>();
  for (const p of phieu) dem.set(p.lop, (dem.get(p.lop) ?? 0) + 1);
  const cuaLop = chiLop ? phieu.filter((p) => p.lop === chiLop) : phieu;
  const lanDau = cuaLop.filter((p) => p.lan === 1);
  const dung = lanDau.filter((p) => !conCho(p.truoc) && !conCho(p.sau));
  const cap: Cap[] = dung.map((p) => ({ p, t: tinhDiem(p.truoc), s: tinhDiem(p.sau) }));
  const giua = motNhom(cap.filter((c) => c.p.nhom === 'giua')), ss = motNhom(cap.filter((c) => c.p.nhom === 'sau'));
  const hoi = Object.fromEntries(
    (Object.keys(HOI) as Hoi[]).map((h) => [h, HOI[h].dap.map((_, i) => dung.filter((p) => p.hoi[h] === i).length)]),
  ) as TongHop['hoi'];
  return {
    doc: { hopLe: cuaLop.length, hong, trung, lamLai: cuaLop.length - lanDau.length, chuaKiem: lanDau.length - dung.length },
    lop: [...dem].map(([ten, so]) => ({ ten, so })).sort((a, b) => a.ten.localeCompare(b.ten)),
    tong: dung.length,
    luyenGiua: giua,
    soSanh: { ...ss, p: giua.n && ss.n ? fisher(giua.doi.tang, giua.n - giua.doi.tang, ss.doi.tang, ss.n - ss.doi.tang) : 1 },
    theoThuTu: (['A', 'B'] as const).map((thuTu) => {
      const ds = cap.filter((c) => c.p.thuTu === thuTu && c.p.nhom === 'giua');
      return { thuTu, n: ds.length, truoc: tb(ds.map((c) => c.t.batDuoc)), sau: tb(ds.map((c) => c.s.batDuoc)) };
    }),
    luyen: {
      timRa: dung.reduce((a, p) => a + p.luyen.filter((x) => x >= 1).length, 0),
      tuSua: dung.reduce((a, p) => a + p.luyen.filter((x) => x === 2).length, 0),
      tong: dung.length * 2,
    },
    phut: {
      truoc: trungVi(dung.map((p) => p.phut[0])), luyen: trungVi(dung.map((p) => p.phut[1])),
      sau: trungVi(dung.map((p) => p.phut[2])), tong: trungVi(dung.map((p) => p.phut[0] + p.phut[1] + p.phut[2])),
    },
    hoi,
  };
}

const pt = (v: number) => `${(100 * v).toFixed(0)}%`;
export const vietTiLe = (t: TiLe) =>
  t.n < TOI_THIEU ? `${t.x}/${t.n} người` : `${t.x}/${t.n} người (${pt(t.x / t.n)}, khoảng tin cậy 95% từ ${pt(t.thap)} đến ${pt(t.cao)})`;

const phay = (n: number, le = 2) => n.toFixed(le).replace('.', ',');
const vietP = (p: number) => (p < 0.001 ? 'p nhỏ hơn 0,001' : `p bằng ${phay(p, 3)}`);
const chieu = (g: MotNhom) => (g.sau.tbBat > g.truoc.tbBat ? 'tăng' : g.sau.tbBat < g.truoc.tbBat ? 'giảm' : 'không đổi');

/** Đoạn văn chép thẳng vào hồ sơ: có số người, có khoảng tin cậy, có giới hạn ở ngay trong đoạn. */
export function doanVanHoSo(t: TongHop): string {
  const g = t.luyenGiua, ss = t.soSanh;
  if (g.n < TOI_THIEU) return `Mới có ${g.n} phiếu tính được ở nhóm luyện. Cần ít nhất ${TOI_THIEU} phiếu mới viết thành câu.`;
  const coSoSanh = ss.n >= TOI_THIEU;
  return [
    `Trong buổi thử "Bắt lỗi AI" [ngày, địa điểm], ${t.tong} sinh viên làm trọn bài.`,
    `Ở lần đo đầu của nhóm luyện, ${vietTiLe(g.truoc.tinNham)} tin dùng ít nhất một trong hai đoạn mã có lỗi. Sau khoảng ${t.phut.luyen ?? 0} phút luyện, con số này là ${vietTiLe(g.sau.tinNham)}.`,
    `Số lỗi mỗi người chứng minh được bằng một ca cụ thể ${chieu(g)}, trung bình từ ${phay(g.truoc.tbBat)} thành ${phay(g.sau.tbBat)} trên 2 (${g.doi.tang} người tăng, ${g.doi.giu} giữ nguyên, ${g.doi.giam} giảm; phép thử dấu, ${vietP(g.doi.p)}).`,
    coSoSanh
      ? `Nhóm so sánh ${ss.n} người, chia ngẫu nhiên, đo hai lần rồi mới luyện: ${chieu(ss)}, trung bình từ ${phay(ss.truoc.tbBat)} thành ${phay(ss.sau.tbBat)}, ${ss.doi.tang} người tăng (so hai nhóm bằng phép thử Fisher, ${vietP(ss.p)}).`
      : '',
    `Các đoạn mã do nhóm soạn theo kiểu trợ lý AI trả lời, lỗi được cài có chủ đích. Đo ngay trong buổi${coSoSanh ? '' : ', không có nhóm so sánh'}, nên con số cho thấy thay đổi trong buổi, chưa cho thấy năng lực giữ được lâu dài.`,
  ].filter(Boolean).join(' ');
}

/** Bảng CSV không có gì nhận ra người học: để Nam mở bằng bảng tính và tự tính lại. */
export function csv(vanBan: string): string {
  const dau = 'lop,nhom,thu_tu,ma,lan,truoc_bat,truoc_tin_nham,truoc_nghi_oan,sau_bat,sau_tin_nham,sau_nghi_oan,chua_kiem,luyen_1,luyen_2,phut_truoc,phut_luyen,phut_sau,hoc,ai,kho,lai';
  const dong = docNhieuPhieu(vanBan).phieu.map((p) => {
    const t = tinhDiem(p.truoc), s = tinhDiem(p.sau);
    const h = (k: Hoi) => (p.hoi[k] === null ? '' : `"${HOI[k].dap[p.hoi[k]!]}"`);
    return [p.lop, p.nhom === 'giua' ? 'luyen_giua' : 'so_sanh', p.thuTu, p.ma, p.lan, t.batDuoc, t.tinNham, t.nghiOan, s.batDuoc, s.tinNham, s.nghiOan, t.chuaKiem + s.chuaKiem, ...p.luyen, ...p.phut, h('hoc'), h('ai'), h('kho'), h('lai')].join(',');
  });
  return [dau, ...dong].join('\n') + '\n';
}
