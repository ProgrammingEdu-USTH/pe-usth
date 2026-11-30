/**
 * Chấm thử bước "Viết mã" của Quán Mây bằng CHÍNH Pyodide, đúng chương trình mà trang gửi cho worker.
 *
 * Mỗi bài phải qua:
 *  · lời giải mẫu đạt mọi ca;
 *  · khung code đưa cho người học trượt;
 *  · mọi lời giải sai "làm cho có" ở dưới đều trượt, đúng vì cái lý do ghi cạnh nó;
 *  · bậc xem hình ghi được vết (dòng chạy, vị trí đã đọc) để cảnh diễn lại;
 *  · vòng lặp vô hạn và lỗi cú pháp trả về thông báo, không làm hỏng bộ chấm.
 *
 * Lời giải mẫu CỐ Ý nằm ở đây chứ không trong public/: thứ gì ở public/ người học mở DevTools là thấy.
 *
 *   npm i --no-save pyodide@314.0.7
 *   node scripts/check-quan-may-solo.mjs [--verbose]
 */
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import vm from 'vm';
import { loadPyodide } from 'pyodide';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = join(ROOT, 'frontend', 'public', 'quan-may');
const RUNTIME = process.env.PYODIDE_DIR || join(ROOT, 'frontend', 'public', 'pyodide', 'v314.0.7') + '/';
const verbose = process.argv.includes('--verbose');

/* Nạp solo.js và mọi solo-*.js như trang nạp: chỉ cần các hàm thuần, không cần DOM. */
const QM = { solo: {}, lib: { O: (vi, en) => ({ vi, en }), T: (o) => (typeof o === 'string' ? o : o?.vi ?? ''), calm: true } };
const context = { window: { QuanMay: QM } };
vm.createContext(context);
const files = [...readFileSync(join(PAGE, 'index.html'), 'utf8').matchAll(/<script src="\/quan-may\/(solo[\w-]*\.js)"><\/script>/g)].map((m) => m[1]);
for (const file of files) vm.runInContext(readFileSync(join(PAGE, file), 'utf8'), context, { filename: file });
const { program, parse, passed } = QM.soloKit;

const body = (lines) => lines.join('\n') + '\n';
const search = (mid, less, more, extra = []) => body([
  'def find(orders, target):', ...extra, '    lo, hi = 0, len(orders) - 1', '    while lo <= hi:', `        mid = ${mid}`,
  '        if orders[mid] == target:', '            return mid', '        elif orders[mid] < target:', `            ${less}`,
  '        else:', `            ${more}`, '    return -1',
]);
const lower = (cond, start = 'len(prices)', tail = 'return lo') => body([
  'def first_at_least(prices, budget):', `    lo, hi = 0, ${start}`, '    while lo < hi:', '        mid = (lo + hi) // 2',
  `        if ${cond}:`, '            lo = mid + 1', '        else:', '            hi = mid', `    ${tail}`,
]);

/** [tên, mã, lý do trượt mong đợi] — lý do là `kind` của lỗi, 'wrong' (sai kết quả) hay 'reads' (xem quá nhiều). */
const KEY = {
  'ep7/watch': {
    solution: search('(lo + hi) // 2', 'lo = mid + 1', 'hi = mid - 1'),
    wrong: [
      ['đi từng lá', search('lo', 'lo = mid + 1', 'hi = mid - 1'), 'reads'],
      ['bỏ nhầm nửa', search('(lo + hi) // 2', 'hi = mid - 1', 'lo = mid + 1'), 'wrong'],
      ['không thu hẹp', search('(lo + hi) // 2', 'lo = mid', 'hi = mid'), 'lines'],
      ['dùng orders.index', 'def find(orders, target):\n    return orders.index(target)\n', 'error'],
      ['duyệt bằng enumerate', 'def find(orders, target):\n    for i, v in enumerate(orders):\n        if v == target:\n            return i\n    return -1\n', 'reads'],
    ],
  },
  'ep7/alone': {
    solution: lower('prices[mid] < budget'),
    wrong: [
      ['đi lần lượt', 'def first_at_least(prices, budget):\n    for i in range(len(prices)):\n        if prices[i] >= budget:\n            return i\n    return len(prices)\n', 'reads'],
      ['thấy bằng là trả ngay', body(['def first_at_least(prices, budget):', '    lo, hi = 0, len(prices) - 1', '    while lo <= hi:', '        mid = (lo + hi) // 2', '        if prices[mid] == budget:', '            return mid', '        if prices[mid] < budget:', '            lo = mid + 1', '        else:', '            hi = mid - 1', '    return lo']), 'wrong'],
      ['lệch một ở cuối', lower('prices[mid] < budget', 'len(prices) - 1'), 'wrong'],
      ['dấu <= thay cho <', lower('prices[mid] <= budget'), 'wrong'],
      ['cắt lát', body(['def first_at_least(prices, budget):', '    return len([p for p in prices[:] if p < budget])']), 'slice'],
      ['gọi bisect', 'from bisect import bisect_left\n\ndef first_at_least(prices, budget):\n    return bisect_left(prices, budget)\n', 'banned'],
      ['gọi bisect vòng', 'def first_at_least(prices, budget):\n    return __import__("bisect").bisect_left(prices, budget)\n', 'banned'],
      ['đoán cứng ví dụ', 'def first_at_least(prices, budget):\n    return 4\n', 'wrong'],
    ],
  },
};

