/**
 * BƯỚC TIẾP THEO: đúng một bài nên mở bây giờ, kèm một câu nói vì sao. Góc học, màn kết quả khảo sát và cuối bài học cùng
 * đọc hàm này, nên không chỗ nào chỉ một bài khác.
 *
 * Đây là vòng nối giữa làm và học: câu trả lời lúc đầu đặt chỗ bắt đầu, còn kết quả làm bài thật sửa lại chỗ đó. Bắt đầu
 * quá xa thì người học vấp, và bước tiếp theo quay về đúng bài nền còn thiếu thay vì bắt làm lại từ đầu.
 */
import { bao, docDoThi, type MucTieu } from '../lo-trinh/ghep.ts';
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
   * quay-lai: vấp ở một bài mà bài nền của nó chưa học; `bai` là bài đầu tiên học được ngay trong phần nền đó.
   * on-lai: còn bài viết mã chưa chạy đúng, và bài kế tiếp cần tới nó hoặc người học đang làm dở nó (khi đó `bai` có thể nằm ngoài đường tới mục tiêu, hoặc xa trước bài kế).
   * tiep: bài kế trên đường. bo-sot: phần sau đã xong, còn bài ở phần đầu chưa mở. xong: hết đường.
   */
  loai: 'quay-lai' | 'on-lai' | 'tiep' | 'bo-sot' | 'xong';
  bai: BaiRef | null;
  /**
   * Bài đi tiếp khi người học không muốn quay lại hay ôn. Chỉ có ở hai loại đó; null là không còn bài nào khác. Thường là bài
   * kế trên đường; khi `quay-lai` đã mời đúng bài kế đó thì đây là bài đang vấp, để người học làm tiếp.
   */
  ke: BaiRef | null;
  lyDo: string;
  /** Bài đang vấp, chỉ có ở `quay-lai`. */
  vap: BaiRef | null;
  /** Số bài đứng trước `bai` trên đường mà người học chưa mở. Chúng vẫn nằm trong lộ trình. */
  truocDo: number;
  /** Mã những lần làm mà `lyDo` đang nói tới, như `GoiY.vi`. Rỗng: lý do dựa vào khảo sát hoặc thứ tự mặc định. */
  vi: string[];
};

/** Chỉ hạ chữ cái đầu: "AI" viết thường thành "ai", một từ khác hẳn. */
const chuThuongDau = (s: string) => s[0].toLocaleLowerCase('vi') + s.slice(1);

/** Khoá Python gồm nhiều mảng (PY, NP, PD, VZ), nhận ra bằng chữ đầu của mã bài. Khoá khác thì cả khoá là một mảng. */
const mangCua = (ma: string) => { const { khoa } = baiRef(ma); return khoa === 'python_advanced' ? ma.replace(/\d+$/, '') : khoa; };

