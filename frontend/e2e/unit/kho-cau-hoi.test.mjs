// KHO CÂU HỎI NHANH: đáp án phải đúng khi CHẠY THẬT, bằng chính Python và SQL mà web dùng.
//
// VÌ SAO CÓ CỔNG NÀY. Người học gõ đúng mà bị chấm sai thì họ mất luôn chỗ bắt đầu của mình, và không ai báo lại. Một con
// số trong `dapAn` gõ nhầm không cổng nào khác thấy được. Câu loại `tinh` không có mã trong đề, nên lời giải tính bằng máy
// để ở đây (`TINH`), ngoài gói tải về.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

import { chamCau, chonCau, KHO_CAU } from '../../src/lib/ho-so/cau-hoi.ts';
import { MOC_THEO_MA } from '../../src/lib/ho-so/thang.ts';

const rep = (p) => new URL(`../../${p}`, import.meta.url);
const CO_PYTHON = existsSync(rep('public/pyodide/v314.0.7/pyodide.mjs'));

const TINH = {
  'vz04-b': `cao = {m: so - 20 for m, so in {'Trà': 25, 'Cà phê': 50}.items()}\nprint(cao['Cà phê'] // cao['Trà'])`,
  'vz15-a': `import pandas as pd\ndf = pd.DataFrame([['A', 4, 6, 3], ['B', 5, 2, 7], ['A', 8, 1, 4], ['C', 3, 9, 6], ['D', 2, 5, 5]], columns=['quay', 'tra', 'cafe', 'kem'])\nprint(df.groupby('quay').sum().size)`,
  'ml01-a': `X = [[3, 8], [2, 5], [9, 16], [7, 17]]\nprint(round(sum((a - b) ** 2 for a, b in zip(X[1], X[3])) ** 0.5))`,
  'ml01-b': `import numpy as np\nX = np.array([[9, 1, 5], [14, 3, 8], [7, 2, 4], [11, 4, 6], [6, 2, 3], [10, 1, 7]])\nprint(np.c_[np.ones(len(X)), X].size)`,
  'ml04-a': `lech = [2 * x + 3 - y for x, y in [(1, 4), (2, 9), (5, 18)]]\nprint(sum(e * e for e in lech) // len(lech))`,
  'ml04-b': `d = [(1, 2), (2, 4), (5, 6)]\nprint(min(sum((2 * x - y) ** 2 for x, y in d), sum((x + 3 - y) ** 2 for x, y in d)))`,
  'ml12-a': `from collections import Counter\nng = [(171, 42), (163, 39), (176, 42), (164, 38), (174, 41), (168, 39)]\ndoan = lambda c: Counter(co for _, co in sorted(ng, key=lambda p: abs(p[0] - c))[:3]).most_common(1)[0][0]\nprint(doan(165) + doan(173))`,
  'ml12-b': `print(round(sorted(((x - 2) ** 2 + (y - 3) ** 2) ** 0.5 for x, y in [(8, 11), (9, 3), (7, 15), (5, 7)])[2]))`,
};

test('mỗi mốc của thang có đúng hai câu, và không câu nào đứng ngoài thang', () => {
  const dem = {};
  for (const c of KHO_CAU) dem[c.bai] = (dem[c.bai] ?? 0) + 1;
  assert.deepEqual(Object.keys(dem).sort(), Object.keys(MOC_THEO_MA).sort());
  assert.ok(Object.values(dem).every((n) => n === 2));
  assert.equal(new Set(KHO_CAU.map((c) => c.id)).size, KHO_CAU.length);
  for (const ma of Object.keys(MOC_THEO_MA)) {
    assert.notEqual(chonCau(ma, 0).id, chonCau(ma, 1).id, 'câu thử lại phải khác câu vừa sai');
    assert.notEqual(chonCau(ma, 0).dapAn, chonCau(ma, 1).dapAn, 'cùng đáp án thì câu thử lại chỉ cần gõ lại số vừa thấy');
    assert.equal(chonCau(ma, 0, 1).id, chonCau(ma, 1, 0).id, 'làm lại thì gặp câu kia trước');
  }
});

