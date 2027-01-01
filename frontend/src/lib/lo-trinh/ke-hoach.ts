import { baiKeChung, type BuocTiep } from '../ho-so/buoc-tiep.ts';
import { uocLuongLuat, xepHang, type UocLuong } from '../ho-so/goi-y.ts';
import { HO_SO_TRONG, khoaBai, khoaBangChung, type BaiRef, type HoSo, type KhaoSat } from '../ho-so/kieu.ts';
import { baiDaChoThay, mocDaHoi } from '../ho-so/thang.ts';
import { BUOC, DA_BIET, MA_BUOC, MOC, MUC_TIEU, loTrinhMau, tuXep, type LoTrinh, type MaBuoc } from './cua-ban.ts';
import { BAI_MOC, bao as baoDoThi, docDoThi, type ViecDaLam } from './ghep.ts';
import { NUT, TEN_KHOA, type BaiNut, type GiaoTrinhTong } from './tong.ts';

export type BaiCay = BaiNut & {
  can: readonly string[];
  nut: string;
};
export type CayBai = {
  bai: Record<string, BaiCay>;
  thu: readonly string[];
  ngoai: Record<string, BaiCay>;
};
const DO_THI = docDoThi();

function bao(dich: Iterable<string>, can: (ma: string) => readonly string[]): Set<string> {
  const ra = new Set<string>(), ngan = [...dich];
  while (ngan.length) {
    const ma = ngan.pop()!;
    if (ra.has(ma)) continue;
    ra.add(ma);
    ngan.push(...can(ma));
  }
  return ra;
}
export const baiNen = (dich: Iterable<string>, cay: CayBai): Set<string> => bao(dich, (m) => cay.bai[m]?.can ?? []);

export function dungCayBai(gt: GiaoTrinhTong): CayBai {
  const tra = new Map<string, BaiCay>();
  for (const { ma: code, khoa, phan, can } of DO_THI.values()) {
    const b = gt[khoa].module[phan - 1]?.find((x) => x.code === code);
    const nut = NUT.find((n) => n.khoa === khoa && n.phan.includes(phan));
    if (b && nut) tra.set(code, { khoa, no: b.no, code, ten: b.ten, href: `/lesson/${khoa}?lesson=${b.no - 1}`, can, nut: nut.id });
  }
  const lay = bao(MA_BUOC.flatMap((m) => [...BUOC[m].bai, ...(BUOC[m].sau ?? [])]), (ma) => {
    const b = tra.get(ma);
    if (!b) throw new Error(`lộ trình của bạn: bài ${ma} không có trong giáo trình`);
    return b.can;
  });
  const thu: string[] = [], xep = (ma: string) => {
    if (thu.includes(ma)) return;
    tra.get(ma)!.can.forEach(xep);
    thu.push(ma);
  };
  for (const ma of tra.keys()) if (lay.has(ma)) xep(ma);
  const ngoai = [...tra].filter(([ma, b]) => !lay.has(ma) && b.khoa === 'python_advanced');
  return { bai: Object.fromEntries(thu.map((ma) => [ma, tra.get(ma)!])), thu, ngoai: Object.fromEntries(ngoai) };
}

export type TrangThaiBai = 'xong' | 'vung' | 'biet' | 'bo' | 'con';

export type KeHoach = {
  cuaBuoc: Partial<Record<MaBuoc, string[]>>;
  nha: Record<string, MaBuoc>;
  tt: Record<string, TrangThaiBai>;
  qua: ReadonlySet<MaBuoc>;
  tong: number;
  daHoc: number;
  daBiet: number;
  con: number;
};

