/**
 * Khảo sát giữa máy và máy chủ. Bản trên máy là bản làm việc: màn nào cũng chạy được khi máy chủ ngủ hay chưa có route.
 * Tài khoản thật thì gửi thêm một bản lên `POST /api/survey` để đổi máy vẫn còn; khách thì câu trả lời chỉ nằm trên máy.
 */
import { accessDangLuu, apiFetch } from '../api.ts';
import { docKhaoSatMayChu, phanMayChu, type KhaoSatMayChu } from './doc.ts';
import { docHoiNhanh, ghiHoiNhanh, xoaHoiNhanh } from './hoi-nhanh.ts';
import { chuTuToken, danhDauDaGui, datTatGoiY, docKhaoSatLuu, ghiKhaoSat, khoMay, xoaKhaoSat, type Chu, type Kho } from './kho.ts';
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
export function canGui(chu: Chu, mayChu: Pick<KhaoSatMayChu, 'chu' | 'coKhaoSat' | 'lucKhaoSat'> | null, kho: Kho | null = khoMay()): boolean {
  const may = docKhaoSatLuu(chu, kho);
  return Boolean(chu?.that && mayChu?.coKhaoSat && mayChu.chu === chu.id && may.daHoi && !may.daGui && may.luc >= mayChu.lucKhaoSat);
}

/** Bản đang trên đường gửi. Gửi từng bản một: hai bản đi cùng lúc thì bản cũ có thể tới sau và thành bản mới nhất ở máy chủ. */
let dangGui: { cua: string; viec: Promise<void> } | null = null;

/** Gửi bản trên máy nếu máy chủ chưa có. Hỏng thì thôi: lần đọc hồ sơ sau thử lại, người học không phải làm gì. */
export function guiKhaoSat(mayChu: KhaoSatMayChu | null): Promise<void> {
  const chu = chuTuToken(accessDangLuu());
  if (!canGui(chu, mayChu)) return Promise.resolve();
  const { khaoSat, luc } = docKhaoSatLuu(chu);
  const cua = `${chu?.id}:${luc}`;
  if (dangGui) return dangGui.cua === cua ? dangGui.viec : dangGui.viec.then(() => guiKhaoSat(mayChu));
  const viec = apiFetch('/api/survey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(thanGui(khaoSat)) }, { taoKhach: false })
    .then(async (res) => {
      if (!res.ok) return;
      danhDauDaGui(luc, chu);
      await docKhaoSatMayChu(); // lấy giờ của máy chủ cho bản vừa gửi, để lần sửa sau không so với đồng hồ máy này
    })
    .catch(() => undefined) // mất mạng
    .finally(() => { dangGui = null; });
  dangGui = { cua, viec };
  return viec;
}

/** Hỏi máy chủ rồi gửi bản trên máy nếu nó chưa có. Chạy nền, hỏng thì im lặng. */
export const dongBoKhaoSat = (): Promise<void> => docKhaoSatMayChu().then(guiKhaoSat);

/** Cờ của riêng thẻ trình duyệt này: khách vừa trả lời khảo sát ở đây. */
const KHOA_VUA_LAM = 'pe-khao-sat-vua-lam';
const khoThe = (): Storage | null => { try { return globalThis.sessionStorage ?? null; } catch { return null; } };

/**
 * Màn khảo sát ghi câu trả lời bằng hàm này. Tài khoản vào từ máy mới mà máy chủ chưa trả lời kịp thì bản vừa ghi là bản "mù":
 * bấm "Để sau" lúc đó không được xoá câu trả lời đã có từ trước.
 */
export function luuKhaoSat(khaoSat: KhaoSat | null, chu: Chu): boolean {
  const cu = docKhaoSatLuu(chu);
  const mu = Boolean(chu?.that) && !phanMayChu()?.coKhaoSat && (!cu.daHoi || cu.mu);
  if (!chu?.that && khaoSat) { try { khoThe()?.setItem(KHOA_VUA_LAM, '1'); } catch { /* chỉ mất đường tắt lúc đăng nhập */ } }
  return ghiKhaoSat(khaoSat, chu, khoMay(), undefined, mu);
}

/**
 * Khách vừa tạo tài khoản: câu trả lời trên máy đi theo sang ngăn của tài khoản đó, rồi ngăn khách trống. Chỉ làm lúc ĐĂNG
 * KÝ hoặc nâng cấp phiên khách, hoặc khi chính thẻ này vừa trả lời (xem `noiDen`). Đăng nhập trên máy dùng chung thì không: câu
 * trả lời đang nằm đó có thể của người khác.
 */
export function chuyenNganKhach(chu: Chu, kho: Kho | null = khoMay()): void {
  if (!chu?.that) return;
  const cu = docKhaoSatLuu(null, kho);
  if (cu.daHoi && !docKhaoSatLuu(chu, kho).daHoi && ghiKhaoSat(cu.khaoSat, chu, kho, cu.luc)) {
    if (cu.tatGoiY) datTatGoiY(true, chu, kho);
    xoaKhaoSat(null, kho);
  }
  const hoi = docHoiNhanh(null, kho);
  if (hoi.tra.length && !docHoiNhanh(chu, kho).tra.length && ghiHoiNhanh(hoi, chu, kho)) xoaHoiNhanh(null, kho);
}

/** Lâu hơn thế thì vào Góc học luôn. Khảo sát vẫn mở được từ đó. */
const CHO_MAY_CHU_MS = 2500;

/**
 * Vừa vào tài khoản xong thì đi đâu. `cungNguoi`: vừa đăng ký, hoặc phiên khách trên máy vừa thành tài khoản này, nên câu trả
 * lời của khách là của chính họ. Đã trả lời hoặc đã bấm "Để sau", ở máy này hay máy
 * khác, thì không hỏi lại.
 *
 * Tài khoản tạo bằng Google hay Facebook đi vào đây như một lần đăng nhập. Máy chủ nói tài khoản chưa có câu trả lời nào, mà
 * chính thẻ này vừa làm khảo sát, thì đó là câu trả lời của người đang ngồi đây.
 */
export async function noiDen(cungNguoi: boolean): Promise<'/' | '/khao-sat'> {
  const chu = chuTuToken(accessDangLuu());
  if (!chu) return '/';
  if (cungNguoi) chuyenNganKhach(chu);
  if (docKhaoSatLuu(chu).daHoi) {
    void dongBoKhaoSat();
    return '/';
  }
  if (cungNguoi) return '/khao-sat';
  const mayChu = await Promise.race([docKhaoSatMayChu(), new Promise<null>((xong) => setTimeout(() => xong(null), CHO_MAY_CHU_MS))]);
  if (!mayChu?.coKhaoSat || mayChu.daHoi) return '/';
  if (khoThe()?.getItem(KHOA_VUA_LAM)) {
    chuyenNganKhach(chu);
    void guiKhaoSat(mayChu);
  }
  return docKhaoSatLuu(chu).daHoi ? '/' : '/khao-sat';
}