/** Mọi bài của bốn khoá, theo thứ tự trong từng khoá. */
const THU_TU = [...docDoThi().values()];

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
  const viTri = new Map(duong.map((b, i) => [b.ma, i]));
  /* Đổi mục tiêu sau khi trả lời thì mốc có thể không còn trên đường, mà phần nó bao trùm vẫn còn: giữ mốc nào chạm tới đường này. */
  const dat = hoSo.tuDau ? [] : mocDaHoi(hoSo).filter((m) => m.dat).map((m) => ({ ...m, phu: bao([m.moc.ma]) })).filter((m) => duong.some((b) => m.phu.has(b.ma)));
  /*
   * Mốc đã qua cho phép đứng sau nó để học tiếp, kể cả khi trước nó còn vài bài nhánh mà mốc không dùng tới. Không có luật này
   * thì một bài nhánh không có câu hỏi nào ghim chỗ bắt đầu lại, trả lời đúng thêm bao nhiêu cũng vậy. Các bài nhánh vẫn nằm
   * trong lộ trình, và mở ra trước khi có bài nào cần tới chúng.
   */
  const qua = (m: (typeof dat)[number], ma: string) => m.phu.has(ma) || (mangCua(ma) === mangCua(m.moc.ma) && viTri.get(ma)! < (viTri.get(m.moc.ma) ?? 0));
  const nhanh = new Set(conLai.filter((b) => !choThay.has(b.ma) && dat.some((m) => qua(m, b.ma))).map((b) => b.ma));
  const dich = conLai.find((b) => !choThay.has(b.ma) && !nhanh.has(b.ma));
  const nenCuaDich = dich && bao([dich.ma]);
  const ke = (nenCuaDich && conLai.find((b) => nhanh.has(b.ma) && nenCuaDich.has(b.ma))) || dich || conLai.find((b) => !choThay.has(b.ma)) || conLai[0];
  const lui = { vap: null, truocDo: 0, ke: ke ? baiRef(ke.ma) : null };

  /* 1. Vấp khi LÀM: bài học, Đấu trường, dự án. Không tính câu hỏi nhanh, vì chỗ vấp đó đã đặt làm chỗ bắt đầu rồi. */
  const lan = lanTheoBai(hoSo.bangChung.filter((b) => b.nguon !== 'hoi-nhanh'));
  const cuaBai = (ma: string) => {
    const r = baiRef(ma);
    const ds = lan.get(khoaBai(r.khoa, ma)) ?? [];
    return { ds, vuong: maConVuong(ds), sai: ds.filter((b) => b.ketQua !== 'tu-lam') };
  };
  const chuaCo = (m: string) => !daHoc(m) && tt(m).vi !== 'lam-dung';
  /* Bài nền chưa học: lấy bài vấp xa nhất trên đường. */
  for (const { ma } of [...duong].reverse()) {
    const { ds, vuong, sai } = cuaBai(ma);
    if (!ds.length || (!vuong.length && sai.length * 2 < ds.length)) continue;
    const nen = nenGan(ma, chuaCo);
    if (!nen) continue;
    /* Bài nền đó có khi còn thiếu bài đứng trước nó nữa: mời bài đầu tiên học được ngay, không mời bài sẽ lại vấp. `duong`
       xếp bài cần trước lên trước, nên bài chưa học đầu tiên trong phần nền không còn thiếu gì. */
    const phanNen = bao([nen]);
    const moi = duong.find((b) => phanNen.has(b.ma) && !choThay.has(b.ma) && chuaCo(b.ma))?.ma ?? nen;
    const cau = vuong.length ? cauVuong(vuong) : `làm sai ${sai.length} trong ${ds.length} câu của bài`;
    return {
      ...lui, loai: 'quay-lai', bai: baiRef(moi), vap: baiRef(ma), ke: baiRef(ke && ke.ma !== moi ? ke.ma : ma),
      lyDo: `Bạn ${cau} ${ten(ma)}. ${moi === nen ? 'Bài đó dùng tới' : 'Phần nền của bài đó bắt đầu từ'} ${ten(moi)}, bài bạn chưa học${tt(moi).vi === 'lam-sai' ? ' xong' : ''}.`,
      vi: viTu(vuong.length ? vuong : sai),
    };
  }
  /*
   * Bài nền đã học nhưng mã chưa chạy đúng, mà bài kế cần tới nó. Chỉ xét bài viết mã: trắc nghiệm sai một câu có thể là bấm
   * nhầm, và kết quả lần đầu của nó không bao giờ đổi, nên dựa vào đó thì lời nhắc ôn sẽ đứng mãi. Đạt bài kiểm tra cuối phần
   * không xoá được chỗ vướng: đó là trắc nghiệm, còn đây là mã đã chạy.
   */
  const vuong = (ma: string) => cuaBai(ma).vuong.length > 0;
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

  /*
   * Mã chưa chạy đúng ở bài người học đang dở tay, mà bài kế không cần tới ngay: bài nằm ngoài đường tới mục tiêu, hoặc bài
   * thuộc phần đã đạt bài kiểm tra nên bài kế nhảy qua cả phần. Vẫn nhắc, kèm lối đi tiếp. Bản nháp bài học không ghi thời
   * điểm làm, nên "đang dở" đọc theo thứ tự: chưa động tới bài nào đứng sau nó trong khoá, và chưa vào khoá của bài kế. Học
   * tiếp một bài là lời nhắc tự hết. Thiếu bài nền của nó thì không nhắc: làm lại ngay cũng khó xong, mà kéo sang học nền thì
   * rời hẳn đường người học đã chọn.
   */
  const dong = (b: { khoa: BaiRef['khoa']; ma: string }) => lan.has(khoaBai(b.khoa, b.ma)) || Boolean(hoSo.bai[khoaBai(b.khoa, b.ma)]?.xong);
  const doTay = THU_TU.findLast((b, i) => vuong(b.ma)
    && canTrucTiep(b.ma).every((m) => daHoc(m) || tt(m).vi === 'lam-dung')
    && !THU_TU.some((x, j) => (x.khoa === b.khoa ? j > i : x.khoa === (ke && baiRef(ke.ma).khoa)) && dong(x)));
  if (doTay) {
    const ds = cuaBai(doTay.ma).vuong;
    const them = hoSo.khaoSat?.career_target && !duPhong && !viTri.has(doTay.ma) ? ' Bài này ngoài mục tiêu của bạn, bỏ qua cũng được.' : '';
    return { ...lui, loai: 'on-lai', bai: baiRef(doTay.ma), lyDo: `Bạn ${cauVuong(ds)} ${ten(doTay.ma)}.${them}`, vi: viTu(ds) };
  }

  /* 2. Đi tiếp. */
  if (!ke) return { ...lui, loai: 'xong', bai: null, lyDo: 'Bạn đã học hết các bài trong lộ trình này.', vi: [] };
  const truocDo = conLai.indexOf(ke);
  const boSot = !dich;

  const vietLyDo = (): Pick<BuocTiep, 'lyDo' | 'vi'> => {
    const theo = (lyDo: string, vi: string[] = []) => ({ lyDo, vi });
    const viCua = (ma: readonly string[]) => viTu(hoSo.bangChung.filter((b) => b.nguon === 'hoi-nhanh' && ma.includes(b.muc)));
    /* Hết bài phía sau mà chưa học bài nào trên đường: hết là nhờ câu trả lời, đừng nói là đã học. */
    if (boSot && conLai.length === duong.length) return theo('Bạn trả lời đúng tới phần cuối của đường này. Mở bài nào bạn muốn xem lại; đây là bài đầu tiên.', viCua(dat.map((m) => m.moc.ma)));
    if (boSot) return theo(`Bạn đã ${dat.length ? 'học hoặc trả lời đúng' : 'học'} hết phần sau. Còn ${conLai.length} bài ở phần đầu bạn chưa mở.`);
    if (dich !== ke) return theo(`Bài sau đó, ${ten(dich.ma)}, dùng tới phần này.`);
    /* Kể đúng thang đã đưa cờ tới đây: thang của mốc phủ bài đứng ngay trước. Kể thang khác thì câu lý do nói sai môn. */
    const thang = truocDo > 0 ? dat.find((m) => qua(m, conLai[truocDo - 1].ma))?.thang.id : null;
    if (thang) {
      const cuoi = dat.filter((m) => m.thang.id === thang).map((m) => m.moc);
      return theo(`Bạn trả lời đúng phần ${cuoi.map((m) => m.ten).join(', ')}. Đây là bài đầu tiên bạn chưa cho thấy là đã biết.`, viCua(cuoi.map((m) => m.ma)));
    }
    if (hoSo.khaoSat?.career_target && !duPhong) {
      const mo = conLai.length === duong.length ? 'Bài đầu tiên' : 'Bài kế tiếp';
      return theo(`${mo} trên đường tới mục tiêu bạn chọn: ${chuThuongDau(TEN_MUC_TIEU[hoSo.khaoSat.career_target])}.`);
    }
    return theo(conLai.length === duong.length ? 'Bài đầu tiên của lộ trình, chưa cần biết gì trước.' : 'Bài kế tiếp trong lộ trình của bạn.');
  };
  return { ...lui, ke: null, loai: boSot ? 'bo-sot' : 'tiep', bai: baiRef(ke.ma), truocDo: boSot ? 0 : truocDo, ...vietLyDo() };
}

