import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { buildSpreads, pageSize } from '../../src/components/bookshelf/book-pages.ts';
import { PYTHON_SLIPS, ROW, codeParts, isNumeric, layRows, slipFor } from '../../src/components/bookshelf/stage-slips.ts';

const GOC = fileURLToPath(new URL('../../', import.meta.url));
const json = (p) => JSON.parse(readFileSync(`${GOC}${p}`, 'utf8'));
const ma = (tieuDe) => tieuDe.match(/^[A-Z]+\d+/)?.[0] ?? '';
const CHANG = json('src/lib/curricula.json').CURRICULA.python_advanced.modules.map((m) => ({ lessons: m.lessons.map((l) => ({ code: ma(l), title: l })) }));
const phieu = (bai) => PYTHON_SLIPS.find((s) => s.lesson === bai);

const DUNG = {
  PY12: ['ban_4 = {m: int(g) for m, g in R}', '[["Tổng", str(ra)]]', '.values()'],
  NP14: ['gio, coc = (np.array([int(r[i]) for r in R]) for i in (0, 1))', '[[str(g)] for g in ra]', ' > '],
  PD14: ['don = pd.DataFrame([(m, int(c)) for m, c in R], columns=["mon", "coc"])', '[[k, str(v)] for k, v in ra.items()]', '.groupby('],
  VZ04: ['thu, coc = [r[0] for r in R], [int(r[1]) for r in R]\nfig, ax = plt.subplots()', '[[ten, str(int(o.get_width()))] for _, ten, o in sorted(zip([o.get_y() for o in ra], [t.get_text() for t in ax.get_yticklabels()], ra), key=lambda x: -x[0])]', '.barh('],
  SY03: ['tin = [r[0] for r in R]', '[[t] for t in ra]', 're.search('],
  CT04: ['don = [(b, int(p)) for b, p in R]', '[[b, str(p)] for b, p in ra]', 'key=lambda'],
  CT14: ['ba_so = [[int(x) for x in r[1].split(",")] for r in R]\npool = SimpleNamespace(map=map)', '[[r[0], str(t)] for r, t in zip(R, ra)]', 'pool.map('],
  GU05: ['mon, so, ban = (SimpleNamespace(get=lambda v=r[1]: v) for r in R)', '[[ra]]', '.get()'],
  EX02: ['bang = np.array([(m, float(g)) for m, g in R], dtype=[("mon", "U20"), ("luong", float)])', '[["Bốn món", str(ra)]]', '["luong"]'],
  RD03: ['ten, coc = np.array([r[0] for r in R]), np.array([int(r[1]) for r in R])', '[[str(t)] for t in ra]', 'np.argsort('],
  TH02: [
    'ban = pd.read_csv(CSV)\ntheo_mon = ban.groupby("coffee_name").agg(thu=("money", "sum"), coc=("money", "count"))',
    '[[m, f"{r.thu:,.0f}".replace(",", "."), str(int(r.coc))] for m, r in ra.head(4).iterrows()]',
    '.sort_values(',
  ],
};

let chay;
before(async () => {
  const goc = `${GOC}public/pyodide/v314.0.7/`;
  const { loadPyodide } = await import(`${goc}pyodide.mjs`);
  const py = await loadPyodide({ indexURL: goc, stdout() {}, stderr() {} });
  await py.loadPackage(['pandas', 'matplotlib'], { messageCallback() {} });
  py.FS.writeFile('/ban.csv', readFileSync(`${GOC}public/static/da-dulieu/coffee-sales-cc0.csv`));
  py.runPython('import json, os, re\nos.environ["MPLBACKEND"] = "Agg"\nimport numpy as np, pandas as pd, matplotlib.pyplot as plt\nfrom types import SimpleNamespace\nCSV = "/ban.csv"');
  chay = (s) => {
    const [dat, doc] = DUNG[s.lesson];
    py.globals.set('__r', JSON.stringify(s.rows.map((r) => r.cells)));
    return JSON.parse(py.runPython(`R = json.loads(__r)\n${dat}\nra = ${s.code}\njson.dumps(${doc}, ensure_ascii=False)`));
  };
});

test('chặng Python nào cũng có đúng một phiếu, đúng thứ tự, và bài được nhắc tên có dạy cách đó; ba khoá kia giữ trang cũ', () => {
  assert.deepEqual(CHANG.map((c) => slipFor(c)?.lesson), PYTHON_SLIPS.map((s) => s.lesson));
  assert.equal(new Set(PYTHON_SLIPS).size, CHANG.length);
  const bai = new Map(json('../scripts/pe-da/out/lessons.json').lessons.map((b) => [b.lesson_code, JSON.stringify(b.content_json)]));
  for (const s of PYTHON_SLIPS) assert.ok(bai.get(s.lesson).includes(JSON.stringify(DUNG[s.lesson][2]).slice(1, -1)), `${s.lesson} không dạy ${DUNG[s.lesson][2]}`);
  for (const k of Object.values(json('src/lib/doc-courses.json'))) for (const m of k.modules) assert.equal(slipFor({ lessons: m.lessons.map((l) => ({ code: ma(l.title) || l.code || '' })) }), null);
});

test('kết quả in trên phiếu là kết quả Python thật trả về từ đúng bảng đang hiện', () => {
  for (const s of PYTHON_SLIPS) {
    const that = chay(s);
    const hien = s.results.map((r) => r.cells.filter((_, c) => !(s.asides ?? []).includes(c) || s.lesson === 'CT14'));
    assert.deepEqual(that, hien, `${s.lesson}: ${s.code}`);
  }
});

