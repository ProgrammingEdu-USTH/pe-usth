import { khoaBai, khoaBangChung, maConVuong, type BangChung, type HoSo, type NguonBangChung } from '../ho-so/kieu.ts';
import type { BuocTiep } from '../ho-so/buoc-tiep.ts';
import { baiNen, type CayBai, type KeHoach } from './ke-hoach.ts';

export type CauVuong = {
  id: string;
  dau: string;
  ten: string;
  maHong: boolean;
  trongBai: boolean;
  href: string | null;
};

export type Nhac = {
  kieu: 'on-truoc' | 'dang-lam' | 'quay-lai' | 'con-no' | 'ngoai' | 'luu-y';
  ma: string;
  cau: CauVuong[];
  nen?: string;
};

export const NGUONG_ON = 2;

const TEN_MAN: Record<string, string> = {
  's1-predict': 'câu dự đoán kết quả',
  's2-classify': 'câu phân loại',
  's2-self': 'câu tự giải thích',
  's3-scaffold': 'phần ghép mã',
  's3-trace': 'bảng theo dõi biến',
  's3-counter': 'câu dự đoán lại',
  's4-sandbox': 'bài tự viết mã',
};
const TEN_NGUON: Record<NguonBangChung, string> = {
  'bai-hoc': 'một câu trong bài',
  'hoi-nhanh': 'một câu hỏi nhanh',
  'quan-may': 'một tập Quán Mây',
  playground: 'một bài ở Playground',
  'dau-truong': 'một đề ở Đấu trường',
};
const DAU_TRUONG = '/goc-hoc/may-tinh/arena.html';
const TEN_DE: Record<string, string> = { viet: 'một đề viết mã ở Đấu trường', bat: 'một đề tìm lỗi ở Đấu trường', doan: 'một câu đoán kết quả ở Đấu trường' };

function tenCau(b: BangChung, man: string): string {
  if (b.nguon === 'dau-truong') return TEN_DE[b.muc.split('/')[0]] ?? TEN_NGUON[b.nguon];
  if (b.nguon !== 'bai-hoc') return TEN_NGUON[b.nguon];
  const so = /^s2-mcq-(\d+)$/.exec(man);
  return so ? `câu trắc nghiệm ${Number(so[1]) + 1}` : (TEN_MAN[man] ?? TEN_NGUON['bai-hoc']);
}

export const baiTheoMa = (ma: string, cay: CayBai) => cay.bai[ma] ?? cay.ngoai[ma];

export function cauVuong(ma: string, cay: CayBai, hs: HoSo): CauVuong[] {
  const bai = baiTheoMa(ma, cay);
  const lan = hs.bangChung.filter((b) => b.nguon !== 'hoi-nhanh' && b.bai.some((r) => r.khoa === bai.khoa && r.ma === ma));
  const maVuong = new Set(maConVuong(lan));
  return lan
    .filter((b) => (b.kieu === 'chay-ma' && b.ketQua === 'chua-duoc' ? maVuong.has(b) : b.ketQua !== 'tu-lam'))
    .map((b) => {
      const man = b.muc.slice(b.muc.lastIndexOf('/') + 1);
      return {
        id: khoaBangChung(b), dau: `${khoaBangChung(b)}@${b.luc}`, ten: tenCau(b, man), maHong: maVuong.has(b),
        trongBai: b.nguon === 'bai-hoc',
        href: b.nguon === 'bai-hoc' ? `${bai.href}&man=${encodeURIComponent(man)}` : b.nguon === 'dau-truong' ? `${DAU_TRUONG}#muc=${encodeURI(b.muc)}` : null,
      };
    })
    .sort((a, b) => Number(b.maHong) - Number(a.maHong) || a.id.localeCompare(b.id, 'en', { numeric: true }));
}

