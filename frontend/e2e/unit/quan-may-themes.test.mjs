// Gói sở thích của Quán Mây đổi CÂU CHUYỆN, không đổi bài: ca này canh đúng điều đó.
// Soạn một gói thì chạy riêng: PACK=music node --test e2e/unit/quan-may-themes.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { strings } from '../../../scripts/quan-may-strings.mjs';

const root = new URL('../../', import.meta.url);
const text = (path) => readFileSync(new URL(path, root), 'utf8');
const SOURCES = [...text('public/quan-may/index.html').matchAll(/<script src="\/quan-may\/([\w-]+\.js)"><\/script>/g)].map((m) => [m[1], text(`public/quan-may/${m[1]}`)]);
const PACKS = ['music', 'game', 'football'].filter((id) => !process.env.PACK || process.env.PACK === id);
const DEEP = ['ep2', 'ep3', 'ep7', 'case-a'];

function stub() {
  const own = { children: [], style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} } };
  const self = new Proxy(function () {}, {
    get: (_, key) => (key in own ? own[key] : key === 'querySelectorAll' ? () => [] : key === Symbol.toPrimitive ? () => '' : self),
    set: (_, key, value) => ((own[key] = value), true),
    apply: () => self,
  });
  return self;
}

function load(storage = {}, search = '') {
  const memory = new Map(Object.entries(storage));
  const ready = [];
  const window = { addEventListener() {}, scrollTo() {}, location: { search } };
  const context = {
    window, URLSearchParams,
    document: { querySelector: stub, createElement: stub, createTextNode: stub, documentElement: stub(), addEventListener: (name, fn) => name === 'DOMContentLoaded' && ready.push(fn) },
    location: { hash: '' },
    localStorage: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v) },
    matchMedia: () => ({ matches: true }),
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  };
  window.matchMedia = context.matchMedia;
  vm.createContext(context);
  for (const [filename, source] of SOURCES) vm.runInContext(source, context, { filename });
  ready.forEach((fn) => fn());
  return window.QuanMay;
}

const INVENTORY = strings();
const plain = (x) => JSON.parse(JSON.stringify(x));
const world = (id) => { const QM = load(); QM.lib.S.profile = { interest: id }; return QM; };

/** Những câu một gói BẮT BUỘC kể lại: thiếu một câu là người học rơi giữa hai thế giới. */
function required(QM) {
  const list = [];
  const need = (where, o) => o && list.push([where, o]);
  const ui = { stage: stub(), ctl: stub(), run: {}, say() {}, actions() {}, goals() {} };
  for (const id of QM.order) {
    const ep = QM.eps[id];
    ep.intro.forEach((b, i) => need(`${id} lời dẫn ${i + 1}`, b.text));
    need(`${id} lời cảm ơn`, ep.debrief.thanks);
  }
  for (const id of ['ep2', 'ep3', 'ep7']) {
    const ep = QM.eps[id], choice = ep.choice(ui), guess = QM.world.PREDICT[id];
    need(`${id} tên tập`, ep.title);
    need(`${id} câu hỏi quyết định`, choice.q);
    choice.options.forEach((o, i) => { need(`${id} phản hồi ${i + 1}`, o.reply); need(`${id} phương án ${i + 1}`, o.label); });
    need(`${id} câu đoán`, guess.q);
    for (const task of QM.solo[id].tasks) for (const key of ['title', 'brief', 'ask', 'win']) need(`${id}/${task.id} ${key}`, task[key]);
  }
  /* ba câu móc trên bản đồ môn và câu phỏng vấn kể lại đúng ba tập đã viết lại */
  for (const vi of ['Năm đơn dồn một lúc: pha ly nào trước?', 'Két hụt tiền: hỏi bảng đơn hàng cho ra lẽ.', 'Tìm một đơn trong 100.000 đơn trước khi khách bỏ đi.']) need(`bản đồ môn`, { vi, en: INVENTORY.find((s) => s.vi === vi)?.en });
  need('ep10 câu kể hàng chờ', QM.eps.ep10.rules.questions().flatMap((q) => q.answers).find((a) => /đổi thứ tự pha/.test(a.text.vi))?.text);
  const file = QM.cases['case-a'];
  for (const key of ['title', 'hook', 'brief', 'closing']) need(`case-a ${key}`, file[key]);
  file.stages.forEach((s, i) => need(`case-a chặng ${i + 1}`, s.goal));
  for (const key of ['title', 'brief', 'ask', 'win']) need(`case-a thử thách ${key}`, QM.solo['case-a'].tasks[0][key]);
  return list;
}