const PYTHON = THU_TU.filter((b) => b.khoa === 'python_advanced');

/**
 * BÀI KẾ TIẾP DUY NHẤT của cả web. Màn nào mời "học tiếp" thì mời đúng bài này; bài khác chỉ được đứng cạnh, kèm lý do.
 *
 * Khác `buocTiep()` ở một chỗ: chưa có mục tiêu, và cũng chưa có lần làm nào để dựa vào (`vi` rỗng), thì hồ sơ chưa biết gì
 * hơn thứ tự khoá học. Khi đó trả bài Python chưa xong nhỏ nhất, đúng luật Góc học vẫn dùng.
 */
export function baiKeChung(hoSoDu: HoSo, tenBai?: (b: BaiRef) => string): BuocTiep {
  const b = buocTiep(hoSoDu, tenBai);
  const hoSo = hoSoDeGoiY(hoSoDu);
  if (hoSo.khaoSat?.career_target || b.vi.length) return b;
  const con = PYTHON.filter((x) => !hoSo.bai[khoaBai(x.khoa, x.ma)]?.xong);
  if (!con.length) return b;
  const dau = con.length === PYTHON.length;
  return { loai: 'tiep', bai: baiRef(con[0].ma), ke: null, vap: null, truocDo: 0, vi: [], lyDo: dau ? 'Bài đầu tiên của khoá Python, chưa cần biết gì trước.' : 'Bài kế tiếp trong khoá Python.' };
}
