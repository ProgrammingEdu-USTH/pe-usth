/**
 * Chấm thử bước "Viết mã" của Quán Mây bằng CHÍNH Pyodide và sql.js, đúng chương trình và đúng worker mà
 * trang dùng.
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
import { createRequire } from 'module';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import vm from 'vm';
import { loadPyodide } from 'pyodide';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = join(ROOT, 'frontend', 'public', 'quan-may');
const RUNTIME = process.env.PYODIDE_DIR || join(ROOT, 'frontend', 'public', 'pyodide', 'v314.0.7') + '/';
const verbose = process.argv.includes('--verbose');

/* Nạp MỌI script của trang như trang nạp, với một DOM giả không làm gì: đề bài lấy dữ liệu từ luật của tập
   (vd lịch chia lượt của tập 2), nên nạp riêng solo*.js là đo một thứ khác thứ người học chạy. */
const stub = () => new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => '' : key === 'querySelectorAll' ? () => [] : stub()), set: () => true, apply: () => stub() });
const window = { addEventListener() {}, scrollTo() {}, matchMedia: () => ({ matches: true }) };
const context = {
  window, location: { hash: '' }, localStorage: { getItem: () => null, setItem() {} }, matchMedia: window.matchMedia,
  document: { querySelector: stub, createElement: stub, createTextNode: stub, documentElement: stub(), addEventListener() {} },
};
vm.createContext(context);
const files = [...readFileSync(join(PAGE, 'index.html'), 'utf8').matchAll(/<script src="\/quan-may\/([\w-]+\.js)"><\/script>/g)].map((m) => m[1]);
for (const file of files) vm.runInContext(readFileSync(join(PAGE, file), 'utf8'), context, { filename: file });
const QM = window.QuanMay;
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
const brew = (index, minutes, extra = []) => body(['def next_turn(queue, minute):', ...extra, `    index = ${index}`, `    return index, ${minutes}`]);
const printer = (lines) => body(['def round_robin(jobs, q):', '    queue = list(jobs)', '    clock, done = 0, {}', '    while queue:', ...lines, '    return done']);
const turn = (take, run, rest) => printer([`        name, left = queue.pop(${take})`, `        run = ${run}`, '        clock += run', ...rest]);
const requeue = ['        if left > run:', '            queue.append((name, left - run))', '        else:', '            done[name] = clock'];

const drained = (where) => `SELECT id FROM don_hang WHERE ${where};`;
const spend = ({ money = 'SUM(so_luong * don_gia)', where = "WHERE ngay >= '2026-11-01'", order = 'ORDER BY t DESC' } = {}) =>
  `SELECT mat_hang, SUM(so_luong), ${money} AS t FROM nhap_kho ${where} GROUP BY mat_hang ${order};`;
const audit = ({ match = 'b.phut = m.phut AND b.nhan_vien = m.nhan_vien', having = 'HAVING COUNT(*) >= 2' } = {}) =>
  `SELECT m.nhan_vien, COUNT(*) FROM mo_ket m WHERE NOT EXISTS (SELECT 1 FROM ban_hang b WHERE ${match}) GROUP BY m.nhan_vien ${having};`;

