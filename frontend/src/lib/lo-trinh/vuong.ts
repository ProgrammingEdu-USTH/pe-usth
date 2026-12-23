/**
 * NHẮC ÔN: chỉ ra đúng câu người học từng vướng, và chỉ khi câu đó liên quan tới bài sắp học.
 *
 * VÌ SAO KỂ TỪNG CÂU. Bản trước chỉ nói "bạn vướng 3 câu", người học không kiểm được có đúng không, mà cũng không biết phải
 * xem lại chỗ nào. Giờ mỗi câu là một dòng bằng chứng của hồ sơ chung, có tên và bấm vào thì mở đúng câu đó.
 *
 * Không ghi giờ làm bài: bản nháp bài học không giữ thời điểm (`luc` là 0), nên trang không được đoán.
 *
 * Hàm thuần: không gọi mạng, không đọc nhật ký học (#105 luật 3).
 */
import { khoaBai, khoaBangChung, maConVuong, type BangChung, type HoSo, type NguonBangChung } from '../ho-so/kieu.ts';
import type { BuocTiep } from '../ho-so/buoc-tiep.ts';
import { baiNen, type CayBai, type KeHoach } from './ke-hoach.ts';

export type CauVuong = {
  /** `khoaBangChung` của dòng bằng chứng: bỏ dòng này khỏi hồ sơ thì lời nhắc phải đổi theo. */
  id: string;
  /** `id` kèm thời điểm: "mình ôn rồi" chỉ tắt lời nhắc về đúng lần này, làm lại mà vướng nữa thì nhắc lại. */
  dau: string;
  ten: string;
  /** Máy đã chạy mã của người học và mã chưa đạt. Nặng hơn một câu trắc nghiệm chọn nhầm, nên một lần là đủ để nhắc. */
  maHong: boolean;
  /** Một màn trong bài học, chứ không phải ở phần khác của web. */
  trongBai: boolean;
  /** null khi phần đó của web chưa mở thẳng được tới một mục. */
  href: string | null;
};

export type Nhac = {
  /**
   * · on-truoc  một bài nền làm sai từ nửa số câu trở lên, hoặc còn mã chạy chưa đạt: mời ôn bài đó trước;
   * · dang-lam  chính bài sắp học đang làm dở và đã vướng;
   * · quay-lai  một bài khác còn mã chạy chưa đạt, và đủ bài nền để làm lại ngay: mời quay lại đó trước. Thường là bài
   *             trong lộ trình; bài ngoài lộ trình thì chỉ khi Góc học cũng đang mời làm lại đúng bài đó;
   * · con-no    như trên nhưng còn thiếu bài nền (kèm bài nền đó), hoặc nút chính đã dành cho một bài vướng khác: nhắc thêm một dòng;
   * · ngoai     mã chạy chưa đạt ở một bài không nằm trong lộ trình: nhắc thêm một dòng, không kéo người học ra khỏi đường đã chọn;
   * · luu-y     bài đứng ngay trước có câu vướng, chưa tới mức phải ôn cả bài: chỉ mời xem lại câu đó.
   */
  kieu: 'on-truoc' | 'dang-lam' | 'quay-lai' | 'con-no' | 'ngoai' | 'luu-y';
  ma: string;
  cau: CauVuong[];
  /** Bài nền chưa học của bài đang vướng. Nhiều khi đó mới là chỗ thiếu. */
  nen?: string;
};

/** Từ hai câu vướng trở lên mới mời ôn cả bài: một câu sai có thể chỉ là bấm nhầm. [ĐỀ XUẤT, chưa đo trên người học thật] */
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
/** Phần đầu của `muc` ở Đấu trường nói đề thuộc loại nào. */
/** Trang tĩnh, mở sảnh với đúng đề đó đã chọn sẵn. Mã đề lạ thì phòng luyện mở như thường. */
const DAU_TRUONG = '/goc-hoc/may-tinh/arena.html';
const TEN_DE: Record<string, string> = { viet: 'một đề viết mã ở Đấu trường', bat: 'một đề tìm lỗi ở Đấu trường', doan: 'một câu đoán kết quả ở Đấu trường' };

