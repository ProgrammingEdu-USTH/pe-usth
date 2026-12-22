/**
 * Tuyết mùa lễ của cả web. Ba điều phải đúng mãi: hết mùa thì không còn gì; người học tắt được và được nhớ; bản chép cho
 * trang tĩnh (public/static/tuyet) không lệch mã của trang React.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { isChristmasSeason } from '../../src/lib/snow/season.ts';
import { decide } from '../../src/lib/snow/state.ts';

const fe = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, fe), 'utf8');

test('mùa tuyết: từ 0h ngày 1/12 tới hết ngày 6/1, theo giờ Việt Nam', () => {
  const cases = [
    ['2026-11-30T23:59:00+07:00', false],
    ['2026-12-01T00:00:00+07:00', true],
    ['2026-12-31T23:59:00+07:00', true],
    ['2027-01-06T23:59:00+07:00', true],
    ['2027-01-07T00:00:00+07:00', false],
    ['2027-07-01T12:00:00+07:00', false],
  ];
  for (const [at, want] of cases) assert.equal(isChristmasSeason(new Date(at)), want, at);
});

test('ai được thấy tuyết rơi, ai chỉ thấy tuyết đọng, ai không thấy gì', () => {
  const base = { season: true, spaceTheme: false, choice: null, reducedMotion: false, saveData: false, tired: false };
  const cases = [
    [{}, 'roi'],
    [{ season: false }, ''],
    [{ season: false, choice: 'bat' }, ''],
    [{ spaceTheme: true, choice: 'bat' }, ''],
    [{ choice: 'tat' }, ''],
    [{ reducedMotion: true }, 'dong'],
    [{ saveData: true }, 'dong'],
    [{ reducedMotion: true, choice: 'bat' }, 'roi'],
    [{ tired: true, choice: 'bat' }, 'dong'],
    [{ tired: true, choice: 'tat' }, ''],
  ];
  for (const [at, want] of cases) assert.equal(decide({ ...base, ...at }), want, JSON.stringify(at));
});

test('bản chép cho trang tĩnh khớp nguồn', () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/tuyet/gop.mjs', fe)), '--check'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
});

test('tuyết đứng sau nội dung và không nhận cú bấm', () => {
  const css = read('src/components/snow/snow.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (sel) => css.split('}').find((r) => r.split('{')[0].trim() === sel) ?? '';
  assert.match(rule('.tuyet-lop'), /z-index:\s*-1/);
  assert.match(rule(':has(> .tuyet-lop)'), /isolation:\s*isolate/);
  for (const sel of ['.tuyet-lop', '.tuyet-mu']) assert.match(rule(sel), /pointer-events:\s*none/, sel);
  assert.match(rule('.tuyet-nut'), /width:\s*44px[\s\S]*height:\s*44px/);
});

test('trang tĩnh nào nạp máy tuyết cũng nạp CSS của nó, và sau móc giao diện', () => {
  for (const p of ['quan-may/index.html', 'lab-sql/ad01.html', 'goc-hoc/may-tinh/index.html', 'goc-hoc/may-tinh/arena.html']) {
    const html = read(`public/${p}`);
    const at = ['/static/js/giao-dien-tinh.js', '/static/tuyet/tuyet.css', '/static/tuyet/tuyet.js'].map((s) => html.indexOf(s));
    assert.ok(at.every((i) => i > 0) && at[0] < at[1] && at[1] < at[2], `${p}: ${at}`);
  }
});