const KEY = {
  'ep3/watch': {
    solution: drained("ma_giam = 'TEST100' AND da_tra = 0"),
    wrong: [
      ['mọi đơn 0₫', drained('da_tra = 0'), 'wrong'],
      ['mọi đơn dùng mã thử', drained("ma_giam = 'TEST100'"), 'wrong'],
      ['gõ cứng số đơn hôm nay', drained('id IN (108, 109, 111, 112, 113)'), 'wrong'],
      ['lấy mọi cột', "SELECT * FROM don_hang WHERE ma_giam = 'TEST100' AND da_tra = 0;", 'wrong'],
      ['sai tên cột', drained("ma = 'TEST100'"), 'sql'],
    ],
  },
  'ep3/alone': {
    solution: spend(),
    wrong: [
      ['quên lọc ngày', spend({ where: '' }), 'wrong'],
      ['bỏ mất ngày đầu tháng', spend({ where: "WHERE ngay > '2026-11-01'" }), 'wrong'],
      ['nhân sau khi cộng', spend({ money: 'SUM(so_luong) * don_gia' }), 'wrong'],
      ['không xếp', spend({ order: '' }), 'wrong'],
      ['xếp ngược', spend({ order: 'ORDER BY t' }), 'wrong'],
      ['gõ cứng kết quả đang thấy', "VALUES ('Trà đen', 7, 850000), ('Sữa tươi', 25, 830000), ('Đào ngâm', 12, 660000), ('Trân châu', 8, 320000), ('Ly giấy', 500, 300000);", 'wrong'],
      ['lấy cả bảng', 'SELECT * FROM nhap_kho;', 'wrong'],
    ],
  },
  'case-a/alone': {
    solution: audit(),
    wrong: [
      ['chỉ khớp phút', audit({ match: 'b.phut = m.phut' }), 'wrong'],
      ['chỉ khớp người', audit({ match: 'b.nhan_vien = m.nhan_vien' }), 'wrong'],
      ['quên ngưỡng hai lần', audit({ having: '' }), 'wrong'],
      ['đếm mọi lần mở', 'SELECT nhan_vien, COUNT(*) FROM mo_ket GROUP BY nhan_vien HAVING COUNT(*) >= 2;', 'wrong'],
      ['gõ cứng kết quả đang thấy', "VALUES ('NV03', 3);", 'wrong'],
    ],
  },
  'ep2/watch': {
    solution: brew('0', 'min(3, queue[0]["left"])'),
    wrong: [
      ['đơn ngắn trước, pha một mạch', brew('min(range(len(queue)), key=lambda i: queue[i]["left"])', 'queue[index]["left"]'), 'wrong'],
      ['đơn đến sau pha trước', brew('len(queue) - 1', 'queue[index]["left"]'), 'wrong'],
      ['lượt quá dài', brew('0', 'min(8, queue[0]["left"])'), 'wrong'],
      ['lượt quá vụn', brew('0', '0.1'), 'turn'],
      ['vị trí ngoài hàng', brew('len(queue)', '1'), 'turn'],
      ['quên trả về', 'def next_turn(queue, minute):\n    pass\n', 'turn'],
      ['sửa hàng đợi được đưa cho', brew('0', 'queue[0]["left"]', ['    for order in queue:', '        order["left"] = 0.5']), 'turn'],
    ],
  },
  'ep2/alone': {
    solution: turn('0', 'min(q, left)', requeue),
    wrong: [
      ['pha một mạch', turn('0', 'left', requeue), 'wrong'],
      ['cộng cả lượt vào đồng hồ', turn('0', 'q', requeue), 'wrong'],
      ['quên đưa việc dở về hàng', turn('0', 'min(q, left)', ['        done[name] = clock']), 'wrong'],
      ['việc dở lên đầu hàng', turn('0', 'min(q, left)', ['        if left > run:', '            queue.insert(0, (name, left - run))', '        else:', '            done[name] = clock']), 'wrong'],
      ['so sai ở vừa khít lượt', turn('0', 'min(q, left)', ['        if left >= run:', '            queue.append((name, left - run))', '        done[name] = clock']), 'lines'],
      ['đoán cứng ví dụ', 'def round_robin(jobs, q):\n    return {"A": 6, "B": 2, "C": 5}\n', 'wrong'],
    ],
  },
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
/* Chạy CHÍNH sql-worker.js của trang, với sql.js và bộ so kết quả nó nạp bằng importScripts. */
const require = createRequire(import.meta.url);
const PUBLIC = join(ROOT, 'frontend', 'public');
function sqlWorker() {
  const posted = [];
  const sandbox = { postMessage: (m) => posted.push(m) };
  sandbox.self = sandbox;
  sandbox.importScripts = (...urls) => {
    for (const url of urls) {
      if (url.endsWith('sql-wasm.js')) sandbox.initSqlJs = () => require(join(PUBLIC, 'lab-sql', 'vendor', 'sql-wasm.js'))({ locateFile: (f) => join(PUBLIC, 'lab-sql', 'vendor', f) });
      else vm.runInContext(readFileSync(join(PUBLIC, url), 'utf8'), sandbox, { filename: url });
    }
  };
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(join(PAGE, 'sql-worker.js'), 'utf8'), sandbox, { filename: 'sql-worker.js' });
  return async (data) => { posted.length = 0; await sandbox.onmessage({ data }); return JSON.parse(JSON.stringify(posted.at(-1))); };
}
const askSql = sqlWorker();

