import { readFileSync } from 'fs';
import { join } from 'path';

import {
  fingerprint,
  planLessonInserts,
  sinhDuocManNao,
  type ExistingLesson,
  type InsertRow,
} from './lesson-insert';

const BUNDLE_PATH = join(
  __dirname,
  '..',
  '..',
  'scripts',
  'pe-da',
  'out',
  'lessons.json',
);
const REAL = JSON.parse(readFileSync(BUNDLE_PATH, 'utf8')) as {
  lessons: InsertRow[];
};

function baiMoi(code: string, sortOrder: number): InsertRow {
  const mau = structuredClone(REAL.lessons[0]);
  return { ...mau, lesson_code: code, sort_order: sortOrder };
}

const DB_THAT: ExistingLesson[] = REAL.lessons.map((r) => ({
  sortOrder: r.sort_order,
  lessonCode: r.lesson_code,
}));
const O_MOI = Math.max(...REAL.lessons.map((r) => r.sort_order)) + 1;
const MA_MOI = ['ZZ01', 'ZZ02', 'ZZ03'];

describe('planLessonInserts', () => {
  it('cho tạo bài NỐI TIẾP sau ô lớn nhất', () => {
    const { plan, errors } = planLessonInserts(
      [baiMoi(MA_MOI[0], O_MOI + 0), baiMoi(MA_MOI[1], O_MOI + 1)],
      DB_THAT,
    );
    expect(errors).toEqual([]);
    expect(plan.map((p) => p.code)).toEqual([MA_MOI[0], MA_MOI[1]]);
    expect(plan.map((p) => p.sortOrder)).toEqual([O_MOI, O_MOI + 1]);
  });

  it('xếp kế hoạch theo ô, dù gói đưa vào lộn xộn', () => {
    const { plan } = planLessonInserts(
      [
        baiMoi(MA_MOI[2], O_MOI + 2),
        baiMoi(MA_MOI[0], O_MOI + 0),
        baiMoi(MA_MOI[1], O_MOI + 1),
      ],
      DB_THAT,
    );
    expect(plan.map((p) => p.sortOrder)).toEqual([O_MOI, O_MOI + 1, O_MOI + 2]);
  });

  it('TỪ CHỐI mã bài đã có trong DB, và chỉ sang đường cập nhật', () => {
    const { plan, errors } = planLessonInserts(
      [baiMoi('PY01', O_MOI)],
      DB_THAT,
    );
    expect(plan).toEqual([]);
    expect(errors.join(' ')).toContain('update-lesson-content.ts');
  });

  it('TỪ CHỐI ô sort_order đã có bài khác, dù mã bài là mã mới', () => {
    const { plan, errors } = planLessonInserts([baiMoi(MA_MOI[0], 5)], DB_THAT);
    expect(plan).toEqual([]);
    expect(errors.join(' ')).toContain('đã có bài khác');
  });

  it('TỪ CHỐI chen vào giữa, kể cả khi ô đó đang TRỐNG', () => {
    const thieuO50 = DB_THAT.filter((r) => r.sortOrder !== 50);
    const { plan, errors } = planLessonInserts(
      [baiMoi(MA_MOI[0], 50)],
      thieuO50,
    );
    expect(plan).toEqual([]);
    expect(errors.join(' ')).toContain('NỐI TIẾP');
  });

  it('bắt trùng mã và trùng ô NGAY TRONG gói', () => {
    const trungMa = planLessonInserts(
      [baiMoi(MA_MOI[0], O_MOI + 0), baiMoi(MA_MOI[0], O_MOI + 1)],
      DB_THAT,
    );
    expect(trungMa.errors.join(' ')).toContain('Trùng mã');

    const trungO = planLessonInserts(
      [baiMoi(MA_MOI[0], O_MOI + 0), baiMoi(MA_MOI[1], O_MOI)],
      DB_THAT,
    );
    expect(trungO.errors.join(' ')).toContain('Trùng ô');
  });

  it('TỪ CHỐI nội dung không qua được validateStudioLesson', () => {
    const hong = baiMoi(MA_MOI[0], O_MOI + 0);
    const noiDung = hong.content_json as Record<string, unknown>;
    (noiDung.step_4 as Record<string, unknown>).tests = 'không phải mảng';
    const { plan, errors } = planLessonInserts([hong], DB_THAT);
    expect(plan).toEqual([]);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('KHIẾM KHUYẾT: loại khối đọc lạ vẫn LỌT qua cửa vào DB', () => {
    const hong = baiMoi(MA_MOI[0], O_MOI + 0);
    const step1 = (hong.content_json as Record<string, unknown>)
      .step_1 as Record<string, unknown>;
    (step1.read as unknown[][])[0] = [{ type: 'loai-khong-co-that' }];
    const { plan, errors } = planLessonInserts([hong], DB_THAT);
    expect(errors).toEqual([]);
    expect(plan).toHaveLength(1);
  });

  it('NHẬN bài không có read lẫn play, miễn là nó dựng ra màn', () => {
    const coCaCham = REAL.lessons.find((r) => {
      const four = (r.content_json as Record<string, Record<string, unknown>>)
        ?.step_4;
      return Array.isArray(four?.tests) && four.tests.length > 0;
    });
    if (!coCaCham) throw new Error('Gói không còn bài nào có ca chấm.');

    const baiNhap: InsertRow = {
      ...structuredClone(coCaCham),
      lesson_code: MA_MOI[0],
      sort_order: O_MOI,
    };
    const noiDung = baiNhap.content_json as Record<string, unknown>;
    const mcq = (noiDung.step_2 as Record<string, unknown>).mcq;
    noiDung.step_1 = { memory: { title: 'Nhớ', items: ['f-string'] } };
    expect(Array.isArray(mcq) && mcq.length).toBeTruthy();

    const { plan, errors } = planLessonInserts([baiNhap], DB_THAT);
    expect(errors).toEqual([]);
    expect(plan).toHaveLength(1);
  });

  it('TỪ CHỐI bài không dựng ra màn nào', () => {
    const rong = baiMoi(MA_MOI[0], O_MOI + 0);
    rong.content_json = { step_4: { task: 'còn mỗi đề bài' } };
    const { plan, errors } = planLessonInserts([rong], DB_THAT);
    expect(plan).toEqual([]);
    expect(errors.join(' ')).toContain('dựng dở');
  });

  it.each([
    ['play.games', { play: { games: [{ id: 'g1' }] } }],
    ['step_1.read', { step_1: { read: [[]] } }],
    ['step_1.theory', { step_1: { theory: ['a'] } }],
    ['step_1.brief', { step_1: { brief: { task: 'x' } } }],
    ['step_1.context', { step_1: { context: { body: 'x' } } }],
    ['step_1.code', { step_1: { code: { source: 'x' } } }],
    ['step_1.explain', { step_1: { explain: ['a'] } }],
    ['step_1.memory', { step_1: { memory: { items: [] } } }],
    ['step_1.misconception', { step_1: { misconception: { body: 'x' } } }],
    ['step_1.predict', { step_1: { predict: { options: [1, 2] } } }],
    ['step_2.mcq', { step_2: { mcq: [{ options: [1, 2] }] } }],
    ['step_2.classify', { step_2: { classify: { tokens: ['t'] } } }],
    ['step_2.practice', { step_2: { practice: [{}] } }],
    ['step_2.selfExplain', { step_2: { selfExplain: { prompt: 'x' } } }],
    ['step_3.scaffold', { step_3: { scaffold: { slots: [{}] } } }],
    ['step_3.trace', { step_3: { trace: { steps: [{}] } } }],
    ['step_3.task', { step_3: { task: { body: 'x' } } }],
    ['step_3.counter', { step_3: { counter: { options: [{}] } } }],
    ['step_4.task', { step_4: { task: { body: 'x' } } }],
    ['step_4.starterCode', { step_4: { starterCode: 'x' } }],
    ['step_4.tests', { step_4: { tests: [{}] } }],
    ['step_4.solutionCode', { step_4: { solutionCode: 'x' } }],
  ])('sinhDuocManNao: %s một mình đã đủ dựng màn', (_ten, noiDung) => {
    expect(sinhDuocManNao(noiDung)).toBe(true);
  });

  it.each([
    ['rỗng', {}],
    ['không phải object', 'chuỗi'],
    [
      'mcq 1 phương án — buildScreens bỏ qua',
      { step_2: { mcq: [{ options: [1] }] } },
    ],
    [
      'task của S3 kèm scaffold rỗng — buildScreens bỏ qua',
      { step_3: { task: { body: 'x' }, scaffold: { slots: [] } } },
    ],
  ])('sinhDuocManNao: %s KHÔNG dựng được màn', (_ten, noiDung) => {
    expect(sinhDuocManNao(noiDung)).toBe(false);
  });

  it('TỪ CHỐI gói rỗng', () => {
    const { errors } = planLessonInserts([], DB_THAT);
    expect(errors.join(' ')).toContain('Chưa chọn bài nào');
  });

  it('gom HẾT lỗi một lượt, không dừng ở lỗi đầu', () => {
    const { errors } = planLessonInserts(
      [baiMoi('PY01', 5), baiMoi('PY02', 6)],
      DB_THAT,
    );
    expect(errors.length).toBeGreaterThanOrEqual(4);
  });
});

describe('fingerprint', () => {
  it('KHÔNG đổi khi thứ tự khoá đổi', () => {
    const a = fingerprint({ b: 1, a: { d: 2, c: 3 } });
    const b = fingerprint({ a: { c: 3, d: 2 }, b: 1 });
    expect(a.sha256).toBe(b.sha256);
  });

  it('ĐỔI khi giá trị đổi', () => {
    expect(fingerprint({ a: 1 }).sha256).not.toBe(fingerprint({ a: 2 }).sha256);
  });
});
