/**
 * Khảo sát giữa máy và máy chủ. Bản trên máy là bản làm việc: màn nào cũng chạy được khi máy chủ ngủ hay chưa có route.
 * Tài khoản thật thì gửi thêm một bản lên `POST /api/survey` để đổi máy vẫn còn; khách thì câu trả lời chỉ nằm trên máy.
 */
import { accessDangLuu, apiFetch } from '../api.ts';
import { napMayChu, type TuMayChu } from './doc.ts';
import { docHoiNhanh, ghiHoiNhanh, xoaHoiNhanh } from './hoi-nhanh.ts';
import { chuTuToken, danhDauDaGui, docKhaoSatLuu, ghiKhaoSat, khoMay, xoaKhaoSat, type Chu, type Kho } from './kho.ts';
import type { KhaoSat } from './kieu.ts';

/** Thân của `POST /api/survey`. Máy chủ đòi có mục tiêu, trừ khi là "Để sau"; `areas` chỉ hợp lệ khi chọn nhiều mảng. */
export function thanGui(ks: KhaoSat | null): Record<string, unknown> {
  if (!ks) return { skipped: true };
  return {
    ...(ks.career_target ? { career_target: ks.career_target } : { skipped: true }),
    ...(ks.career_target === 'nhieu-mang' && ks.areas.length ? { areas: ks.areas } : {}),
    ...(ks.skill_detail.length ? { skill_detail: ks.skill_detail } : {}),
    ...(ks.time ? { time: ks.time } : {}),
    ...(ks.interest ? { interest: ks.interest } : {}),
    ...(ks.year ? { year: ks.year } : {}),
  };
}

/** Có gì trên máy mà máy chủ chưa nhận không. Máy chủ đang giữ bản mới hơn (sửa ở máy khác) thì không ghi đè nó. */
export function canGui(chu: Chu, mayChu: TuMayChu | null, kho: Kho | null = khoMay()): boolean {
  const may = docKhaoSatLuu(chu, kho);
  return Boolean(chu?.that && mayChu?.coKhaoSat && mayChu.chu === chu.id && may.daHoi && !may.daGui && may.luc >= mayChu.lucKhaoSat);
}

/** Bản đang trên đường gửi. Hai màn cùng đọc hồ sơ một lúc mà gửi hai lần thì máy chủ ghi hai dòng giống nhau. */
let dangGui: { cua: string; viec: Promise<void> } | null = null;

/** Gửi bản trên máy nếu máy chủ chưa có. Hỏng thì thôi: lần đọc hồ sơ sau thử lại, người học không phải làm gì. */
export function guiKhaoSat(mayChu: TuMayChu | null): Promise<void> {
  const chu = chuTuToken(accessDangLuu());
  if (!canGui(chu, mayChu)) return Promise.resolve();
  const { khaoSat, luc } = docKhaoSatLuu(chu);
  const cua = `${chu?.id}:${luc}`;
  if (dangGui?.cua === cua) return dangGui.viec;
  const viec = apiFetch('/api/survey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(thanGui(khaoSat)) }, { taoKhach: false })
    .then((res) => { if (res.ok) danhDauDaGui(luc, chu); })
    .catch(() => undefined) // mất mạng
    .finally(() => { if (dangGui?.cua === cua) dangGui = null; });
  dangGui = { cua, viec };
  return viec;
}

/**
 * Khách vừa tạo tài khoản: câu trả lời trên máy đi theo sang ngăn của tài khoản đó, rồi ngăn khách trống. Chỉ làm lúc ĐĂNG
 * KÝ hoặc nâng cấp phiên khách. Đăng nhập vào một tài khoản khác thì không: trên máy dùng chung, câu trả lời đang nằm đó có thể của người khác.
 */
export function chuyenNganKhach(chu: Chu, kho: Kho | null = khoMay()): void {
  if (!chu?.that) return;
  const cu = docKhaoSatLuu(null, kho);
  if (cu.daHoi && !docKhaoSatLuu(chu, kho).daHoi && ghiKhaoSat(cu.khaoSat, chu, kho, cu.luc)) xoaKhaoSat(null, kho);
  const hoi = docHoiNhanh(null, kho);
  if (hoi.tra.length && !docHoiNhanh(chu, kho).tra.length && ghiHoiNhanh(hoi, chu, kho)) xoaHoiNhanh(null, kho);
}

/** Lâu hơn thế thì vào Góc học luôn. Khảo sát vẫn mở được từ đó. */
const CHO_MAY_CHU_MS = 2500;

/**
 * Vừa vào tài khoản xong thì đi đâu. `cungNguoi`: vừa đăng ký, hoặc phiên khách trên máy vừa thành tài khoản này, nên câu trả
 * lời của khách là của chính họ. Đã trả lời hoặc đã bấm "Để sau", ở máy này hay máy
 * khác, thì không hỏi lại.
 */
export async function noiDen(cungNguoi: boolean): Promise<'/' | '/khao-sat'> {
  const chu = chuTuToken(accessDangLuu());
  if (!chu) return '/';
  if (cungNguoi) chuyenNganKhach(chu);
  if (docKhaoSatLuu(chu).daHoi) return '/';
  if (cungNguoi) return '/khao-sat';
  const mayChu = await Promise.race([napMayChu(), new Promise<null>((xong) => setTimeout(() => xong(null), CHO_MAY_CHU_MS))]);
  return mayChu?.coKhaoSat && !mayChu.daHoi ? '/khao-sat' : '/';
}
