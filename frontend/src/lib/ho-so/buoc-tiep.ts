/**
 * BƯỚC TIẾP THEO: đúng một bài nên mở bây giờ, kèm một câu nói vì sao. Góc học, màn kết quả khảo sát và cuối bài học cùng
 * đọc hàm này, nên không chỗ nào chỉ một bài khác.
 *
 * Đây là vòng nối giữa làm và học: câu trả lời lúc đầu đặt chỗ bắt đầu, còn kết quả làm bài thật sửa lại chỗ đó. Bắt đầu
 * quá xa thì người học vấp, và bước tiếp theo quay về đúng bài nền còn thiếu thay vì bắt làm lại từ đầu.
 */
import type { MucTieu } from '../lo-trinh/ghep.ts';
import { cauVuong, hoSoDeGoiY, uocLuongLuat, viTu } from './goi-y.ts';
import { khoaBai, lanTheoBai, maConVuong, type BaiRef, type HoSo } from './kieu.ts';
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
   * quay-lai: vấp ở một bài mà bài nền của nó chưa học. on-lai: còn bài viết mã chưa chạy đúng, và bài kế tiếp cần tới nó.
   * tiep: bài kế trên đường. bo-sot: phần sau đã xong, còn bài ở phần đầu chưa mở. xong: hết đường.
   */
  loai: 'quay-lai' | 'on-lai' | 'tiep' | 'bo-sot' | 'xong';
  bai: BaiRef | null;
  /** Bài kế trên đường khi người học không muốn quay lại hay ôn. Chỉ có ở hai loại đó; null là không còn bài nào khác. */
  ke: BaiRef | null;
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

/** Bài nền gần nhất của `ma` thoả điều kiện. */
function nenGan(ma: string, chon: (ma: string) => boolean): string | null {
  let lop = [ma];
  const daXem = new Set(lop);
  for (let i = 0; i < XA_NHAT; i++) {
    lop = lop.flatMap(canTrucTiep).filter((m) => !daXem.has(m) && daXem.add(m));
    const thay = lop.find(chon);
    if (thay) return thay;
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

  /* Bài kế trên đường. Phần đã cho thấy bằng câu trả lời thì để lại sau, trừ khi người học muốn đi từ bài 1. */
  const choThay = hoSo.tuDau ? new Set<string>() : baiDaChoThay(hoSo);
  const conLai = duong.filter((b) => !daHoc(b.ma));
  const ke = conLai.find((b) => !choThay.has(b.ma)) ?? conLai[0];
  const lui = { vap: null, truocDo: 0, ke: ke ? baiRef(ke.ma) : null };

  /* 1. Vấp khi LÀM: bài học, Đấu trường, dự án. Không tính câu hỏi nhanh, vì chỗ vấp đó đã đặt làm chỗ bắt đầu rồi. */
  const lan = lanTheoBai(hoSo.bangChung.filter((b) => b.nguon !== 'hoi-nhanh'));
  const cuaBai = (ma: string) => {
    const r = baiRef(ma);
    const ds = lan.get(khoaBai(r.khoa, ma)) ?? [];
    return { ds, vuong: maConVuong(ds), sai: ds.filter((b) => b.ketQua !== 'tu-lam') };
  };
  /* Bài nền chưa học: lấy bài vấp xa nhất trên đường. */
  for (const { ma } of [...duong].reverse()) {
    const { ds, vuong, sai } = cuaBai(ma);
    if (!ds.length || (!vuong.length && sai.length * 2 < ds.length)) continue;
    const nen = nenGan(ma, (m) => !daHoc(m) && tt(m).vi !== 'lam-dung');
    if (!nen) continue;
    const cau = vuong.length ? cauVuong(vuong) : `làm sai ${sai.length} trong ${ds.length} câu của bài`;
    return {
      ...lui, loai: 'quay-lai', bai: baiRef(nen), vap: baiRef(ma),
      lyDo: `Bạn ${cau} ${ten(ma)}. Bài đó dùng tới ${ten(nen)}, bài bạn chưa học.`,
      vi: viTu(vuong.length ? vuong : sai),
    };
  }
  /*
   * Bài nền đã học nhưng mã chưa chạy đúng, mà bài kế cần tới nó. Chỉ xét bài viết mã: trắc nghiệm sai một câu có thể là bấm
   * nhầm, và kết quả lần đầu của nó không bao giờ đổi, nên dựa vào đó thì lời nhắc ôn sẽ đứng mãi. Đạt bài kiểm tra cuối phần
   * thì cũng hết vướng.
   */
  const vuong = (ma: string) => tt(ma).vi !== 'da-vung' && cuaBai(ma).vuong.length > 0;
  const on = ke ? (vuong(ke.ma) ? ke.ma : nenGan(ke.ma, vuong)) : (duong.find((b) => vuong(b.ma))?.ma ?? null);
  if (on) {
    const ds = cuaBai(on).vuong;
    const sau = on === ke?.ma ? conLai.find((b) => b !== ke && !choThay.has(b.ma)) : ke;
    return {
      ...lui, loai: 'on-lai', bai: baiRef(on), ke: sau ? baiRef(sau.ma) : null,
      lyDo: `Bạn ${cauVuong(ds)} ${ten(on)}.${ke && on !== ke.ma ? ` Bài kế tiếp, ${ten(ke.ma)}, dùng tới phần này.` : ''}`,
      vi: viTu(ds),
    };
  }

  /* 2. Đi tiếp. */
  if (!ke) return { ...lui, loai: 'xong', bai: null, lyDo: 'Bạn đã học hết các bài trong lộ trình này.', vi: [] };
  const truocDo = conLai.indexOf(ke);
  const boSot = choThay.has(ke.ma);

  const vietLyDo = (): Pick<BuocTiep, 'lyDo' | 'vi'> => {
    const theo = (lyDo: string, vi: string[] = []) => ({ lyDo, vi });
    if (boSot) return theo(`Bạn đã học hết phần sau. Còn ${conLai.length} bài ở phần đầu bạn chưa mở.`);
    if (truocDo > 0) {
      const dat = mocDaHoi(hoSo).filter((m) => m.dat && choThay.has(m.moc.ma) && !daHoc(m.moc.ma));
      const cuoi = dat.filter((m) => m.thang.id === dat[dat.length - 1]?.thang.id).map((m) => m.moc);
      return theo(
        `Bạn trả lời đúng phần ${cuoi.map((m) => m.ten).join(', ') || 'trước đó'}. Đây là bài đầu tiên bạn chưa cho thấy là đã biết.`,
        viTu(hoSo.bangChung.filter((b) => b.nguon === 'hoi-nhanh' && cuoi.some((m) => m.ma === b.muc))),
      );
    }
    if (hoSo.khaoSat?.career_target && !duPhong) {
      const mo = conLai.length === duong.length ? 'Bài đầu tiên' : 'Bài kế tiếp';
      return theo(`${mo} trên đường tới mục tiêu bạn chọn: ${TEN_MUC_TIEU[hoSo.khaoSat.career_target].toLocaleLowerCase('vi')}.`);
    }
    return theo(conLai.length === duong.length ? 'Bài đầu tiên của lộ trình, chưa cần biết gì trước.' : 'Bài kế tiếp trong lộ trình của bạn.');
  };
  return { ...lui, ke: null, loai: boSot ? 'bo-sot' : 'tiep', bai: baiRef(ke.ma), truocDo: boSot ? 0 : truocDo, ...vietLyDo() };
}
