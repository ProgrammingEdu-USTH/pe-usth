/**
 * Chấm thử 28 bài Machine Learning bằng CHÍNH Pyodide và bộ chấm mà người học dùng.
 *
 * Vì sao có file này: ngày 26/11/2026 đo trên web thật, bài ML09–ML28 chấp nhận `return X` (6/6 ca) và đánh
 * trượt lời giải đúng (0/6) vì chúng là bản nháp giữ chỗ. Không cổng nào đỏ, vì không cổng nào CHẠY chúng.
 *
 * Mỗi bài phải qua:
 *  · lời giải mẫu đạt mọi ca; khung code trống trượt mọi ca; các bài "làm cho có" (trả lại đầu vào, trả None,
 *    trả 0, trả mảng 0) và các lời giải SAI mà người viết khai (`check.mutants`) đều không qua được;
 *  · ví dụ in đúng kết quả đã ghi; câu đoán có đoạn code riêng và đáp án đúng là đúng thứ nó in ra;
 *  · khung ghép: điền đáp án thì chạy đúng, mỗi thẻ bẫy thì sai;
 *  · không còn câu giữ chỗ; đáp án đúng không dài hơn mọi phương án còn lại ở câu phản biện;
 *  · mọi "Kết quả:" trong câu luyện tập đúng với đoạn code đứng trên nó.
 *
 *   npm i --no-save pyodide@314.0.7
 *   node scripts/check-ml-lessons.mjs [ML09 ML10 …] [--verbose]
 */
import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { loadPyodide } from 'pyodide';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RUNTIME = process.env.PYODIDE_DIR || join(ROOT, 'frontend', 'public', 'pyodide', 'v314.0.7') + '/';
const verbose = process.argv.includes('--verbose');
const chon = process.argv.slice(2).filter((a) => /^ML\d\d$/.test(a));
const PYTHON = process.env.PYTHON || (process.platform === 'win32' ? 'py' : 'python3');

const bai = JSON.parse(execFileSync(PYTHON, [join(ROOT, 'scripts', 'pe-doc', 'build.py'), '--dump-ml', ...chon], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));

const py = await loadPyodide({ indexURL: RUNTIME, stdout: () => {}, stderr: () => {} });
await py.loadPackage('numpy', { messageCallback: () => {} });
await py.runPythonAsync(readFileSync(join(ROOT, 'frontend', 'public', 'static', 'js', 'studio-harness.py'), 'utf8'));
const cham = py.globals.get('_studio_main');
const cham_ = (code, tests = []) => JSON.parse(cham(code, JSON.stringify(tests), '[]', '[]', 'null', 'null'));
const dat = (r) => (r.error ? 0 : r.tests.filter((t) => t.passed).length);
const chay = (code) => {
  const r = cham_(code);
  return { loi: r.error, ra: (r.output || '').replace(/\s+$/, '') };
};
/** Chạy một đoạn và hỏi một biểu thức có đúng không, trong namespace riêng. */
const dung = (code, bieuThuc) => {
  const r = cham_(code, [{ name: 'kiểm', call: `bool(${bieuThuc})`, expect: 'True' }]);
  return !r.error && r.tests[0]?.passed === true;
};

const GIU_CHO = [
  'đối chiếu với bài', 'trong DOCX', 'Phương án đúng', 'Phương án A', 'hard-code', 'Kiểm tra từng bước và ca biên',
  'Ví dụ chạy được không chứng minh mọi input', 'solution tối thiểu', 'preview biên soạn', 'Xác định dữ liệu và shape',
  'Nguyên tắc đúng?', 'Khi input rỗng nên làm gì', 'màu giao diện', 'Đổi ngẫu nhiên trục', 'Tính đại lượng trung gian.',
  'Điều nào cần kiểm tra trước khi chạy thuật toán', 'Đối chiếu công thức riêng của bài', 'shape và công thức quyết định kết',
];
const loi = [];
const viTriDoan = [0, 0, 0, 0];
const daThay = new Map();