const failures = [];
const out = [];
const py = await loadPyodide({ indexURL: RUNTIME, stdout: (line) => out.push(line), stderr: () => {} });
async function grade(task, source) {
  out.length = 0;
  await py.runPythonAsync(program(task, source), { globals: py.toPy({ __name__: '__main__' }) });
  return parse(out.join('\n'));
}
const reasons = (report) => new Set(report.error ? [report.error.kind] : report.cases.filter((c) => !c.ok).map((c) => c.error?.kind ?? (c.right ? 'reads' : 'wrong')));

let tasks = 0;
for (const [id, pack] of Object.entries(QM.solo)) {
  for (const task of pack.tasks) {
    const name = `${id}/${task.id}`;
    const key = KEY[name];
    tasks++;
    if (!key) { failures.push(`${name}: chưa có lời giải mẫu trong cổng`); continue; }
    const bad = (message) => failures.push(`${name}: ${message}`);

    const good = await grade(task, key.solution);
    if (!passed(task, good)) bad(`lời giải mẫu trượt: ${JSON.stringify(good?.error ?? good?.cases.filter((c) => !c.ok).map(({ trace, ...c }) => c))}`);
    for (const lang of ['vi', 'en']) {
      const starter = await grade(task, typeof task.starter === 'string' ? task.starter : task.starter[lang]);
      if (!starter || starter.error?.kind === 'syntax') bad(`khung code (${lang}) không chạy được`);
      else if (passed(task, starter)) bad(`khung code (${lang}) đạt sẵn`);
    }
    for (const [label, source, expected] of key.wrong) {
      const report = await grade(task, source);
      if (!report) bad(`"${label}": bộ chấm không trả kết quả`);
      else if (passed(task, report)) bad(`"${label}" qua được mọi ca`);
      else if (!reasons(report).has(expected)) bad(`"${label}" trượt vì ${[...reasons(report)]}, mong đợi ${expected}`);
    }
    const broken = await grade(task, `def ${task.fn}(:\n    pass\n`);
    if (broken?.error?.kind !== 'syntax' || broken.error.line !== 1) bad(`lỗi cú pháp không báo đúng dòng: ${JSON.stringify(broken?.error)}`);
    const empty = await grade(task, 'x = 1\n');
    if (!empty?.cases.every((c) => c.error?.kind === 'missing')) bad('thiếu hàm mà không báo "missing"');
    const noisy = await grade(task, `${key.solution}print("@@QM@@{}" * 3)\nfor i in range(5000):\n    print("x" * 80)\n`);
    if (!passed(task, noisy)) bad('mã in nhiều làm hỏng kết quả chấm');

    /* ca nào cảnh diễn lại thì phải có cả dòng chạy lẫn vị trí đã đọc, và gói kết quả phải lọt trần 60 000 ký tự của worker */
    for (const spec of task.cases.filter((c) => c.trace)) {
      const trace = good?.cases.find((c) => c.id === spec.id)?.trace ?? [];
      if (!trace.some((e) => e[0] === 'l') || !trace.some((e) => e[0] === 'r')) bad(`ca ${spec.id} không có vết để diễn lại`);
    }
    for (const source of [key.solution, ...key.wrong.map((w) => w[1])]) {
      await grade(task, source);
      const size = out.join('\n').length;
      if (size > 55000) bad(`gói kết quả ${size} ký tự, sát trần của worker`);
    }
    if (verbose) console.log(`  ${name}: ${task.cases.length} ca, ${key.wrong.length} lời giải sai`);
  }
}
for (const name of Object.keys(KEY)) if (!QM.solo[name.split('/')[0]]) failures.push(`${name}: trang không đăng ký bài này`);

for (const f of failures) console.log(`✗ ${f}`);
console.log(`Bước "Viết mã" của Quán Mây: ${tasks} bài, ${failures.length} lỗi.`);
process.exit(failures.length ? 1 : 0);
