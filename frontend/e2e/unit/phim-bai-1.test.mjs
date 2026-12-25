import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';

import { HINH_GIAY, MOC_DEM, chuDem, doanCua, gocTai } from '../../src/lib/phim/chu-dem.ts';
import { demCua, doiNhapCu, ketCacDem, nhanXet, nhinCups, phimCua, soCuaMay } from '../../src/lib/phim/index.ts';
import { DOAN_DEM, GIA, GIAY, GIAY_DEM, KHO, LOAI, tepPhim } from '../../src/lib/phim/nhip.ts';
import { CANH, PY01 } from '../../src/lib/phim/py01.ts';
import { buildPlainScreens, buildScreens, firstUnfinished, initialLessonDraft } from '../../src/lib/studio-lesson.ts';

const rep = (p) => new URL(`../../${p}`, import.meta.url);
const BAI = JSON.parse(readFileSync(new URL('../../../scripts/pe-da/out/lessons.json', import.meta.url), 'utf8')).lessons.map((x) => x.content_json ?? x);
const bai1 = () => structuredClone(BAI.find((x) => x.title.startsWith('PY01')));
const CO_RUNTIME = existsSync(rep('public/pyodide/v314.0.7/pyodide.mjs'));

let grade = null;
async function cham(code) {
  if (!grade) {
    const { loadPyodide } = await import(rep('public/pyodide/v314.0.7/pyodide.mjs').href);
    const py = await loadPyodide({ indexURL: rep('public/pyodide/v314.0.7/').pathname });
    await py.runPythonAsync(readFileSync(rep('public/static/js/studio-harness.py'), 'utf8'));
    grade = py.globals.get('_studio_main');
  }
  const { tests, contract } = bai1().step_4;
  return JSON.parse(grade(code, JSON.stringify(tests), '[]', '[]', 'null', JSON.stringify(contract)));
}
const chay = async (code) => {
  const r = await cham(code);
  return { ...r, ...ketCacDem(bai1(), code, r.tests), loi: nhanXet(ketCacDem(bai1(), code, r.tests).dem, 4, r.tests, ketCacDem(bai1(), code, r.tests).hong) };
};

const DEM = [21, 8, 1, 100].map((coc) => ({ coc, may: '315', that: coc * GIA, nhinCups: true, khop: coc === 21 }));
const HINH = Array.from({ length: Math.round(GIAY_DEM * HINH_GIAY) }, (_, i) => i / HINH_GIAY);
const CHO = ['so0', 'so7', 'man', 'keo'];
const thu = rep('public/quan-may/phim/');

function daiMp4(b) {
  const i = b.indexOf('mvhd') + 4;
  assert.equal(b[i], 0);
  return b.readUInt32BE(i + 16) / b.readUInt32BE(i + 12);
}
function daiWebm(b) {
  const i = b.indexOf(Buffer.from([0x44, 0x89]));
  const co = b[i + 2] & 0x7f;
  return (co === 8 ? b.readDoubleBE(i + 3) : b.readFloatBE(i + 3)) / 1000;
}

test('mỗi cảnh có đủ hai kiểu video và hai ảnh tĩnh, dài đúng số giây trong mã, không thừa tệp', () => {
  const giay = { ...GIAY, ...Object.fromEntries(DOAN_DEM.map((d) => [d, GIAY_DEM])) };
  const can = Object.keys(giay).flatMap((d) => [...LOAI.map(([duoi]) => tepPhim(d, duoi)), tepPhim(`${d}-dau`, 'webp'), tepPhim(`${d}-cuoi`, 'webp')]);
  assert.deepEqual(readdirSync(thu).sort(), can.map((x) => x.split('/').at(-1)).sort());
  for (const [d, dai] of Object.entries(giay)) {
    const doc = (duoi) => readFileSync(new URL(`${d}.${duoi}`, thu));
    assert.ok(Math.abs(daiMp4(doc('mp4')) - dai) < 0.02, `${d}.mp4 dài ${daiMp4(doc('mp4'))}, mã ghi ${dai}`);
    assert.ok(Math.abs(daiWebm(doc('webm')) - dai) < 0.05, `${d}.webm dài ${daiWebm(doc('webm'))}, mã ghi ${dai}`);
  }
});