test('câu trả lời khớp số liệu: món thắng, ngày thua, thời gian chờ và số trong tệp bán hàng thật', () => {
  const so = (x) => Number(x.replace('.', ''));
  const cuc = (s, chon) => s.results.find((r) => so(r.cells[1]) === chon(...s.results.map((k) => so(k.cells[1]))));
  for (const [bai, chon] of [['PD14', Math.max], ['VZ04', Math.min]]) {
    const s = phieu(bai);
    assert.equal(s.results[s.hit], cuc(s, chon), bai);
    for (const chu of s.results[s.hit].cells) assert.ok(s.answer.includes(chu), `${bai}: ${chu}`);
  }
  const cho = (ds) => ds.reduce((t, _, i) => t + ds.slice(0, i).reduce((a, b) => a + b, 0), 0) / ds.length;
  const phut = (ds) => ds.map((r) => so(r.cells[1]));
  assert.equal(cho(phut(phieu('CT04').rows)), 6);
  assert.ok(cho(phut(phieu('CT04').results)) < 3);
  const th = phieu('TH02');
  assert.equal(cuc(th, Math.max).cells[0], 'Latte');
  assert.equal(so(th.results[0].cells[2]) - so(th.results[1].cells[2]), 3);
  assert.equal(phieu('EX02').results[0].cells[1], '8.0');
});

test('hàng nào cũng có chỗ đi: không hàng nào vào hai kết quả, kết quả nằm trọn trong bảng và không đè nhau', () => {
  for (const s of PYTHON_SLIPS) {
    const tu = s.results.flatMap((r) => r.from);
    assert.equal(new Set(tu).size, tu.length, s.lesson);
    assert.ok(tu.every((id) => s.rows.some((r) => r.id === id)), s.lesson);
    for (const r of [...s.rows]) assert.equal(r.cells.length, s.columns.length, s.lesson);
    for (const r of s.results) assert.equal(r.cells.length, s.resultColumns.length, s.lesson);
    const { room, tall, results, goes } = layRows(s);
    assert.ok(tall >= ROW && results[0] >= 0 && results.at(-1) + tall <= room, s.lesson);
    results.slice(1).forEach((y, i) => assert.ok(y - results[i] >= tall, s.lesson));
    s.rows.forEach((r, i) => {
      const dich = s.results.findIndex((k) => k.from.includes(r.id));
      assert.equal(goes[i]?.to ?? -1, dich, `${s.lesson} ${r.id}`);
      if (goes[i]) assert.ok(goes[i].y >= 0 && goes[i].y + ROW <= room, `${s.lesson} ${r.id} trượt ra ngoài bảng`);
    });
  }
  const vz = phieu('VZ04').results;
  for (const r of vz) assert.ok(Math.abs(r.bar - Number(r.cells[1]) / 63) < 1e-9, 'cột vẽ sai tỉ lệ');
  assert.deepEqual([isNumeric(['19.005', '8']), isNumeric(['12, 9'])], [true, false]);
});

test('phiếu nào cũng có tình huống ngắn và hai bước, mỗi bước chỉ đúng một chỗ trong dòng mã mà không làm đổi dòng mã', () => {
  for (const s of PYTHON_SLIPS) {
    assert.ok(s.story.length >= 40 && s.story.length <= 110, `${s.lesson}: tình huống dài ${s.story.length} chữ`);
    const khuc = codeParts(s);
    assert.equal(khuc.map((k) => k.text).join(''), s.code, s.lesson);
    assert.deepEqual(khuc.filter((k) => k.step).map((k) => k.step).sort(), [1, 2], s.lesson);
    for (const { mark, say } of s.steps) {
      assert.equal(s.code.split(mark).length, 2, `${s.lesson}: "${mark}" phải có đúng một lần`);
      assert.ok(say.length <= 48 && say.endsWith('.'), `${s.lesson}: "${say}"`);
    }
  }
});

test('trang mở chặng có phiếu thì để trọn cho cảnh và câu hỏi, danh sách bài bắt đầu ở trang sau', () => {
  const trang = buildSpreads(CHANG, pageSize(1536, 674)).slice(1);
  for (const [i, c] of CHANG.entries()) {
    const [mo, sau] = trang.filter((t) => t.stageIdx === i);
    assert.deepEqual([mo.left, mo.right], [[], []], `chặng ${i + 1}`);
    assert.equal(sau.left[0], c.lessons[0], `chặng ${i + 1}`);
  }
});

test('cảnh mở chặng không mang dấu mà giao diện "Đài thiên văn" dùng để giấu ảnh vẽ của Tủ sách', () => {
  const theme = readFileSync(new URL('../../public/static/css/bookshelf-thien-van.css', import.meta.url), 'utf8');
  const canh = readFileSync(new URL('../../src/components/bookshelf/StageScene.tsx', import.meta.url), 'utf8');
  const cuaTheme = new Set([...theme.matchAll(/\[(data-[a-z-]+)/g)].map((m) => m[1]));
  assert.ok(cuaTheme.has('data-canh'));
  assert.deepEqual([...canh.matchAll(/\b(data-[a-z-]+)=/g)].map((m) => m[1]).filter((d) => cuaTheme.has(d)), []);
});
