import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';

import { BANG, DEM_MUA, DOI_DEM, GIAY, GIAY_DEM, MOC_HOI, NHIP, SO_COC, khung, khungDem } from '../../src/lib/phim/khung.ts';
import { demCua, doiNhapCu, ketCacDem, nhanXet, nhinCups, phimCua, soCuaMay } from '../../src/lib/phim/index.ts';
import { CANH, PY01 } from '../../src/lib/phim/py01.ts';
import { gapTay, veCanh } from '../../src/lib/phim/tranh.ts';
import { buildPlainScreens, buildScreens, firstUnfinished, initialLessonDraft } from '../../src/lib/studio-lesson.ts';

const rep = (p) => new URL(`../../${p}`, import.meta.url);
const BAI = JSON.parse(readFileSync(new URL('../../../scripts/pe-da/out/lessons.json', import.meta.url), 'utf8')).lessons.map((x) => x.content_json ?? x);
const bai1 = () => structuredClone(BAI.find((x) => x.title.startsWith('PY01')));
const BUOC = Array.from({ length: 101 }, (_, i) => i / 100);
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

const hien = (v) => Boolean(v) && v.mo > 0.05;
const DEM = [21, 8, 1, 100].map((coc) => ({ coc, may: '315', that: coc * 15, nhinCups: true, khop: coc === 21 }));

test('mọi vật của phim đứng trong khung, chỉ ra vào qua mép dưới hoặc sau quầy', () => {
  for (const bo of ['rong', 'hep']) {
    const { w, h } = BANG[bo];
    const xem = [...NHIP.flatMap((n) => BUOC.map((p) => [`${n} ${p}`, khung(n, p, bo)])), ...DEM.flatMap((d) => BUOC.map((p) => [`đêm ${d.coc} ${p}`, khungDem(p, d, bo)]))];
    for (const [ten, k] of xem) {
      for (const [id, v] of Object.entries(k.vat)) {
        assert.ok([v.x, v.y, v.cao, v.s, v.mo, v.xoay, v.bep].every(Number.isFinite), `${bo} ${ten} ${id}: ${JSON.stringify(v)}`);
        if (!hien(v)) continue;
        assert.ok(v.x > 0 && v.x < w && v.y - v.cao > 0, `${bo} ${ten}: ${id} ra ngoài khung (${v.x}, ${v.y - v.cao})`);
        assert.ok(v.y < h || /^(coc|tien|khay)/.test(id), `${bo} ${ten}: ${id} rơi khỏi mép dưới`);
      }
      const l = k.linh;
      assert.ok([l.x, l.nga, l.cui, ...l.tay.flat(), k.ong.x, k.ong.y, k.ong.z].every(Number.isFinite), `${bo} ${ten}: Linh`);
      if (l.cui > 0.3) for (const t of [0, 1]) assert.ok(l.sau[t] || l.tay[t][1] < BANG[bo].mat, `${bo} ${ten}: Linh cúi mà cánh tay còn nằm lại trên mặt quầy`);
      assert.ok(l.x < BANG[bo].may[0], `${bo} ${ten}: Linh bị màn hình che mặt`);
    }
    for (const n of NHIP) for (const [id, v] of Object.entries(khung(n, 1, bo).vat)) if (hien(v)) assert.ok(v.y < h && !v.sau && v.cao < 1, `${bo} ${n}: ${id} chưa đặt xuống`);
  }
});

test('không vật nào nhảy cóc giữa hai khung hình, cảnh sau nối đúng chỗ cảnh trước dừng', () => {
  for (const bo of ['rong', 'hep']) {
    const { w } = BANG[bo];
    const phim = [...NHIP.map((n) => [n, (p) => khung(n, p, bo), GIAY[n]]), ...DEM.map((d, i) => [`đêm ${d.coc}`, (p) => khungDem(p, d, bo), GIAY_DEM[i ? 1 : 0]])];
    for (const [ten, ve, giay] of phim) {
      const n = Math.round(giay * 60);
      let truoc = null;
      for (let i = 0; i <= n; i++) {
        const k = ve(i / n);
        const cho = { ...Object.fromEntries(Object.entries(k.vat).filter(([, v]) => v.mo > 0.3).map(([id, v]) => [id, [v.x, v.y - v.cao]])), linh: [k.linh.x, 0], tay0: k.linh.tay[0], tay1: k.linh.tay[1] };
        for (const [id, [x, y]] of Object.entries(cho)) {
          const c = truoc?.[id];
          if (c) assert.ok(Math.hypot(x - c[0], y - c[1]) < w * 0.056, `${bo} ${ten} ${(i / n).toFixed(3)}: ${id} nhảy ${Math.hypot(x - c[0], y - c[1]).toFixed(0)}`);
        }
        truoc = cho;
      }
    }
    for (let i = 1; i < NHIP.length; i++) {
      const [a, b] = [khung(NHIP[i - 1], 1, bo), khung(NHIP[i], 0, bo)];
      const ten = `${bo} ${NHIP[i - 1]} sang ${NHIP[i]}`;
      for (const id of new Set([...Object.keys(a.vat), ...Object.keys(b.vat)])) {
        const [u, v] = [a.vat[id], b.vat[id]];
        assert.equal(hien(u), hien(v), `${ten}: ${id} hiện mất đột ngột`);
        if (hien(u)) assert.ok(Math.hypot(u.x - v.x, u.y - u.cao - v.y + v.cao) < 2 && Math.abs(u.s - v.s) < 0.03, `${ten}: ${id}`);
      }
      assert.ok(Math.abs(a.linh.x - b.linh.x) < 2 && [0, 1].every((t) => Math.hypot(a.linh.tay[t][0] - b.linh.tay[t][0], a.linh.tay[t][1] - b.linh.tay[t][1]) < 3), `${ten}: Linh`);
      assert.deepEqual([a.man, a.linh.mat], [b.man, b.linh.mat], ten);
    }
  }
});

