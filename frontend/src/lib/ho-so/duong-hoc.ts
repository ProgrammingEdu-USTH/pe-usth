import { docDoThi } from '../lo-trinh/ghep.ts';
import type { KhoaTong } from '../lo-trinh/tong.ts';
import { NUT } from '../lo-trinh/tong.ts';
import { baiKeChung, buocTiep, type BuocTiep } from './buoc-tiep.ts';
import { hoSoDeGoiY, uocLuongLuat } from './goi-y.ts';
import { khoaBai, lanTheoBai, THOI_GIAN, type BaiRef, type HoSo } from './kieu.ts';
import { baiConKhai, baiDaChoThay, baiRef, duongHoc } from './thang.ts';

export type OBai = 'can-on' | 'xong' | 'cho-thay' | 'khai' | 'con';
export type PhanDuong = { id: string; ten: string; khoa: KhoaTong; bai: { ma: string; o: OBai; batDau: boolean }[]; batDau: boolean };
export type Duong = { phan: PhanDuong[]; tong: number; tiep: BuocTiep; duPhong: boolean };

const DO_THI = docDoThi();
const nutCua = (khoa: KhoaTong, phan: number) => NUT.find((n) => n.khoa === khoa && n.phan.includes(phan))!;
export const tenPhan = (b: BaiRef): string => nutCua(b.khoa, DO_THI.get(b.ma)!.phan).ten;

export function veDuong(hoSoDu: HoSo, tenBai?: (b: BaiRef) => string): Duong {
  const hoSo = hoSoDeGoiY(hoSoDu);
  const { bai, duPhong } = duongHoc(hoSo.khaoSat);
  const tiep = baiKeChung(hoSo, tenBai);
  const uoc = uocLuongLuat(hoSo);
  const thay = baiDaChoThay(hoSo);
  const khai = baiConKhai(hoSo);
  const daLam = lanTheoBai(hoSo.bangChung.filter((b) => b.nguon !== 'hoi-nhanh'));
  const o = (ma: string): OBai => {
    const r = baiRef(ma);
    const vi = uoc.nam(r).vi;
    if (vi === 'lam-sai' && daLam.has(khoaBai(r.khoa, ma))) return 'can-on';
    if (hoSo.bai[khoaBai(r.khoa, ma)]?.xong || vi === 'da-vung') return 'xong';
    return thay.has(ma) ? 'cho-thay' : khai.has(ma) ? 'khai' : 'con';
  };
  const co = ([tiep.bai, tiep.ke].find((r) => r && bai.some((b) => b.ma === r.ma)) ?? buocTiep(hoSo).bai)?.ma;
  const phan: PhanDuong[] = [];
  for (const b of bai) {
    const nut = nutCua(b.khoa, b.phan);
    let p = phan[phan.length - 1];
    if (p?.id !== nut.id) phan.push((p = { id: nut.id, ten: phan.some((x) => x.id === nut.id) ? `${nut.ten} (tiếp)` : nut.ten, khoa: b.khoa, bai: [], batDau: false }));
    const batDau = b.ma === co;
    p.bai.push({ ma: b.ma, o: o(b.ma), batDau });
    if (batDau) p.batDau = true;
  }
  return { phan, tong: bai.length, tiep, duPhong };
}

export function baiTuanNay(hoSoDu: HoSo): { bai: BaiRef[]; phut: number } | null {
  const hoSo = hoSoDeGoiY(hoSoDu);
  const toiDa = hoSo.khaoSat?.time ? THOI_GIAN[hoSo.khaoSat.time] : 0;
  const d = veDuong(hoSo);
  if (!toiDa || !d.tiep.bai) return null;
  const dau = d.tiep.bai.ma;
  const tat = d.phan.flatMap((p) => p.bai);
  const ke = d.tiep.ke?.ma === d.tiep.vap?.ma ? undefined : d.tiep.ke?.ma;
  const tu = tat.findIndex((b) => (ke ? b.ma === ke : b.batDau));
  const sau = (tu < 0 ? [] : tat.slice(tu)).filter((b) => b.ma !== dau && b.o !== 'xong' && !hoSo.bai[khoaBai(baiRef(b.ma).khoa, b.ma)]?.xong);
  const ra: BaiRef[] = [];
  let phut = 0;
  for (const b of [tat.find((x) => x.ma === dau) ?? { ma: dau, o: 'can-on' as OBai }, ...sau]) {
    if (b.o === 'cho-thay' && !hoSo.tuDau && ra.length) continue;
    const p = DO_THI.get(b.ma)!.phut;
    if (p === null) return ra.length > 1 ? { bai: ra, phut } : null;
    if (ra.length && phut + p > toiDa) break;
    ra.push(baiRef(b.ma));
    phut += p;
  }
  return ra.length ? { bai: ra, phut } : null;
}