test('khảo sát: gợi ý theo mục tiêu thực tập, câu đoán sai kéo mảng đó lên trước', () => {
  const QM = load();
  const { S } = QM.lib;
  assert.equal(QM.interest(), 'cafe');
  assert.deepEqual([...QM.rank(['ep2', 'ep3', 'ep5'])], ['ep2', 'ep3', 'ep5'], 'chưa khai gì thì giữ thứ tự câu chuyện');
  S.profile = { interest: 'game', year: '3', goal: 'systems' };
  assert.deepEqual([...QM.rank(['ep3', 'ep5', 'ep2'])], ['ep2', 'ep3', 'ep5']);
  S.profile.goal = 'web';
  assert.deepEqual([...QM.rank(['ep2', 'ep3', 'ep5'])], ['ep5', 'ep3', 'ep2']);
  S.bets = Object.assign(S.bets, { ep7: false, ep1: true });
  assert.equal([...QM.rank(['ep2', 'ep3', 'ep5'])][0], 'ep3', 'đoán sai ở mảng dữ liệu thì tập dữ liệu lên đầu');
});

test('hồ sơ đã lưu bị hỏng hoặc lạ thì dùng quán nước; ?goi= chỉ để xem, không ghi lại', () => {
  for (const bad of ['{"profile":5,"bets":"x"}', '{"profile":{"interest":"constructor"}}', '{"profile":{"interest":"__proto__"}}']) assert.equal(load({ 'quanmay.v1': bad }).interest(), 'cafe');
  const saved = { 'quanmay.v1': JSON.stringify({ profile: { interest: 'music' } }) };
  assert.equal(load(saved).interest(), 'music');
  const demo = load(saved, '?goi=football');
  assert.equal(demo.interest(), 'football');
  assert.equal(demo.lib.S.profile.interest, 'music');
  assert.equal(load({}, '?goi=<script>').interest(), 'cafe');
});

test('khảo sát chung của web là câu mặc định của quán: không ghi đè, không thắng điều người học tự chọn', () => {
  const chup = (khaoSat, v = 1) => ({ 'pe-ho-so-chup-v1': JSON.stringify({ v, khaoSat }) });
  const QM = load(chup({ interest: 'football', year: '2', career_target: 'database' }));
  assert.deepEqual(plain(QM.who()), { interest: 'football', year: '2', goal: 'data' });
  assert.equal(QM.lib.S.profile, null, 'chép câu trả lời vào sổ của quán thì sửa ở /khao-sat không còn tới đây');
  assert.equal(QM.rank(['ep5', 'ep2', 'ep3'])[0], 'ep3', 'mục tiêu dữ liệu thì tập dữ liệu lên đầu');
  QM.lib.S.profile = { interest: 'music', year: '3', goal: 'web' };
  assert.deepEqual(plain(QM.who()), { interest: 'music', year: '3', goal: 'web' });
  /* "Để sau" trong quán không phải là chọn quán nước. */
  QM.lib.S.profile = { interest: 'cafe', skipped: true };
  assert.equal(QM.interest(), 'football');
  for (const la of [chup({ interest: 'football' }, 2), chup({ interest: 'constructor', year: 9, career_target: '__proto__' }), { 'pe-ho-so-chup-v1': '{hỏng' }, chup(null)]) {
    assert.deepEqual(plain(load(la).who()), { interest: 'cafe' });
  }
});

test('thay chữ theo câu gốc, kể cả câu có số chèn vào', () => {
  const QM = load();
  QM.addTheme('music', { text: [
    ['Câu gốc', 'Câu mới', 'New one'],
    ['Tìm {} giữa {} đơn', 'Bài {0} trong {1} bài', 'Song {0} of {1}', 'Find {} among {}'],
  ] });
  QM.lib.S.profile = { interest: 'music' };
  assert.deepEqual(plain(QM.themed({ vi: 'Câu gốc', en: 'Old' })), { vi: 'Câu mới', en: 'New one' });
  assert.deepEqual(plain(QM.themed({ vi: 'Tìm #7 giữa 31 đơn', en: 'Find #7 among 31' })), { vi: 'Bài #7 trong 31 bài', en: 'Song #7 of 31' });
  assert.deepEqual(plain(QM.themed({ vi: 'Câu khác', en: 'Other' })), { vi: 'Câu khác', en: 'Other' });
  QM.lib.S.profile = null;
  assert.equal(QM.themed({ vi: 'Câu gốc', en: 'Old' }).vi, 'Câu gốc', 'quán nước giữ nguyên lời');
});