test('cảnh cộng giữ nguyên 21 cốc, cảnh cất giữ số trong hộp cũ khi bản chép được lấy ra', () => {
  for (const bo of ['rong', 'hep'])
    for (const p of BUOC) {
      const k = khung('cong', p, bo);
      const thay = Object.entries(k.vat).filter(([id, v]) => id.startsWith('coc') && v.mo > 0.5);
      assert.equal(thay.length, SO_COC, `cong ${p}`);
      if (p >= 0.56) {
        const c = khung('cat', p, bo);
        assert.deepEqual([c.vat.so0.mo, c.vat.so1.mo, c.chu.so0, c.chu.so1], [1, 1, '12', '9'], `cat ${p}`);
        for (const [so, h] of [['so0', 0], ['so1', 1]]) assert.ok(Math.abs(c.vat[so].x - BANG[bo].hop[h][0]) < 1, `${so} rời hộp ở ${p}`);
      }
      if (p >= 0.08) assert.equal(khung('cat', p, bo).man, '', 'cất vào hộp thì màn hình không in gì');
    }
  assert.equal(khung('cong', 1, 'rong').man, '21');
});

test('hai nửa của đêm mưa nối liền nhau, và lúc hỏi thì chưa lộ con số máy sẽ báo', () => {
  for (const bo of ['rong', 'hep']) assert.deepEqual(khung('dem-hai', 1, bo), khung('lo-ra', 0, bo));
  for (const p of BUOC) {
    const k = khung('dem-hai', p, 'rong');
    assert.equal(k.loi, false);
    if (p < DOI_DEM) continue;
    assert.equal(k.chu.keo, '0', 'ngăn kéo chưa được đếm khi đang hỏi');
    assert.deepEqual([k.man, hien(k.vat.so6), hien(k.vat.so7)], ['', false, false], `màn hình còn số ở ${p}`);
  }
  const cuoi = khung('lo-ra', 1, 'rong');
  assert.deepEqual([cuoi.man, cuoi.chu.keo, cuoi.loi], ['315', '120', true]);
  assert.ok(MOC_HOI < 0.48 && DEM_MUA.may === '315');
});

test('số cốc và số tiền của mỗi đêm đúng với đêm đó', () => {
  for (const bo of ['rong', 'hep'])
    for (const d of DEM) {
      const dau = khungDem(0.4, d, bo);
      assert.equal(Object.entries(dau.vat).filter(([id, v]) => id.startsWith('coc') && hien(v)).length, Math.min(d.coc, SO_COC), `${bo} ${d.coc} cốc`);
      const cuoi = khungDem(1, d, bo);
      assert.equal(cuoi.chu.keo, String(d.that));
      assert.equal(cuoi.chu.so0, String(d.coc));
    }
});

test('cánh tay không dài ra: hai đoạn luôn đúng chiều dài, với quá xa thì dừng ở tầm với', () => {
  for (const ben of [-1, 1])
    for (let goc = 0; goc < 360; goc += 15)
      for (const xa of [0, 60, 200, 290, 700]) {
        const vai = [240, 400];
        const tay = [240 + xa * Math.cos(goc), 400 + xa * Math.sin(goc)];
        const a = gapTay(vai, tay, ben);
        const duoi = Math.hypot(a.co[0] - vai[0], a.co[1] - vai[1]);
        assert.ok(duoi <= 296.01, `${xa} ${goc}: tay dài ${duoi}`);
        if (xa === 200) assert.ok(Math.hypot(a.co[0] - tay[0], a.co[1] - tay[1]) < 0.01);
        assert.ok(!/NaN/.test(a.da + a.ao + a.gap) && Number.isFinite(a.goc));
      }
});

test('phim không chiếu lời giải, câu hỏi có một đáp án đúng và nó không dài nhất', () => {
  const chu = JSON.stringify(CANH) + JSON.stringify(PY01.goiY) + PY01.maDau + JSON.stringify(PY01.de);
  assert.doesNotMatch(chu, /cups\s*\*\s*15|15\s*\*\s*cups/);
  const hoi = CANH.filter((c) => c.hoi);
  assert.equal(hoi.length, 1);
  const { chon, dung } = hoi[0].hoi;
  assert.ok(chon.some((x, i) => i !== dung && x.chu.length >= chon[dung].chu.length));
  assert.equal(parseInt(chon[dung].chu, 10), Number(DEM_MUA.may));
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

test('tranh của phim đủ và nhẹ, phim không đòi vật nào chưa vẽ', () => {
  const thu = rep('public/quan-may/phim/');
  const co = readdirSync(thu);
  for (const bo of ['rong', 'hep']) {
    const tranh = veCanh(bo);
    assert.doesNotMatch(tranh, /NaN|undefined/);
    const dung = [...tranh.matchAll(/\/quan-may\/phim\/([\w-]+\.webp)/g)].map((m) => m[1]);
    assert.deepEqual([...new Set(dung)].sort(), co.sort());
    const daVe = new Set([...tranh.matchAll(/data-vat="([\w-]+)"/g)].map((m) => m[1]));
    for (const n of NHIP) for (const p of BUOC) for (const id of Object.keys(khung(n, p, bo).vat)) assert.ok(daVe.has(id), `${n}: chưa vẽ ${id}`);
  }
  assert.ok(co.reduce((s, f) => s + statSync(new URL(f, thu)).size, 0) < 110 * 1024);
});
