import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { loadPyodide } from 'pyodide';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const harness = readFileSync(join(ROOT, 'frontend', 'public', 'static', 'js', 'studio-harness.py'), 'utf8');
const bundle = JSON.parse(readFileSync(join(HERE, 'out-advanced', 'lessons.json'), 'utf8'));
const onlyArg = process.argv.slice(2).find((a) => !a.startsWith('--'));
const only = onlyArg ? new Set(onlyArg.split(',')) : null;

const RUNTIME = join(ROOT, 'frontend', 'public', 'pyodide', 'v314.0.7') + '/';
const coTrongLock = new Set(
  Object.keys(JSON.parse(readFileSync(join(RUNTIME, 'pyodide-lock.json'), 'utf8')).packages),
);
const fetchThat = globalThis.fetch;
globalThis.fetch = (u, ...r) => {
  const dia = String(typeof u === 'string' ? u : (u?.url ?? u));
  if (/^https?:\/\//i.test(dia)) {
    return Promise.reject(new Error(`bộ chấm không được đi mạng: ${dia}`));
  }
  return fetchThat(u, ...r);
};

const khaiDuLieu = (bundle.lessons || [])
  .filter((b) => ((b.content_json?.step_4 || {}).dataFiles || []).length)
  .map((b) => b.lesson_code);
if (khaiDuLieu.length) {
  console.error(
    `bộ chấm pe-v4 chưa nạp được file dữ liệu, mà ${khaiDuLieu.join(', ')} có khai.\n`
    + '  → chép nhánh đọc-từ-đĩa trong scripts/pe-da/check-pyodide.mjs sang đây trước.',
  );
  process.exit(1);
}

const py = await loadPyodide({ indexURL: RUNTIME });
await py.runPythonAsync(harness);
const grade = py.globals.get('_studio_main');
const preload = py.globals.get('_studio_preload');
const warmed = new Set();

function parsonsCode(game, ids) {
  const byId = new Map(game.lines.map((l) => [l.id, l.text]));
  const body = ids.map((id) => byId.get(id)).join('\n');
  return [game.head, body, game.tail].filter((part) => part !== '').join('\n') + '\n';
}

function passes(code, four) {
  const res = JSON.parse(grade(code, JSON.stringify(four.tests ?? []), JSON.stringify(four.files ?? [])));
  return !res.error && res.tests.length === (four.tests ?? []).length && res.tests.every((t) => t.passed);
}

const problems = [];
let checked = 0;
let lessons = 0;
for (const row of bundle.lessons) {
  if (only && !only.has(row.lesson_code)) continue;
  lessons += 1;
  const content = row.content_json;
  const four = content.step_4;
  const missing = (four.packages || []).filter((p) => coTrongLock.has(p) && !warmed.has(p));
  if (missing.length) {
    await py.loadPackage(missing, { messageCallback: () => {} });
    preload(JSON.stringify(missing));
    missing.forEach((p) => warmed.add(p));
  }
  if (!content.play?.games?.length) problems.push(`${row.lesson_code}: không có mini-game nào`);
  for (const game of content.play?.games ?? []) {
    if (game.type === 'parsons') {
      checked += 1;
      const right = game.lines.map((l) => l.id);
      if (!passes(parsonsCode(game, right), four))
        problems.push(`${row.lesson_code}: parsons ghép đúng thứ tự mà KHÔNG đạt test`);
      const naive = game.order.filter((id) => !id.startsWith('D'));
      if (naive.join() !== right.join() && passes(parsonsCode(game, naive), four))
        problems.push(`${row.lesson_code}: parsons ghép theo thứ tự xáo trộn vẫn ĐẠT — game quá dễ`);
    }
    if (game.type === 'debug') {
      checked += 1;
      if (passes(game.code, four)) problems.push(`${row.lesson_code}: debug — code sai vẫn đạt hết test`);
      if (!passes(four.solutionCode, four)) problems.push(`${row.lesson_code}: debug — lời giải không đạt`);
    }
  }
}

console.log(`Pyodide ${py.version}: kiểm ${checked} game chạy code của ${lessons} bài.`);
if (problems.length) {
  console.log(`\n${problems.length} vấn đề:`);
  problems.forEach((p) => console.log('  ' + p));
  process.exit(1);
}
console.log('✓ Ghép đúng thì code chạy đạt test; thứ tự xáo trộn và code cần sửa đều bị đánh trượt.');