/* Người soát gói bóng đá thấy "Áo đỏ 5′ pha" ở quầy của vụ B: tên món đổi theo gói lọt sang vụ không đổi chuyện. */
test('vụ B và C giữ nguyên chuyện quán ở mọi gói', () => {
  const own = new Map();
  for (const s of INVENTORY) own.set(s.vi, (own.get(s.vi) ?? new Set()).add(s.region));
  const QM = load();
  for (const id of PACKS) assert.deepEqual(plain(QM.packs[id].text.map((e) => e[0]).filter((vi) => [...(own.get(vi) ?? [])].every((r) => r === 'case-b' || r === 'case-c') && own.has(vi))), [], id);
  const names = SOURCES.find(([f]) => f === 'case-b.js')[1].match(/^const NAMES = .*$/m)[0];
  assert.doesNotMatch(names, /\bO\(/, 'món ở quầy vụ B phải mang cờ plain');
  QM.lib.S.profile = { interest: 'music' };
  const peach = { vi: 'Trà đào', en: 'Peach tea' };
  assert.notEqual(QM.themed(peach).vi, peach.vi);
  assert.equal(QM.themed({ ...peach, plain: true }).vi, peach.vi);
});

for (const id of PACKS) {
  test(`gói ${id}: khoá nào cũng còn trong mã, giữ nguyên mã lệnh và chỗ chèn`, () => {
    const QM = load();
    const entries = QM.packs[id].text;
    const vi = new Set(INVENTORY.map((s) => s.vi)), pairs = new Set(INVENTORY.map((s) => `${s.vi}\u0000${s.en}`));
    const seen = new Set(), bad = [];
    const spans = (s) => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    for (const entry of entries) {
      const [from, newVi, newEn, fromEn] = entry;
      const name = JSON.stringify(from).slice(0, 70);
      if (!vi.has(from)) bad.push(`${name}: không còn câu gốc này`);
      if (seen.has(from)) bad.push(`${name}: khai hai lần`);
      seen.add(from);
      if (typeof newVi !== 'string' || typeof newEn !== 'string' || !newVi.trim() || !newEn.trim()) { bad.push(`${name}: thiếu một ngôn ngữ`); continue; }
      const slots = from.split('{}').length - 1;
      if (slots && !pairs.has(`${from}\u0000${fromEn}`)) bad.push(`${name}: câu có chỗ chèn phải ghi đúng câu tiếng Anh gốc ở phần tử thứ tư`);
      for (const [lang, said] of [['vi', newVi], ['en', newEn]]) {
        if ([...said.matchAll(/\{(\d)\}/g)].some((m) => Number(m[1]) >= slots)) bad.push(`${name} (${lang}): chỗ chèn không tồn tại`);
        if (!slots && /\{\d\}/.test(said)) bad.push(`${name} (${lang}): câu gốc không có chỗ chèn`);
        if ((said.split('**').length - 1) % 2) bad.push(`${name} (${lang}): dấu ** lẻ`);
        if ((said.split('`').length - 1) % 2) bad.push(`${name} (${lang}): dấu \` lẻ`);
      }
      /* tên hàm, cột, câu lệnh trong dấu ` là thứ bộ chấm dùng: không được đổi */
      for (const code of spans(from)) if (!code.includes('{}') && !spans(newVi).includes(code)) bad.push(`${name}: mất đoạn \`${code}\``);
    }
    assert.deepEqual(bad, []);
  });

  test(`gói ${id}: kể lại đủ lời dẫn, ba tập sâu và vụ A`, () => {
    const QM = world(id);
    const missing = required(QM).filter(([, o]) => { const told = QM.themed(o); return told.vi === o.vi || told.en === o.en; }).map(([where, o]) => `${where}: ${JSON.stringify(o.vi).slice(0, 80)}`);
    assert.deepEqual(missing, []);
    for (const region of DEEP) {
      const all = INVENTORY.filter((s) => s.region === region);
      const told = all.filter((s) => QM.themed({ vi: s.vi, en: s.en }).vi !== s.vi);
      assert.ok(told.length >= all.length * 0.5, `${region}: mới kể lại ${told.length}/${all.length} câu`);
    }
  });

  test(`gói ${id}: đáp án đúng vẫn không dài hơn mọi đáp án còn lại`, () => {
    const QM = world(id);
    const ui = { stage: stub(), ctl: stub(), run: {}, say() {}, actions() {}, goals() {} };
    const visible = (v) => String(v ?? '').replace(/[`*]/g, '').length;
    const bad = [];
    const check = (name, options, right) => {
      for (const lang of ['vi', 'en']) {
        const sizes = options.map((o) => visible(o.code ?? (o.vi ? QM.themed(o) : QM.themed(o.label ?? o.text ?? o.name))[lang]));
        if (sizes[right] > Math.max(...sizes.filter((_, i) => i !== right))) bad.push(`${name} (${lang}): ${sizes.join('/')}, đúng là ${right}`);
      }
    };
    for (const ep of QM.order) {
      const { options } = QM.eps[ep].choice(ui);
      check(`${ep} quyết định`, options, options.findIndex((o) => o.good !== false && !o.tone));
      check(`${ep} câu đoán`, QM.world.PREDICT[ep].options, QM.world.PREDICT[ep].answer);
    }
    QM.eps.ep10.rules.questions().forEach((q, i) => check(`ep10 câu ${i + 1}`, q.answers, q.answers.findIndex((a) => a.star === 'STAR' || a.m[2] === 2 || a.m.every((v) => v >= 1))));
    assert.deepEqual(bad, []);
  });
}
