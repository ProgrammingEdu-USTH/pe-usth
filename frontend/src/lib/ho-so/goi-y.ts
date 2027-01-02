import { docDoThi } from '../lo-trinh/ghep.ts';
import { NUT_THEO_ID } from '../lo-trinh/tong.ts';
import { HO_SO_TRONG, khoaBai, khoaBangChung, lanTheoBai, maConVuong, THOI_GIAN, type BaiRef, type BangChung, type GoiY, type HoSo, type KhoaBai, type UngVien } from './kieu.ts';
import { baiConKhai, duongHoc, MOC_THEO_MA } from './thang.ts';

const DO_THI = docDoThi();

export type MucNam = { p: number; vi: 'da-vung' | 'lam-dung' | 'lam-sai' | 'da-xong' | 'tu-khai' | 'mo-hinh' | 'chua-biet' };
export type UocLuong = { nguon: 'luat' | 'mo-hinh'; nam: (b: BaiRef) => MucNam };

const MUC: Record<Exclude<MucNam['vi'], 'mo-hinh'>, number> = {
  'da-vung': 0.95, 'lam-dung': 0.9, 'da-xong': 0.75, 'tu-khai': 0.7, 'lam-sai': 0.35, 'chua-biet': 0.1,
};
export const NGUONG_NAM = 0.6;

function baiVung(phanVung: readonly string[]): Set<KhoaBai> {
  const ra = new Set<KhoaBai>();
  for (const id of phanVung) {
    const nut = NUT_THEO_ID[id];
    if (nut) for (const b of DO_THI.values()) if (b.khoa === nut.khoa && nut.phan.includes(b.phan)) ra.add(khoaBai(b.khoa, b.ma));
  }
  return ra;
}

export function uocLuongLuat(hoSo: HoSo): UocLuong {
  const vung = baiVung(hoSo.phanVung);
  const lan = lanTheoBai(hoSo.bangChung);
  const khai = baiConKhai(hoSo);
  const xet = (b: BaiRef): MucNam['vi'] & keyof typeof MUC => {
    const k = khoaBai(b.khoa, b.ma);
    const t = hoSo.bai[k];
    if (vung.has(k)) return maConVuong(lan.get(k) ?? []).length ? 'lam-sai' : 'da-vung';
    if (t?.lanDau === 'dung') return 'lam-dung';
    if (t?.lanDau === 'sai') return 'lam-sai';
    if (t?.xong) return 'da-xong';
    return khai.has(b.ma) ? 'tu-khai' : 'chua-biet';
  };
  return { nguon: 'luat', nam: (b) => { const vi = xet(b); return { p: MUC[vi], vi }; } };
}

export function baiThieu(can: readonly BaiRef[], hoSo: HoSo, uoc: UocLuong): BaiRef[] {
  return can.filter((b) => !hoSo.bai[khoaBai(b.khoa, b.ma)]?.xong && uoc.nam(b).p < NGUONG_NAM);
}

export const canCuaBai = (b: BaiRef): BaiRef[] =>
  (DO_THI.get(b.ma)?.can ?? []).map((ma) => ({ khoa: DO_THI.get(ma)!.khoa, ma }));

function baiMucTieu(hoSo: HoSo): { ten: Set<KhoaBai>; coMucTieu: boolean } {
  const d = duongHoc(hoSo.khaoSat);
  return { ten: new Set(d.bai.map((b) => khoaBai(b.khoa, b.ma))), coMucTieu: Boolean(hoSo.khaoSat?.career_target) && !d.duPhong };
}

export function hoSoDeGoiY(hoSo: HoSo): HoSo {
  if (!hoSo.tatGoiY) return hoSo;
  const bai = Object.fromEntries(Object.entries(hoSo.bai).filter(([, t]) => t!.xong).map(([k]) => [k, { xong: true, dung: 0, sai: 0, lanDau: null }]));
  return { ...HO_SO_TRONG, bai, tatGoiY: true };
}

export const viTu = (ds: readonly BangChung[]): string[] => [...ds].sort((a, b) => b.luc - a.luc).map(khoaBangChung);

export const cauVuong = (vuong: readonly BangChung[]): string => `còn ${vuong.length} bài viết mã chưa chạy đúng ở bài`;

const TRONG_SO = { mucTieu: 0.4, canLuyen: 0.45, vuaGio: 0.15 };

export type TuyChonXepHang = {
  uoc?: UocLuong;
  tenBai?: (b: BaiRef) => string;
};

