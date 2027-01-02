import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildContent } from '../../src/lib/goc-hoc.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const FE = join(HERE, '..', '..');
const CURRICULA = JSON.parse(readFileSync(join(FE, 'src', 'lib', 'curricula.json'), 'utf8')).CURRICULA;
const MODULES = CURRICULA.python_advanced.modules;

const LESSON_META = JSON.parse(readFileSync(join(FE, 'src', 'lib', 'curricula.json'), 'utf8')).LESSON_META?.python_advanced ?? [];

test('LESSON_META phủ MỌI bài của MỌI học phần, với phút và XP đều > 0', () => {
  const meta = new Map(LESSON_META.map((r) => [r.code, r]));
  assert.equal(meta.size, LESSON_META.length, 'LESSON_META có mã trùng.');
  const thieu = [];
  for (const mod of MODULES) {
    for (const raw of mod.lessons) {
      const code = raw.slice(0, raw.indexOf(' · ')).trim();
      const r = meta.get(code);
      if (!r || !(r.minutes > 0) || !(r.xp > 0)) thieu.push(code || raw);
    }
  }
  assert.deepEqual(thieu, [], `${thieu.length} bài thiếu phút/XP trong LESSON_META: ${thieu.slice(0, 6).join(', ')} — chạy lại py scripts/pe-da/sync_curricula.py.`);
});

test('buildContent dựng phòng với phút và XP THẬT (tổng phút = tổng trong LESSON_META)', () => {
  const room = buildContent({ courseId: 'python_advanced', courseName: 'x', lessonUrl: '/x', modules: MODULES, meta: LESSON_META });
  const bai = room.modules.flatMap((m) => m.lessons);
  assert.equal(bai.length, MODULES.reduce((s, m) => s + m.lessons.length, 0), 'phòng thiếu bài so với học phần.');
  assert.ok(bai.every((l) => l.minutes > 0 && l.xp > 0), `${bai.filter((l) => !(l.minutes > 0 && l.xp > 0)).length} bài ra 0 phút hoặc 0 XP trong phòng.`);
  assert.equal(bai.reduce((s, l) => s + l.minutes, 0), LESSON_META.reduce((s, r) => s + r.minutes, 0), 'tổng phút trong phòng lệch LESSON_META.');
});
