/**
 * CON ĐƯỜNG của một người học, chia theo phần, để vẽ: mỗi bài một ô, ô nào đã học, ô nào câu trả lời đã cho thấy, và cờ
 * "bắt đầu" đứng ở đâu. Hàm thuần; màn khảo sát vẽ lại nó sau từng câu trả lời.
 *
 * Mọi bài của lộ trình luôn có mặt. Trả lời đúng chỉ dời lá cờ, không làm ô nào biến mất.
 */
import { docDoThi } from '../lo-trinh/ghep.ts';
import type { KhoaTong } from '../lo-trinh/tong.ts';
import { NUT } from '../lo-trinh/tong.ts';
import { buocTiep, type BuocTiep } from './buoc-tiep.ts';
import { hoSoDeGoiY, uocLuongLuat } from './goi-y.ts';
import { khoaBai, lanTheoBai, THOI_GIAN, type BaiRef, type HoSo } from './kieu.ts';
import { baiConKhai, baiDaChoThay, baiRef, duongHoc } from './thang.ts';

/** can-on: từng làm sai khi HỌC và chưa làm lại được; sai ở câu hỏi ngắn thì chỉ là chưa học. xong: đã học hoặc phần đó đã đạt bài kiểm tra. cho-thay: trả lời đúng câu hỏi của
    phần này. khai: mới nói là biết. */
export type OBai = 'can-on' | 'xong' | 'cho-thay' | 'khai' | 'con';
export type PhanDuong = { id: string; ten: string; khoa: KhoaTong; bai: { ma: string; o: OBai; batDau: boolean }[]; batDau: boolean };
export type Duong = { phan: PhanDuong[]; tong: number; tiep: BuocTiep; /** Mục tiêu chưa có lộ trình riêng, đang dùng đường chung. */ duPhong: boolean };

export function veDuong(hoSoDu: HoSo, tenBai?: (b: BaiRef) => string): Duong {
  const hoSo = hoSoDeGoiY(hoSoDu);
  const { bai, duPhong } = duongHoc(hoSo.khaoSat);
  const tiep = buocTiep(hoSo, tenBai);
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
  const phan: PhanDuong[] = [];
  for (const b of bai) {
    const nut = NUT.find((n) => n.khoa === b.khoa && n.phan.includes(b.phan))!;
    let p = phan[phan.length - 1];
    if (p?.id !== nut.id) phan.push((p = { id: nut.id, ten: phan.some((x) => x.id === nut.id) ? `${nut.ten} (tiếp)` : nut.ten, khoa: b.khoa, bai: [], batDau: false }));
    const batDau = b.ma === tiep.bai?.ma;
    p.bai.push({ ma: b.ma, o: o(b.ma), batDau });
    if (batDau) p.batDau = true;
  }
  return { phan, tong: bai.length, tiep, duPhong };
}

const DO_THI = docDoThi();

/**
 * Các bài vừa với số phút mỗi tuần người học đã chọn, tính từ bài kế tiếp. null khi chưa biết số phút: nhiều bài Database
 * chưa có thời lượng, và một con số đoán thì tệ hơn không nói.
 */
export function baiTuanNay(hoSoDu: HoSo): { bai: BaiRef[]; phut: number } | null {
  const hoSo = hoSoDeGoiY(hoSoDu);
  const toiDa = hoSo.khaoSat?.time ? THOI_GIAN[hoSo.khaoSat.time] : 0;
  const d = veDuong(hoSo);
  if (!toiDa || !d.tiep.bai) return null;
  /* Bài cần ôn đứng đầu tuần, rồi học tiếp từ chỗ đang dở chứ không từ bài ôn. */
  const dau = d.tiep.bai.ma;
  const tat = d.phan.flatMap((p) => p.bai);
  const tu = tat.findIndex((b) => b.ma === (d.tiep.ke?.ma ?? dau));
  const sau = tat.slice(tu).filter((b) => b.ma !== dau && b.o !== 'xong' && !hoSo.bai[khoaBai(baiRef(b.ma).khoa, b.ma)]?.xong);
  const ra: BaiRef[] = [];
  let phut = 0;
  for (const b of [tat.find((x) => x.ma === dau)!, ...sau]) {
    if (b.o === 'cho-thay' && !hoSo.tuDau && ra.length) continue;
    const p = DO_THI.get(b.ma)!.phut;
    if (p === null) return ra.length > 1 ? { bai: ra, phut } : null;
    if (ra.length && phut + p > toiDa) break;
    ra.push(baiRef(b.ma));
    phut += p;
  }
  return ra.length ? { bai: ra, phut } : null;
}