test('phim đủ nhẹ: mỗi kiểu video và bộ ảnh tĩnh có trần dung lượng riêng', () => {
  const nang = (duoi) => readdirSync(thu).filter((x) => x.endsWith(duoi)).reduce((s, x) => s + statSync(new URL(x, thu)).size, 0) / 1024 / 1024;
  for (const [duoi, tran] of [['webm', 6], ['mp4', 9], ['webp', 0.9]]) assert.ok(nang(duoi) < tran, `${duoi} nặng ${nang(duoi).toFixed(2)} MB`);
});

test('lời kể và dòng sáng đi theo thứ tự, câu nào cũng ở lại đủ lâu để đọc', () => {
  for (const c of CANH) {
    assert.equal(c.giay, GIAY[c.id]);
    for (const ds of [c.loi, c.sang]) ds.forEach((x, i) => assert.ok(x.tu >= 0 && x.tu < 1 && (!i || x.tu > ds[i - 1].tu), `${c.id}: mốc ${x.tu}`));
    c.loi.slice(0, -1).forEach((x, i) => {
      const o = (c.loi[i + 1].tu - x.tu) * c.giay;
      assert.ok(o >= x.cau.length / 25, `${c.id}: "${x.cau}" chỉ hiện ${o.toFixed(1)} giây`);
    });
  }
});

test('số chiếu lại của mỗi đêm đúng với đêm đó, không lộ trước lúc nó xảy ra', () => {
  for (const d of DEM) {
    const o = (t) => Object.fromEntries(chuDem(t, d).map((x) => [x.cho, x]));
    assert.deepEqual(Object.keys(o(0)), ['so0']);
    assert.equal(o(0).so0.chu, String(d.coc));
    assert.equal(o(MOC_DEM.doc + 0.3).man.chu, `cups = ${d.coc}`);
    assert.equal(o(MOC_DEM.dem - 0.05).keo, undefined, 'ngăn kéo hiện số khi chưa đếm');
    const cuoi = o(GIAY_DEM);
    assert.deepEqual([cuoi.man.chu, cuoi.so7.chu, cuoi.keo.chu, Boolean(cuoi.man.loi)], ['315', '315', String(d.that), !d.khop]);
    assert.equal(doanCua(d), d.khop ? 'dem-khop' : 'dem-lech');
  }
  for (const t of HINH) assert.ok(!chuDem(t, { ...DEM[1], nhinCups: false }).some((x) => x.chu.includes('cups')), 'mã không nhắc cups mà màn hình đọc cups');
});

test('chỗ đặt số bám theo vật trong video: ở trong khung, không nhảy, hai kết cục giống nhau tới lúc biết kết quả', () => {
  const cao = KHO[1] / KHO[0];
  for (const doan of DOAN_DEM)
    for (const cho of CHO) {
      let truoc = null;
      for (const t of HINH) {
        const g = gocTai(doan, cho, t);
        assert.equal(Boolean(g), cho !== 'so7' || t >= MOC_DEM.ra, `${doan} ${cho} ở ${t.toFixed(2)}`);
        if (!g) continue;
        const [x0, y0, x1, y1, x2, y2] = g;
        assert.ok(x0 > 0 && x1 < 1 && y0 > 0 && y2 < cao && x1 - x0 > 0.05 && y2 - y0 > 0.03, `${doan} ${cho} ở ${t.toFixed(2)}: ${g}`);
        assert.ok(Math.abs(y1 - y0) < 0.03 && Math.abs(x2 - x0) < 0.03, `${doan} ${cho} nghiêng quá`);
        if (truoc) assert.ok(Math.hypot(x0 - truoc[0], y0 - truoc[1]) < 0.03, `${doan} ${cho} nhảy ở ${t.toFixed(2)}`);
        truoc = g;
        if (t < 3.45) gocTai('dem-khop', cho, t).forEach((v, i) => assert.ok(Math.abs(v - gocTai('dem-lech', cho, t)[i]) < 0.002, `${cho} khác nhau ở ${t.toFixed(2)}`));
      }
    }
});

