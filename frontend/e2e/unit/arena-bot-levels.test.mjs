// Đấu trường · mức của máy (Dễ / Vừa / Khó).
//
// Thầy cố vấn lo chế độ đấu với máy "tốn tài nguyên" (nghĩ tới mô hình AI chạy trên máy). Câu trả lời là:
// máy chỉ là KỊCH BẢN MÔ PHỎNG chạy trên trình duyệt, không có mô hình nào cả, và người chơi chọn được mức.
// Tệp này giữ ba điều:
//  1. mức đổi đúng chiều (Dễ giải ít và chậm hơn Vừa, Khó giải nhiều và sớm hơn) — nếu ai làm mọi mức giống
//     nhau thì ca đỏ;
//  2. mức Vừa GIỮ NGUYÊN công thức cũ, vì arena-grader.test.mjs dựa vào nhịp nộp của nó ("bot sớm nhất nộp
//     ở giây 12");
//  3. dù mức nào, lịch của máy vẫn tuân luật nộp bài (cách nhau ≥ 10 giây, không nộp sau giờ), và một mức lạ
//     (dữ liệu cũ, sửa tay) rơi về Vừa chứ không làm hỏng sảnh.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIR = process.env.ARENA_DIR ? resolve(process.env.ARENA_DIR) : resolve(HERE, '../../public/goc-hoc/may-tinh/arena');
globalThis.location = { origin: 'http://localhost:3000', hostname: 'localhost' }; // grader.js đọc khi nạp

const realNow = Date.now;
let skew = 0;
Date.now = () => realNow() + skew;
after(() => { Date.now = realNow; });

const L = await import(pathToFileURL(join(DIR, 'bot-levels.js')).href);
const O = await import(pathToFileURL(join(DIR, 'offline.js')).href);
const PROBLEMS = (await import(pathToFileURL(join(DIR, 'offline-problems.js')).href)).default;

/** Bộ số ngẫu nhiên gieo sẵn để so mức với mức công bằng. */
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const total = (p) => p.publicTests.length + p.hiddenTests.length;
const RUNS = 600;
const MY = 1000;

/** Chạy RUNS lịch cho một mức, bot ở đúng tầm Elo mà start() sẽ chọn cho mức đó. */
function simulate(levelId, problem = PROBLEMS[0]) {
  const lv = L.LEVELS[levelId], rand = rng(20261202);
  const bot = { rating: MY + lv.ratingShift };
  let solved = 0; const finish = [];
  const plans = [];
  for (let i = 0; i < RUNS; i++) {
    const plan = O.planBot(problem, bot, lv, rand, MY);
    plans.push(plan);
    const last = plan[plan.length - 1];
    if (last.passed === total(problem)) { solved++; finish.push(last.at / (problem.durationSec * 1000)); }
  }
  finish.sort((a, b) => a - b);
  return { solveRate: solved / RUNS, medianFinish: finish[Math.floor(finish.length / 2)], plans };
}

test('có đúng ba mức Dễ / Vừa / Khó, mỗi mức có nhãn và ghi chú', () => {
  assert.deepEqual(Object.keys(L.LEVELS), ['easy', 'normal', 'hard']);
  assert.deepEqual(Object.values(L.LEVELS).map((l) => l.label), ['Dễ', 'Vừa', 'Khó']);
  for (const l of Object.values(L.LEVELS)) assert.ok(l.note.length > 10, `mức ${l.id} thiếu ghi chú`);
});

test('đấu code: Khó giải nhiều hơn Vừa, Vừa nhiều hơn Dễ; và giải sớm hơn', () => {
  const e = simulate('easy'), n = simulate('normal'), h = simulate('hard');
  assert.ok(e.solveRate < n.solveRate && n.solveRate < h.solveRate, `tỉ lệ giải ${e.solveRate} / ${n.solveRate} / ${h.solveRate}`);
  assert.ok(e.solveRate > 0.1 && e.solveRate < 0.3, `Dễ giải ~20%, đo được ${e.solveRate}`);
  assert.ok(h.solveRate > 0.8 && h.solveRate < 0.97, `Khó giải ~90%, đo được ${h.solveRate}`);
  assert.ok(h.medianFinish < n.medianFinish && n.medianFinish < e.medianFinish, `giờ xong ${h.medianFinish} / ${n.medianFinish} / ${e.medianFinish}`);
});

test('mọi mức, mọi đề: lịch của máy tuân luật nộp (cách nhau ≥ 10 s, trước giờ cuối, 1–4 lần)', () => {
  for (const id of Object.keys(L.LEVELS)) {
    for (const p of PROBLEMS) {
      const D = p.durationSec * 1000;
      for (const plan of simulate(id, p).plans) {
        assert.ok(plan.length >= 1 && plan.length <= 4, `${id}/${p.id}: ${plan.length} lần nộp`);
        plan.forEach((s, i) => {
          assert.ok(s.at <= D - 1500, `${id}/${p.id}: nộp sau giờ (${s.at} > ${D - 1500})`);
          if (i > 0) assert.ok(s.at - plan[i - 1].at >= O.SUBMIT_GAP_MS, `${id}/${p.id}: hai lần nộp cách ${s.at - plan[i - 1].at} ms`);
          assert.ok(s.passed >= 0 && s.passed <= total(p));
        });
      }
    }
  }
});

