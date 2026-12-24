import { readFileSync } from 'fs';
import { join } from 'path';

const DUONG_DAN = join(__dirname, 'post-test-bank.json');

interface MucKho {
  lesson_code: string;
  title: string;
  source_ids: string[];
  questions: unknown[];
}

interface Kho {
  schema: string;
  course_id: string;
  practice_sha256: string;
  held_back_from: number;
  lessons: MucKho[];
}

const KHO = JSON.parse(readFileSync(DUONG_DAN, 'utf8')) as Kho;

export const POST_TEST_KIND = 'post_test';

export const SO_NGAY_TRE_MAC_DINH = 7;

export const KHOA_SO_NGAY_TRE = 'POSTTEST_DELAY_DAYS';

const MOT_NGAY_MS = 86_400_000;

export const SO_CAU_KIEM_TRA_PHAN_MOI_BAI = 1;

const KHO_CUP = JSON.parse(
  readFileSync(join(__dirname, 'cup-bank.json'), 'utf8'),
) as { course_id: string; lessons: Record<string, unknown[]> };

const THEO_MA_KIEM_TRA_PHAN = new Map(
  KHO.lessons.map((m) => [
    m.lesson_code,
    m.questions.slice(0, SO_CAU_KIEM_TRA_PHAN_MOI_BAI),
  ]),
);
const THEO_MA_CUP = new Map(Object.entries(KHO_CUP.lessons));
const THEO_MA = new Map(
  KHO.lessons.map((m) => [
    m.lesson_code,
    m.questions.slice(SO_CAU_KIEM_TRA_PHAN_MOI_BAI),
  ]),
);

export function khoHauKiemCua(courseId: string): Map<string, unknown[]> {
  return courseId === KHO.course_id ? THEO_MA : new Map<string, unknown[]>();
}

export function khoCupCua(courseId: string): Map<string, unknown[]> {
  return courseId === KHO_CUP.course_id
    ? THEO_MA_CUP
    : new Map<string, unknown[]>();
}

export function khoKiemTraPhanCua(courseId: string): Map<string, unknown[]> {
  return courseId === KHO.course_id
    ? THEO_MA_KIEM_TRA_PHAN
    : new Map<string, unknown[]>();
}

export function soNgayTre(raw: unknown): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : SO_NGAY_TRE_MAC_DINH;
}

export function mocDuTre(soNgay: number, bayGio = Date.now()): Date {
  return new Date(bayGio - soNgay * MOT_NGAY_MS);
}

export function mocMoCong(somNhat: Date, soNgay: number): Date {
  return new Date(somNhat.getTime() + soNgay * MOT_NGAY_MS);
}
