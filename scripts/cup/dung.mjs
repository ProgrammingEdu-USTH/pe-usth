/**
 * DỰNG KHO CÂU CHO ĐỀ LÊN VÀNG CỦA CÚP: src/quizzes/cup-bank.json, từ các khuôn ở scripts/cup/khuon.py.
 *
 *   node scripts/cup/dung.mjs            # dựng và ghi
 *   node scripts/cup/dung.mjs --check    # bản đã commit có khớp khuôn không; lệch thì thoát 1 (CI chạy bản này)
 *   node scripts/cup/dung.mjs --xem PY14 # in các bản của một bài để đọc bằng mắt
 *
 * Đáp án và mọi phương án sai đều do CHẠY mã trong đúng bản Pyodide của trang mà có, không ai gõ tay.
 * Dựng hai lần ra cùng một kết quả: số ngẫu nhiên lấy hạt từ mã bài, và mã trong khuôn không đọc giờ hay mạng.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DAY = path.dirname(fileURLToPath(import.meta.url));
const GOC = path.join(DAY, '..', '..');
const RA = path.join(GOC, 'src/quizzes/cup-bank.json');
const PYODIDE = path.join(GOC, 'frontend/public/pyodide/v314.0.7/');
/** Mỗi bài được hỏi lại nhiều nhất một lần mỗi 7 ngày (xem `cup.ts`), nên 8 bản đủ cho gần hai tháng không gặp lại câu cũ. */
const SO_BAN = 8;

const { loadPyodide } = await import(pathToFileURL(path.join(PYODIDE, 'pyodide.mjs')).href);
const py = await loadPyodide({ indexURL: PYODIDE, stdout: () => {}, stderr: () => {}, env: { MPLBACKEND: 'Agg' } });
await py.loadPackage(['numpy', 'pandas', 'matplotlib', 'pillow'], { messageCallback: () => {} });
py.FS.writeFile('/home/pyodide/khuon.py', readFileSync(path.join(DAY, 'khuon.py'), 'utf8'));
py.FS.writeFile('/home/pyodide/tkinter.py', readFileSync(path.join(DAY, 'tk_gia.py'), 'utf8'));
const { kho, loi } = JSON.parse(
  await py.runPythonAsync(`
import json, warnings
warnings.simplefilter('ignore')
import matplotlib.pyplot as plt
import khuon
kho, loi = {}, []
for k in khuon.KHUON:
    if k['ma'] in kho:
        loi.append(k['ma'] + ': khai hai khuôn')
    try:
        kho[k['ma']] = khuon.sinh(k, ${SO_BAN})
    except Exception as e:
        loi.append(str(e) if isinstance(e, ValueError) else k['ma'] + ': ' + repr(e))
    plt.close('all')
json.dumps({'kho': kho, 'loi': loi}, ensure_ascii=False)
`),
);

if (loi.length) {
  console.error(loi.join('\n'));
  console.error(`${loi.length} khuôn hỏng, không ghi gì.`);
  process.exit(1);
}

const xem = process.argv.indexOf('--xem');
if (xem > 0) {
  for (const c of kho[process.argv[xem + 1]] ?? []) {
    console.log(`\n${c.question}\n${c.options.map((o, i) => `  ${i === c.correct ? '*' : ' '} ${o.replaceAll('\n', ' ⏎ ')}`).join('\n')}\n  (${c.explanation})`);
  }
  process.exit(0);
}

const baiCo = Object.keys(kho).length;
const chu = `${JSON.stringify({ schema: 'pe-cup-bank-1', course_id: 'python_advanced', lessons: kho }, null, 1)}\n`;
const dem = `${baiCo} bài, ${baiCo * SO_BAN} bản`;
if (process.argv.includes('--check')) {
  if (readFileSync(RA, 'utf8').replaceAll('\r\n', '\n') !== chu) {
    console.error('src/quizzes/cup-bank.json không khớp scripts/cup/khuon.py. Chạy: node scripts/cup/dung.mjs');
    process.exit(1);
  }
  console.log(`Kho câu lên vàng khớp khuôn: ${dem}.`);
} else {
  writeFileSync(RA, chu);
  console.log(`Đã ghi src/quizzes/cup-bank.json: ${dem}.`);
}