for (const { code: ma, contentJson: c, check } of bai) {
  const bao = (m) => loi.push(`${ma}: ${m}`);
  const s1 = c.step_1 ?? {}, s2 = c.step_2 ?? {}, s3 = c.step_3 ?? {}, s4 = c.step_4 ?? {};
  const vietLai = (check.overridden ?? []).includes('step_4');

  const chu = JSON.stringify([s1.theory, s1.code, s1.predict, s1.misconception, s1.explain, s2, s3, s4]);
  for (const g of GIU_CHO) if (chu.includes(g)) bao(`còn câu giữ chỗ "${g}"`);

  // Những khối riêng của bài không được giống hệt bài khác.
  for (const [ten, v] of [['lý thuyết', s1.theory], ['ngộ nhận', s1.misconception], ['giải thích', s1.explain], ['câu đoán', s1.predict], ['vết', s3.trace], ['phản biện', s3.counter], ['khung ghép', s3.scaffold], ['đề bài', s4.task], ['gợi ý', s4.hints]]) {
    const khoa = `${ten}:${JSON.stringify(v)}`;
    if (v && daThay.has(khoa)) bao(`${ten} giống hệt ${daThay.get(khoa)}`);
    else daThay.set(khoa, ma);
  }

  if (vietLai) {
    const khoi = s1.theory ?? [];
    const dai = khoi.reduce((n, b) => n + (b.body ?? '').length + (b.bullets ?? []).join('').length, 0);
    if (khoi.length < 3 || dai < 700) bao(`lý thuyết mỏng (${khoi.length} khối, ${dai} ký tự; cần ≥ 3 khối, ≥ 700)`);
    if ((s4.task?.body ?? '').length < 150) bao('đề bài quá ngắn: phải nói rõ đầu vào, đầu ra, trường hợp biên');
    if ((s4.tests ?? []).length < 6) bao('cần ít nhất 6 ca chấm');
    if ((s4.hints ?? []).length < 3) bao('cần ít nhất 3 gợi ý');
    if ((check.mutants ?? []).length < 2) bao('cần ít nhất 2 lời giải sai trong check.mutants');
    if (!s1.predict?.code) bao('câu đoán phải có đoạn code riêng (predict.code)');
  }

  // Ví dụ
  if (s1.code?.source) {
    const r = chay(s1.code.source);
    if (r.loi) bao(`ví dụ lỗi: ${r.loi.split('\n').pop()}`);
    else if (r.ra !== String(s1.code.expected ?? '').replace(/\s+$/, '')) bao(`ví dụ in ${JSON.stringify(r.ra)}, ghi ${JSON.stringify(s1.code.expected)}`);
    if (s1.code.code !== undefined && s1.code.code !== s1.code.source) bao('step_1.code.code và .source lệch nhau');
  } else bao('thiếu ví dụ chạy được');

  // Câu đoán
  const p = s1.predict;
  if (!p?.options?.length) bao('thiếu câu đoán');
  else {
    const dungSo = p.options.filter((o) => o.correct).length;
    if (dungSo !== 1 || p.options.length < 3) bao('câu đoán cần ≥ 3 phương án, đúng một đáp án');
    if (new Set(p.options.map((o) => o.title)).size !== p.options.length) bao('câu đoán có phương án trùng');
    const i = p.options.findIndex((o) => o.correct);
    if (vietLai && i >= 0 && i < 4) viTriDoan[i] += 1;
    if (p.code) {
      if (p.code === s1.code?.source) bao('code của câu đoán trùng ví dụ đã giải thích');
      const r = chay(p.code);
      if (r.loi) bao(`code câu đoán lỗi: ${r.loi.split('\n').pop()}`);
      else if (r.ra !== p.options[i]?.title) bao(`câu đoán in ${JSON.stringify(r.ra)}, đáp án ghi ${JSON.stringify(p.options[i]?.title)}`);
      if (p.options.some((o) => !o.correct && o.detail === undefined)) bao('mỗi phương án sai của câu đoán cần detail nói vì sao');
    }
  }

  // Câu phản biện
  const q = s3.counter;
  if (!q?.options?.length || !q.options.includes(q.correct) || new Set(q.options).size !== q.options.length || q.options.length < 3) bao('câu phản biện cần ≥ 3 phương án khác nhau, có đáp án đúng');
  else if (q.options.every((o) => o === q.correct || o.length < q.correct.length)) bao('đáp án câu phản biện dài hơn mọi phương án khác');

  if ((s3.trace?.steps ?? []).length < 3) bao('vết cần ≥ 3 bước');

  // Trắc nghiệm của nguồn
  (s2.mcq ?? []).forEach((m, i) => {
    const so = m.options.map((o, k) => (o.correct ? k : -1)).filter((k) => k >= 0);
    if (so.length !== 1 || (m.correct !== undefined && m.correct !== so[0])) bao(`trắc nghiệm ${i + 1}: đáp án không nhất quán`);
  });
  // "Kết quả:" của câu luyện tập
  (s2.practice ?? []).forEach((d, i) => {
    const m = /```python\n([\s\S]*?)```\s*\nKết quả: ([\s\S]*)$/.exec(d.answer ?? '');
    const code = m?.[1] ?? d.answerCode, muon = (m?.[2] ?? d.answerExpected)?.trim();
    if (!code || muon === undefined) return;
    const r = chay(code);
    if (r.loi || r.ra.trim() !== muon) bao(`luyện tập ${i + 1}: code ra ${JSON.stringify(r.loi ? r.loi.split('\n').pop() : r.ra)}, đáp án ghi ${JSON.stringify(muon)}`);
  });

  // Khung ghép
  const k = s3.scaffold;
  if (!k?.slots?.length || k.slots.length < 3) bao('khung ghép cần ≥ 3 ô');
  else {
    if (new Set(k.bank.map((b) => b.label)).size !== k.bank.length) bao('kho thẻ có nhãn trùng');
    // Màn khung ghép chỉ vẽ MỘT ô trống trên mỗi dòng: ô thứ hai cùng dòng hiện thành chữ và không điền được.
    if (k.template.split('\n').some((d) => (d.match(/\{\{slot\d+\}\}/g) ?? []).length > 1)) bao('khung ghép có dòng chứa hơn một ô trống');
    if (k.slots.some((o) => k.template.split(`{{slot${o.n}}}`).length !== 2)) bao('mỗi ô trống phải xuất hiện đúng một lần');
    const dien = (thay = {}) => k.slots.reduce((t, s) => t.split(`{{slot${s.n}}}`).join(thay[s.n] ?? s.answer), k.template);
    for (const s of k.slots) {
      if (!k.template.includes(`{{slot${s.n}}}`)) bao(`khung ghép thiếu {{slot${s.n}}}`);
      if (!k.bank.some((b) => b.label === s.answer && b.slot === s.n)) bao(`đáp án ô ${s.n} không có trong kho thẻ`);
      if (!k.bank.some((b) => b.slot === s.n && b.label !== s.answer)) bao(`ô ${s.n} không có thẻ bẫy`);
    }
    if (check.scaffold) {
      const np = 'import numpy as np\n';
      if (!dung(np + dien(), check.scaffold)) bao('khung ghép điền đúng đáp án mà check.scaffold vẫn sai');
      for (const b of k.bank) {
        const o = k.slots.find((s) => s.n === b.slot);
        if (o && b.label !== o.answer && dung(np + dien({ [o.n]: b.label }), check.scaffold)) bao(`thẻ bẫy "${b.label}" vẫn qua check.scaffold`);
      }
    } else if (vietLai) bao('thiếu check.scaffold');
  }

  // Bài chấm
  const ham = /^def (\w+)\(/m.exec(s4.solutionCode ?? '')?.[1];
  if (!ham || !s4.tests?.length) { bao('thiếu lời giải hoặc ca chấm'); continue; }
  const n = s4.tests.length;
  if (new Set(s4.tests.map((t) => t.name)).size !== n) bao('tên ca chấm trùng');
  const giai = cham_(s4.solutionCode, s4.tests);
  if (dat(giai) !== n) bao(`lời giải mẫu đạt ${dat(giai)}/${n}: ${giai.error?.split('\n').pop() ?? giai.tests.filter((t) => !t.passed).map((t) => `${t.name} (${t.detail})`).join('; ').slice(0, 300)}`);
  if (!new RegExp(`^def ${ham}\\(`, 'm').test(s4.starterCode ?? '')) bao(`khung code không có hàm ${ham}`);
  if (vietLai && !(s4.task?.body ?? '').includes(ham)) bao(`đề bài không nhắc tên hàm ${ham}`);
  if (dat(cham_(s4.starterCode, s4.tests)) !== 0) bao('khung code trống đã qua được ca chấm');
  const luoi = {
    'trả lại đầu vào': `def ${ham}(*a, **k):\n    return a[0] if a else None`,
    'trả đầu vào dạng mảng': `def ${ham}(*a, **k):\n    return np.asarray(a[0])`,
    'trả None': `def ${ham}(*a, **k):\n    return None`,
    'trả 0': `def ${ham}(*a, **k):\n    return 0`,
    'trả mảng 0': `def ${ham}(*a, **k):\n    return np.zeros_like(np.asarray(a[0], float))`,
    'luôn báo lỗi': `def ${ham}(*a, **k):\n    raise ValueError("x")`,
  };
  for (const [ten, code] of Object.entries(luoi)) {
    const so = dat(cham_(`import numpy as np\n${code}\n`, s4.tests));
    if (so * 2 >= n) bao(`"${ten}" đạt ${so}/${n} ca`);
  }
  (check.mutants ?? []).forEach((m, i) => {
    const r = cham_(m.code, s4.tests);
    if (r.error) bao(`lời giải sai ${i + 1} (${m.why}) không chạy được: ${r.error.split('\n').pop()}`);
    else if (dat(r) === n) bao(`lời giải sai ${i + 1} (${m.why}) vẫn đạt hết ca chấm`);
  });
  if (verbose) console.log(ma, 'xong');
}

if (!chon.length) {
  if (bai.length !== 28) loi.push(`chỉ thấy ${bai.length}/28 bài`);
  if (viTriDoan.slice(0, 3).some((v) => v < 3)) loi.push(`đáp án câu đoán dồn vị trí: ${viTriDoan.join('/')}`);
}
for (const d of loi) console.log('✗', d);
console.log(`\nbài ML: ${bai.length} bài đã chấm thử · ${loi.length} lỗi`);
process.exit(loi.length ? 1 : 0);
