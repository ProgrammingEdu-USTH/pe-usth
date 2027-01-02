import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const root = new URL('../../', import.meta.url);
const text = (path) => readFileSync(new URL(path, root), 'utf8');
const HTML = text('public/quan-may/index.html');
const FILES = [...HTML.matchAll(/<script src="\/quan-may\/([\w-]+\.js)"><\/script>/g)].map((m) => m[1]);
const SOURCES = FILES.map((f) => [f, text(`public/quan-may/${f}`)]);
const JS = SOURCES.map(([, s]) => s).join('\n');
const CSS = text('public/quan-may/quan-may.css');

function stub(more = {}) {
  const own = { children: [], style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, ...more };
  const self = new Proxy(function () {}, {
    get: (_, key) =>
      key in own ? own[key]
      : key === 'querySelectorAll' ? () => []
      : key === Symbol.toPrimitive ? () => ''
      : self,
    set: (_, key, value) => ((own[key] = value), true),
    apply: () => self,
  });
  return self;
}

function load(storage = {}, extra = {}) {
  const memory = new Map(Object.entries(storage));
  const tab = extra.tab || new Map();
  const writes = [];
  const ready = [];
  const listeners = { window: {}, document: {} };
  const add = (where) => (name, fn) => (listeners[where][name] ||= []).push(fn);
  let who = extra.user ?? null, reloads = 0;
  const fake = { vaiTro: () => (who ? 'nguoi-dung' : 'khach'), sub: () => who };
  const window = { addEventListener: add('window'), scrollTo() {}, PE_VAI_TRO: extra.real ? undefined : fake, ...extra.window };
  const context = {
    window, atob,
    document: { cookie: '', querySelector: stub, createElement: extra.attrs ? (tag) => stub({ setAttribute: (k, v) => void extra.attrs.push([tag, k, String(v)]) }) : stub, createTextNode: stub, documentElement: stub(), addEventListener: (name, fn) => (name === 'DOMContentLoaded' ? ready.push(fn) : add('document')(name, fn)), ...extra.document },
    location: { hash: extra.hash || '', reload: () => void reloads++ },
    sessionStorage: { getItem: (k) => tab.get(k) ?? null, setItem: (k, v) => void tab.set(k, String(v)), removeItem: (k) => void tab.delete(k) },
    localStorage: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void (writes.push(k), memory.set(k, String(v))) },
    matchMedia: () => ({ matches: true }),
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
  };
  window.matchMedia = context.matchMedia;
  if (extra.fetch) context.fetch = extra.fetch;
  context.localStorage.removeItem = (k) => void memory.delete(k);
  vm.createContext(context);
  if (extra.real) vm.runInContext(text('public/static/js/vai-tro.js'), context, { filename: 'vai-tro.js' });
  for (const [filename, source] of SOURCES) vm.runInContext(source, context, { filename });
  ready.forEach((fn) => fn());
  Object.assign(window.QuanMay, {
    memory, tab, writes, reloads: () => reloads, signAs: (sub) => { who = sub; },
    fire: (where, name, event = {}) => (listeners[where][name] || []).forEach((fn) => fn(event)),
  });
  window.QuanMay.document = context.document;
  return window.QuanMay;
}

const QM = load();
const rules = (id) => QM.eps[id].rules;
const caseRules = (id) => QM.cases[id].rules;
const permutations = (xs) => (xs.length < 2 ? [xs] : xs.flatMap((x) => permutations(xs.filter((y) => y !== x)).map((rest) => [x, ...rest])));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const plain = (x) => JSON.parse(JSON.stringify(x));

test('đủ mười tập và ba vụ việc, mỗi thứ có đủ phần', () => {
  assert.deepEqual([...QM.order], Array.from({ length: 10 }, (_, i) => `ep${i + 1}`));
  assert.deepEqual([...QM.caseOrder], ['case-a', 'case-b', 'case-c']);
  for (const id of QM.order) {
    const ep = QM.eps[id];
    assert.ok(ep.intro.length >= 2, id);
    for (const part of [ep.play, ep.choice, ep.scene, ep.after]) assert.equal(typeof part, 'function', id);
    assert.ok(ep.debrief.term && ep.debrief.thanks.vi && ep.debrief.thanks.en && ep.debrief.points.length >= 3, id);
    assert.ok(QM.world.PREDICT[id] && QM.world.RECALL[id].length === 3, `${id} thiếu câu đoán hoặc bài ghép`);
    assert.ok(id in QM.world.NEEDS, id);
  }
  for (const id of QM.caseOrder) {
    const c = QM.cases[id];
    assert.ok(c.stages.length >= 4, id);
    assert.ok(c.needs.length >= 2 && c.needs.every((n) => QM.eps[n]), id);
    for (const s of c.stages) assert.ok(s.goal.vi && s.goal.en && s.hints.length && typeof s.mount === 'function', id);
    for (const note of c.consequences) assert.ok(QM.world.LEDGER[note.flag], note.flag);
  }
});

test('mọi dấu hậu quả mà lựa chọn ghi ra đều có dòng trong sổ quán', () => {
  const flags = new Set([...JS.matchAll(/flag: '(\w+)'/g)].map((m) => m[1]));
  assert.ok(flags.size >= 6);
  for (const flag of flags) assert.ok(QM.world.LEDGER[flag]?.vi && QM.world.LEDGER[flag]?.en, flag);
});

test('màn đoán và bài ghép không ghi đè trạng thái chơi của tập nào', () => {
  const fields = (source) => new Set([...source.matchAll(/\brun\.(\w+)/g)].map((m) => m[1]));
  const shared = fields(SOURCES.find(([f]) => f === 'world.js')[1]);
  const episodes = fields(SOURCES.find(([f]) => f === 'quan-may.js')[1]);
  assert.ok(shared.size >= 3);
  assert.deepEqual([...shared].filter((key) => episodes.has(key)), []);
});