function tenCau(b: BangChung, man: string): string {
  if (b.nguon === 'dau-truong') return TEN_DE[b.muc.split('/')[0]] ?? TEN_NGUON[b.nguon];
  if (b.nguon !== 'bai-hoc') return TEN_NGUON[b.nguon];
  const so = /^s2-mcq-(\d+)$/.exec(man);
  return so ? `câu trắc nghiệm ${Number(so[1]) + 1}` : (TEN_MAN[man] ?? TEN_NGUON['bai-hoc']);
}

/** Kể cả bài không bước nào dùng tới. */
export const baiTheoMa = (ma: string, cay: CayBai) => cay.bai[ma] ?? cay.ngoai[ma];

/**
 * Những mục của bài `ma` mà người học không tự làm đúng ngay lần đầu, theo thứ tự trong bài. Không tính câu hỏi nhanh: chỗ
 * vấp ở đó đã được dùng để đặt chỗ bắt đầu, kể thêm lần nữa là trách người ta vì phần họ chưa học.
 *
 * Mã chưa chạy đúng thì theo `maConVuong` của hồ sơ chung: viết được một bài mã khác của cùng bài học là hết vướng. Dùng chung
 * một luật để lộ trình, mục ôn lại và Góc học không nói ngược nhau.
 */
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

/**
 * Hai chỗ trên thẻ gợi ý: `chinh` thay luôn thẻ (ôn trước, học tiếp hoặc quay lại bài đang vướng), `phu` là nhiều nhất một
 * dòng thêm bên dưới. Hơn thế thì người mới không biết nhìn vào đâu.
 *
 * `moi` là lời mời chung của cả web (`moiChung`). Có nó thì chỉ đúng bài nó mời làm lại mới được thay nút chính, dù bài đó nằm
 * ngoài lộ trình; bài vướng khác xuống dòng phụ. Không có luật này thì Góc học mời một bài, lộ trình mời bài khác.
 *
 * Kết quả lần đầu không mất đi khi học lại, nên người học tự bấm "mình ôn rồi" (`daOn`) để khỏi bị nhắc mãi. Vướng nhẹ chỉ
 * nhắc khi bài đó đứng NGAY TRƯỚC bài sắp học: nhắc theo cả chuỗi bài nền thì một câu sai ở bài đầu khoá theo người học
 * tới tận bài cuối. Mã chạy chưa đạt thì khác: làm lại cho đạt là dòng đó tự mất, nên ở đâu cũng nhắc. Riêng bước người học
 * đã bỏ khỏi lộ trình thì im, vì họ đã nói là không cần.
 *
 * VÌ SAO QUAY LẠI BÀI DỞ TRƯỚC. Bản đầu để nút chính mời bài kế tiếp theo thứ tự bước, dòng nhắc nằm nhỏ bên dưới: người học
 * xong 13 bài Python, kẹt ở bài 14, lại được nút vàng đưa sang khoá Database. Bấm "Để sau" thì thẻ trở lại bài kế tiếp.
 */
