import { createHash } from 'crypto';

import { validateStudioLesson } from './studio-lesson.schema';

export const ADVANCED_COURSE_ID = 'python_advanced';
export const ADVANCED_LESSON_MIN = 172;

export interface BundleRow {
  lesson_code: string;
  sort_order: number;
  module?: string;
  title?: string;
  subtitle?: string;
  estimated_minutes?: number | null;
  xp_reward?: number;
  content_json: unknown;
}

export interface DbLessonRow {
  sortOrder: number;
  lessonCode: string | null;
  contentJson: unknown;
}

export interface Fingerprint {
  bytes: number;
  sha256: string;
}

export interface UpdatePlanItem {
  code: string;
  sortOrder: number;
  before: Fingerprint;
  after: Fingerprint;
  changed: boolean;
  content: unknown;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseCodesArg(argv: readonly string[]): string[] {
  let raw: string | undefined;
  argv.forEach((arg, i) => {
    if (arg === '--codes') raw = argv[i + 1];
    else if (arg.startsWith('--codes=')) raw = arg.slice('--codes='.length);
  });
  const codes = (raw ?? '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c && !c.startsWith('--'));
  if (!codes.length) {
    throw new Error('Thiếu --codes=<mã,mã,…> (vd. --codes=P01,P02,P03,G01).');
  }
  return [...new Set(codes)];
}

export function selectLessons(
  bundle: unknown,
  codes: readonly string[],
): { rows: BundleRow[]; errors: string[] } {
  const errors: string[] = [];
  if (!isObject(bundle) || !Array.isArray(bundle.lessons)) {
    return { rows: [], errors: ['Gói không có mảng lessons.'] };
  }
  const lessons = bundle.lessons as BundleRow[];
  if (bundle.course_id !== ADVANCED_COURSE_ID) {
    errors.push(
      `Gói dành cho khoá "${String(bundle.course_id)}", không phải "${ADVANCED_COURSE_ID}".`,
    );
  }
  if (bundle.partial) {
    errors.push(
      `Gói là bản dựng THIẾU bài (--partial/--only) — dựng lại đủ bộ, ít nhất ${ADVANCED_LESSON_MIN} bài.`,
    );
  }
  if (lessons.length < ADVANCED_LESSON_MIN) {
    errors.push(
      `Gói chỉ có ${lessons.length} bài, cần ít nhất ${ADVANCED_LESSON_MIN} — bản dựng bị cắt?`,
    );
  }
  lessons.forEach((row, i) => {
    if (row.sort_order !== i + 1) {
      errors.push(
        `${row.lesson_code}: sort_order ${row.sort_order}, cần ${i + 1}.`,
      );
    }
  });
  const byCode = new Map<string, BundleRow>();
  for (const row of lessons) {
    if (byCode.has(row.lesson_code)) {
      errors.push(`Trùng mã bài ${row.lesson_code} trong gói.`);
    }
    byCode.set(row.lesson_code, row);
  }

  if (!codes.length) errors.push('Chưa chọn bài nào.');
  const unknown = codes.filter((code) => !byCode.has(code));
  if (unknown.length) {
    errors.push(`Mã không có trong gói: ${unknown.join(', ')}.`);
  }

  const rows = codes
    .map((code) => byCode.get(code))
    .filter((row): row is BundleRow => row !== undefined);
  for (const row of rows) {
    const noiDung = isObject(row.content_json) ? row.content_json : null;
    const coPlay = Boolean(noiDung?.play);
    const coBaiDoc =
      isObject(noiDung?.step_1) && Array.isArray(noiDung.step_1.read);
    if (!coPlay && !coBaiDoc) {
      errors.push(
        `${row.lesson_code}: không có khối play (pe-v4) lẫn step_1.read (pe-da) — gói dựng dở?`,
      );
    }
    const invalid = validateStudioLesson(row.content_json);
    if (invalid.length) {
      errors.push(`${row.lesson_code}: ${invalid.join(' | ')}`);
    }
  }
  return errors.length ? { rows: [], errors } : { rows, errors };
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (isObject(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort())
      out[key] = sortKeys(value[key]);
    return out;
  }
  return value;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value)) ?? 'null';
}

export function fingerprint(value: unknown): Fingerprint {
  const text = canonicalJson(value);
  return {
    bytes: Buffer.byteLength(text, 'utf8'),
    sha256: createHash('sha256').update(text).digest('hex'),
  };
}

export function planContentUpdates(
  rows: readonly BundleRow[],
  dbRows: readonly DbLessonRow[],
): { items: UpdatePlanItem[]; errors: string[] } {
  const errors: string[] = [];
  const items: UpdatePlanItem[] = [];
  const bySort = new Map(dbRows.map((r) => [r.sortOrder, r]));
  for (const row of rows) {
    const db = bySort.get(row.sort_order);
    if (!db) {
      errors.push(
        `${row.lesson_code}: DB không có bài sort_order ${row.sort_order} — script này chỉ CẬP NHẬT, không tạo bài.`,
      );
      continue;
    }
    if (db.lessonCode !== row.lesson_code) {
      errors.push(
        `${row.lesson_code}: ô sort_order ${row.sort_order} trong DB đang là "${db.lessonCode ?? '(NULL)'}" — bố cục khoá lệch gói, không ghi.`,
      );
      continue;
    }
    const before = fingerprint(db.contentJson);
    const after = fingerprint(row.content_json);
    items.push({
      code: row.lesson_code,
      sortOrder: row.sort_order,
      before,
      after,
      changed: before.sha256 !== after.sha256,
      content: row.content_json,
    });
  }
  return errors.length ? { items: [], errors } : { items, errors };
}
