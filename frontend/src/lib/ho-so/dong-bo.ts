import { accessDangLuu, apiFetch } from '../api.ts';
import { docKhaoSatMayChu, phanMayChu, type KhaoSatMayChu } from './doc.ts';
import { docHoiNhanh, ghiHoiNhanh, xoaHoiNhanh } from './hoi-nhanh.ts';
import { chuTuToken, danhDauDaGui, datTatGoiY, docKhaoSatLuu, ghiKhaoSat, khoMay, xoaKhaoSat, type Chu, type Kho } from './kho.ts';
import type { KhaoSat } from './kieu.ts';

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

export function canGui(chu: Chu, mayChu: Pick<KhaoSatMayChu, 'chu' | 'coKhaoSat' | 'lucKhaoSat'> | null, kho: Kho | null = khoMay()): boolean {
  const may = docKhaoSatLuu(chu, kho);
  return Boolean(chu?.that && mayChu?.coKhaoSat && mayChu.chu === chu.id && may.daHoi && !may.daGui && may.luc >= mayChu.lucKhaoSat);
}

let dangGui: { cua: string; viec: Promise<void> } | null = null;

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
      await docKhaoSatMayChu();
    })
    .catch(() => undefined)
    .finally(() => { dangGui = null; });
  dangGui = { cua, viec };
  return viec;
}

export const dongBoKhaoSat = (): Promise<void> => docKhaoSatMayChu().then(guiKhaoSat);

const KHOA_VUA_LAM = 'pe-khao-sat-vua-lam';
const khoThe = (): Storage | null => { try { return globalThis.sessionStorage ?? null; } catch { return null; } };

export function luuKhaoSat(khaoSat: KhaoSat | null, chu: Chu): boolean {
  const cu = docKhaoSatLuu(chu);
  const mu = Boolean(chu?.that) && !phanMayChu()?.coKhaoSat && (!cu.daHoi || cu.mu);
  if (!chu?.that && khaoSat) { try { khoThe()?.setItem(KHOA_VUA_LAM, '1'); } catch { } }
  return ghiKhaoSat(khaoSat, chu, khoMay(), undefined, mu);
}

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

const CHO_MAY_CHU_MS = 2500;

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