export function nhacViVuong(ma: string | null | undefined, cay: CayBai, hs: HoSo, kh: KeHoach, daOn: readonly string[] = [], moi: BuocTiep | null = null): { chinh: Nhac | null; phu: Nhac | null } {
  const can = ma ? cay.bai[ma].can : [], nen = baiNen(can, cay);
  /* Đạt bài kiểm tra cuối phần thì câu trắc nghiệm sai cũ của phần đó coi như xong. Mã chạy chưa đạt thì vẫn còn: bài kiểm tra
     đó không bắt viết dòng mã nào. Cùng luật với gợi ý chung (`uocLuongLuat`), không thì Góc học mời quay lại mà trang này im. */
  const conVuong = (x: string) => {
    const vung = hs.phanVung.includes(baiTheoMa(x, cay).nut);
    return cauVuong(x, cay, hs).filter((c) => !daOn.includes(c.dau) && (!vung || c.maHong));
  };
  /* Gần bài sắp học nhất đứng đầu. */
  const vuong = [...cay.thu].reverse().map((x) => ({ x, cau: conVuong(x) })).filter((u) => u.cau.length > 0);
  const cua = vuong.filter(({ x }) => nen.has(x));

  /* Bây giờ vẫn chưa làm được đứng trước hai câu sai lần đầu, vì hai câu đó có thể đã làm lại được rồi. */
  const nang = cua.find(({ cau }) => cau[0].maHong) ?? cua.find(({ x, cau }) => cau.length >= NGUONG_ON && hs.bai[khoaBai(cay.bai[x].khoa, x)]?.lanDau === 'sai');
  const day = ma ? conVuong(ma) : [], dangLam: Nhac | null = day.length ? { kieu: 'dang-lam', ma: ma!, cau: day } : null;
  /* Mã hỏng ở chính bài sắp học đứng trước bài nền, đúng thứ tự của `buocTiep`: không thì Đấu trường và Playground chỉ một bài, lộ trình chỉ bài khác. */
  const gan: Nhac | null = !day[0]?.maHong && nang ? { kieu: 'on-truoc', ma: nang.x, cau: nang.cau } : dangLam;

  /*
   * Nhiều bài còn nợ thì bài đang học dở đứng trước, cùng lý do trên; bản nháp bài học không giữ thời điểm (0), nên xếp theo thời
   * điểm thì một đề Đấu trường cũ luôn thắng. Sau đó lấy lần gần nhất, hoà thì bài đứng trước.
   */
  const dangDo = (u: (typeof vuong)[number]) => Number(kh.tt[u.x] === 'con' && u.cau.some((c) => c.maHong && c.trongBai));
  const trong = new Set(Object.values(kh.cuaBuoc).flat()), khiNao = new Map(hs.bangChung.map((b) => [khoaBangChung(b), b.luc]));
  const luc = (cau: CauVuong[]) => Math.max(...cau.map((c) => (c.maHong ? khiNao.get(c.id)! : 0)));
  const moiNhat = (ds: typeof vuong) => ds.filter(({ cau }) => cau[0]?.maHong).sort((a, b) => dangDo(b) - dangDo(a) || luc(b.cau) - luc(a.cau));
  const [no, noNua] = moiNhat(vuong.filter(({ x }) => x !== gan?.ma && trong.has(x)).reverse());
  const chuaHoc = no ? [...baiNen(cay.bai[no.x].can, cay)].filter((x) => kh.tt[x] === 'con') : [];
  const cauMa = (cau: CauVuong[]) => cau.filter((c) => c.maHong);
  /* `kh.nha` có cả bài của bước đã bỏ, nên "không có nhà" nghĩa là không bước nào người học từng chọn hay bỏ dùng tới. */
  const [ngoai] = moiNhat([...cay.thu.filter((x) => !trong.has(x) && !kh.nha[x] && x !== ma), ...Object.keys(cay.ngoai)].map((x) => ({ x, cau: conVuong(x) })));
  const nhacNgoai: Nhac | null = ngoai ? { kieu: 'ngoai', ma: ngoai.x, cau: cauMa(ngoai.cau), ...(moi?.loai === 'quay-lai' && moi.vap?.ma === ngoai.x && baiTheoMa(moi.bai!.ma, cay) ? { nen: moi.bai!.ma } : {}) } : null;
  const duocMoi = (x: string) => !moi || (moi.loai === 'on-lai' && moi.bai!.ma === x);
  /* Chỉ xét bài nền trực tiếp: đã học hết chúng thì một bài xa hơn còn sót không cản việc làm lại, cùng luật với `buocTiep`. */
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