test('phim không chiếu lời giải, câu hỏi có một đáp án đúng và nó không dài nhất', () => {
  const chu = JSON.stringify(CANH) + JSON.stringify(PY01.goiY) + PY01.maDau + JSON.stringify(PY01.de);
  assert.doesNotMatch(chu, /cups\s*\*\s*15|15\s*\*\s*cups/);
  const hoi = CANH.filter((c) => c.hoi);
  assert.equal(hoi.length, 1);
  const { chon, dung } = hoi[0].hoi;
  assert.ok(chon.some((x, i) => i !== dung && x.chu.length >= chon[dung].chu.length));
  assert.equal(parseInt(chon[dung].chu, 10), 21 * GIA);
  for (const c of CANH) {
    assert.equal(c.loi[0].tu, 0);
    for (const s of c.sang) assert.ok(c.ma[s.dong] !== undefined && (!s.chu || c.ma[s.dong].includes(s.chu)), `${c.id}: ${s.chu}`);
  }
});

test('bài 1 mở bằng phim rồi tới ô viết mã, không mất câu hỏi nào của bài cũ', () => {
  const b = bai1();
  const cu = buildPlainScreens(b);
  const moi = buildScreens(b);
  assert.deepEqual(moi.slice(0, 2).map((x) => x.kind), ['phim', 'sandbox']);
  assert.deepEqual(cu.filter((x) => !moi.some((y) => y.key === x.key)).map((x) => x.key), PY01.boMan);
  assert.ok(PY01.boMan.every((k) => cu.find((x) => x.key === k)?.kind === 'read'));
  assert.equal(new Set(moi.map((x) => x.key)).size, moi.length);
  assert.equal(moi.at(-1).kind, 'recap');
  assert.equal(initialLessonDraft(b).code, PY01.maDau);
  assert.deepEqual(initialLessonDraft(b).phim, { canh: 0 });
  assert.ok(!('phim' in initialLessonDraft(BAI.find((x) => x.title.startsWith('PY02')))));
});

test('178 bài còn lại không đổi; nội dung bài 1 đổi khác phim thì quay về bài thường', () => {
  assert.equal(BAI.length, 179);
  for (const b of BAI) {
    if (b.title.startsWith('PY01')) continue;
    assert.equal(phimCua(b), null, b.title);
    assert.deepEqual(buildScreens(b), buildPlainScreens(b));
  }
  assert.ok(phimCua(bai1()));
  for (const doi of [
    (b) => (b.step_4.tests[1].expected = 160),
    (b) => (b.step_4.contract.inputVariable = 'coc'),
    (b) => (b.step_4.contract.mode = 'function'),
    (b) => b.step_1.read.push(b.step_1.read[0]),
    (b) => (b.title = 'PY02 · khác'),
    (b) => delete b.step_4,
  ]) {
    const b = bai1();
    doi(b);
    assert.equal(phimCua(b), null, String(doi));
    assert.deepEqual(buildScreens(b), buildPlainScreens(b));
  }
});

test('người đang học dở bài 1 bản cũ mở lại đúng màn đang đứng, mã đã viết còn nguyên', () => {
  const b = bai1();
  const cu = buildPlainScreens(b);
  const moi = buildScreens(b);
  const starter = b.step_4.starterCode;
  cu.forEach((man, i) => {
    const d = doiNhapCu({ ...initialLessonDraft(b), code: 'revenue = cups * 15', step: i + 1 }, cu, moi, PY01, starter);
    const toi = moi[d.step - 1].key;
    assert.equal(toi, PY01.boMan.includes(man.key) ? 's1-phim' : man.key);
    assert.equal(d.code, 'revenue = cups * 15');
  });
  const chua = doiNhapCu({ ...initialLessonDraft(b), code: starter, step: 1 }, cu, moi, PY01, starter);
  assert.equal(chua.code, PY01.maDau);
  assert.equal(doiNhapCu({ ...initialLessonDraft(b), code: starter, submitted: true, step: 1 }, cu, moi, PY01, starter).code, starter);
});

