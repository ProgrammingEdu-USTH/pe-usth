import { apiFetch, asList, findEnrollment } from '../api.ts';
import { hasStoredSession } from '../course-progress.ts';
import { docVung } from '../lo-trinh/vung.ts';
import type { KhoaTong } from '../lo-trinh/tong.ts';
import { phienTrongMay, tongQuanGanNhat } from '../so-nguoi-hoc.ts';
import { readDone, STATIC_COURSES, type StaticCourseId } from '../static-courses.ts';
import { docBangChung, maBai } from './bang-chung.ts';
import { docHoiNhanh } from './hoi-nhanh.ts';
import { chuTuToken, docKhaoSat, docKhaoSatLuu, khoMay, nhanTuMayChu, type Chu, type Kho } from './kho.ts';
import { HO_SO_TRONG, khoaBai, lanTheoBai, maConVuong, type BangChung, type HoSo, type KhaoSat, type TrangThaiBai } from './kieu.ts';

export type TuMayChu = { chu: number | null; xongPython: number[]; phanVung: string[]; khaoSat: KhaoSat | null; daHoi: boolean; lucKhaoSat: number; coKhaoSat: boolean };

let nho: TuMayChu | null = null;

const CHUA_DOC: TuMayChu = { chu: null, xongPython: [], phanVung: [], khaoSat: null, daHoi: false, lucKhaoSat: 0, coKhaoSat: false };

export function phanMayChu(): TuMayChu | null {
  const g = nho ? null : tongQuanGanNhat();
  return g ? { ...CHUA_DOC, chu: chuTuToken(g.access)?.id ?? null, ...tuTongQuan(g.data) } : nho;
}

const danhSachSo = (x: unknown): number[] => (Array.isArray(x) ? x.map(Number).filter((n) => Number.isInteger(n) && n > 0) : []);

async function doc(path: string): Promise<{ status: number; data: unknown }> {
  try {
    const res = await apiFetch(path, {});
    return { status: res.status, data: res.ok ? await res.json() : null };
  } catch {
    return { status: 0, data: null };
  }
}

function tuTongQuan(g: Record<string, unknown>): Pick<TuMayChu, 'xongPython' | 'phanVung'> {
  const vung = (g.mastered_units as Record<string, unknown> | undefined)?.python_advanced;
  return {
    xongPython: danhSachSo(findEnrollment(asList(g, 'enrolled'), 'python_advanced')?.completedLessonNumbers),
    phanVung: Array.isArray(vung) ? vung.filter((x): x is string => typeof x === 'string') : [],
  };
}

export type KhaoSatMayChu = Pick<TuMayChu, 'chu' | 'khaoSat' | 'daHoi' | 'lucKhaoSat' | 'coKhaoSat'>;

export async function docKhaoSatMayChu(): Promise<KhaoSatMayChu | null> {
  const phien = phienTrongMay();
  if (!hasStoredSession(phien)) return null;
  const truoc = chuTuToken(phien.access);
  const lucKhiHoi = docKhaoSatLuu(truoc).luc;
  const { data } = await doc('/api/survey');
  const chu = chuTuToken(phienTrongMay().access);
  if (!hasStoredSession(phienTrongMay()) || (truoc && truoc.id !== chu?.id)) return null;
  const { survey = null, created_at = null } = (data ?? {}) as { survey?: unknown; created_at?: unknown };
  const ra: KhaoSatMayChu = {
    chu: chu?.id ?? null,
    khaoSat: docKhaoSat(survey),
    daHoi: survey !== null,
    lucKhaoSat: typeof created_at === 'string' ? Date.parse(created_at) || 0 : 0,
    coKhaoSat: typeof data === 'object' && data !== null && 'survey' in data,
  };
  if (chu?.that && ra.daHoi) nhanTuMayChu(ra.khaoSat, ra.lucKhaoSat, chu, khoMay(), truoc ? lucKhiHoi : undefined);
  return ra;
}

export async function napMayChu(): Promise<TuMayChu | null> {
  if (!hasStoredSession(phienTrongMay())) return (nho = null);
  const [gop, ks] = await Promise.all([doc('/api/me/overview'), docKhaoSatMayChu()]);
  let g = (gop.data ?? {}) as Record<string, unknown>;
  if (gop.status === 404) {
    const [cu, kt] = await Promise.all([doc('/api/enrolled'), doc('/api/courses/python_advanced/module-tests')]);
    g = { enrolled: asList(cu.data, 'enrolled'), mastered_units: { python_advanced: Object.entries(docVung(kt.data) ?? {}).filter(([, v]) => v.daVung).map(([id]) => id) } };
  }
  if (!ks || ks.chu !== (chuTuToken(phienTrongMay().access)?.id ?? null)) return (nho = null);
  return (nho = { ...tuTongQuan(g), ...ks });
}

function gopBai(bangChung: readonly BangChung[], xong: Iterable<readonly [KhoaTong, string]>): HoSo['bai'] {
  const ra: HoSo['bai'] = {};
  const TRONG: TrangThaiBai = { xong: false, dung: 0, sai: 0, lanDau: null };
  for (const [khoa, ma] of xong) ra[khoaBai(khoa, ma)] = { ...TRONG, xong: true };
  for (const [k, ds] of lanTheoBai(bangChung)) {
    const dung = ds.filter((b) => b.ketQua === 'tu-lam').length;
    const sai = ds.length - dung;
    ra[k] = { ...(ra[k] ?? TRONG), dung, sai, lanDau: maConVuong(ds).length || sai >= dung ? 'sai' : 'dung' };
  }
  return ra;
}

const khoCuaChu = (chu: Chu, kho: Kho | null): Kho | null =>
  kho && chu?.that
    ? { getItem: (k) => kho.getItem(`${k}:u${chu.id}`), setItem: (k, v) => kho.setItem(`${k}:u${chu.id}`, v), removeItem: (k) => kho.removeItem(`${k}:u${chu.id}`) }
    : kho;

export function ghepHoSo({ chu, kho, mayChu }: { chu: Chu; kho: Kho | null; mayChu: TuMayChu | null }): HoSo {
  const mc = mayChu && mayChu.chu === (chu?.id ?? null) ? mayChu : null;
  const may = docKhaoSatLuu(chu, kho);
  const tuMay = may.daHoi && may.luc >= (mc?.lucKhaoSat ?? 0);
  const xong: [KhoaTong, string][] = [];
  const themXong = (khoa: KhoaTong, so: readonly number[]) => {
    for (const no of so) {
      const ma = maBai(khoa, no);
      if (ma) xong.push([khoa, ma]);
    }
  };
  themXong('python_advanced', mc?.xongPython ?? []);
  for (const khoa of Object.keys(STATIC_COURSES) as StaticCourseId[]) themXong(khoa, readDone(khoa, khoCuaChu(chu, kho)));
  const bangChung = docBangChung(chu, kho);
  return {
    ...HO_SO_TRONG,
    khaoSat: tuMay ? may.khaoSat : (mc?.khaoSat ?? null),
    daHoi: may.daHoi || (mc?.daHoi ?? false),
    bai: gopBai(bangChung, xong),
    phanVung: mc?.phanVung ?? [],
    bangChung,
    tuDau: docHoiNhanh(chu, kho).tuDau,
    tatGoiY: may.tatGoiY,
  };
}

export function docHoSo(): HoSo {
  return ghepHoSo({ chu: chuTuToken(phienTrongMay().access), kho: khoMay(), mayChu: phanMayChu() });
}
