import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { loadPyodide } from 'pyodide';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const RUNTIME =
  process.env.PYODIDE_DIR || join(ROOT, 'frontend', 'public', 'pyodide', 'v314.0.7') + '/';
const LIMIT_MS = 5000;
const harness = readFileSync(join(ROOT, 'frontend', 'public', 'static', 'js', 'studio-harness.py'), 'utf8');
const qa = JSON.parse(readFileSync(join(HERE, 'out', 'qa.json'), 'utf8'));
const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const onlyArg = args.find((a) => !a.startsWith('--'));
const only = onlyArg ? new Set(onlyArg.split(',')) : null;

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

const khaiDuLieu = qa.filter((l) => (l.dataFiles || []).length).map((l) => l.code);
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

function run(code, lesson) {
  const t0 = performance.now();
  const res = JSON.parse(grade(code, JSON.stringify(lesson.tests), JSON.stringify(lesson.files)));
  res.ms = Math.round(performance.now() - t0);
  return res;
}

function passedAll(result, lesson) {
  return !result.error && result.tests.length === lesson.tests.length && result.tests.every((t) => t.passed);
}

const problems = [];
const timings = [];
let lessons = 0;
let cases = 0;
let variants = 0;
const started = Date.now();

for (const lesson of qa) {
  if (only && !only.has(lesson.code)) continue;
  lessons += 1;
  cases += lesson.tests.length;

  const missing = (lesson.packages || []).filter((p) => coTrongLock.has(p) && !warmed.has(p));
  let loadMs = 0;
  if (missing.length) {
    const t0 = performance.now();
    await py.loadPackage(missing, { messageCallback: () => {} });
    const errors = JSON.parse(preload(JSON.stringify(missing)));
    if (errors.length) problems.push(`${lesson.code}: import sẵn lỗi: ${errors.join('; ')}`);
    missing.forEach((p) => warmed.add(p));
    loadMs = Math.round(performance.now() - t0);
  }

  const good = run(lesson.solution, lesson);
  const again = run(lesson.solution, lesson);
  if (lesson.packages?.length || good.ms > 1000)
    timings.push(`${lesson.code} [${(lesson.packages || []).join(',') || '-'}]: tải+import ${loadMs} ms (ngoài 5 s), ` +
      `chạy lần 1 ${good.ms} ms, lần 2 ${again.ms} ms`);
  if (good.ms > LIMIT_MS || again.ms > LIMIT_MS)
    problems.push(`${lesson.code}: lời giải chạy ${Math.max(good.ms, again.ms)} ms — vượt giới hạn 5 s của trình duyệt`);
  if (!passedAll(good, lesson)) {
    const failed = good.tests.filter((t) => !t.passed).map((t) => `      ✗ ${t.name}: ${t.detail}`);
    problems.push(
      `${lesson.code}: LỜI GIẢI MẪU KHÔNG ĐẠT` +
        (good.error ? `\n      lỗi: ${good.error.trim()}` : '') +
        (failed.length ? '\n' + failed.join('\n') : ''),
    );
  } else if (verbose) {
    console.log(`${lesson.code}: lời giải đạt ${good.tests.length}/${lesson.tests.length} (${good.ms} ms)`);
  }

  const shells = [{ label: 'code khởi tạo', code: lesson.starter }, ...lesson.bad];
  for (const variant of shells) {
    variants += 1;
    const res = run(variant.code, lesson);
    if (passedAll(res, lesson)) {
      problems.push(`${lesson.code}: "${variant.label}" vẫn QUA hết ${lesson.tests.length} ca — ca chấm chưa bắt được lỗi này`);
    } else if (verbose) {
      const caught = res.error ? 'lỗi chạy' : res.tests.filter((t) => !t.passed).map((t) => t.name).join('; ');
      console.log(`   ${variant.label}: bị bắt (${caught.slice(0, 160)})`);
    }
  }
}

const seconds = ((Date.now() - started) / 1000).toFixed(1);
console.log(`Pyodide ${py.version}: ${lessons} bài, ${cases} ca, ${variants} biến thể sai/khung trống — ${seconds}s.`);
if (timings.length) {
  console.log('\nThời gian (lời giải mẫu):');
  timings.forEach((t) => console.log('  ' + t));
}
if (problems.length) {
  console.log(`\n${problems.length} vấn đề:`);
  problems.forEach((p) => console.log('  ' + p));
  process.exit(1);
}
console.log('✓ Mọi lời giải mẫu đạt hết ca; mọi khung trống và biến thể sai đều bị đánh trượt.');