test('mức Vừa giữ nguyên công thức cũ (đổi là arena-grader.test.mjs và tỉ lệ thắng của người chơi đổi theo)', () => {
  const n = L.LEVELS.normal;
  assert.equal(n.ratingShift, 0);
  assert.equal(n.solveP(0.5), 0.3 + 0.55 * 0.5);
  assert.deepEqual(n.endSolve(0.5), [0.22, 0.55 + 0.45 * 0.5]);
  assert.deepEqual(n.endFail, [0.55, 0.95]);
  assert.deepEqual(n.quiz, { right: 0.65, delayMin: 3000, delayMax: 11000 });
  // và là mức mặc định khi chưa ai chọn gì
  assert.equal(L.getLevel().id, 'normal');
});

test('Đoán output: Khó đúng nhiều và nhanh hơn, Dễ ngược lại; mọi mức trả lời kịp trong 15 giây một câu', () => {
  const q = (id) => L.LEVELS[id].quiz;
  assert.ok(q('easy').right < q('normal').right && q('normal').right < q('hard').right);
  assert.ok(q('hard').delayMax < q('normal').delayMax && q('normal').delayMax < q('easy').delayMax);
  for (const id of Object.keys(L.LEVELS)) {
    assert.ok(q(id).delayMin < q(id).delayMax && q(id).delayMax < 15_000, `mức ${id}: bot trả lời sau giờ câu hỏi`);
  }
});

test('mức lạ hoặc kho lưu hỏng thì về Vừa; lưu rồi đọc lại đúng; kho ném lỗi vẫn không vỡ', () => {
  assert.equal(L.levelOf('god').id, 'normal');
  assert.equal(L.levelOf(undefined).id, 'normal');
  assert.equal(L.levelOf('__proto__').id, 'normal');
  assert.equal(L.levelOf('constructor').id, 'normal');
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    L.setLevel('hard'); assert.equal(L.getLevel().id, 'hard'); assert.equal(store.get(L.LS_KEY), 'hard');
    store.set(L.LS_KEY, '<img src=x>'); assert.equal(L.getLevel().id, 'normal');
    L.setLevel('nonsense'); assert.equal(store.get(L.LS_KEY), 'normal', 'mức lạ không được ghi nguyên văn vào kho');
    globalThis.localStorage = { getItem() { throw new Error('chặn'); }, setItem() { throw new Error('chặn'); } };
    assert.equal(L.getLevel().id, 'normal'); assert.doesNotThrow(() => L.setLevel('easy'));
  } finally { delete globalThis.localStorage; }
});

test('hàng chọn mức: đủ ba nút, nút của mức đang chọn bật, nút nào cũng có nhãn tiếng Việt', () => {
  globalThis.localStorage = { getItem: () => 'easy', setItem() {} };
  try {
    const html = L.levelPickerHTML();
    assert.equal((html.match(/data-level="/g) || []).length, 3);
    assert.match(html, /data-level="easy"[^>]*aria-pressed="true"/);
    assert.match(html, /data-level="normal"[^>]*aria-pressed="false"/);
    assert.match(html, /data-level="hard"[^>]*aria-pressed="false"/);
    assert.match(html, /role="group" aria-label="Mức của máy"/);
  } finally { delete globalThis.localStorage; }
});

test('start() chọn bot theo mức: Dễ gặp bot yếu hơn Khó (cùng một người chơi 1000 Elo)', async () => {
  const opp = async (level) => {
    O.start('practice-add', { rating: MY, name: 'Bạn', level });
    skew += 4000; // qua màn chờ ghép 1,5–3,5 s
    const o = O.poll().match.opponent;
    await O.forfeit(); O.dismiss();
    return o;
  };
  const easy = await opp('easy'), hard = await opp('hard');
  assert.ok(easy.rating <= 960, `bot mức Dễ ${easy.rating} phải yếu hơn người chơi`);
  assert.ok(hard.rating >= 1110, `bot mức Khó ${hard.rating} phải mạnh hơn người chơi`);
});

test('tệp mức có trên đĩa và không kéo thư viện nào (chạy được trên máy yếu, không AI)', async () => {
  const src = (await import('node:fs')).readFileSync(join(DIR, 'bot-levels.js'), 'utf8');
  assert.ok(existsSync(join(DIR, 'bot-levels.js')));
  assert.doesNotMatch(src, /^\s*import\s/m, 'bot-levels.js không được import gì');
  assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|WebSocket|navigator\.sendBeacon/, 'mức của máy không được gọi mạng');
});
