import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { BAO_CAO_DOANH_THU as DU, PHAN_HOI_CHAM } from '../../src/lib/du-an/bao-cao-doanh-thu.ts';

const rep = (p) => new URL(`../../${p}`, import.meta.url);
const CO_RUNTIME = existsSync(rep('public/pyodide/v314.0.7/pyodide.mjs')) && existsSync(rep('public/static/da-dulieu/coffee-sales-cc0.csv'));
const MAU = readFileSync(new URL('./fixtures/du-an-bao-cao-mau.py', import.meta.url), 'utf8');
const CSV = CO_RUNTIME ? readFileSync(rep('public/static/da-dulieu/coffee-sales-cc0.csv'), 'utf8') : '';

let py = null, grade = null;
async function mo() {
  if (py) return;
  const fetchThat = globalThis.fetch;
  globalThis.fetch = (u, ...r) => (/^https?:\/\//i.test(String(u?.url ?? u)) ? Promise.reject(new Error(`bộ chấm không được đi mạng: ${u}`)) : fetchThat(u, ...r));
  const { loadPyodide } = await import(rep('public/pyodide/v314.0.7/pyodide.mjs').href);
  py = await loadPyodide({ indexURL: new URL(rep('public/pyodide/v314.0.7/')).pathname });
  await py.runPythonAsync(readFileSync(rep('public/static/js/studio-harness.py'), 'utf8'));
  await py.loadPackage(['pandas'], { messageCallback: () => {} });
  py.globals.get('_studio_preload')(JSON.stringify(['pandas']));
  grade = py.globals.get('_studio_main');
}
const files = () => JSON.stringify([{ name: 'coffee-sales-cc0.csv', content: CSV }]);
const cham = async (code, c) => {
  await mo();
  return JSON.parse(grade(`${code}\n\n\n${c.noi}`, JSON.stringify(c.tests.map(({ name, input, expected }) => ({ name, input, expected }))), files(), '[]', 'null', 'null'));
};
const datHet = (r) => !r.error && r.tests.length > 0 && r.tests.every((t) => t.passed);

test('project có 6 chặng, id không trùng, mỗi chặng có đề, ví dụ, gợi ý, bộ nối gọi đúng hàm và ≥ 2 ca', () => {
  assert.equal(DU.chang.length, 6);
  assert.equal(new Set(DU.chang.map((c) => c.id)).size, 6);
  for (const c of DU.chang) {
    const ten = c.ham.slice(0, c.ham.indexOf('('));
    assert.ok(c.ten && c.cauChuyen.length > 30 && c.deBai.length > 80 && c.vidu && c.goiY.length >= 1, `${c.id}: thiếu chữ`);
    assert.ok(c.tests.length >= 2 && c.tests.every((t) => t.name && t.expected !== undefined), `${c.id}: ca thử`);
    assert.match(c.noi, /^def solve\(data\):/m);
    assert.ok(DU.khoiDau.includes(`def ${ten}(`), `${c.id}: mã khởi đầu thiếu hàm ${ten}`);
    if (c.id !== 'bao-cao') assert.ok(c.noi.includes(ten), `${c.id}: bộ nối không gọi ${ten}`);
  }
  assert.match(PHAN_HOI_CHAM, /tự kiểm/);
  assert.match(PHAN_HOI_CHAM, /không cộng XP/);
  assert.deepEqual(DU.dataFiles, ['coffee-sales-cc0.csv']);
  assert.ok(!DU.khoiDau.includes('round('), 'mã khởi đầu không được chứa lời giải');
});

test('lời giải mẫu đạt MỌI ca của MỌI chặng', { skip: !CO_RUNTIME, timeout: 120000 }, async () => {
  for (const c of DU.chang) {
    const r = await cham(MAU, c);
    assert.ok(datHet(r), `${c.id}: ${r.error ?? JSON.stringify(r.tests.filter((t) => !t.passed))}`);
    assert.equal(r.tests.length, c.tests.length);
  }
});

test('mã khởi đầu trượt mọi chặng (không chặng nào đạt sẵn)', { skip: !CO_RUNTIME, timeout: 120000 }, async () => {
  for (const c of DU.chang) {
    const r = await cham(DU.khoiDau, c);
    assert.ok(!datHet(r), `${c.id}: mã khởi đầu đã đạt`);
  }
});

const HONG = [
  ['doc-bang', "ban['thang'] = gio.dt.strftime('%Y-%m')", "ban['thang'] = gio.dt.strftime('%Y')"],
  ['theo-mon', "ban.groupby('coffee_name')['money'].sum()", "ban.groupby('coffee_name')['money'].mean()"],
  ['gio-cao-diem', "sorted(int(g) for g in dem[dem == dinh].index)", '[int(dem.idxmax())]'],
  ['theo-thang', "ban.groupby('thang')['money'].sum()", "ban.groupby('thang')['money'].count()"],
  ['ti-le-the', "ban['cash_type'] == 'card'", "ban['cash_type'] == 'cash'"],
  ['bao-cao', "'khop': abs(sum(theo_mon.values()) - tong) <= 0.05 and abs(sum(theo_thang.values()) - tong) <= 0.05", "'khop': True"],
];

for (const [id, tu, den] of HONG) {
  test(`bản làm hỏng chặng "${id}" bị chặng đó bắt (${tu.slice(0, 36)}…)`, { skip: !CO_RUNTIME, timeout: 120000 }, async () => {
    assert.ok(MAU.includes(tu), 'lời giải mẫu đã đổi: sửa phép gieo');
    const c = DU.chang.find((x) => x.id === id);
    const r = await cham(MAU.replace(tu, den), c);
    assert.ok(!datHet(r), `chặng ${id} vẫn đạt dù hàm đã sai`);
  });
}

test('"khop" của báo cáo là tính THẬT: dùng hàm theo tháng của người học, không ghi cứng', { skip: !CO_RUNTIME, timeout: 120000 }, async () => {
  const c = DU.chang.find((x) => x.id === 'bao-cao');
  const chep = MAU.replace('theo_thang = doanh_thu_theo_thang(ban)', "theo_thang = {t: round(float(v), 2) for t, v in ban.groupby('thang')['money'].sum().items()}");
  const r = await cham(chep, c);
  const lech = r.tests.find((t) => t.name.includes('lệch'));
  assert.ok(lech && !lech.passed, 'bao_cao() chép lại cách tính mà vẫn qua ca "đối chiếu bắt được lệch"');
});

test('các con số expected khớp phép tính JavaScript thuần trên file CSV, không qua pandas', { skip: !CO_RUNTIME }, () => {
  const dong = CSV.trim().split('\n').slice(1).map((l) => l.split(','));
  assert.equal(dong.length, 2623);
  const r2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
  const theoMon = {}, theoThang = {};
  let tong = 0, the = 0;
  for (const [, dt, kieu, tien, mon] of dong) {
    theoMon[mon] = (theoMon[mon] ?? 0) + +tien;
    theoThang[dt.slice(0, 7)] = (theoThang[dt.slice(0, 7)] ?? 0) + +tien;
    tong += +tien;
    if (kieu === 'card') the += +tien;
  }
  const ca = (id, ten) => DU.chang.find((c) => c.id === id).tests.find((t) => t.name === ten).expected;
  assert.equal(ca('theo-mon', 'hai món bán chạy').Latte, r2(theoMon.Latte));
  assert.equal(ca('theo-mon', 'hai món bán chạy').Americano, r2(theoMon.Americano));
  assert.equal(ca('theo-mon', 'đủ mọi món và tổng').so_mon, Object.keys(theoMon).length);
  assert.equal(ca('theo-mon', 'đủ mọi món và tổng').tong, r2(tong));
  assert.equal(ca('theo-thang', 'hai tháng')['2024-03'], r2(theoThang['2024-03']));
  assert.equal(ca('theo-thang', 'tháng cao điểm và tháng cuối')['2024-10'], r2(theoThang['2024-10']));
  assert.equal(ca('theo-thang', 'đủ mọi tháng và tổng').so_thang, 10);
  assert.equal(ca('ti-le-the', 'cả bảng'), Math.round((the / tong) * 1e4) / 1e4);
  assert.equal(ca('bao-cao', 'báo cáo đủ sáu số').tong, r2(tong));
  assert.equal(ca('bao-cao', 'báo cáo đủ sáu số').mon_cao_nhat, Object.entries(theoMon).sort((a, b) => b[1] - a[1])[0][0]);
  assert.equal(ca('bao-cao', 'báo cáo đủ sáu số').thang_cao_nhat, Object.entries(theoThang).sort((a, b) => b[1] - a[1])[0][0]);
});