async function grade(task, source) {
  if (task.lang === 'sql') {
    const reply = await askSql({ type: 'run', sql: source, ordered: !!task.ordered, cases: task.cases.map(({ id, setup, want }) => ({ id, setup, want })) });
    return reply.type === 'result' ? reply.result : null;
  }
  out.length = 0;
  await py.runPythonAsync(program(task, source), { globals: py.toPy({ __name__: '__main__' }) });
  return parse(out.join('\n'));
}
/* lý do trượt: loại lỗi; không lỗi thì "reads" (đúng kết quả, xem quá nhiều) hoặc "wrong" (sai, hay trễ hạn) */
const reasons = (report) => new Set(report.error ? [report.error.kind] : report.cases.filter((c) => !c.ok).map((c) => c.error?.kind ?? (c.right && 'reads' in c ? 'reads' : 'wrong')));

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
      const starter = await grade(task, task.starter[lang]);
      if (!starter || starter.error?.kind === 'syntax') bad(`khung code (${lang}) không chạy được`);
      else if (passed(task, starter)) bad(`khung code (${lang}) đạt sẵn`);
    }
    for (const [label, source, expected] of key.wrong) {
      const report = await grade(task, source);
      if (!report) bad(`"${label}": bộ chấm không trả kết quả`);
      else if (passed(task, report)) bad(`"${label}" qua được mọi ca`);
      else if (!reasons(report).has(expected)) bad(`"${label}" trượt vì ${[...reasons(report)]}, mong đợi ${expected}`);
    }
    if (task.lang === 'sql') {
      const broken = await grade(task, 'SELEC id');
      if (!broken?.cases.every((c) => c.error?.kind === 'sql')) bad('câu SQL hỏng mà không báo lỗi SQL');
      /* câu phá dữ liệu chỉ phá bản dựng riêng của ca đó */
      /* câu không tìm được hàng nào phải báo thiếu HÀNG, không báo thiếu cột */
      const columns = task.cases[0].want.columns.map((_, i) => `1 AS c${i}`).join(', ');
      const none = await grade(task, `SELECT ${columns} WHERE 0;`);
      if (!none?.cases.every((c) => c.diff?.loai === 'so-hang' && c.diff.nhanDuoc === 0)) bad(`kết quả rỗng bị báo sai: ${JSON.stringify(none?.cases.map((c) => c.diff ?? c.error))}`);
      const silent = await grade(task, '-- chỉ là một dòng chú thích\n');
      if (!silent?.cases.every((c) => c.error?.kind === 'empty')) bad(`chưa có câu nào mà không báo "empty": ${JSON.stringify(silent?.cases.map((c) => c.diff ?? c.error))}`);
      const harmless = await grade(task, 'DROP TABLE IF EXISTS don_hang; DROP TABLE IF EXISTS nhap_kho; DROP TABLE IF EXISTS mo_ket;');
      if (passed(task, harmless)) bad('câu DROP mà đạt');
      if (!passed(task, await grade(task, key.solution))) bad('sau câu DROP, lời giải đúng không còn đạt');
      if (verbose) console.log(`  ${name}: ${task.cases.length} bộ dữ liệu, ${key.wrong.length} lời giải sai`);
      continue;
    }
    const broken = await grade(task, `def ${task.fn}(:\n    pass\n`);
    if (broken?.error?.kind !== 'syntax' || broken.error.line !== 1) bad(`lỗi cú pháp không báo đúng dòng: ${JSON.stringify(broken?.error)}`);
    /* tên lớp lỗi người học tự đặt là chữ họ gõ: phải đánh dấu để trang không gửi đi */
    const own = await grade(task, `class TenToiDat(Exception):\n    pass\n\ndef ${task.fn}(*args):\n    raise TenToiDat()\n`);
    if (!own?.cases.every((c) => c.error?.known === false)) bad('lỗi tự đặt tên không được đánh dấu');
    const builtin = await grade(task, `def ${task.fn}(*args):\n    return {}["x"]\n`);
    if (!builtin?.cases.every((c) => c.error?.known === true && c.error.type === 'KeyError')) bad('lỗi sẵn có của Python bị coi là tự đặt');
    const empty = await grade(task, 'x = 1\n');
    if (!empty?.cases.every((c) => c.error?.kind === 'missing')) bad('thiếu hàm mà không báo "missing"');
    const noisy = await grade(task, `${key.solution}print("@@QM@@{}" * 3)\nfor i in range(5000):\n    print("x" * 80)\n`);
    if (!passed(task, noisy)) bad('mã in nhiều làm hỏng kết quả chấm');

    /* ca nào cảnh diễn lại thì phải có cả dòng chạy lẫn vị trí đã đọc, và gói kết quả phải lọt trần 60 000 ký tự của worker */
    for (const spec of task.cases.filter((c) => c.trace)) {
      const trace = good?.cases.find((c) => c.id === spec.id)?.trace ?? [];
      /* bậc xem hình phải có cả dòng chạy lẫn việc xảy ra trong cảnh; bậc tự viết chỉ diễn lại dòng chạy */
      if (!trace.some((e) => e[0] === 'l') || (task.id === 'watch' && !trace.some((e) => e[0] !== 'l'))) bad(`ca ${spec.id} không có vết để diễn lại`);
    }
    for (const source of [key.solution, ...key.wrong.map((w) => w[1])]) {
      await grade(task, source);
      const size = out.join('\n').length;
      if (size > 55000) bad(`gói kết quả ${size} ký tự, sát trần của worker`);
    }
    /* ca trưa của tập 2 phải chạy cùng luật với bộ lập lịch của chính tập đó: cùng cách làm, cùng phút xong */
    if (name === 'ep2/watch') {
      const report = await grade(task, key.solution);
      for (const spec of task.cases) {
        const page = QM.eps.ep2.rules.simulate(spec.jobs, 'rr', 3, QM.eps.ep2.rules.SWITCH).finish;
        const python = report.cases.find((c) => c.id === spec.id).sim.finish;
        if (spec.jobs.some((j) => page[j.id] !== python[j.id])) bad(`ca ${spec.id}: Python cho ${JSON.stringify(python)}, tập 2 cho ${JSON.stringify(page)}`);
      }
    }
    if (verbose) console.log(`  ${name}: ${task.cases.length} ca, ${key.wrong.length} lời giải sai`);
  }
}
for (const name of Object.keys(KEY)) if (!QM.solo[name.split('/')[0]]) failures.push(`${name}: trang không đăng ký bài này`);

for (const f of failures) console.log(`✗ ${f}`);
console.log(`Bước "Viết mã" của Quán Mây: ${tasks} bài, ${failures.length} lỗi.`);
process.exit(failures.length ? 1 : 0);
