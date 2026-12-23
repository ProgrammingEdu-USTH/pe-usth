/**
 * BƯỚC TIẾP THEO: đúng một bài nên mở bây giờ, kèm một câu nói vì sao. Góc học, màn kết quả khảo sát và cuối bài học cùng
 * đọc hàm này, nên không chỗ nào chỉ một bài khác.
 *
 * Đây là vòng nối giữa làm và học: câu trả lời lúc đầu đặt chỗ bắt đầu, còn kết quả làm bài thật sửa lại chỗ đó. Bắt đầu
 * quá xa thì người học vấp, và bước tiếp theo quay về đúng bài nền còn thiếu thay vì bắt làm lại từ đầu.
 */
import type { MucTieu } from '../lo-trinh/ghep.ts';
import { hoSoDeGoiY, uocLuongLuat, viTu } from './goi-y.ts';
import { khoaBai, type BaiRef, type BangChung, type HoSo } from './kieu.ts';
import { baiDaChoThay, baiRef, canTrucTiep, duongHoc, mocDaHoi } from './thang.ts';

export const TEN_MUC_TIEU: Record<MucTieu, string> = {
  'du-lieu': 'Làm việc với dữ liệu',
  ai: 'Hiểu và xây mô hình AI',
  database: 'Làm việc với cơ sở dữ liệu',
  'mon-hoc': 'Theo kịp môn ở trường',
  'nhieu-mang': 'Thử nhiều mảng',
};

export type BuocTiep = {
  /**
   * quay-lai: vừa vấp ở một bài mà bài nền của nó chưa học. tiep: bài kế trên đường. bo-sot: phần sau đã xong, còn bài ở
   * phần đầu chưa mở. xong: hết đường.
   */
  loai: 'quay-lai' | 'tiep' | 'bo-sot' | 'xong';
  bai: BaiRef | null;
  lyDo: string;
  /** Bài đang vấp, chỉ có ở `quay-lai`. */
  vap: BaiRef | null;
  /** Số bài đứng trước `bai` trên đường mà người học chưa mở. Chúng vẫn nằm trong lộ trình. */
  truocDo: number;
  /** Mã những lần làm mà `lyDo` đang nói tới, như `GoiY.vi`. Rỗng: lý do dựa vào khảo sát hoặc thứ tự mặc định. */
  vi: string[];
};

/** Đi ngược tối đa ngần này bước tìm bài nền. Xa hơn thì chỗ hổng không còn chắc là nguyên nhân của lần vấp. */
const XA_NHAT = 2;

function nenConThieu(ma: string, daHoc: (ma: string) => boolean, daCoBangChung: (ma: string) => boolean): string | null {
  let lop = [ma];
  const daXem = new Set(lop);
  for (let i = 0; i < XA_NHAT; i++) {
    lop = lop.flatMap(canTrucTiep).filter((m) => !daXem.has(m) && daXem.add(m));
    const thieu = lop.find((m) => !daHoc(m) && !daCoBangChung(m));
    if (thieu) return thieu;
  }
  return null;
}

export function buocTiep(hoSoDu: HoSo, tenBai: (b: BaiRef) => string = (b) => b.ma): BuocTiep {
  const hoSo = hoSoDeGoiY(hoSoDu);
  const { bai: duong, duPhong } = duongHoc(hoSo.khaoSat);
  const uoc = uocLuongLuat(hoSo);
  const tt = (ma: string) => {
    const r = baiRef(ma);
    return { ...uoc.nam(r), xong: hoSo.bai[khoaBai(r.khoa, ma)]?.xong ?? false };
  };
  const daHoc = (ma: string) => tt(ma).xong || tt(ma).vi === 'da-vung';
  const ten = (ma: string) => tenBai(baiRef(ma));

  /* 1. Vấp khi LÀM: bài học, Đấu trường, dự án. Không tính câu hỏi nhanh, vì chỗ vấp đó đã đặt làm chỗ bắt đầu rồi. Lấy
     bài xa nhất trên đường. */
  const vap = new Map<string, { sai: BangChung[]; tong: number }>();
  for (const b of hoSo.bangChung) {
    if (b.nguon === 'hoi-nhanh') continue;
    for (const { ma } of b.bai) {
      const v = vap.get(ma) ?? { sai: [], tong: 0 };
      vap.set(ma, { sai: b.ketQua === 'tu-lam' ? v.sai : [...v.sai, b], tong: v.tong + 1 });
    }
  }
  for (const { ma } of [...duong].reverse()) {
    const v = vap.get(ma);
    if (!v || v.sai.length * 2 < v.tong) continue;
    const nen = nenConThieu(ma, daHoc, (m) => tt(m).vi === 'lam-dung');
    if (!nen) continue;
    return {
      loai: 'quay-lai', bai: baiRef(nen), vap: baiRef(ma), truocDo: 0,
      lyDo: `Bạn làm sai ${v.sai.length} trong ${v.tong} câu của bài ${ten(ma)}. Bài đó dùng tới ${ten(nen)}, bài bạn chưa học.`,
      vi: viTu(v.sai),
    };
  }

  /* 2. Bài kế trên đường. Phần đã cho thấy bằng câu trả lời thì để lại sau, trừ khi người học muốn đi từ bài 1. */
  const choThay = hoSo.tuDau ? new Set<string>() : baiDaChoThay(hoSo);
  const conLai = duong.filter((b) => !daHoc(b.ma));
  const ke = conLai.find((b) => !choThay.has(b.ma)) ?? conLai[0];
  if (!ke) return { loai: 'xong', bai: null, vap: null, truocDo: 0, lyDo: 'Bạn đã học hết các bài trong lộ trình này.', vi: [] };
  const truocDo = conLai.indexOf(ke);
  const boSot = choThay.has(ke.ma);

  const vietLyDo = (): Pick<BuocTiep, 'lyDo' | 'vi'> => {
    const theo = (lyDo: string, vi: string[] = []) => ({ lyDo, vi });
    if (boSot) return theo(`Bạn đã học hết phần sau. Còn ${conLai.length} bài ở phần đầu bạn chưa mở.`);
    if (truocDo > 0) {
      const dat = mocDaHoi(hoSo).filter((m) => m.dat && choThay.has(m.moc.ma) && !daHoc(m.moc.ma));
      const cuoi = dat.filter((m) => m.thang.id === dat[dat.length - 1]?.thang.id).map((m) => m.moc);
      return theo(
        `Bạn trả lời đúng phần ${cuoi.map((m) => m.ten).join(', ') || 'trước đó'}. Đây là bài đầu tiên sau phần đó.`,
        viTu(hoSo.bangChung.filter((b) => b.nguon === 'hoi-nhanh' && cuoi.some((m) => m.ma === b.muc))),
      );
    }
    if (hoSo.khaoSat?.career_target && !duPhong) {
      const mo = conLai.length === duong.length ? 'Bài đầu tiên' : 'Bài kế tiếp';
      return theo(`${mo} trên đường tới mục tiêu bạn chọn: ${TEN_MUC_TIEU[hoSo.khaoSat.career_target].toLocaleLowerCase('vi')}.`);
    }
    return theo(conLai.length === duong.length ? 'Bài đầu tiên của lộ trình, chưa cần biết gì trước.' : 'Bài kế tiếp trong lộ trình của bạn.');
  };
  return { loai: boSot ? 'bo-sot' : 'tiep', bai: baiRef(ke.ma), vap: null, truocDo: boSot ? 0 : truocDo, ...vietLyDo() };
}