export function nhacViVuong(ma: string | null | undefined, cay: CayBai, hs: HoSo, kh: KeHoach, daOn: readonly string[] = [], moi: BuocTiep | null = null): { chinh: Nhac | null; phu: Nhac | null } {
  const can = ma ? cay.bai[ma].can : [], nen = baiNen(can, cay);
  const conVuong = (x: string) => {
    const vung = hs.phanVung.includes(baiTheoMa(x, cay).nut);
    return cauVuong(x, cay, hs).filter((c) => !daOn.includes(c.dau) && (!vung || c.maHong));
  };
  const vuong = [...cay.thu].reverse().map((x) => ({ x, cau: conVuong(x) })).filter((u) => u.cau.length > 0);
  const cua = vuong.filter(({ x }) => nen.has(x));

  const nang = cua.find(({ cau }) => cau[0].maHong) ?? cua.find(({ x, cau }) => cau.length >= NGUONG_ON && hs.bai[khoaBai(cay.bai[x].khoa, x)]?.lanDau === 'sai');
  const day = ma ? conVuong(ma) : [], dangLam: Nhac | null = day.length ? { kieu: 'dang-lam', ma: ma!, cau: day } : null;
  const gan: Nhac | null = !day[0]?.maHong && nang ? { kieu: 'on-truoc', ma: nang.x, cau: nang.cau } : dangLam;

  const dangDo = (u: (typeof vuong)[number]) => Number(kh.tt[u.x] === 'con' && u.cau.some((c) => c.maHong && c.trongBai));
  const trong = new Set(Object.values(kh.cuaBuoc).flat()), khiNao = new Map(hs.bangChung.map((b) => [khoaBangChung(b), b.luc]));
  const luc = (cau: CauVuong[]) => Math.max(...cau.map((c) => (c.maHong ? khiNao.get(c.id)! : 0)));
  const moiNhat = (ds: typeof vuong) => ds.filter(({ cau }) => cau[0]?.maHong).sort((a, b) => dangDo(b) - dangDo(a) || luc(b.cau) - luc(a.cau));
  const [no, noNua] = moiNhat(vuong.filter(({ x }) => x !== gan?.ma && trong.has(x)).reverse());
  const chuaHoc = no ? [...baiNen(cay.bai[no.x].can, cay)].filter((x) => kh.tt[x] === 'con') : [];
  const cauMa = (cau: CauVuong[]) => cau.filter((c) => c.maHong);
  const [ngoai] = moiNhat([...cay.thu.filter((x) => !trong.has(x) && !kh.nha[x] && x !== ma), ...Object.keys(cay.ngoai)].map((x) => ({ x, cau: conVuong(x) })));
  const nhacNgoai: Nhac | null = ngoai ? { kieu: 'ngoai', ma: ngoai.x, cau: cauMa(ngoai.cau), ...(moi?.loai === 'quay-lai' && moi.vap?.ma === ngoai.x && baiTheoMa(moi.bai!.ma, cay) ? { nen: moi.bai!.ma } : {}) } : null;
  const duocMoi = (x: string) => !moi || (moi.loai === 'on-lai' && moi.bai!.ma === x);
  const thieuNen = !!no && cay.bai[no.x].can.some((x) => kh.tt[x] === 'con');
  if (no && !thieuNen && !gan?.cau[0].maHong && duocMoi(no.x)) return { chinh: { kieu: 'quay-lai', ma: no.x, cau: no.cau }, phu: noNua ? { kieu: 'con-no', ma: noNua.x, cau: cauMa(noNua.cau) } : nhacNgoai };

  if (moi && !no && ngoai && !gan?.cau[0].maHong && duocMoi(ngoai.x)) return { chinh: { kieu: 'quay-lai', ma: ngoai.x, cau: ngoai.cau }, phu: null };
  if (no) {
    const thieu = cay.thu.find((x) => x !== ma && chuaHoc.includes(x) && cay.bai[x].can.every((c) => kh.tt[c] !== 'con'));
    return { chinh: gan, phu: { kieu: 'con-no', ma: no.x, cau: cauMa(no.cau), ...(thieu ? { nen: thieu } : {}) } };
  }
  if (nhacNgoai) return { chinh: gan, phu: nhacNgoai };
  const nhe = gan ? (gan.kieu === 'dang-lam' ? nang : undefined) : cua.find(({ x }) => can.includes(x));
  return { chinh: gan, phu: nhe ? { kieu: 'luu-y', ma: nhe.x, cau: nhe.cau } : null };
}