test('viết mã đạt trước mà chưa trả lời câu hỏi thì bài chưa tính là xong', () => {
  const b = bai1();
  const d = { ...initialLessonDraft(b), done: { 's4-sandbox': true } };
  assert.ok(firstUnfinished(buildScreens(b), d));
});

test('nhận ra mã có dùng hộp cups hay không', () => {
  for (const co of ['revenue = cups * 15', 'revenue = 15*cups', 'x = cups\nrevenue = x', 'if cups == 8: revenue = 1']) assert.ok(nhinCups(co), co);
  for (const khong of ['revenue = 315', 'revenue = 315 # cups', 'revenue = "cups"', 'cups = 21\nrevenue = 315', 'revenue = cup * 15']) assert.ok(!nhinCups(khong), khong);
});

test('cảnh chấm bài dựng từ kết quả Python thật', { skip: !CO_RUNTIME, timeout: 120000 }, async () => {
  assert.equal(demCua(bai1()).length, 4);
  const dung = await chay('revenue = cups * 15');
  assert.deepEqual(dung.dem.map((d) => [d.coc, d.may, d.that, d.khop, d.nhinCups]), [[21, '315', 315, true, true], [8, '120', 120, true, true], [1, '15', 15, true, true], [100, '1500', 1500, true, true]]);
  assert.match(dung.loi, /Đêm nào phần mềm cũng khớp/);
  const nhanh = await chay('revenue = 315');
  assert.deepEqual(nhanh.dem.map((d) => [d.may, d.khop]), [['315', true], ['315', false]]);
  assert.match(nhanh.loi, /báo 315 mà ngăn kéo có 120.*chưa nhắc tới hộp cups/);
  const cong = await chay('revenue = cups + 15');
  assert.deepEqual(cong.dem.map((d) => [d.may, d.khop]), [['36', false]]);
  assert.match(cong.loi, /báo 36 mà ngăn kéo có 315\. Từ 21 cốc/);
  const de = await chay('cups = 21\nrevenue = cups * 15');
  assert.match(de.loi, /báo 315 mà ngăn kéo có 120/);
  for (const [code, may, cau] of [
    ['revenue = "cups * 15"', '"cups * 15"', /dấu nháy/],
    ['revenue = str(cups * 15)', '"315"', /dấu nháy/],
    ['revenue = print(cups * 15)', 'None', /None nghĩa là không có gì/],
    ['revenue = cups * 15000', '315000', /nghìn đồng, nên một cốc là 15 /],
  ]) {
    const r = await chay(code);
    assert.deepEqual([r.dem.length, r.dem[0].may, r.dem[0].khop], [1, may, false], code);
    assert.match(r.loi, cau, code);
  }
  const do_ = await chay('if cups == 21:\n    revenue = 315');
  assert.match(do_.loi, /1 đêm đầu khớp, sang đêm 2 thì phần mềm không ra con số nào\. Hãy gán/);
  for (const hong of ['revenue = cup * 15', 'doanh_thu = cups * 15', 'revenue = cups *']) {
    const r = await chay(hong);
    assert.equal(r.dem.length, 0, hong);
    assert.ok(r.error || r.hong, hong);
  }
});

test('đọc được số trong câu chấm, câu lạ thì nói không biết', () => {
  assert.equal(soCuaMay('Đạt: 315'), '315');
  assert.equal(soCuaMay('Cần có 120 nhưng nhận 315'), '315');
  assert.equal(soCuaMay('Chưa tạo biến revenue'), null);
  assert.equal(soCuaMay(undefined), null);
});