test('đáp án đúng không bao giờ dài hơn mọi đáp án còn lại', () => {
  const visible = (value) => String(value ?? '').replace(/[`*]/g, '').length;
  const check = (name, options, right) => {
    for (const lang of ['vi', 'en']) {
      const sizes = options.map((o) => visible(o.code ?? o[lang] ?? o.label?.[lang] ?? o.text?.[lang] ?? o.name?.[lang]));
      assert.ok(sizes[right] <= Math.max(...sizes.filter((_, i) => i !== right)), `${name} (${lang}): ${sizes.join('/')}, đúng là ${right}`);
    }
  };
  const ui = { stage: stub(), ctl: stub(), run: {}, say() {}, actions() {}, goals() {} };
  let checked = 0;
  for (const id of QM.order) {
    const { options } = QM.eps[id].choice(ui);
    const right = options.findIndex((o) => o.good !== false && !o.tone);
    check(`${id} quyết định`, options, right);
    check(`${id} câu đoán`, QM.world.PREDICT[id].options, QM.world.PREDICT[id].answer);
    checked += 2;
  }
  rules('ep10').questions().forEach((q, i) => {
    check(`ep10 câu ${i + 1}`, q.answers, q.answers.findIndex((a) => a.star === 'STAR' || a.m[2] === 2 || a.m.every((v) => v >= 1)));
    checked += 1;
  });
  assert.equal(checked, 24);
  assert.match(JS, /QM\.world\.order\(ui\.run, 'choiceOrder'/, 'đáp án phải được xáo');
});

test('tập 2: cả hai ca giờ cao điểm thắng được, thứ tự đến thì không', () => {
  const r = rules('ep2');
  const average = (order) => mean(Object.values(r.simulate(order, 'fcfs').wait));
  assert.ok(average([...r.L1]) > r.AVG_GOAL);
  assert.ok(permutations([...r.L1]).some((order) => average(order) <= r.AVG_GOAL));
  const meets = (policy, q) => {
    const sim = r.simulate(r.L2, policy, q, r.SWITCH);
    return r.L2.filter((o) => !o.party).every((o) => sim.turn[o.id] <= r.SMALL_LIMIT + 1e-9) && sim.finish.P <= r.PARTY_LIMIT + 1e-9;
  };
  assert.equal(meets('fcfs', 1), false);
  assert.ok([1, 2, 3, 4, 5, 6, 7, 8].some((q) => meets('rr', q)));
});

test('tập 3: sáu đơn 0₫, và năm đơn TEST100 đúng bằng số tiền hụt', () => {
  const r = rules('ep3');
  const zero = r.ROWS.filter((row) => r.test(row, { col: 'da_tra', op: '=', val: 0 }));
  assert.equal(zero.length, 6);
  const guilty = zero.filter((row) => row.ma_giam === 'TEST100');
  assert.equal(guilty.length, 5);
  assert.equal(guilty.reduce((sum, row) => sum + row.gia, 0), 120000);
  assert.equal(r.ROWS.filter((row) => r.test(row, { col: 'ma_giam', op: '<>', val: 'TEST100' })).some((row) => row.ma_giam === null), false, 'NULL không khớp phép so sánh nào');
});

test('tập 5 và 6: có kế hoạch giao đủ việc chính, và có một cách nối dây đúng', () => {
  const se = rules('ep5');
  const done = se.build({ must: ['menu', 'order', 'counter'], should: ['qr', 'verify'], later: [] });
  assert.ok(se.EVENTS.every((e) => done.built.has(e.need)) && done.left >= 0);
  assert.ok(se.FEATURES.reduce((sum, f) => sum + f.pts, 0) > se.CAP, 'phải chọn, không làm hết được');
  const net = rules('ep6');
  for (const device of net.DEVICES) assert.ok(net.pathTo([...net.RIGHT], device, 'net').includes('router'));
  assert.equal(net.pathTo([], 'pc', 'net'), null);
});

test('tập 7: chia đôi thắng trong giới hạn, nhích từng đơn thì không', () => {
  const r = rules('ep7');
  const right = r.run100k({ mid: '(lo + hi) // 2', less: 'lo = mid + 1', more: 'hi = mid - 1' });
  assert.ok(right.found && right.steps <= r.GOAL);
  const slow = r.run100k({ mid: 'lo', less: 'lo = mid + 1', more: 'hi = mid - 1' });
  assert.ok(slow.steps > r.GOAL);
});

test('tập 8 và 9: chỉ truy vấn tham số qua cả bốn ca; một ngưỡng không đủ, hai ngưỡng thì được', () => {
  const sec = rules('ep8');
  const winners = sec.FIXES.filter((fix) => sec.CASES.every((c) => sec.passes(c, fix.run(c.input)))).map((fix) => fix.id);
  assert.deepEqual([...winners], ['param']);
  assert.equal(sec.pasted("ít đá', 0) --").price, 0);
  const r = rules('ep9');
  const one = [];
  const two = [];
  for (let a = 3; a <= 40; a += 1) {
    one.push(r.judge(a, null));
    for (let b = 2; b <= 10; b += 1) two.push(r.judge(a, b));
  }
  assert.ok(one.some((x) => x.caught >= 7 && x.fp <= r.FP_MAX));
  assert.equal(one.some((x) => x.caught === r.ATTACKS && x.fp <= r.FP_MAX), false);
  assert.ok(two.some((x) => x.caught === r.ATTACKS && x.fp <= r.FP_MAX));
});

test('tập 10: toàn câu mạnh thì đậu, chỉ một câu mạnh bị hụt thì rớt', () => {
  const r = rules('ep10');
  const q = r.questions();
  const total = (answer) => answer.m.reduce((a, b) => a + b, 0);
  const best = q.map((x) => Math.max(...x.answers.map(total)));
  const second = q.map((x) => x.answers.map(total).sort((a, b) => b - a)[1]);
  assert.ok(best.reduce((a, b) => a + b, 0) >= r.PASS);
  assert.ok(best.reduce((a, b) => a + b, 0) - best[0] - best[1] + second[0] + second[1] < r.PASS, 'hai câu yếu mà vẫn đậu');
});

test('vụ A: manh mối, truy vấn, dòng thời gian, chia đôi và phân quyền', () => {
  const r = caseRules('case-a');
  for (const lost of [false, true]) {
    const list = r.clues(lost);
    assert.equal(list.filter((c) => c.real).length, 3, `lost=${lost}`);
  }
  assert.equal(r.orders().length, 60);
  assert.ok(r.solved(r.query({ where: ['ma_giam IS NULL', 'da_tra < gia', ''], group: 'nhan_vien', having: 'COUNT(*) > 5' })));
  assert.equal(r.solved(r.query({ where: ['ma_giam IS NULL', 'da_tra < gia', ''], group: 'nhan_vien', having: '' })), false, 'thiếu HAVING mà vẫn đạt');
  assert.equal(r.solved(r.query({ where: ['da_tra < gia', '', ''], group: 'nhan_vien', having: 'COUNT(*) > 5' })), false, 'đếm lẫn giảm giá hợp lệ');
  assert.ok(r.ordered(['open', 'login', 'leave', 'first', 'camera', 'last', 'close']));
  assert.equal(r.ordered(['open', 'login', 'first', 'leave', 'camera', 'last', 'close']), false);
  assert.ok(2 ** r.PROBES >= r.VERSIONS - 1, 'sáu lần thử phải đủ');
  for (let seed = 1; seed < 400; seed += 1) {
    const bad = r.badVersion(seed);
    assert.ok(bad >= 2 && bad < r.VERSIONS);
  }
  const right = {};
  for (const [role, actions] of Object.entries(plain(r.GRANTS))) for (const a of actions) right[`${role}:${a}`] = true;
  assert.equal(r.wrongCells(right).length, 0);
  assert.ok(r.wrongCells({ ...right, 'manager:erase': true }).length === 1);
});

const SHIFT_WINS = {
  '1:false': '. B . C . . A . . . . . F . E . . . G . . . . I . H . . J . . .',
  '1:true': '. B . C . . A . . . . . F . E . . . G . . . . I . H . . J . . .',
  '2:false': 'A B . C . . . . D . . F . H . I . G . K . . . L . N . . J M . . . . .',
  '2:true': 'A B . . D . . C . F . . . H . I . . G K . . . L . N . . J . M . . . .',
};

test('vụ B, đứng quầy: có đường thắng, còn ba chiến thuật theo phản xạ đều thua', () => {
  const r = caseRules('case-b');
  const strategies = {
    'đến trước': () => (a, b) => a.arrive - b.arrive,
    'ngắn trước': () => (a, b) => a.need - b.need,
    'gấp trước': () => (a, b) => a.arrive + a.patience - b.arrive - b.patience,
  };
  for (const baristas of [1, 2]) {
    for (const impatient of [false, true]) {
      const key = `${baristas}:${impatient}`;
      const won = r.score(r.replay(SHIFT_WINS[key].split(' '), baristas, impatient));
      assert.ok(won.ok, `${key} lời giải mẫu: ${JSON.stringify(plain(won))}`);
      for (const [name, pick] of Object.entries(strategies)) {
        const s = r.replay([], baristas, impatient);
        for (let i = 0; i < 100 && !r.score(s).over; i += 1) {
          while (s.baristas.includes(null)) {
            const waiting = s.orders.filter((x) => x.state === 'waiting').sort(pick());
            if (!waiting.length) break;
            r.start(s, waiting[0].id);
          }
          r.tick(s);
        }
        assert.equal(r.score(s).ok, false, `${key}: "${name}" không được thắng`);
      }
    }
  }
});

test('vụ B: mặt bằng, công suất và bản phát hành', () => {
  const r = caseRules('case-b');
  const _ = '';
  const good = ['quay', 'quay', 'quay', 'quay', 'quay', 'hang', _, 'ban', 'ban', 'ban', 'hang', _, 'ban', 'ban', 'ban', 'cua', 'thung', _, _, _];
  assert.ok(r.planOk(good));
  assert.equal(r.planOk(good.map((v, i) => (i === 7 ? '' : v))), false, 'vùng không chữ nhật mà vẫn duyệt');
  assert.equal(r.planOk(good.map((v, i) => (i === 6 ? 'ban' : v))), false);
  const winners = [];
  for (let baristas = 1; baristas <= 4; baristas += 1)
    for (let machines = 1; machines <= 3; machines += 1)
      for (let prep = 0; prep <= 60; prep += 10) if (r.capacityOk({ baristas, machines, prep })) winners.push(`${baristas}/${machines}/${prep}`);
  assert.ok(winners.length >= 1 && winners.length <= 4, winners.join(' '));
  assert.ok(r.release(['dup', 'board', 'soldout', 'pay']).ok);
  assert.equal(r.release(['pay', 'dup', 'board', 'soldout']).ok, false, 'làm trước thứ nó cần');
  assert.equal(r.release(['board', 'dup', 'pay', 'sound']).ok, false, 'thiếu giá trị');
});

test('vụ C: chia mạng, tường lửa, nhật ký và luật khái quát', () => {
  const r = caseRules('case-c');
  const plan = { guest: { base: '0', prefix: '26' }, camera: { base: '64', prefix: '28' }, staff: { base: '80', prefix: '29' }, till: { base: '88', prefix: '30' } };
  assert.deepEqual(plain(r.checkPlan(plan)).map((x) => x.problem), [null, null, null, null]);
  assert.equal(r.checkPlan({ ...plan, camera: { base: '32', prefix: '28' } })[1].problem, 'overlap');
  assert.equal(r.checkPlan({ ...plan, guest: { base: '0', prefix: '27' } })[0].problem, 'small');
  assert.equal(r.checkPlan({ ...plan, staff: { base: '84', prefix: '29' } })[2].problem, 'align');
  const allow = { all: false, web: true, staff: true, camera: false, guestTill: false, pay: true };
  assert.ok(r.firewallOk(['guestTill', 'web', 'staff', 'camera', 'pay', 'all'], allow));
  assert.equal(r.firewallOk(['web', 'guestTill', 'staff', 'camera', 'pay', 'all'], allow), false, 'luật rộng đứng trước vẫn đạt');
  for (const shared of [false, true]) {
    const lines = r.logLines(shared, false);
    const bad = lines.map((l, i) => (l.bad ? i : -1)).filter((i) => i >= 0);
    assert.ok(r.grade(lines, bad).ok);
    assert.equal(r.grade(lines, lines.map((_, i) => i)).ok, false, 'đánh dấu tất cả mà vẫn đạt');
    assert.equal(r.grade(lines, bad.slice(0, Math.floor(bad.length / 2))).ok, false);
  }
  const rule = (a, join, b) => ({ a: { field: a[0], value: a[1] }, join, b: { field: b[0], value: b[1] } });
  assert.ok(r.ruleOk(rule(['fails', 10], 'OR', ['users', 4])));
  const overfit = rule(['fails', 18], 'OR', ['users', 7]);
  assert.equal(r.measure(overfit, r.TRAIN).caught, r.measure(overfit, r.TRAIN).total, 'khớp hết tuần cũ');
  assert.equal(r.ruleOk(overfit), false, 'học vẹt mà vẫn qua tuần mới');
  for (const field of ['fails', 'users', 'night', 'after'])
    for (let value = 0; value <= 60; value += 1) assert.equal(r.ruleOk(rule([field, value], '', ['users', 0])), false, `một điều kiện là đủ: ${field} ${value}`);
});

test('sơ đồ quán dựng được ở mọi trạng thái, mỗi tập một cửa vào', () => {
  const full = JSON.stringify({ done: Object.fromEntries(QM.order.map((id) => [id, true])), flags: Object.fromEntries(Object.keys(QM.world.LEDGER).map((k) => [k, true])), stars: { ep1: 3 }, cases: { 'case-a': { done: true, stars: 2 } } });
  for (const storage of [{}, { 'quanmay.v1:ua1': full }]) {
    const page = load(storage, { user: 'a1' });
    assert.doesNotThrow(() => page.world.hub());
  }
  const world = SOURCES.find(([f]) => f === 'world.js')[1];
  for (const id of QM.order) assert.match(world, new RegExp(`\\['${id}', [\\d.]+, [\\d.]+`), `${id} không có chỗ trên sơ đồ`);
});

test('bước viết mã: bậc đầu có hình, bậc sau là đề khác, khung tự viết để trống', () => {
  assert.deepEqual(Object.keys(QM.solo).sort(), ['case-a', 'ep2', 'ep3', 'ep7']);
  for (const [id, pack] of Object.entries(QM.solo)) {
    assert.ok(QM.eps[id] || QM.cases[id], id);
    assert.equal(pack.tasks.length, QM.eps[id] ? 2 : 1, id);
    const alone = pack.tasks.at(-1);
    if (pack.tasks.length === 2) {
      const [watch] = pack.tasks;
      assert.notEqual(watch.brief.vi, alone.brief.vi);
      assert.notDeepEqual(plain(watch.cases[0]), plain(alone.cases[0]), `${id}: đề tự viết phải là dữ liệu khác`);
      if (watch.lang !== 'sql') {
        assert.notEqual(watch.fn, alone.fn, `${id}: đề tự viết phải là bài khác`);
        assert.ok(watch.cases.every((c) => c.trace), `${id}: ca nào của bậc xem hình cũng phải diễn lại được`);
      }
    }
    for (const task of pack.tasks) {
      assert.ok(task.starter.vi && task.starter.en && task.hints.length === 3 && task.goal.vi && task.brief.en, `${id}/${task.id}`);
      assert.ok(task.cases.length >= 2, `${id}/${task.id}: một ca thì gõ cứng cũng đạt`);
      assert.equal(new Set(task.cases.map((c) => c.id)).size, task.cases.length);
      for (const c of task.cases) assert.ok(c.label.vi && c.label.en, `${id}/${task.id}/${c.id}`);
    }
    for (const lang of ['vi', 'en']) {
      const empty = alone.lang === 'sql' ? alone.starter[lang].split('\n').every((l) => !l || l.startsWith('--')) : /\n {4}pass$/.test(alone.starter[lang]);
      assert.ok(empty, `${id}: khung tự viết phải để trống`);
    }
  }
});

test('chương trình gửi cho Python giữ nguyên mã người học, và đủ mọi ca mới là đạt', () => {
  const { program, parse, passed } = QM.soloKit;
  const task = QM.solo.ep7.tasks[1];
  const source = 'x = "__DATA__ __SETUP__ $& \\n"\n' + '"'.repeat(3);
  assert.ok(program(task, source).includes(`_SRC = ${JSON.stringify(source)}\n`));
  assert.doesNotMatch(program(task, 'pass'), /__(SRC|FN|WATCH|BANNED|DATA|SETUP)__/);
  assert.equal(parse('in thử\n@@QM@@{"cases":[1]}\n@@QM@@{"cases":[]}\n').cases.length, 0);
  assert.equal(parse('không có gì'), null);
  const all = task.cases.map((c) => ({ id: c.id, ok: true }));
  assert.equal(passed(task, { cases: all }), true);
  assert.equal(passed(task, { cases: all.slice(1) }), false);
  assert.equal(passed(task, { cases: [...all.slice(1), { id: 'x', ok: false }] }), false);
  assert.equal(passed(task, { error: { kind: 'syntax' }, cases: all }), false);
  assert.equal(passed(task, null), false);
});

test('sao thứ ba chỉ dành cho mã tự viết không xin gợi ý', () => {
  const page = load();
  const { S } = page.lib;
  const { rate, regrade } = page.world;
  S.done.ep7 = true; S.done.ep1 = true;
  rate('ep7', {});
  rate('ep1', {});
  assert.deepEqual([S.stars.ep7, S.stars.ep1], [2, 3], 'tập không có bước viết mã giữ luật cũ');
  S.solo.ep7 = { done: true, clean: false };
  regrade('ep7');
  assert.equal(S.stars.ep7, 2, 'có xin gợi ý thì dừng ở hai sao');
  S.solo.ep7 = { done: true, clean: true };
  regrade('ep7');
  assert.equal(S.stars.ep7, 3);
  S.slips.ep7 = 4;
  rate('ep7', {});
  regrade('ep7');
  assert.equal(S.stars.ep7, 1);
});

test('Python và SQL chỉ nạp từ chính site này và chỉ khi người học bấm chạy', () => {
  const solo = SOURCES.find(([f]) => f === 'solo.js')[1];
  assert.deepEqual([...JS.matchAll(/new Worker\(\s*'([^']+)'/g)].map((m) => m[1]), ['/static/js/ide.worker.js', '/quan-may/sql-worker.js']);
  const worker = text('public/quan-may/sql-worker.js');
  assert.deepEqual([...worker.matchAll(/'(\/[\w./-]+)'/g)].map((m) => m[1]), ['/lab-sql/vendor/sql-wasm.js', '/lab-sql/grade.js', '/lab-sql/vendor/']);
  assert.doesNotMatch(worker, /\bfetch\(|XMLHttpRequest|WebSocket|https?:/);
  assert.match(solo, /function boot\(\) \{\s*if \(!booted\)/);
  assert.doesNotThrow(() => load({ 'quanmay.runs.v1:ua1': JSON.stringify({ ep2: { phase: 'play', beat: 0 } }) }, { user: 'a1' }));
});

const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
const reply = (status, body = {}) => ({ ok: status < 300, status, json: async () => body });
async function visit({ access = 'tok', user = 'a1', consent = { granted: true, shouldAsk: false }, answer, hash, document } = {}) {
  const calls = [];
  const fetch = async (url, options = {}) => {
    calls.push({ url, ...options });
    if (answer) { const own = answer(url, options, calls); if (own) return own; }
    return url.endsWith('/consent') ? reply(200, consent) : reply(202);
  };
  let n = 0;
  const QM = load(access ? { pe_access: access } : {}, { fetch, user, window: { __PE_API_ORIGIN: 'https://api.test', crypto: { randomUUID: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` } }, hash, document });
  await settle();
  return { QM, calls, sent: () => calls.filter((c) => c.url.endsWith('/api/events')).flatMap((c) => JSON.parse(c.body).events) };
}