test('câu nào cũng vừa màn điện thoại, không lộ đáp án trong đề, có lời giải thích', () => {
  for (const c of KHO_CAU) {
    assert.ok(c.de.length <= 130 && c.giaiThich.length <= 200, `${c.id} dài quá`);
    assert.ok(c.ma.split('\n').every((d) => d.length <= 44) && c.ma.split('\n').length <= 10, `${c.id} mã rộng quá`);
    assert.ok(c.loai === 'tinh' ? c.bang.length && !c.ma : c.ma, `${c.id} thiếu mã hoặc bảng`);
    assert.ok(!new RegExp(`(^|\\D)${c.dapAn.replace('.', '\\.')}(\\D|$)`).test(c.de), `${c.id} đáp án nằm sẵn trong đề`);
    assert.ok(c.saiHayGap.length && c.saiHayGap.every((s) => s.dapAn !== c.dapAn && s.vi.length > 20), c.id);
    assert.equal(new Set(c.saiHayGap.map((s) => s.dapAn)).size, c.saiHayGap.length, c.id);
    assert.doesNotMatch(JSON.stringify(c), /[\u2013\u2014]/, `${c.id} có gạch dài`);
  }
});

test('chấm theo giá trị chứ không theo cách gõ; sai kiểu hay gặp thì nói đang nhầm ở đâu', () => {
  const c = (id) => KHO_CAU.find((x) => x.id === id);
  for (const go of ['3.5', '3,5', ' 3.50 ', '"3.5"', '3.5 phút', '3.5.']) assert.equal(chamCau(c('np16-a'), go).dung, true, go);
  for (const go of ['35', '3', '3 5', '3.5.1', 'ba phẩy rưỡi', '3.5 hay 4', '-3.5']) assert.equal(chamCau(c('np16-a'), go).dung, false, go);
  assert.equal(chamCau(c('np08-a'), '10 hàng').dung, true);
  /* Câu hỏi "gấp mấy lần" thì người ta gõ cả câu; hai con số thì vẫn phải tự chọn một. */
  for (const go of ['gấp 6 lần', 'cao gấp 6 lần nhé', 'B = 6', '6']) assert.equal(chamCau(c('vz04-b'), go).dung, true, go);
  for (const go of ['gấp 6 hay 7 lần', '6 6', 'gấp sáu lần']) assert.equal(chamCau(c('vz04-b'), go).dung, false, go);
  assert.match(chamCau(c('np08-a'), '-1').vi, /-1/);
  assert.equal(chamCau(c('np08-a'), '999').vi, null);
});

test('câu Python: chạy bằng Pyodide của web ra đúng đáp án', { skip: !CO_PYTHON && 'thiếu runtime Pyodide' }, async () => {
  const fetchThat = globalThis.fetch;
  globalThis.fetch = (u, ...r) => (/^https?:\/\//i.test(String(u?.url ?? u)) ? Promise.reject(new Error(`không được đi mạng: ${u}`)) : fetchThat(u, ...r));
  try {
    const { loadPyodide } = await import(rep('public/pyodide/v314.0.7/pyodide.mjs').href);
    let ra = [];
    const py = await loadPyodide({ indexURL: rep('public/pyodide/v314.0.7/').pathname, stdout: (s) => ra.push(s), stderr: () => {} });
    await py.loadPackage(['pandas'], { messageCallback: () => {} });
    const cac = KHO_CAU.filter((c) => c.loai !== 'sql');
    assert.deepEqual(cac.filter((c) => c.loai === 'tinh').map((c) => c.id).sort(), Object.keys(TINH).sort());
    for (const c of cac) {
      ra = [];
      await py.runPythonAsync(c.ma || TINH[c.id], { globals: py.toPy({ __name__: '__main__' }) });
      assert.equal(chamCau(c, ra.join('\n')).dung, true, `${c.id}: máy in ${ra.join('|')}, đáp án ghi ${c.dapAn}`);
    }
  } finally {
    globalThis.fetch = fetchThat;
  }
});

test('câu SQL: chạy bằng sql.js của web ra đúng đáp án', async () => {
  const thuMuc = rep('public/lab-sql/vendor/').pathname;
  const SQL = await createRequire(import.meta.url)(`${thuMuc}sql-wasm.js`)({ locateFile: (f) => thuMuc + f });
  const cac = KHO_CAU.filter((c) => c.loai === 'sql');
  assert.ok(cac.length >= 6);
  for (const c of cac) {
    const db = new SQL.Database();
    for (const b of c.bang) {
      db.run(`CREATE TABLE ${b.ten} (${b.cot.map((x) => `"${x}"`).join(', ')})`);
      for (const h of b.hang) db.run(`INSERT INTO ${b.ten} VALUES (${h.map(() => '?').join(', ')})`, h);
    }
    const kq = db.exec(c.ma);
    assert.equal(kq.length, 1, c.id);
    assert.equal(kq[0].values.length, 1, `${c.id} phải in đúng một ô`);
    assert.equal(chamCau(c, String(kq[0].values[0][0])).dung, true, `${c.id}: máy in ${kq[0].values[0]}`);
    db.close();
  }
});
