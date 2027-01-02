import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { initialLessonDraft } from '../../src/lib/studio-lesson.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const doc = (p) => readFileSync(join(ROOT, p), 'utf8');

const SRC_RECAP = doc('frontend/src/components/lesson-chrome/exercises/Recap.tsx');
const SRC_MAN = doc('frontend/src/components/python-studio/screens/RecapScreen.tsx');
const SRC_LIB = doc('frontend/src/lib/studio-lesson.ts');
const BUILD = JSON.parse(doc('scripts/pe-da/out/lessons.json'));

test('`recall` là MỘT trường của bản nháp, có sẵn từ đầu', () => {
  const d = initialLessonDraft({});
  assert.equal(d.recall, '');
  assert.ok(!('recallDraft' in d) && !('recallSeen' in d), 'có trường thứ hai cho cùng việc');
});

test('CỔNG, không phải ô tuỳ chọn — nút khoá tới khi viết', () => {
  assert.ok(
    /disabled=\{!chu\.trim\(\)\}/.test(SRC_RECAP),
    'nút "Xem tóm tắt" không khoá khi ô còn trống',
  );
  assert.ok(
    /hoiTruoc && !hoiTruoc\.daViet \?/.test(SRC_RECAP),
    'ô KIẾN THỨC CỐT LÕI không nằm sau cổng',
  );
});

test('KHÔNG chấm chữ người học viết, và nói thẳng điều đó', () => {
  assert.ok(/không ai chấm/.test(SRC_RECAP), 'ô hồi tưởng không nói rõ là không chấm');
  assert.ok(
    !/khopDapAn|verdict|Chưa khớp/.test(SRC_RECAP),
    'Recap đang so chữ người học với một đáp án — ở đây không có đáp án',
  );
});

test('bài ĐÃ HOÀN THÀNH thì không hỏi lại', () => {
  assert.ok(
    /completed\s*\n?\s*\?\s*undefined/.test(SRC_MAN),
    'RecapScreen vẫn dựng cổng cho bài đã hoàn thành',
  );
});

test('`textarea` chứ không `input` — câu trả lời là một-hai CÂU', () => {
  assert.ok(/<textarea/.test(SRC_RECAP), 'ô hồi tưởng dùng input một dòng');
  assert.ok(/aria-label="Viết lại thứ bạn nhớ được/.test(SRC_RECAP), 'thiếu nhãn cho trình đọc màn hình');
});

test('phủ MỌI bài — màn tổng kết có ở 179/179', () => {
  assert.ok(BUILD.lessons.length >= 179, `chỉ còn ${BUILD.lessons.length} bài`);
  assert.ok(
    /step_1\?\.read \?\? \[\]/.test(SRC_MAN),
    'facts không còn lấy từ màn đọc — xem lại lý lẽ của cổng này',
  );
  const coDoan = BUILD.lessons.filter((l) =>
    (l.content_json.step_1?.read ?? []).some((lat) => lat.some((b) => b.type === 'paragraph')),
  ).length;
  assert.ok(coDoan >= 170, `chỉ ${coDoan} bài có đoạn văn để dựng facts`);
});

test('`recall` KHÔNG lọt vào đường chấm điểm', () => {
  const vung = SRC_LIB.slice(SRC_LIB.indexOf('export function quizPercent'));
  assert.ok(!/recall/.test(vung.slice(0, 2000)), '`recall` lọt vào quizPercent');
  assert.ok(!/recall/.test(SRC_LIB.slice(SRC_LIB.indexOf('export function isGraded'), SRC_LIB.indexOf('export function isGraded') + 600)));
});