test('chưa đăng nhập, chưa đồng ý hay đã từ chối thì không một sự kiện nào rời máy', async () => {
  const anonymous = await visit({ access: null });
  anonymous.QM.log('X-Screen.View', 'ep7/play');
  anonymous.QM.logKit.flush();
  assert.deepEqual(anonymous.calls, [], 'không có phiên thì không gọi gì, kể cả hỏi đồng ý');
  for (const consent of [{ granted: false, shouldAsk: false }, { granted: false, shouldAsk: true }, { granted: 'true' }]) {
    const page = await visit({ consent });
    page.QM.log('Submit', 'ep7/alone', { passed: true });
    page.QM.logKit.flush();
    await settle();
    assert.deepEqual(page.calls.map((c) => [c.url, c.method]), [['https://api.test/api/events/consent', undefined]]);
  }
});

test('đã đồng ý: sự kiện đúng hợp đồng của máy chủ, không mang mã, chữ gõ, năm học hay mục tiêu', async () => {
  const { LEARNING_EVENT_KINDS, KHOA_CAM_PAYLOAD } = await import('../../src/lib/learning-event-kinds.ts');
  const page = await visit();
  page.QM.lib.S.profile = { interest: 'game', year: '3', goal: 'data' };
  page.QM.log('X-Screen.View', 'ep7/play');
  page.QM.log('X-Screen.View', 'ep7/play');
  page.QM.log('X-Screen.View', 'ep7/solo');
  page.QM.logKit.flush();
  await settle();
  const events = page.sent();
  assert.deepEqual(events.map((e) => [e.kind, e.screenKey]), [['X-Lesson.Open', 'ep7'], ['X-Screen.View', 'ep7/play'], ['X-Screen.View', 'ep7/solo']], 'mở tập một lần, mỗi lần đổi màn một lần');
  for (const e of events) {
    assert.equal(e.courseId, 'quan_may');
    assert.deepEqual(plain(e.payload), { pack: 'game' });
    assert.ok(e.eid && e.clientAt);
  }
  assert.equal(page.calls.at(-1).headers.Authorization, 'Bearer tok');
  const kinds = [...JS.matchAll(/QM\.log\(([^,]+),/g)].flatMap((m) => [...m[1].matchAll(/'([\w.-]+)'/g)].map((k) => k[1]));
  assert.ok(kinds.length >= 9);
  for (const kind of kinds) assert.ok(LEARNING_EVENT_KINDS.includes(kind), kind);
  const payloads = [...JS.matchAll(/QM\.log\([^;]*?\{([^{}]*)\}\);/g)].flatMap((m) => [...m[1].matchAll(/(?:^|,)\s*(\w+)(?=\s*(?::|,|$))/g)].map((k) => k[1]));
  assert.ok(payloads.includes('passed') && payloads.includes('fromKey'));
  for (const key of payloads) assert.ok(!KHOA_CAM_PAYLOAD.includes(key) && !['year', 'goal', 'profile', 'text', 'name', 'msg', 'errorMessage'].includes(key), key);
});

test('mở thẳng vào một tập: lượt mở tập và màn đầu vẫn được ghi sau khi biết đã đồng ý', async () => {
  const page = await visit({ hash: '#ep3' });
  page.QM.logKit.flush();
  await settle();
  assert.deepEqual(page.sent().map((e) => [e.kind, e.screenKey]), [['X-Lesson.Open', 'ep3'], ['X-Screen.View', 'ep3/intro']]);
});

test('tên lớp lỗi người học tự đặt không được gửi đi', () => {
  const solo = SOURCES.find(([f]) => f === 'solo.js')[1];
  assert.match(solo, /return c\.error\.known \? c\.error\.type : 'custom';/);
  assert.doesNotMatch(solo, /errorType[^\n]*\.msg/);
});

test('ghi chú về sao chỉ hứa điều còn làm được', () => {
  const page = load();
  const { S } = page.lib;
  const note = (id, n) => page.world.starNote(id, n).vi;
  const promise = /^Sao thứ ba/;
  S.base.ep7 = 3;
  assert.match(note('ep7', 2), promise);
  S.base.ep7 = 2;
  assert.doesNotMatch(note('ep7', 2), promise, 'đã sai trong lúc chơi thì viết mã cũng không lên ba sao');
  delete S.base.ep7;
  assert.doesNotMatch(note('ep7', 2), promise, 'xong từ trước bản này: không biết đã sai mấy lần');
  assert.equal(note('ep7', 3), 'Không sai lần nào', 'ba sao cũ chưa hề tự viết');
  S.base.ep7 = 3; S.solo.ep7 = { done: true, clean: false };
  assert.match(note('ep7', 2), /xin gợi ý/);
  S.solo.ep7 = { done: true, clean: true };
  assert.match(note('ep7', 3), /tự viết được/);
});

test('token hết hạn thì làm mới đúng một lần; làm mới hỏng thì thôi ghi và giữ nguyên phiên', async () => {
  let refreshed = 0;
  const ok = await visit({ answer: (url, options) => (url.endsWith('/auth/refresh') ? (refreshed++, reply(200, { access: 'new' })) : options.headers.Authorization === 'Bearer tok' ? reply(401) : null) });
  assert.equal(refreshed, 1);
  assert.equal(ok.QM.memory.get('pe_access'), 'new');
  const dead = await visit({ answer: (url) => (url.endsWith('/auth/refresh') ? reply(401) : reply(401)) });
  const before = dead.calls.length;
  dead.QM.log('X-Screen.View', 'ep1/intro');
  dead.QM.logKit.flush();
  await settle();
  assert.equal(dead.calls.length, before);
  assert.equal(dead.QM.memory.get('pe_access'), 'tok', 'không xoá phiên của site');
});

test('lời xin đồng ý giống từng chữ lời mà bản ghi đồng ý dẫn tới', async () => {
  const source = text('src/lib/log-consent.ts');
  const body = source.slice(source.indexOf('export const MO_TA_PHAM_VI = ') + 'export const MO_TA_PHAM_VI = '.length, source.indexOf('} as const;') + 1);
  const site = vm.runInNewContext(`(${body})`);
  const { QM } = await visit({ access: null });
  assert.deepEqual(plain(QM.logKit.CONSENT), plain(site));
});

test('câu xin đồng ý tự hiện một lần: chung cookie với bài học, và cookie không thay câu trả lời', async () => {
  const { nhoDaHoi } = await import('../../src/lib/da-hoi-dong-y.ts');
  const consent = { granted: false, shouldAsk: true, version: '2026-11-19' };
  const open = async (cookie, extra = {}) => {
    const boxes = [];
    const document = { cookie, createElement: () => { const el = stub(); return new Proxy(el, { set: (_, k, v) => { if (k === 'className' && /^consent( |$)/.test(v)) boxes.push(v); el[k] = v; return true; } }); } };
    const page = await visit({ consent: { ...consent, ...extra }, document });
    page.QM.log('Submit', 'ep7/alone', { passed: true });
    page.QM.logKit.flush();
    return { ...page, boxes, cookie: () => page.QM.document.cookie };
  };
  const first = await open('');
  assert.deepEqual(first.boxes, ['consent']);
  const lesson = { cookie: '' };
  nhoDaHoi(consent.version, lesson, false);
  assert.equal(first.cookie(), lesson.cookie, 'hai bản chép phải ghi cùng một cookie');
  const again = await open('a=1; pe_da_hoi=2026-11-19');
  assert.deepEqual(again.boxes, [], 'đã hỏi rồi thì không tự hiện nữa');
  assert.deepEqual((await open('pe_da_hoi=2026-11-19', { version: '2027-01-01' })).boxes, ['consent'], 'bản mô tả mới thì hỏi lại');
  assert.deepEqual((await open('', { granted: false, shouldAsk: false })).boxes, [], 'đã từ chối thì không hỏi');
  for (const page of [first, again]) assert.equal(page.sent().length, 0, 'chưa trả lời thì không ghi gì');
});

test('hai nút xin đồng ý ngang nhau, "Không" đứng trước', () => {
  const log = SOURCES.find(([f]) => f === 'log.js')[1];
  const row = /const row = h\('div', \{ class: 'row' \}, (btn\(.*)\);/.exec(log)[1];
  assert.doesNotMatch(row, /'(primary|ghost|big)'/);
  assert.ok(row.indexOf('decide(false)') < row.indexOf('decide(true)'));
});

test('ôn sau 7 ngày: chỉ tập đã xong đủ một tuần và chưa ôn', () => {
  const QM = load();
  const { S } = QM.lib;
  const day = 24 * 3600 * 1000, now = Date.now();
  Object.assign(S.done, { ep1: true, ep2: true, ep3: true, ep4: true });
  Object.assign(S.doneAt, { ep1: now - 8 * day, ep2: now - 6 * day, ep3: now - 30 * day });
  S.review.ep3 = false;
  assert.deepEqual([...QM.world.due(now)], ['ep1'], 'ep2 chưa đủ ngày, ep3 đã ôn, ep4 không rõ xong khi nào');
  assert.doesNotThrow(() => QM.world.hub());
});

test('lộ trình ba chặng: đủ mười tập, không đặt tập trước thứ nó cần, đổi theo mục tiêu', () => {
  const QM = load();
  const seen = new Set();
  for (const goal of ['web', 'data', 'ai', 'systems', undefined]) {
    QM.lib.S.profile = goal ? { interest: 'cafe', year: '2', goal } : null;
    const legs = plain(QM.journey.legs());
    assert.deepEqual(legs.map((l) => l.length), [3, 3, 4]);
    const flat = legs.flat();
    assert.deepEqual([...flat].sort(), [...QM.order].sort());
    assert.equal(flat.at(-1), 'ep10');
    flat.slice(0, -1).forEach((id, i) => assert.ok(QM.world.NEEDS[id].every((x) => flat.indexOf(x) < i), `${goal}: ${id} đứng trước thứ nó cần`));
    seen.add(flat.join());
  }
  assert.ok(seen.size >= 3, 'mục tiêu khác nhau phải cho lộ trình khác nhau');
  for (const id of QM.order) assert.ok(QM.journey.SKILL[id].vi && QM.journey.SKILL[id].en, id);
});

test('đếm tháng tới kỳ thực tập, và chỉ bài tự viết mới tính là sẵn sàng', () => {
  const QM = load();
  const { monthsToInternship, writable } = QM.journey;
  const nov = new Date(2026, 10, 30), aug = new Date(2027, 7, 1);
  assert.deepEqual(['1', '2', '3', '4'].map((y) => monthsToInternship(y, nov)), [31, 19, 7, 0]);
  assert.equal(monthsToInternship('3', aug), 0);
  assert.equal(monthsToInternship(undefined, nov), null);
  assert.equal(monthsToInternship('9', nov), null);
  QM.lib.S.done.ep1 = true; QM.lib.S.solo.ep7 = { done: true, clean: false };
  assert.deepEqual(plain(writable().filter((x) => x.done)), [{ id: 'ep7', done: true, clean: false }]);
  assert.equal(writable().length, 4);
  QM.lib.S.profile = { interest: 'game', year: '3', goal: 'data' };
  assert.doesNotThrow(() => QM.world.hub());
});

test('dữ liệu đã lưu bị hỏng không làm trang chết', () => {
  for (const bad of ['rác', 'null', '[]', '{"done":null,"fx":5,"lang":"constructor","flags":3,"cases":"x","slips":null}']) {
    assert.equal(load({ 'quanmay.v1:ua1': bad, 'quanmay.runs.v1:ua1': bad }, { user: 'a1' }).order.length, 10);
  }
  const restored = load({ 'quanmay.runs.v1:ua1': JSON.stringify({ ep2: { phase: 'play', beat: 0, level: 1 }, ep3: { phase: 'hack' }, lạ: { phase: 'play' }, 'case-a': { stage: 2 } }) }, { user: 'a1' });
  assert.deepEqual(Object.keys(restored.runs).sort(), ['case-a', 'ep2']);
});

test('chỉ tệp ghi nhật ký gọi mạng; không dẫn ra bản nháp ngoài site, và có đường tới trang', () => {
  assert.ok(FILES.length >= 7);
  assert.doesNotMatch(JS, /XMLHttpRequest|sendBeacon|WebSocket|\beval\(|new Function/);
  assert.deepEqual(SOURCES.filter(([, source]) => /document\.cookie/.test(source)).map(([file]) => file), ['log.js']);
  assert.equal([...JS.matchAll(/document\.cookie\s*=[^=]/g)].length, 1);
  assert.deepEqual(SOURCES.filter(([, source]) => /\bfetch\(/.test(source)).map(([file]) => file), ['log.js']);
  const log = SOURCES.find(([f]) => f === 'log.js')[1];
  assert.deepEqual([...new Set([...log.matchAll(/'(\/(?:api|auth)\/[\w/]*)'/g)].map((m) => m[1]))].sort(), ['/api/events', '/api/events/consent', '/auth/refresh']);
  assert.doesNotMatch(log, /auth\/guest/, 'Quán Mây không tự tạo tài khoản');
  assert.doesNotMatch(JS, /claude\.ai\/artifact\/(?!f3d755bb)[A-Za-z0-9]{8,}/);
  const config = text('next.config.ts');
  assert.match(config, /source: "\/quan-may", destination: "\/quan-may\/index\.html"/);
  for (const [old, ep] of [['xep-don', 'ep2'], ['ket-hut-tien', 'ep3']])
    assert.ok(config.includes(`source: "/quan-may/${old}", destination: "/quan-may#${ep}"`));
  for (const [, href] of JS.matchAll(/\['(\/bookshelf\/[a-z-]+)'/g))
    assert.ok(text('src/lib/static-courses.ts').includes(`'${href.split('/')[2]}'`) || href === '/bookshelf/python', href);
});

test('màn cảm ứng: ô gõ 16px, đích bấm 44px, hover chỉ cho con trỏ thật', () => {
  const coarse = [...CSS.matchAll(/@media \(pointer: coarse\) \{[\s\S]*?\n\}/g)].map((m) => m[0]).join('\n');
  assert.match(coarse, /select, input\[type="text"\] \{ font-size: 16px !important; min-height: 44px; \}/);
  assert.match(coarse, /\.btn, \.option[^{]*\{ min-height: 44px; \}/);
  assert.match(coarse, /\.logline, \.task, \.match-card, input\[type="number"\] \{ min-height: 44px; \}/);
  assert.match(coarse, /\.editor \{ font-size: 16px; \}\s*\.solo-tabs button \{ min-height: 44px; \}\s*\.solo-data summary \{ min-height: 44px;/);
  assert.match(CSS, /input\[type="number"\] \{[^}]*font: 600 16px/);
  const bare = CSS.replace(/@media \(hover: hover\) and \(pointer: fine\) \{[\s\S]*?\n\}/g, '');
  assert.doesNotMatch(bare, /:hover/);
});

const mineOf = (sub) => ({ state: `quanmay.v1:u${sub}`, runs: `quanmay.runs.v1:u${sub}` });
const progress = (...ids) => JSON.stringify({ done: Object.fromEntries(ids.map((id) => [id, true])), last: ids.at(-1) });
const runsOf = (...ids) => JSON.stringify(Object.fromEntries(ids.map((id) => [id, { phase: 'play', beat: 0 }])));

test('khách chỉ mở được tập đầu; tập khác và vụ việc dừng ở màn mời, không bắt đầu', () => {
  const guest = load();
  assert.equal(guest.session.guest, true);
  assert.equal(guest.canOpen('ep1'), true);
  for (const id of [...guest.order.slice(1), ...guest.caseOrder]) assert.equal(guest.canOpen(id), false, id);
  const user = load({}, { user: 'a1' });
  assert.equal(user.session.guest, false);
  for (const id of [...user.order, ...user.caseOrder]) assert.equal(user.canOpen(id), true, id);
  for (const id of ['ep2', 'ep7', 'case-a']) {
    assert.ok(!(id in load({}, { hash: `#${id}` }).runs), `khách vào được ${id}`);
    assert.ok(id in load({}, { hash: `#${id}`, user: 'a1' }).runs, `người dùng không vào được ${id}`);
  }
  assert.ok('ep1' in load({}, { hash: '#ep1' }).runs, 'khách chơi thử được tập đầu');
});

test('khách đã xong tập đầu thì gợi ý tiếp theo là lời mời đăng nhập, không phải cửa đang khoá', () => {
  const guest = load();
  guest.lib.S.done.ep1 = true;
  assert.match(guest.world.suggest('ep1').label, /^🔒/);
  assert.doesNotThrow(() => guest.world.hub());
  const user = load({}, { user: 'a1' });
  user.lib.S.done.ep1 = true;
  assert.doesNotMatch(user.world.suggest('ep1').label, /🔒/);
  const all = load();
  QM.order.forEach((id) => { all.lib.S.done[id] = true; });
  assert.doesNotMatch(all.world.suggest('ep3')?.label ?? '', /⚠/);
  const full = load({}, { user: 'a1' });
  QM.order.forEach((id) => { full.lib.S.done[id] = true; });
  assert.match(full.world.suggest('ep3').label, /⚠/, 'đối chứng: người dùng thì được báo có vụ việc mới');
});

test('màn mời có đường tới đăng nhập và tạo tài khoản, giữ địa chỉ để quay lại', () => {
  const attrs = [];
  const page = load({}, { attrs });
  attrs.length = 0;
  page.access.invite('ep4');
  const hrefs = attrs.filter(([, k]) => k === 'href').map(([, , v]) => v);
  const back = encodeURIComponent('/quan-may#ep4');
  assert.ok(hrefs.includes(`/login?next=${back}`) && hrefs.includes(`/register?next=${back}`), hrefs.join());
  assert.ok(hrefs.includes('#ep1'), 'vẫn có lối về tập chơi thử');
  const source = SOURCES.find(([f]) => f === 'phan-quyen.js')[1];
  assert.ok((source.match(/O\('[^']+', '[^']+'\)/g) || []).length >= 8);
  assert.match(CSS, /\.invite \.btn, \.guest-panel \.btn \{[^}]*min-height: 44px/);
  assert.equal(load({}, { user: 'a1' }).access.panel(), null, 'người dùng không thấy khung dành cho khách');
});

test('khách không ghi và không đọc gì của trang: không tiến độ, khảo sát, ngôn ngữ; không đọc khoá cũ', () => {
  const stored = { 'quanmay.v1': progress('ep1', 'ep2'), 'quanmay.runs.v1': runsOf('ep2'), ...Object.fromEntries(Object.entries(mineOf('a1')).map(([, k]) => [k, progress('ep3')])), theme: 'dark' };
  const before = JSON.stringify(stored);
  const page = load(stored);
  assert.deepEqual(plain(page.lib.S.done), {}, 'khách đọc khoá cũ không chủ');
  assert.deepEqual(Object.keys(page.runs), [], 'khách đọc lượt chơi cũ');
  assert.equal(page.access.ask, null, 'khách không bị hỏi về tiến độ cũ');
  const { S } = page.lib;
  S.done.ep1 = true; S.slips.ep1 = 2; S.profile = { interest: 'game', year: '3', goal: 'data' }; S.lang = 'en';
  page.lib.save(); page.lib.persist(); page.lib.startOver();
  page.fire('window', 'pagehide');
  assert.deepEqual(page.writes, [], 'khách đã ghi ' + page.writes.join());
  assert.equal(JSON.stringify(Object.fromEntries(page.memory)), before);
  assert.equal(page.tab.size, 0);
  assert.equal(load({}).world.due().length, 0);
});

test('không rõ là ai thì coi là khách: thiếu vai-tro.js, báo lỗi, hay tài khoản không có mã', () => {
  for (const PE_VAI_TRO of [undefined, { vaiTro() { throw new Error('hỏng'); }, sub: () => 'a1' }, { vaiTro: () => 'nguoi-dung', sub: () => null }, { vaiTro: () => 'nguoi-dung', sub: () => '' }, { vaiTro: () => 'khach', sub: () => 'a1' }]) {
    const page = load({ 'quanmay.v1:ua1': progress('ep1') }, { window: { PE_VAI_TRO } });
    assert.equal(page.session.guest, true);
    page.lib.save();
    assert.deepEqual(page.writes, []);
  }
  const html = text('public/quan-may/index.html');
  assert.ok(html.indexOf('/static/js/vai-tro.js') > 0 && html.indexOf('/static/js/vai-tro.js') < html.indexOf('/quan-may/iso.js'), 'vai-tro.js phải nạp trước script đầu tiên của trang');
  assert.ok(FILES.indexOf('phan-quyen.js') > FILES.indexOf('journey.js') && FILES.indexOf('phan-quyen.js') < FILES.indexOf('log.js'));
});

test('khách không gửi nhật ký, kể cả khi trình duyệt còn giữ token', async () => {
  const guest = await visit({ user: null });
  guest.QM.log('X-Screen.View', 'ep1/play');
  guest.QM.logKit.flush();
  await settle();
  assert.deepEqual(guest.calls, [], 'khách không được hỏi đồng ý hay gửi gì');
  const user = await visit();
  assert.equal(user.calls.length, 1, 'đối chứng: người dùng thì có hỏi đồng ý');
  user.QM.log('X-Screen.View', 'ep1/play');
  user.QM.logKit.flush();
  await settle();
  const sent = user.sent().length;
  assert.ok(sent > 0, 'đối chứng: người dùng đã đồng ý thì có gửi');
  user.QM.session.guest = true;
  user.QM.log('Submit', 'ep1/play', { passed: true });
  user.QM.logKit.flush();
  await settle();
  assert.equal(user.sent().length, sent);
});

test('hai người trên cùng một máy không thấy tiến độ của nhau', () => {
  const a = load({}, { user: 'a1' });
  Object.assign(a.lib.S.done, { ep1: true, ep2: true });
  a.runs.ep2 = { phase: 'choice', beat: 1 };
  a.lib.save(); a.lib.persist();
  const disk = Object.fromEntries(a.memory);
  assert.deepEqual(Object.keys(disk).filter((k) => k.startsWith('quanmay')).sort(), [mineOf('a1').runs, mineOf('a1').state]);
  const b = load(disk, { user: 'b2' });
  assert.deepEqual(plain(b.lib.S.done), {}, 'b2 thấy tiến độ của a1');
  assert.deepEqual(Object.keys(b.runs), []);
  b.lib.S.done.ep5 = true; b.lib.save();
  const after = Object.fromEntries(b.memory);
  assert.equal(after[mineOf('a1').state], disk[mineOf('a1').state], 'b2 ghi đè ngăn của a1');
  assert.deepEqual(Object.keys(JSON.parse(after[mineOf('b2').state]).done), ['ep5']);
  const again = load(after, { user: 'a1' });
  assert.deepEqual(Object.keys(again.lib.S.done).sort(), ['ep1', 'ep2']);
  assert.equal(again.runs.ep2.phase, 'choice');
});

test('lượt ghi lúc đóng tab vào đúng ngăn, và không rơi sang ngăn của người vừa đăng nhập', () => {
  const page = load({}, { user: 'a1' });
  page.lib.S.done.ep1 = true;
  page.runs.ep2 = { phase: 'play', beat: 0 };
  page.fire('window', 'pagehide');
  assert.deepEqual([...new Set(page.writes)], [mineOf('a1').runs], 'pagehide ghi lượt chơi vào ngăn của a1');
  assert.ok(JSON.parse(page.memory.get(mineOf('a1').runs)).ep2);
  for (const next of ['b2', null]) {
    const open = load({}, { user: 'a1' });
    open.lib.S.done.ep1 = true;
    open.signAs(next);
    open.lib.save(); open.lib.persist();
    open.fire('window', 'pagehide');
    assert.deepEqual(open.writes, [], `ghi sau khi đổi sang ${next}`);
    assert.equal(open.reloads(), 0);
    open.fire('window', 'storage');
    assert.equal(open.reloads(), 1, 'đổi người thì trang tải lại để thành trang của người mới');
  }
  const same = load({}, { user: 'a1' });
  same.fire('window', 'focus');
  assert.equal(same.reloads(), 0, 'cùng một người thì không tải lại');
  const guest = load();
  guest.signAs('a1');
  guest.fire('document', 'visibilitychange');
  assert.equal(guest.reloads(), 0, 'chưa hiện lại thì chưa cần tải');
});

test('tiến độ cũ chưa gắn tài khoản: hỏi một lần; Có thì chép sang ngăn của mình và xoá khoá cũ', () => {
  const stored = { 'quanmay.v1': progress('ep1', 'ep2'), 'quanmay.runs.v1': runsOf('ep2') };
  const page = load(stored, { user: 'a1' });
  assert.ok(page.access.ask, 'phải hiện câu hỏi');
  assert.deepEqual(plain(page.lib.S.done), {}, 'chưa trả lời thì chưa dùng');
  page.access.ask.yes();
  assert.equal(page.memory.get(mineOf('a1').state), stored['quanmay.v1']);
  assert.equal(page.memory.get(mineOf('a1').runs), stored['quanmay.runs.v1']);
  assert.ok(!page.memory.has('quanmay.v1') && !page.memory.has('quanmay.runs.v1'), 'khoá cũ phải được xoá');
  assert.deepEqual(Object.keys(page.lib.S.done).sort(), ['ep1', 'ep2'], 'tiến độ vào ngay trang đang mở');
  assert.ok(page.runs.ep2);
  assert.equal(load(Object.fromEntries(page.memory), { user: 'b2' }).access.ask, null);
});

test('tiến độ cũ: ngăn của mình đã có dữ liệu thì KHÔNG ghi đè, giữ cả hai', () => {
  const stored = { 'quanmay.v1': progress('ep1', 'ep2'), 'quanmay.runs.v1': runsOf('ep2'), [mineOf('a1').state]: progress('ep5') };
  const page = load(stored, { user: 'a1' });
  page.access.ask.yes();
  assert.equal(page.memory.get(mineOf('a1').state), stored[mineOf('a1').state], 'ngăn đã có bị ghi đè');
  assert.equal(page.memory.get('quanmay.v1'), stored['quanmay.v1'], 'khoá cũ phải còn');
  assert.equal(page.memory.get(mineOf('a1').runs), stored['quanmay.runs.v1']);
  assert.ok(!page.memory.has('quanmay.runs.v1'));
  assert.deepEqual(Object.keys(page.lib.S.done), ['ep5']);
  assert.equal(page.tab.get('quanmay.legacy:ua1'), undefined, 'chưa đóng hộp thì chưa nhớ');
});

test('tiến độ cũ: Không thì để nguyên và không hỏi lại trong cùng phiên tab', () => {
  const stored = { 'quanmay.v1': progress('ep1'), 'quanmay.runs.v1': runsOf('ep1') };
  const tab = new Map();
  const first = load(stored, { user: 'a1', tab });
  first.access.ask.no();
  assert.equal(first.access.ask, null);
  assert.equal(tab.get('quanmay.legacy:ua1'), 'no');
  assert.deepEqual(Object.fromEntries(first.memory), stored, 'Không là không đụng gì');
  assert.equal(load(Object.fromEntries(first.memory), { user: 'a1', tab }).access.ask, null, 'tải lại trong tab đó không hỏi lại');
  assert.ok(load(Object.fromEntries(first.memory), { user: 'a1' }).access.ask, 'tab mới thì hỏi lại');
  assert.ok(load(Object.fromEntries(first.memory), { user: 'b2', tab }).access.ask, 'câu trả lời là của riêng tài khoản đó');
});

test('tiến độ cũ chỉ có ngôn ngữ, hoặc rỗng, thì không đáng hỏi', () => {
  for (const old of [{}, { 'quanmay.v1': '{"lang":"en"}' }, { 'quanmay.v1': '{"lang":"vi","done":{},"fx":{},"flags":{},"profile":null}', 'quanmay.runs.v1': '{}' }, { 'quanmay.v1': 'rác' }]) {
    assert.equal(load(old, { user: 'a1' }).access.ask, null, JSON.stringify(old));
  }
});

test('Chơi lại từ đầu chỉ xoá ngăn của người đang chơi', () => {
  const stored = {
    [mineOf('a1').state]: progress('ep1', 'ep2'), [mineOf('a1').runs]: runsOf('ep2'),
    [mineOf('b2').state]: progress('ep3'), [mineOf('b2').runs]: runsOf('ep3'),
    'quanmay.v1': progress('ep9'), 'quanmay.runs.v1': runsOf('ep9'),
  };
  const page = load(stored, { user: 'a1' });
  page.tab.set('quanmay.legacy:ua1', 'no');
  assert.deepEqual(Object.keys(page.lib.S.done).sort(), ['ep1', 'ep2']);
  page.lib.startOver();
  assert.deepEqual(plain(page.lib.S.done), {});
  assert.deepEqual(JSON.parse(page.memory.get(mineOf('a1').state)).done, {}, 'ngăn của mình phải được làm mới');
  assert.deepEqual(JSON.parse(page.memory.get(mineOf('a1').runs)), {});
  for (const k of [mineOf('b2').state, mineOf('b2').runs, 'quanmay.v1', 'quanmay.runs.v1']) assert.equal(page.memory.get(k), stored[k], `đụng vào ${k}`);
  assert.deepEqual([...new Set(page.writes)].sort(), [mineOf('a1').runs, mineOf('a1').state].sort());
});

test('với vai-tro.js thật: token tài khoản thật là người dùng theo mã của nó, token khách và không token là khách', () => {
  const token = (payload) => ['e30', Buffer.from(JSON.stringify(payload)).toString('base64url'), 'x'].join('.');
  const real = load({ pe_access: token({ sub: '7', loai: 'nguoi-dung' }) }, { real: true });
  assert.equal(real.session.guest, false);
  assert.equal(real.session.owner, '7');
  real.lib.save();
  assert.deepEqual(real.writes, ['quanmay.v1:u7']);
  for (const stored of [{ pe_access: token({ sub: '9', loai: 'khach' }) }, { pe_access: token({ sub: '9', email: 'guest_x@guest.local' }) }, { pe_access: 'rác' }, {}]) {
    const guest = load(stored, { real: true });
    assert.equal(guest.session.guest, true, JSON.stringify(stored));
    guest.lib.save();
    assert.deepEqual(guest.writes, []);
  }
  real.memory.delete('pe_access');
  assert.equal(real.session.changed(), true);
});

test('một tệp của trang tải hỏng thì hiện lời báo và nút tải lại, trừ log.js', () => {
  const guard = HTML.match(/<script>\s*(\(function[\s\S]*?)<\/script>/);
  assert.ok(guard && guard.index < HTML.indexOf('/quan-may/quan-may.css'), 'phải đứng trước mọi tệp của trang');
  const fail = (url) => {
    let onError, reloaded = 0, click;
    const app = { hidden: false };
    const shown = [];
    const box = { style: {}, setAttribute() {}, querySelector: () => ({ addEventListener: (_, fn) => (click = fn) }) };
    vm.runInNewContext(guard[1], {
      addEventListener: (_, fn, capture) => { assert.equal(capture, true, 'lỗi tải tệp không nổi bọt'); onError = fn; },
      document: { createElement: () => box, getElementById: () => app, body: { firstChild: null, insertBefore: (el) => shown.push(el) } },
      location: { reload: () => reloaded++ },
    });
    onError({ target: { src: url } });
    onError({ target: { src: url } });
    click?.();
    return { hidden: app.hidden, shown: shown.length, reloaded };
  };
  for (const f of [...FILES.filter((name) => name !== 'log.js'), 'quan-may.css'])
    assert.deepEqual(fail(`https://x.vn/quan-may/${f}`), { hidden: true, shown: 1, reloaded: 1 }, f);
  for (const url of ['https://x.vn/quan-may/log.js', 'https://fonts.googleapis.com/css2', undefined])
    assert.deepEqual(fail(url), { hidden: false, shown: 0, reloaded: 0 }, String(url));
});
