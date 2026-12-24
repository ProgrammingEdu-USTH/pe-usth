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
  loai: 'quay-lai' | 'on-lai' | 'tiep' | 'bo-sot' | 'xong';
  bai: BaiRef | null;
  ke: BaiRef | null;
  lyDo: string;
  vap: BaiRef | null;
  truocDo: number;
  vi: string[];
};

const chuThuongDau = (s: string) => s[0].toLocaleLowerCase('vi') + s.slice(1);

const mangCua = (ma: string) => { const { khoa } = baiRef(ma); return khoa === 'python_advanced' ? ma.replace(/\d+$/, '') : khoa; };

const THU_TU = [...docDoThi().values()];

const XA_NHAT = 2;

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

  const choThay = hoSo.tuDau ? new Set<string>() : baiDaChoThay(hoSo);
  const conLai = duong.filter((b) => !daHoc(b.ma));
  const viTri = new Map(duong.map((b, i) => [b.ma, i]));
  const dat = hoSo.tuDau ? [] : mocDaHoi(hoSo).filter((m) => m.dat).map((m) => ({ ...m, phu: bao([m.moc.ma]) })).filter((m) => duong.some((b) => m.phu.has(b.ma)));
  const qua = (m: (typeof dat)[number], ma: string) => m.phu.has(ma) || (mangCua(ma) === mangCua(m.moc.ma) && viTri.get(ma)! < (viTri.get(m.moc.ma) ?? 0));
  const nhanh = new Set(conLai.filter((b) => !choThay.has(b.ma) && dat.some((m) => qua(m, b.ma))).map((b) => b.ma));
  const dich = conLai.find((b) => !choThay.has(b.ma) && !nhanh.has(b.ma));
  const nenCuaDich = dich && bao([dich.ma]);
  const ke = (nenCuaDich && conLai.find((b) => nhanh.has(b.ma) && nenCuaDich.has(b.ma))) || dich || conLai.find((b) => !choThay.has(b.ma)) || conLai[0];
  const lui = { vap: null, truocDo: 0, ke: ke ? baiRef(ke.ma) : null };

  const lan = lanTheoBai(hoSo.bangChung.filter((b) => b.nguon !== 'hoi-nhanh'));
  const cuaBai = (ma: string) => {
    const r = baiRef(ma);
    const ds = lan.get(khoaBai(r.khoa, ma)) ?? [];
    return { ds, vuong: maConVuong(ds), sai: ds.filter((b) => b.ketQua !== 'tu-lam') };
  };
  const chuaCo = (m: string) => !daHoc(m) && tt(m).vi !== 'lam-dung';
  for (const { ma } of [...duong].reverse()) {
    const { ds, vuong, sai } = cuaBai(ma);
    if (!ds.length || (!vuong.length && sai.length * 2 < ds.length)) continue;
    const nen = nenGan(ma, chuaCo);
    if (!nen) continue;
    const phanNen = bao([nen]);
    const moi = duong.find((b) => phanNen.has(b.ma) && !choThay.has(b.ma) && chuaCo(b.ma))?.ma ?? nen;
    const cau = vuong.length ? cauVuong(vuong) : `làm sai ${sai.length} trong ${ds.length} câu của bài`;
    return {
      ...lui, loai: 'quay-lai', bai: baiRef(moi), vap: baiRef(ma), ke: baiRef(ke && ke.ma !== moi ? ke.ma : ma),
      lyDo: `Bạn ${cau} ${ten(ma)}. ${moi === nen ? 'Bài đó dùng tới' : 'Phần nền của bài đó bắt đầu từ'} ${ten(moi)}, bài bạn chưa học${tt(moi).vi === 'lam-sai' ? ' xong' : ''}.`,
      vi: viTu(vuong.length ? vuong : sai),
    };
  }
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

  const dong = (b: { khoa: BaiRef['khoa']; ma: string }) => lan.has(khoaBai(b.khoa, b.ma)) || Boolean(hoSo.bai[khoaBai(b.khoa, b.ma)]?.xong);
  const doTay = THU_TU.findLast((b, i) => vuong(b.ma)
    && canTrucTiep(b.ma).every((m) => daHoc(m) || tt(m).vi === 'lam-dung')
    && !THU_TU.some((x, j) => (x.khoa === b.khoa ? j > i : x.khoa === (ke && baiRef(ke.ma).khoa)) && dong(x)));
  if (doTay) {
    const ds = cuaBai(doTay.ma).vuong;
    const them = hoSo.khaoSat?.career_target && !duPhong && !viTri.has(doTay.ma) ? ' Bài này ngoài mục tiêu của bạn, bỏ qua cũng được.' : '';
    return { ...lui, loai: 'on-lai', bai: baiRef(doTay.ma), lyDo: `Bạn ${cauVuong(ds)} ${ten(doTay.ma)}.${them}`, vi: viTu(ds) };
  }

  if (!ke) return { ...lui, loai: 'xong', bai: null, lyDo: 'Bạn đã học hết các bài trong lộ trình này.', vi: [] };
  const truocDo = conLai.indexOf(ke);
  const boSot = !dich;

  const vietLyDo = (): Pick<BuocTiep, 'lyDo' | 'vi'> => {
    const theo = (lyDo: string, vi: string[] = []) => ({ lyDo, vi });
    const viCua = (ma: readonly string[]) => viTu(hoSo.bangChung.filter((b) => b.nguon === 'hoi-nhanh' && ma.includes(b.muc)));
    if (boSot && conLai.length === duong.length) return theo('Bạn trả lời đúng tới phần cuối của đường này. Mở bài nào bạn muốn xem lại; đây là bài đầu tiên.', viCua(dat.map((m) => m.moc.ma)));
    if (boSot) return theo(`Bạn đã ${dat.length ? 'học hoặc trả lời đúng' : 'học'} hết phần sau. Còn ${conLai.length} bài ở phần đầu bạn chưa mở.`);
    if (dich !== ke) return theo(`Bài sau đó, ${ten(dich.ma)}, dùng tới phần này.`);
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

export function baiKeChung(hoSoDu: HoSo, tenBai?: (b: BaiRef) => string): BuocTiep {
  const b = buocTiep(hoSoDu, tenBai);
  const hoSo = hoSoDeGoiY(hoSoDu);
  if (hoSo.khaoSat?.career_target || b.vi.length) return b;
  const con = PYTHON.filter((x) => !hoSo.bai[khoaBai(x.khoa, x.ma)]?.xong);
  if (!con.length) return b;
  const dau = con.length === PYTHON.length;
  return { loai: 'tiep', bai: baiRef(con[0].ma), ke: null, vap: null, truocDo: 0, vi: [], lyDo: dau ? 'Bài đầu tiên của khoá Python, chưa cần biết gì trước.' : 'Bài kế tiếp trong khoá Python.' };
}
