import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const LESSON_DIR = join(ROOT, 'scripts', 'pe-v4', 'out-advanced', 'lessons');

const stripQuotes = (s) => String(s ?? '').replace(/["'`]/g, '').trim();

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function mentions(trapText, answer) {
  const a = stripQuotes(answer);
  if (!a) return false;
  const head = /^[A-Za-z0-9_]/.test(a) ? '\\b' : '';
  const tail = /[A-Za-z0-9_]$/.test(a) ? '\\b' : '';
  return new RegExp(head + escapeRe(a) + tail).test(stripQuotes(trapText));
}

const LESSONS = readdirSync(LESSON_DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => {
    const raw = JSON.parse(readFileSync(join(LESSON_DIR, f), 'utf8'));
    const content = raw.content_json ?? raw;
    return { file: f, code: raw.lesson_code ?? raw.code ?? f, content };
  });

function trapPairs() {
  const out = [];
  for (const { file, code, content } of LESSONS) {
    const scaffold = content?.step_3?.scaffold;
    if (!scaffold) continue;
    const answerOf = new Map((scaffold.slots ?? []).map((s) => [s.n, s.answer]));
    for (const piece of scaffold.bank ?? []) {
      if (!piece.trap) continue;
      out.push({
        file,
        code,
        slot: piece.slot,
        label: piece.label,
        trap: piece.trap,
        answer: answerOf.get(piece.slot),
      });
    }
  }
  return out;
}

test('luật so khớp: còn phân biệt được ranh giới từ (không phải BACKSPACE)', () => {
  assert.equal(mentions('gọi run xong là hết', 'run'), true);
  assert.equal(mentions('trung bình của dãy', 'run'), false);
  assert.equal(mentions('lại thiếu super().__init__().', 'super().__init__()'), true);
  assert.equal(mentions('constructor của lớp cha vẫn chưa chạy', 'super().__init__()'), false);
  assert.equal(mentions('đọc bằng scipy.io.loadmat.', '"scipy.io.loadmat"'), true);
});

test('có đủ dữ liệu để kiểm — 48 bài, và màn điền chỗ trống thật có trap', () => {
  assert.equal(LESSONS.length, 48);
  const pairs = trapPairs();
  assert.ok(pairs.length >= 100, `chỉ thấy ${pairs.length} câu trap — nghi đọc sai đường dẫn`);
  const orphan = pairs.filter((p) => !p.answer);
  assert.deepEqual(orphan, [], 'có mảnh trap trỏ vào ô không tồn tại');
});

test('không trap nào nói ra đáp án của ô mình', () => {
  const leaks = trapPairs()
    .filter((p) => mentions(p.trap, p.answer))
    .map((p) => `${p.code} ô${p.slot}: đáp án ${p.answer} — "${p.trap}"`);
  assert.deepEqual(leaks, []);
});