export function lapKeHoach(l: LoTrinh, cay: CayBai, hs: HoSo = HO_SO_TRONG): KeHoach {
  const trong = MA_BUOC.filter((m) => l.thu.includes(m)), bo = MA_BUOC.filter((m) => l.bo.includes(m));
  const nha = new Map<string, MaBuoc>();
  for (const m of MA_BUOC) {
    if (!trong.includes(m) && !bo.includes(m)) continue;
    for (const ma of baiNen(BUOC[m].bai, cay)) if (!nha.has(ma)) nha.set(ma, m);
  }
  const vung = new Set(hs.phanVung);
  const cua = (m: MaBuoc) => cay.thu.filter((ma) => nha.get(ma) === m || BUOC[m].bai.includes(ma));

  const biet = baoDoThi(l.bietBai.filter((ma) => DO_THI.has(ma)));
  for (const k of l.biet) {
    if (DA_BIET[k].nen) baiNen(DA_BIET[k].buoc.flatMap((m) => BUOC[m].bai), cay).forEach((ma) => biet.add(ma));
    else DA_BIET[k].buoc.forEach((m) => cua(m).forEach((ma) => biet.add(ma)));
  }
  for (const m of l.xong) cua(m).forEach((ma) => biet.add(ma));

  const tt: Record<string, TrangThaiBai> = {};
  for (const ma of cay.thu) {
    const b = cay.bai[ma];
    tt[ma] = hs.bai[khoaBai(b.khoa, ma)]?.xong ? 'xong' : vung.has(b.nut) ? 'vung' : biet.has(ma) ? 'biet' : bo.includes(nha.get(ma)!) ? 'bo' : 'con';
  }

  const cuaBuoc = Object.fromEntries(trong.map((m) => [m, cua(m)])) as KeHoach['cuaBuoc'];
  const khaiBiet = new Set(l.biet.flatMap((k) => [...DA_BIET[k].buoc]));
  const qua = new Set(trong.filter((m) => l.xong.includes(m) || khaiBiet.has(m) || (cuaBuoc[m]!.length > 0 && cuaBuoc[m]!.every((ma) => tt[ma] !== 'con'))));
  const tat = [...new Set(trong.flatMap((m) => cuaBuoc[m]!))];
  const dem = (...x: TrangThaiBai[]) => tat.filter((ma) => x.includes(tt[ma])).length;
  return { cuaBuoc, nha: Object.fromEntries(nha), tt, qua, tong: tat.length, daHoc: dem('xong', 'vung'), daBiet: dem('biet'), con: dem('con') };
}

export type GoiY = {
  ma: string | null;
  buoc: MaBuoc;
  lyDo: string;
  thieu: string[];
  vi: string[];
};

function mocDua(boQua: Iterable<string>, hs: HoSo, kh: KeHoach): Array<{ ma: string; ten: string }> {
  const chua = new Set([...boQua].filter((x) => kh.tt[x] === 'con'));
  const co = mocDaHoi(hs).filter((m) => m.dat && [...baoDoThi([m.moc.ma])].some((x) => chua.has(x)));
  return co.filter((m, i) => !co.some((n, j) => j > i && n.thang.id === m.thang.id)).map((m) => m.moc);
}

function viSao(l: LoTrinh, huong: MaBuoc, ma: string, kh: KeHoach, cay: CayBai, moc: ReadonlyArray<{ ten: string }>): string {
  const m = kh.nha[ma], so = l.thu.indexOf(m) + 1;
  if (moc.length) return `Bạn trả lời đúng câu hỏi về ${moc.map((x) => x.ten).join(', ')}, nên học luôn từ đây. Các bài đứng trước vẫn nằm trong lộ trình.`;
  if (m !== huong) return `Bạn xếp “${BUOC[huong].ten}” lên trước, và bước đó cần bài này.`;
  const bai = kh.cuaBuoc[m]!, con = bai.filter((x) => kh.tt[x] === 'con').length;
  if (bai.some((x) => kh.tt[x] === 'xong' || kh.tt[x] === 'vung')) return con === 1 ? `Đây là bài cuối của bước ${so}, bước bạn đang học dở.` : `Bạn đang học dở bước ${so}, còn ${con} bài nữa là xong.`;
  if (kh.daHoc + kh.daBiet === 0) return 'Bạn mới bắt đầu, và bài này không cần học gì trước.';
  const co = cay.bai[ma].can, vua = co.filter((c) => kh.tt[c] === 'xong' || kh.tt[c] === 'vung').pop();
  if (vua) return `Bạn đã học “${cay.bai[vua].ten}”, đủ để vào bước ${so}.`;
  if (co.some((c) => kh.tt[c] === 'biet')) return `Bạn nói đã biết phần đứng trước, nên vào luôn bước ${so}.`;
  return `Đây là bài đầu của bước ${so}, không cần học gì trước.`;
}

