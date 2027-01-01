import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..', '..');
const LESSON_DIR = join(ROOT, 'scripts', 'pe-da', 'out', 'lessons');
const CATALOG = readFileSync(join(ROOT, 'frontend', 'src', 'lib', 'catalog.ts'), 'utf8');

const phut = readdirSync(LESSON_DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(LESSON_DIR, f), 'utf8')))
  .map((d) => d.estimated_minutes ?? (d.content_json ?? d).estimated_minutes);

function durationCuaKhoa() {
  const khoi = CATALOG.slice(CATALOG.indexOf("id: 'python_advanced'"));
  const m = khoi.match(/duration:\s*'([^']+)'/);
  assert.ok(m, 'không tìm thấy `duration` của python_advanced trong catalog.ts');
  return m[1];
}

test('mọi bài đều khai thời lượng — tổng không bị hụt một bài nào', () => {
  assert.equal(phut.length, 179);
  const thieu = phut.filter((m) => typeof m !== 'number' || !(m > 0));
  assert.deepEqual(thieu, [], 'có bài không khai estimated_minutes — tổng sẽ thấp hơn thật');
});

test('thời lượng quảng cáo khớp tổng thời lượng 179 bài', () => {
  const tongGio = phut.reduce((s, m) => s + m, 0) / 60;
  const ghi = durationCuaKhoa();
  const so = Number(ghi.replace(/[^\d.,]/g, '').replace(',', '.'));
  assert.ok(Number.isFinite(so), `không đọc được số trong "${ghi}"`);
  assert.ok(Math.abs(so - tongGio) <= 1,
    `catalog ghi "${ghi}" nhưng 179 bài cộng lại là ${tongGio.toFixed(1)} giờ`);
});
