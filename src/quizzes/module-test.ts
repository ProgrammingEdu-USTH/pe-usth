import { readFileSync } from 'fs';
import { join } from 'path';

const DUONG_DAN = join(__dirname, 'module-test-units.json');

interface Phan {
  id: string;
  codes: string[];
}
interface Danh {
  schema: string;
  course_id: string;
  units: Phan[];
}

const DANH = JSON.parse(readFileSync(DUONG_DAN, 'utf8')) as Danh;

export const KHOA_CO_PHAN: readonly string[] = [DANH.course_id];

export const TIEN_TO_KIEM_TRA_PHAN = 'module_test:';

export const SO_CAU_DE = 10;
export const SO_CAU_TOI_THIEU = 5;
const TU = 4;
const MAU = 5;

export const nhanKiemTraPhan = (phan: string): string =>
  `${TIEN_TO_KIEM_TRA_PHAN}${phan}`;

export function diemDat(tong: number): number {
  return Math.ceil((tong * TU) / MAU);
}

export function laDat(diem: number, tong: number): boolean {
  return tong >= SO_CAU_TOI_THIEU && diem >= diemDat(tong);
}

export function cacPhanCua(courseId: string): Phan[] {
  return courseId === DANH.course_id ? DANH.units : [];
}

export function phanCua(courseId: string, phan: string): Phan | null {
  return cacPhanCua(courseId).find((p) => p.id === phan) ?? null;
}

export function phanTuNhan(kind: string | null | undefined): string | null {
  return typeof kind === 'string' && kind.startsWith(TIEN_TO_KIEM_TRA_PHAN)
    ? kind.slice(TIEN_TO_KIEM_TRA_PHAN.length)
    : null;
}