const TAM_NHIN = 4;

export type XepKhac = (ma: readonly string[]) => readonly string[];

export function xepTheoHoSo(hs: HoSo, cay: CayBai, kh: KeHoach, uoc: UocLuong = uocLuongLuat(hs)): XepKhac {
  const ref = (ma: string): BaiRef => ({ khoa: DO_THI.get(ma)!.khoa, ma });
  const rieng: UocLuong = { ...uoc, nam: (b) => (kh.tt[b.ma] === 'biet' || kh.tt[b.ma] === 'bo' ? { p: 0.7, vi: 'tu-khai' } : uoc.nam(b)) };
  return (ds) => xepHang(hs, ds.map((ma) => ({ loai: 'bai', id: ma, ten: cay.bai[ma].ten, can: cay.bai[ma].can.map(ref), luyen: [ref(ma)] })), { uoc: rieng }).map((g) => g.id);
}

export function goiYTiep(l: LoTrinh, cay: CayBai, hs: HoSo = HO_SO_TRONG, kh: KeHoach = lapKeHoach(l, cay, hs), xep: XepKhac = xepTheoHoSo(hs, cay, kh)): { chinh: GoiY | null; khac: GoiY[] } {
  const thay = hs.tuDau ? new Set<string>() : baiDaChoThay(hs);
  const sau = timBai(l, cay, hs, kh, xep, thay);
  if (sau.chinh?.ma || !thay.size) return sau;
  const dau = timBai(l, cay, hs, kh, xep, new Set());
  if (!dau.chinh?.ma) return sau;
  const con = Object.values(kh.tt).filter((t) => t === 'con').length;
  return { ...dau, chinh: { ...dau.chinh, lyDo: `Phần sau bạn đã học hết. Còn ${con} bài ở phần đầu bạn chưa mở.` } };
}

export const moiChung = (l: LoTrinh, hs: HoSo): BuocTiep | null => (tuXep(l) ? null : baiKeChung(hs));

const baiCua = (ma: string, cay: CayBai) => cay.bai[ma] ?? cay.ngoai[ma];

function timBai(l: LoTrinh, cay: CayBai, hs: HoSo, kh: KeHoach, xep: XepKhac, thay: ReadonlySet<string>): { chinh: GoiY | null; khac: GoiY[] } {
  const ung: GoiY[] = [];
  let nhin = 0;
  const no = (x: string) => kh.tt[x] === 'con' && !thay.has(x);
  const b = moiChung(l, hs), chung = (b?.loai === 'on-lai' ? b.ke : b?.bai)?.ma;
  const theoChung = chung && kh.nha[chung] && no(chung) && !cay.bai[chung].can.some(no) ? chung : null;
  for (const m of theoChung ? [kh.nha[theoChung], ...l.thu.filter((x) => x !== kh.nha[theoChung])] : l.thu) {
    if (kh.qua.has(m)) continue;
    if (ung.length && ++nhin >= TAM_NHIN) break;
    if (kh.cuaBuoc[m]!.length === 0) {
      if (BUOC[m].can.every((c) => kh.qua.has(c) || !l.thu.includes(c))) {
        ung.push({ ma: null, buoc: m, thieu: [], vi: [], lyDo: `Bước này chưa có bài học. Bạn ${BUOC[m].choi ? 'chơi một tập Quán Mây' : 'đọc một tài liệu ngoài'}, rồi tự làm “${BUOC[m].ve}”.` });
      }
      continue;
    }
    const huong = baiNen(kh.cuaBuoc[m]!, cay);
    const ma = !ung.length && theoChung ? theoChung : cay.thu.find((x) => huong.has(x) && no(x) && !ung.some((u) => u.ma === x) && !cay.bai[x].can.some(no));
    if (!ma) continue;
    const truoc = ung.length ? [] : l.thu.slice(0, l.thu.indexOf(m)).flatMap((x) => kh.cuaBuoc[x]!);
    const moc = thay.size ? mocDua([...baiNen(cay.bai[ma].can, cay), ...truoc], hs, kh) : [];
    ung.push({
      ma, buoc: kh.nha[ma], thieu: cay.bai[ma].can.filter((c) => kh.tt[c] === 'bo'), lyDo: viSao(l, m, ma, kh, cay, moc),
      vi: moc.map((x) => khoaBangChung({ nguon: 'hoi-nhanh', muc: x.ma })),
    });
  }
  const [chinh = null, ...con] = ung;
  const ngoai = chung && !kh.nha[chung] ? baiCua(chung, cay) : undefined;
  if (chinh?.ma && ngoai && cay.bai[chinh.ma].khoa !== ngoai.khoa && cay.thu.some((x) => cay.bai[x].khoa === ngoai.khoa && kh.tt[x] === 'xong')) {
    chinh.lyDo = `Bạn đã học xong phần ${TEN_KHOA[ngoai.khoa]} mà lộ trình này cần, nên giờ sang ${TEN_KHOA[cay.bai[chinh.ma].khoa]}. Góc học thì mời “${ngoai.ten}”, bài kế tiếp của khoá ${TEN_KHOA[ngoai.khoa]}.`;
  }
  const thu = xep(con.flatMap((u) => u.ma ?? []));
  const viTri = (u: GoiY) => { const i = u.ma ? thu.indexOf(u.ma) : -1; return i < 0 ? thu.length : i; };
  con.sort((a, b) => viTri(a) - viTri(b));
  const khac = con.filter((u, i) => u.buoc !== chinh?.buoc && con.findIndex((v) => v.buoc === u.buoc) === i);
  return { chinh, khac: khac.slice(0, 2) };
}

