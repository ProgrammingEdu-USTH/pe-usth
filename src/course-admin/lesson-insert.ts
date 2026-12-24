import { createHash } from 'crypto';

import { validateStudioLesson } from './studio-lesson.schema';

export interface InsertRow {
  lesson_code: string;
  sort_order: number;
  module?: string;
  title?: string;
  subtitle?: string;
  estimated_minutes?: number | null;
  xp_reward?: number;
  content_json: unknown;
}

export interface ExistingLesson {
  sortOrder: number;
  lessonCode: string | null;
}

export interface InsertPlanItem {
  code: string;
  sortOrder: number;
  bytes: number;
  sha256: string;
  content: unknown;
  row: InsertRow;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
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

export function fingerprint(content: unknown): {
  bytes: number;
  sha256: string;
} {
  const text = JSON.stringify(sortKeys(content));
  return {
    bytes: Buffer.byteLength(text, 'utf8'),
    sha256: createHash('sha256').update(text).digest('hex'),
  };
}

function truong(value: unknown, key: string): unknown {
  return isObject(value) ? value[key] : undefined;
}

function dai(value: unknown): number {
  return Array.isArray(value) ? value.length : 0;
}

export function sinhDuocManNao(content: unknown): boolean {
  if (dai(truong(truong(content, 'play'), 'games'))) return true;

  const one = truong(content, 'step_1');
  if (dai(truong(one, 'read'))) return true;
  if (dai(truong(one, 'theory'))) return true;
  if (truong(truong(one, 'brief'), 'task')) return true;
  if (truong(truong(one, 'context'), 'body')) return true;
  if (truong(truong(one, 'code'), 'source')) return true;
  if (dai(truong(one, 'explain'))) return true;
  if (truong(one, 'memory')) return true;
  if (truong(truong(one, 'misconception'), 'body')) return true;
  if (dai(truong(truong(one, 'predict'), 'options')) >= 2) return true;

  const two = truong(content, 'step_2');
  const mcq = truong(two, 'mcq');
  if (Array.isArray(mcq) && mcq.some((q) => dai(truong(q, 'options')) >= 2)) {
    return true;
  }
  if (dai(truong(truong(two, 'classify'), 'tokens'))) return true;
  if (dai(truong(two, 'practice'))) return true;
  if (truong(truong(two, 'selfExplain'), 'prompt')) return true;

  const three = truong(content, 'step_3');
  if (dai(truong(truong(three, 'scaffold'), 'slots'))) return true;
  if (dai(truong(truong(three, 'trace'), 'steps'))) return true;
  if (truong(truong(three, 'task'), 'body') && !truong(three, 'scaffold')) {
    return true;
  }
  if (dai(truong(truong(three, 'counter'), 'options'))) return true;

  const four = truong(content, 'step_4');
  if (truong(truong(four, 'task'), 'body')) return true;
  if (truong(four, 'starterCode')) return true;
  if (dai(truong(four, 'tests'))) return true;
  if (truong(four, 'solutionCode')) return true;

  return false;
}

export function planLessonInserts(
  rows: readonly InsertRow[],
  existing: readonly ExistingLesson[],
): { plan: InsertPlanItem[]; errors: string[] } {
  const errors: string[] = [];

  if (!rows.length) return { plan: [], errors: ['Chưa chọn bài nào để tạo.'] };

  const maCoSan = new Set(
    existing.map((r) => r.lessonCode).filter((c): c is string => Boolean(c)),
  );
  const oCoSan = new Set(existing.map((r) => r.sortOrder));
  const oLonNhat = existing.reduce((a, r) => Math.max(a, r.sortOrder), 0);

  const maTrongGoi = new Set<string>();
  const oTrongGoi = new Set<number>();

  for (const row of rows) {
    const ma = row.lesson_code;

    if (maCoSan.has(ma)) {
      errors.push(
        `${ma}: DB đã có bài mang mã này — dùng scripts/update-lesson-content.ts để sửa nội dung.`,
      );
    }
    if (oCoSan.has(row.sort_order)) {
      errors.push(
        `${ma}: ô sort_order ${row.sort_order} đã có bài khác — script này không dịch chỗ bài cũ.`,
      );
    }
    if (row.sort_order <= oLonNhat) {
      errors.push(
        `${ma}: sort_order ${row.sort_order} nằm TRƯỚC ô lớn nhất đang có (${oLonNhat}). ` +
          'Đường này chỉ NỐI TIẾP vào cuối; chen vào giữa phải dịch chỗ mọi bài sau nó.',
      );
    }
    if (maTrongGoi.has(ma)) errors.push(`Trùng mã ${ma} ngay trong gói.`);
    if (oTrongGoi.has(row.sort_order)) {
      errors.push(`Trùng ô sort_order ${row.sort_order} ngay trong gói.`);
    }
    maTrongGoi.add(ma);
    oTrongGoi.add(row.sort_order);

    if (!sinhDuocManNao(row.content_json)) {
      errors.push(
        `${ma}: không nội dung nào dựng được thành màn học — gói dựng dở?`,
      );
    }
    const invalid = validateStudioLesson(row.content_json);
    if (invalid.length) errors.push(`${ma}: ${invalid.join(' | ')}`);
  }

  if (errors.length) return { plan: [], errors };

  const plan = [...rows]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((row) => {
      const fp = fingerprint(row.content_json);
      return {
        code: row.lesson_code,
        sortOrder: row.sort_order,
        bytes: fp.bytes,
        sha256: fp.sha256,
        content: row.content_json,
        row,
      };
    });

  return { plan, errors: [] };
}
