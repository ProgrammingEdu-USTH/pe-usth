/**
 * GỢI Ý: một luật xếp hạng chung cho bài học, ôn lại, mini project, tập Quán Mây và đề Đấu trường.
 *
 * Hàm thuần, chạy trong trình duyệt, giải thích được. Đây là LUẬT NỀN: mô hình (mo-hinh.ts) chỉ được thay phần ước lượng
 * "người này nắm bài nào tới đâu", còn điều kiện học trước, cách chấm điểm và câu lý do vẫn ở đây. Vì vậy mô hình đoán sai
 * thì nhiều nhất là chọn mục kém hợp hơn, không đẩy ai vào bài họ chưa đủ nền.
 */
import { bao, BAI_MOC, docDoThi, ghepLoTrinh, type ViecDaLam } from '../lo-trinh/ghep.ts';
import { NUT_THEO_ID } from '../lo-trinh/tong.ts';
import { khoaBai, THOI_GIAN, type BaiRef, type GoiY, type HoSo, type KhoaBai, type UngVien } from './kieu.ts';

const DO_THI = docDoThi();

/** Khả năng đã nắm một bài, từ 0 tới 1, và căn cứ của con số đó. */
export type MucNam = { p: number; vi: 'da-vung' | 'lam-dung' | 'lam-sai' | 'da-xong' | 'tu-khai' | 'mo-hinh' | 'chua-biet' };
export type UocLuong = { nguon: 'luat' | 'mo-hinh'; nam: (b: BaiRef) => MucNam };

/**
 * [ĐỀ XUẤT] Các mức của luật nền, đặt bằng tay theo thứ tự tin cậy của bằng chứng, chưa đo trên người học: máy chấm đạt cả
 * phần > làm đúng ngay > học xong > tự khai > chưa biết gì.
 */
const MUC: Record<Exclude<MucNam['vi'], 'mo-hinh'>, number> = {
  'da-vung': 0.95, 'lam-dung': 0.9, 'da-xong': 0.75, 'tu-khai': 0.7, 'lam-sai': 0.35, 'chua-biet': 0.1,
};
/** Từ mức này trở lên thì coi là đủ để học bài đứng sau. */
export const NGUONG_NAM = 0.6;

/** Bài thuộc các phần đã đạt bài kiểm tra cuối phần. */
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
  const khai = bao((hoSo.khaoSat?.skill_detail ?? []).map((v) => BAI_MOC[v as ViecDaLam]).filter(Boolean));
  const xet = (b: BaiRef): MucNam['vi'] & keyof typeof MUC => {
    const k = khoaBai(b.khoa, b.ma);
    const t = hoSo.bai[k];
    if (vung.has(k)) return 'da-vung';
    if (t?.lanDau === 'dung') return 'lam-dung';
    if (t?.lanDau === 'sai') return 'lam-sai';
    if (t?.xong) return 'da-xong';
    return khai.has(b.ma) ? 'tu-khai' : 'chua-biet';
  };
  return { nguon: 'luat', nam: (b) => { const vi = xet(b); return { p: MUC[vi], vi }; } };
}

/** Bài còn thiếu trước khi làm được. Đã học xong bài thì không bị chặn nữa, kể cả khi còn làm sai: phần sai đi qua ôn lại. */
export function baiThieu(can: readonly BaiRef[], hoSo: HoSo, uoc: UocLuong): BaiRef[] {
  return can.filter((b) => !hoSo.bai[khoaBai(b.khoa, b.ma)]?.xong && uoc.nam(b).p < NGUONG_NAM);
}

/** Bài học cần trước cho một bài, để khai `can` của ứng viên mà không chép tay đồ thị. */
export const canCuaBai = (b: BaiRef): BaiRef[] =>
  (DO_THI.get(b.ma)?.can ?? []).map((ma) => ({ khoa: DO_THI.get(ma)!.khoa, ma }));