export const hocSau = (m: MaBuoc, kh: KeHoach, cay: CayBai): Array<{ ma: string; thieu: number }> =>
  (BUOC[m].sau ?? []).map((ma) => ({ ma, thieu: [...baiNen(cay.bai[ma].can, cay)].filter((x) => kh.tt[x] === 'con' || kh.tt[x] === 'bo').length }));

export const mocDaDat = (l: LoTrinh, kh: KeHoach): string[] =>
  MOC.filter((m) => m.cho.every((x) => l.thu.includes(x) && kh.qua.has(x))).map((m) => m.ten);

export const soTuan = (kh: KeHoach, l: LoTrinh): number => Math.ceil(kh.con / l.moiTuan);

const THEO_MANG: Record<string, { muc: LoTrinh['muc']; mang: string }> = {
  ai: { muc: 'ai', mang: 'AI' },
  database: { muc: 'tracuu', mang: 'cơ sở dữ liệu' },
  'du-lieu': { muc: 'quan', mang: 'dữ liệu' },
};
const TEN_VIEC: Record<ViecDaLam, string> = { 'ham-vong-lap': 'hàm và vòng lặp', numpy: 'NumPy', pandas: 'pandas', 'sql-group-by': 'GROUP BY trong SQL' };
export const TEN_MOC: Record<string, string> = Object.fromEntries((Object.keys(BAI_MOC) as ViecDaLam[]).map((v) => [BAI_MOC[v], TEN_VIEC[v]]));

export function tuKhaoSat(l: LoTrinh, ks: KhaoSat | null, daHoiNhanh = false): { l: LoTrinh; vi: string[] } {
  if (!ks) return { l, vi: [] };
  const vi: string[] = [];
  const mang = THEO_MANG[(ks.career_target === 'nhieu-mang' ? ks.areas[0] : ks.career_target) ?? ''];
  if (mang) vi.push(`Bạn chọn mảng ${mang.mang}, nên mẫu đầu tiên là ${MUC_TIEU[mang.muc].ten}.`);
  const viec = ks.skill_detail.filter((x): x is ViecDaLam => Object.hasOwn(BAI_MOC, x));
  if (viec.length && !daHoiNhanh) vi.push(`Bạn nói đã làm được ${viec.map((x) => TEN_VIEC[x]).join(', ')}. Các bài đó vẫn nằm trong lộ trình. Muốn bỏ qua thì bấm ô “Mình đã biết” ở trên.`);
  return { l: mang ? loTrinhMau(mang.muc, l.cho) : l, vi };
}