export function xepHang(hoSoDu: HoSo, ungVien: readonly UngVien[], { uoc, tenBai = (b) => b.ma }: TuyChonXepHang = {}): GoiY[] {
  const hoSo = hoSoDeGoiY(hoSoDu);
  uoc ??= uocLuongLuat(hoSo);
  const muc = baiMucTieu(hoSo);
  const phutTuan = hoSo.khaoSat?.time ? THOI_GIAN[hoSo.khaoSat.time] : null;
  const lan = lanTheoBai(hoSo.bangChung);
  const dem = (b: BaiRef, kieu: 'dung' | 'sai', ten: string) => {
    const tat = lan.get(khoaBai(b.khoa, b.ma)) ?? [];
    const { dung: soDung = 0, sai: soSai = 0 } = hoSo.bai[khoaBai(b.khoa, b.ma)] ?? {};
    if (!tat.length) return { cau: `làm ${kieu === 'dung' ? 'đúng' : 'sai'} ${kieu === 'dung' ? soDung : soSai} trong ${soDung + soSai} câu của bài ${ten}`, vi: [] };
    const cua = tat.filter((x) => x.nguon !== 'hoi-nhanh');
    const vuong = maConVuong(cua);
    if (vuong.length && kieu === 'sai') return { cau: `${cauVuong(vuong)} ${ten}`, vi: viTu(vuong) };
    const dung = cua.filter((x) => (x.ketQua === 'tu-lam') === (kieu === 'dung'));
    if (dung.length) return { cau: `làm ${kieu === 'dung' ? 'đúng' : 'sai'} ${dung.length} trong ${cua.length} câu của bài ${ten}`, vi: viTu(dung) };
    const hoi = tat.filter((x) => x.nguon === 'hoi-nhanh');
    const phan = `câu hỏi ngắn về ${MOC_THEO_MA[b.ma]?.moc.ten ?? ten}`;
    const lanHai = hoi.some((x) => x.ketQua === 'sai-lan-dau');
    return { cau: lanHai ? `trả lời đúng ${phan} ở lần thứ hai` : `${kieu === 'dung' ? 'trả lời đúng' : 'chưa trả lời được'} ${phan}`, vi: viTu(hoi) };
  };
  return ungVien
    .map((u, i) => {
      const thieu = baiThieu(u.can, hoSo, uoc);
      const nam = u.luyen.map((b) => ({ b, ...uoc.nam(b) }));
      const sai = nam.filter((x) => x.vi === 'lam-sai');
      const trung = u.luyen.filter((b) => muc.ten.has(khoaBai(b.khoa, b.ma)));
      const canLuyen = nam.length ? nam.reduce((s, x) => s + (x.vi === 'lam-sai' ? 1 : 1 - x.p), 0) / nam.length : 0;
      const vuaGio = !u.phut || !phutTuan ? 0.5 : Math.min(1, phutTuan / u.phut);
      const diem = TRONG_SO.mucTieu * (u.luyen.length ? trung.length / u.luyen.length : 0) + TRONG_SO.canLuyen * canLuyen + TRONG_SO.vuaGio * vuaGio;
      return { i, thieu, goiY: { loai: u.loai, id: u.id, diem: Math.round(diem * 1000) / 1000, nguon: uoc.nguon, thieu, ...vietLyDo() } satisfies GoiY };

      function vietLyDo(): Pick<GoiY, 'lyDo' | 'vi'> {
        const theo = (lyDo: string, vi: string[] = []) => ({ lyDo, vi });
        if (thieu.length) {
          const truoc = `Nên học trước: ${tenBai(thieu[0])}${thieu.length > 1 ? ` và ${thieu.length - 1} bài nữa` : ''}.`;
          if (uoc!.nam(thieu[0]).vi !== 'lam-sai') return theo(truoc);
          const d = dem(thieu[0], 'sai', 'đó');
          return theo(`${truoc} Bạn ${d.cau}.`, d.vi);
        }
        if (sai.length) {
          const { b } = sai.find((x) => maConVuong(lan.get(khoaBai(x.b.khoa, x.b.ma)) ?? []).length) ?? sai[0];
          const d = dem(b, 'sai', tenBai(b));
          return theo(`Bạn ${d.cau}. Mục này cho luyện lại đúng phần đó.`, d.vi);
        }
        if (!u.can.length && nam.length && nam.every((x) => x.vi === 'chua-biet')) {
          return theo(`Bắt đầu được ngay, không cần học bài nào trước.${trung.length && muc.coMucTieu ? ' Phần nó nói tới có trong lộ trình bạn chọn, ở đoạn sau.' : ''}`);
        }
        if (trung.length && muc.coMucTieu) return theo(`Luyện ${tenBai(trung[0])}, bài nằm trong lộ trình bạn chọn.`);
        if (nam.length && nam.every((x) => x.p >= NGUONG_NAM)) {
          if (nam[0].vi !== 'lam-dung') return theo(`Bạn đã học ${tenBai(nam[0].b)}. Mục này cho dùng lại nó trong tình huống mới.`);
          const d = dem(nam[0].b, 'dung', tenBai(nam[0].b));
          return theo(`Bạn ${d.cau}. Mục này cho dùng lại nó trong tình huống mới.`, d.vi);
        }
        return theo(u.can.length ? 'Bạn đã đủ bài nền để làm mục này.' : 'Bắt đầu được ngay, không cần học bài nào trước.');
      }
    })
    .sort((a, b) => Number(a.thieu.length > 0) - Number(b.thieu.length > 0) || (a.thieu.length && b.thieu.length ? a.thieu.length - b.thieu.length : 0) || b.goiY.diem - a.goiY.diem || a.i - b.i)
    .map((x) => x.goiY);
}