/** Các bài nằm trong lộ trình của mục tiêu đã chọn, kể cả bài đã học. */
function baiMucTieu(hoSo: HoSo): { ten: Set<KhoaBai>; coMucTieu: boolean } {
  const ks = hoSo.khaoSat;
  const lt = ghepLoTrinh({ mucTieu: ks?.career_target, mang: ks?.areas });
  return { ten: new Set(lt.nhom.flatMap((n) => n.bai.map((b) => khoaBai(b.khoa, b.ma)))), coMucTieu: Boolean(ks?.career_target) && !lt.duPhong };
}

const TRONG_SO = { mucTieu: 0.4, canLuyen: 0.45, vuaGio: 0.15 };

export type TuyChonXepHang = {
  uoc?: UocLuong;
  /** Tên bài để viết vào câu lý do. Không đưa thì dùng mã bài. */
  tenBai?: (b: BaiRef) => string;
};

/**
 * Xếp các ứng viên từ nên làm nhất. Ứng viên thiếu bài học trước luôn đứng sau mọi ứng viên đủ điều kiện, và nói rõ thiếu
 * bài nào. Hoà điểm thì giữ thứ tự đưa vào, nên hồ sơ trống cho ra đúng thứ tự mặc định của từng phần.
 */
export function xepHang(hoSo: HoSo, ungVien: readonly UngVien[], { uoc = uocLuongLuat(hoSo), tenBai = (b) => b.ma }: TuyChonXepHang = {}): GoiY[] {
  const muc = baiMucTieu(hoSo);
  const phutTuan = hoSo.khaoSat?.time ? THOI_GIAN[hoSo.khaoSat.time] : null;
  return ungVien
    .map((u, i) => {
      const thieu = baiThieu(u.can, hoSo, uoc);
      const nam = u.luyen.map((b) => ({ b, ...uoc.nam(b) }));
      const sai = nam.filter((x) => x.vi === 'lam-sai');
      const trung = u.luyen.filter((b) => muc.ten.has(khoaBai(b.khoa, b.ma)));
      /* Luyện thứ chưa nắm có ích hơn luyện thứ đã nắm; bài từng làm sai được tính trọn vì đã biết chắc là còn hổng. */
      const canLuyen = nam.length ? nam.reduce((s, x) => s + (x.vi === 'lam-sai' ? 1 : 1 - x.p), 0) / nam.length : 0;
      const vuaGio = !u.phut || !phutTuan ? 0.5 : Math.min(1, phutTuan / u.phut);
      const diem = TRONG_SO.mucTieu * (u.luyen.length ? trung.length / u.luyen.length : 0) + TRONG_SO.canLuyen * canLuyen + TRONG_SO.vuaGio * vuaGio;
      return { i, thieu, goiY: { loai: u.loai, id: u.id, diem: Math.round(diem * 1000) / 1000, lyDo: vietLyDo(), nguon: uoc.nguon, thieu } satisfies GoiY };

      function vietLyDo(): string {
        const conLai = (n: number) => (n > 1 ? ` và ${n - 1} bài nữa` : '');
        if (thieu.length) return `Nên học trước: ${tenBai(thieu[0])}${conLai(thieu.length)}.`;
        if (sai.length) return `Bạn từng làm sai ở bài ${tenBai(sai[0].b)}, mục này cho luyện lại đúng phần đó.`;
        if (trung.length && muc.coMucTieu) return `Luyện ${tenBai(trung[0])}, bài nằm trong lộ trình bạn chọn.`;
        if (nam.length && nam.every((x) => x.p >= NGUONG_NAM)) return `Bạn đã học ${tenBai(nam[0].b)}, mục này cho dùng lại nó trong tình huống mới.`;
        return u.can.length ? 'Bạn đã đủ bài nền để làm mục này.' : 'Bắt đầu được ngay, không cần học bài nào trước.';
      }
    })
    .sort((a, b) => Number(a.thieu.length > 0) - Number(b.thieu.length > 0) || (a.thieu.length && b.thieu.length ? a.thieu.length - b.thieu.length : 0) || b.goiY.diem - a.goiY.diem || a.i - b.i)
    .map((x) => x.goiY);
}
