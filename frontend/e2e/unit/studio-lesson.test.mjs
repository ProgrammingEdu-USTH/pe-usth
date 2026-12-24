import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  EMPTY_SCORE,
  READ_BLOCK_TYPES,
  SELF_EXPLAIN_MIN,
  buildPlainScreens,
  buildScreens,
  correctIndex,
  gameAnswered,
  gameOf,
  gameVerdict,
  initialLessonDraft,
  isGraded,
  letterKey,
  parsonsCode,
  quizPercent,
  sameTraceValue,
  scoreCheck,
  screenVerdict,
} from '../../src/lib/studio-lesson.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const bundleDir = (bundle) => join(ROOT, 'scripts', 'pe-v3', bundle, 'lessons');

function lesson(bundle, file) {
  return JSON.parse(readFileSync(join(bundleDir(bundle), file), 'utf8')).content_json;
}

function allLessons(bundle) {
  return readdirSync(bundleDir(bundle))
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f, lesson(bundle, f)]);
}

const V1 = allLessons('out');
const V2 = allLessons('out-advanced');

const v4Dir = join(ROOT, 'scripts', 'pe-v4', 'out-advanced', 'lessons');
const V4 = readdirSync(v4Dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => [f, JSON.parse(readFileSync(join(v4Dir, f), 'utf8')).content_json]);

const b01 = lesson('out', '001-B01.json');
const b01play = lesson('out-advanced', '001-B01.json');
const b04play = lesson('out-advanced', '004-B04.json');
const n01play = lesson('out-advanced', '033-N01.json');
const b20boss = lesson('out-advanced', '020-B20.json');

const draftOf = (l, over = {}) => ({ ...initialLessonDraft(l), ...over });

function answerIndex(q) {
  const i = q.options.findIndex((o) => typeof o === 'object' && o.correct === true);
  assert.ok(i >= 0, 'câu MCQ trong dữ liệu không có lựa chọn nào mang correct: true');
  return i;
}
const screenByKey = (screens, key) => {
  const s = screens.find((x) => x.key === key);
  assert.ok(s, `không có màn ${key}`);
  return s;
};

function sentence(nWords, totalChars) {
  const letters = totalChars - (nWords - 1);
  assert.ok(letters >= nWords, 'không dựng được câu với tham số đó');
  const base = Math.floor(letters / nWords);
  const extra = letters % nWords;
  const s = Array.from({ length: nWords }, (_, i) => 'x'.repeat(base + (i < extra ? 1 : 0))).join(' ');
  assert.equal(s.length, totalChars);
  assert.equal(s.trim().split(/\s+/).filter(Boolean).length, nWords);
  return s;
}

test('fixture: 40 bài v1 và 40 bài v2, đúng schema', () => {
  assert.equal(V1.length, 40);
  assert.equal(V2.length, 40);
  for (const [f, l] of V1) {
    assert.equal(l.schema, 'studio-lesson/v1', f);
    assert.equal(l.play, undefined, `${f}: bài v1 không được có khối play`);
  }
  for (const [f, l] of V2) {
    assert.equal(l.schema, 'studio-lesson/v2', f);
    assert.ok(l.play?.games?.length, `${f}: bài v2 phải có ít nhất 1 mini-game`);
  }
});

test('fixture: mỗi lựa chọn MCQ là OBJECT mang cờ correct, không phải chuỗi', () => {
  let total = 0;
  for (const [f, l] of [...V1, ...V2]) {
    for (const [i, q] of (l.step_2?.mcq ?? []).entries()) {
      total++;
      assert.ok(q.options.length >= 2, `${f} mcq#${i}: cần >= 2 lựa chọn`);
      for (const o of q.options) {
        assert.equal(typeof o, 'object', `${f} mcq#${i}: lựa chọn phải là object`);
        assert.equal(typeof o.text, 'string');
      }
      assert.equal(
        q.options.filter((o) => o.correct === true).length,
        1,
        `${f} mcq#${i}: phải có đúng 1 đáp án đúng`,
      );
      assert.equal(correctIndex(q), answerIndex(q), `${f} mcq#${i}: correct lệch cờ option`);
    }
  }
  assert.ok(total >= 40, `đếm được ${total} câu MCQ — ít bất thường`);
});

test('fixture: đáp án đúng KHÔNG luôn đứng đầu (hồi quy xáo lựa chọn)', () => {
  const all = [...V1, ...V2].flatMap(([, l]) => (l.step_2?.mcq ?? []).map(answerIndex));
  assert.ok(all.length > 0);
  assert.ok(new Set(all).size > 1, `mọi đáp án đúng đều ở vị trí ${all[0]}`);
  assert.ok(all.some((i) => i > 0));
});

test('fixture: không bài nào khai rubric cho ô tự giải thích', () => {
  for (const [f, l] of [...V1, ...V2])
    assert.equal(l.step_2?.selfExplain?.rubric, undefined, `${f} đã khai rubric`);
});

test('buildScreens: bài v1 trải đủ luồng S1→S4 rồi tới tổng kết', () => {
  const keys = buildScreens(b01).map((s) => s.key);
  assert.deepEqual(keys, [
    's1-brief',
    's1-explain',
    's1-misconception',
    's1-predict',
    's2-mcq-0',
    's2-mcq-1',
    's2-self',
    's3-scaffold',
    's3-trace',
    's3-counter',
    's4-sandbox',
    'recap',
  ]);
  assert.equal(
    buildScreens(b01).filter((s) => s.kind === 'game').length,
    0,
  );
});

test('buildScreens: bài v2 đi luồng mini-game, bỏ MCQ/scaffold/ngộ nhận', () => {
  const screens = buildScreens(b01play);
  assert.deepEqual(screens.map((s) => s.key), [
    's1-brief',
    's1-explain',
    's1-predict',
    'g-match-0',
    'g-parsons-1',
    'g-spotError-2',
    's4-sandbox',
    'recap',
  ]);
  assert.ok(b01play.step_2.mcq.length > 0);
  assert.equal(screens.filter((s) => s.kind === 'mcq').length, 0);

  for (const s of screens.filter((x) => x.kind === 'game')) {
    const g = gameOf(b01play, s);
    assert.ok(g, `${s.key}: gameOf không tìm được game`);
    assert.equal(g.id, s.gameId);
    assert.equal(g.type, s.gameType);
  }
});

test('buildScreens: cửa tự kiểm tra (boss) bỏ giải thích và dự đoán', () => {
  assert.equal(b20boss.play.boss, true);
  const keys = buildScreens(b20boss).map((s) => s.key);
  assert.deepEqual(keys, ['s1-brief', 'g-trueFalse-0', 'g-spotError-1', 's4-sandbox', 'recap']);
  assert.ok(b20boss.step_1.explain.length > 0);
  assert.ok(b20boss.step_1.predict.options.length >= 2);
});

test('buildScreens: màn lý thuyết đứng TRƯỚC đề bài, rồi mới tới explain', () => {
  const p01 = JSON.parse(
    readFileSync(join(ROOT, 'scripts', 'pe-v4', 'out-advanced', 'lessons', '001-P01.json'), 'utf8'),
  ).content_json;
  assert.ok(p01.step_1.theory.length >= 3, 'P01 phải có 3–5 khối lý thuyết');
  assert.ok(p01.step_1.figure.src.endsWith('.svg'));
  const keys = buildScreens(p01).map((s) => s.key);
  assert.equal(keys[0], 's1-theory', 'lý thuyết phải là màn ĐẦU TIÊN của bài');
  assert.equal(keys[1], 's1-brief');
  assert.ok(keys.indexOf('s1-theory') < keys.indexOf('s1-explain'));
  assert.ok(p01.step_1.brief.task);

  assert.ok(
    V4.filter(([, l]) => l.step_1?.theory?.length).length >= 20,
    'bộ pe-v4 phải có ít nhất 20 bài khai lý thuyết',
  );
  for (const [f, l] of V4)
    if (l.step_1?.theory?.length) {
      const k = buildScreens(l).map((s) => s.key);
      assert.equal(k[0], 's1-theory', `${f}: bài có lý thuyết mà không mở bằng lý thuyết`);
      assert.ok(k.indexOf('s1-theory') < k.indexOf('s1-brief'), `${f}: lý thuyết đứng sau đề bài`);
    }

  const m01 = JSON.parse(
    readFileSync(join(ROOT, 'scripts', 'pe-v4', 'out-advanced', 'lessons', '041-M01.json'), 'utf8'),
  ).content_json;
  assert.equal(m01.step_1.theory, undefined);
  assert.ok(!buildScreens(m01).some((s) => s.kind === 'theory'));
  assert.equal(buildScreens(m01).map((s) => s.key)[0], 's1-brief');
});

test('buildScreens: game debug thuộc S4 (sandbox), các game khác thuộc S3', () => {
  const screens = buildScreens(n01play);
  assert.equal(screenByKey(screens, 'g-debug-3').origin, 4);
  assert.equal(screenByKey(screens, 'g-match-0').origin, 3);
  assert.equal(screenByKey(screens, 'g-selfExplain-4').origin, 3);
});

test('buildScreens: mọi bài đều có khoá màn duy nhất và kết bằng recap', () => {
  for (const [f, l] of [...V1, ...V2]) {
    const screens = buildScreens(l);
    assert.ok(screens.length > 1, `${f}: không dựng được màn nào`);
    assert.equal(screens.at(-1).kind, 'recap', `${f}: màn cuối phải là recap`);
    assert.equal(new Set(screens.map((s) => s.key)).size, screens.length, `${f}: khoá màn trùng`);
    assert.ok(screens.filter((s) => isGraded(s.kind)).length > 0, `${f}: không có màn nào được chấm`);
  }
});

test('initialLessonDraft: nạp sẵn starterCode và điểm rỗng', () => {
  const d = initialLessonDraft(b01);
  assert.equal(d.code, b01.step_4.starterCode);
  assert.notEqual(d.code, '');
  assert.deepEqual(d.score, EMPTY_SCORE);
  assert.equal(d.submitted, false);
  assert.equal(d.assisted, false);
  assert.equal(initialLessonDraft({}).code, '');
});

test('screenVerdict/mcq: đáp án đúng của MỌI câu trong 40 bài v1 đều chấm đúng', () => {
  for (const [f, l] of V1) {
    const screens = buildScreens(l);
    for (const scr of screens.filter((s) => s.kind === 'mcq')) {
      const q = l.step_2.mcq[scr.index];
      const d = draftOf(l, { mcq: { [scr.index]: letterKey(answerIndex(q)) } });
      const v = screenVerdict(l, scr, d);
      assert.equal(v.correct, true, `${f} ${scr.key}: đáp án đúng bị chấm sai`);
    }
  }
});

test('screenVerdict/mcq: MỌI lựa chọn sai đều bị chấm sai', () => {
  for (const [f, l] of V1) {
    for (const scr of buildScreens(l).filter((s) => s.kind === 'mcq')) {
      const q = l.step_2.mcq[scr.index];
      const answer = answerIndex(q);
      for (let i = 0; i < q.options.length; i++) {
        if (i === answer) continue;
        const d = draftOf(l, { mcq: { [scr.index]: letterKey(i) } });
        assert.equal(
          screenVerdict(l, scr, d).correct,
          false,
          `${f} ${scr.key}: lựa chọn ${letterKey(i)} (sai) lại được chấm đúng`,
        );
      }
    }
  }
});

test('screenVerdict/mcq: lựa chọn ngoài phạm vi trả `correct: false`, KHÔNG ném', () => {
  const scr = screenByKey(buildScreens(b01), 's2-mcq-0');
  const n = b01.step_2.mcq[0].options.length;
  for (const nhap of [
    draftOf(b01),
    draftOf(b01, { mcq: { 0: '' } }),
    draftOf(b01, { mcq: { 0: letterKey(n) } }),
    draftOf(b01, { mcq: { 0: 'z' } }),
  ]) {
    const v = screenVerdict(b01, scr, nhap);
    assert.equal(v.correct, false);
    assert.equal(typeof v.explain, 'string');
  }

  const pScr = screenByKey(buildScreens(b01), 's1-predict');
  assert.equal(screenVerdict(b01, pScr, draftOf(b01)).correct, false);
  assert.equal(screenVerdict(b01, pScr, draftOf(b01, { predict: 'z' })).correct, false);
});

test('screenVerdict/mcq: giải thích lấy theo lựa chọn ĐÃ bấm, không phải đáp án đúng', () => {
  const scr = screenByKey(buildScreens(b01), 's2-mcq-0');
  const q = b01.step_2.mcq[0];
  const wrong = q.options.findIndex((o) => !o.correct && o.detail);
  assert.ok(wrong >= 0, 'bài B01 phải có lựa chọn sai kèm detail');
  const v = screenVerdict(b01, scr, draftOf(b01, { mcq: { 0: letterKey(wrong) } }));
  assert.equal(v.correct, false);
  assert.equal(v.explain, q.options[wrong].detail);
});

test('screenVerdict/predict: chấm theo cờ correct của lựa chọn thật', () => {
  for (const [f, l] of V1) {
    const options = l.step_1.predict.options;
    const right = options.findIndex((o) => o.correct);
    assert.ok(right >= 0, `${f}: câu dự đoán không có đáp án đúng`);
    const scr = screenByKey(buildScreens(l), 's1-predict');
    assert.equal(screenVerdict(l, scr, draftOf(l, { predict: letterKey(right) })).correct, true, f);
    for (let i = 0; i < options.length; i++)
      if (i !== right)
        assert.equal(
          screenVerdict(l, scr, draftOf(l, { predict: letterKey(i) })).correct,
          false,
          `${f}: lựa chọn ${letterKey(i)} sai mà chấm đúng`,
        );
  }
});

test('screenVerdict/counter + scaffold: dùng đáp án thật của bài B01', () => {
  const screens = buildScreens(b01);
  const counter = b01.step_3.counter;
  const right = counter.options.indexOf(counter.correct);
  assert.ok(right >= 0);
  const scrC = screenByKey(screens, 's3-counter');
  assert.equal(screenVerdict(b01, scrC, draftOf(b01, { counter: letterKey(right) })).correct, true);
  assert.equal(
    screenVerdict(b01, scrC, draftOf(b01, { counter: letterKey((right + 1) % counter.options.length) }))
      .correct,
    false,
  );

  const slots = b01.step_3.scaffold.slots;
  const scrS = screenByKey(screens, 's3-scaffold');
  const filled = Object.fromEntries(slots.map((s) => [s.n, s.answer]));
  assert.equal(screenVerdict(b01, scrS, draftOf(b01, { slots: filled })).correct, true);
  const partial = { ...filled };
  delete partial[slots[0].n];
  const v = screenVerdict(b01, scrS, draftOf(b01, { slots: partial }));
  assert.equal(v.correct, false);
  assert.match(v.explain, new RegExp(`Slot ${slots[0].n}`));
});

test('screenVerdict/selfExplain: hai điều kiện chars VÀ words, kiểm ngay sát mép', () => {
  const scr = screenByKey(buildScreens(b01), 's2-self');
  const { chars, words } = SELF_EXPLAIN_MIN;
  const verdict = (text) => screenVerdict(b01, scr, draftOf(b01, { explanation: text })).correct;

  assert.equal(verdict(sentence(words, chars - 1)), false);
  assert.equal(verdict(sentence(words, chars)), true);
  assert.equal(verdict(sentence(words - 1, chars + 40)), false);
  assert.equal(verdict(sentence(words + 5, chars + 40)), true);
});

test('screenVerdict/selfExplain: gõ cho có thì bị chặn, và khoảng trắng không tính là từ', () => {
  const scr = screenByKey(buildScreens(b01), 's2-self');
  const verdict = (text) => screenVerdict(b01, scr, draftOf(b01, { explanation: text })).correct;
  assert.equal(verdict(''), false);
  assert.equal(verdict('   \n\t  '), false);
  assert.equal(verdict('ok'), false);
  assert.equal(verdict('x'.repeat(SELF_EXPLAIN_MIN.chars + 50)), false);
  const padded = Array.from({ length: SELF_EXPLAIN_MIN.words }, () => 'xxxxx').join('     ');
  assert.ok(padded.length > SELF_EXPLAIN_MIN.chars);
  assert.equal(verdict(padded), true);
  const faked = Array.from({ length: SELF_EXPLAIN_MIN.words - 1 }, () => 'xxxxx').join('          ');
  assert.ok(faked.length > SELF_EXPLAIN_MIN.chars);
  assert.equal(verdict(faked), false);
});

test('screenVerdict/selfExplain: đạt rồi mới được đối chiếu lời giải thích mẫu', () => {
  const scr = screenByKey(buildScreens(b01), 's2-self');
  const sample = b01.step_2.selfExplain.sample;
  assert.ok(sample && sample.length > 50, 'B01 phải có lời giải thích mẫu');
  const tooShort = screenVerdict(b01, scr, draftOf(b01, { explanation: 'ngắn quá' }));
  assert.equal(tooShort.correct, false);
  assert.ok(!tooShort.explain.includes(sample), 'lời giải mẫu bị lộ khi chưa đạt ngưỡng');
  const ok = screenVerdict(
    b01,
    scr,
    draftOf(b01, { explanation: sentence(SELF_EXPLAIN_MIN.words, SELF_EXPLAIN_MIN.chars) }),
  );
  assert.equal(ok.correct, true);
  assert.ok(ok.explain.includes(sample));
});

test('gameVerdict/selfExplain: bài v2 dùng play.selfExplainMinWords, không có mốc ký tự', () => {
  const min = n01play.play.selfExplainMinWords;
  assert.equal(min, 8, 'build_advanced.py đang sinh mốc 8 từ');
  const game = n01play.play.games.find((g) => g.type === 'selfExplain');
  const verdict = (text) => gameVerdict(n01play, game, draftOf(n01play, { explanation: text }));
  assert.equal(verdict(sentence(min - 1, 300)).correct, false);
  assert.equal(verdict(sentence(min, 300)).correct, true);
  assert.equal(verdict(sentence(min, min * 2 - 1)).correct, true);
  assert.match(verdict('ngắn').explain, /ít nhất 8 từ/);
  assert.equal(gameAnswered(n01play, game, draftOf(n01play)), false);
  assert.equal(gameAnswered(n01play, game, draftOf(n01play, { explanation: 'a' })), true);
});

test('gameVerdict/traceTable: điền đúng mọi ô mới đạt, sai thì đếm đúng số ô', () => {
  const game = b04play.play.games.find((g) => g.type === 'traceTable');
  assert.ok(Object.keys(game.answers).length >= 2);
  const right = { ...game.answers };
  const d = draftOf(b04play, { games: { [game.id]: { cells: right } } });
  assert.equal(gameAnswered(b04play, game, d), true);
  assert.equal(gameVerdict(b04play, game, d).correct, true);

  const keys = Object.keys(game.answers);
  const broken = { ...right, [keys[0]]: 'sai-hoan-toan' };
  const bad = gameVerdict(b04play, game, draftOf(b04play, { games: { [game.id]: { cells: broken } } }));
  assert.equal(bad.correct, false);
  assert.match(bad.explain, /Còn 1 ô/);
  assert.equal(gameAnswered(b04play, game, draftOf(b04play, { games: { [game.id]: { cells: {} } } })), false);
});

test('sameTraceValue: bỏ nháy, gộp khoảng trắng, không phân biệt hoa thường', () => {
  assert.equal(sameTraceValue("'noon'", "'noon'"), true);
  assert.equal(sameTraceValue('noon', "'noon'"), true);
  assert.equal(sameTraceValue('  NOON  ', "'noon'"), true);
  assert.equal(sameTraceValue('true', 'True'), true);
  assert.equal(sameTraceValue('False', 'True'), false);
  assert.equal(sameTraceValue('', "'noon'"), false);
  assert.equal(sameTraceValue("'no on'", "'no  on'"), true);
});

test('gameVerdict/trueFalse: đúng hết mới đạt, nêu rõ phát biểu nào sai', () => {
  const game = b20boss.play.games.find((g) => g.type === 'trueFalse');
  const allRight = Object.fromEntries(game.items.map((it, i) => [i, it.answer ? 'true' : 'false']));
  const d = draftOf(b20boss, { games: { [game.id]: { tf: allRight } } });
  assert.equal(gameAnswered(b20boss, game, d), true);
  assert.equal(gameVerdict(b20boss, game, d).correct, true);

  for (let i = 0; i < game.items.length; i++) {
    const flipped = { ...allRight, [i]: allRight[i] === 'true' ? 'false' : 'true' };
    const v = gameVerdict(b20boss, game, draftOf(b20boss, { games: { [game.id]: { tf: flipped } } }));
    assert.equal(v.correct, false, `lật câu ${i} mà vẫn chấm đúng`);
    assert.ok(v.explain.includes(game.items[i].statement));
  }
  const partial = { ...allRight };
  delete partial[0];
  assert.equal(gameAnswered(b20boss, game, draftOf(b20boss, { games: { [game.id]: { tf: partial } } })), false);
});

test('gameVerdict/spotError: chỉ dòng trong khối lỗi được tính đúng', () => {
  const game = n01play.play.games.find((g) => g.type === 'spotError');
  const hits = game.lines?.length ? game.lines : [game.line];
  for (const line of hits)
    assert.equal(gameVerdict(n01play, game, draftOf(n01play, { games: { [game.id]: { line } } })).correct, true);

  const totalLines = game.code.split('\n').length;
  for (let line = game.firstLine; line < game.firstLine + totalLines; line++) {
    if (hits.includes(line)) continue;
    assert.equal(
      gameVerdict(n01play, game, draftOf(n01play, { games: { [game.id]: { line } } })).correct,
      false,
      `dòng ${line} đúng mà bị chấm là lỗi`,
    );
  }
  assert.equal(gameAnswered(n01play, game, draftOf(n01play)), false);
});

test('gameVerdict/fill: khớp slots thật mới đạt; chọn thẻ bẫy thì hiện lý do', () => {
  const game = n01play.play.games.find((g) => g.type === 'fill');
  const slots = n01play.step_3.scaffold.slots;
  const filled = Object.fromEntries(slots.map((s) => [s.n, s.answer]));
  const d = draftOf(n01play, { slots: filled });
  assert.equal(gameAnswered(n01play, game, d), true);
  assert.equal(gameVerdict(n01play, game, d).correct, true);

  const trap = n01play.step_3.scaffold.bank.find((b) => b.trap);
  assert.ok(trap, 'N01 phải có thẻ bẫy trong bank');
  const v = gameVerdict(n01play, game, draftOf(n01play, { slots: { ...filled, [trap.slot]: trap.label } }));
  assert.equal(v.correct, false);
  assert.ok(v.explain.includes(trap.trap), `giải thích không nêu bẫy: ${v.explain}`);
});

test('gameVerdict/match: nối sai bị chặn tại chỗ nên đủ cặp là đạt, nhưng đếm số lần nhầm', () => {
  const game = b01play.play.games.find((g) => g.type === 'match');
  const half = { 0: 0 };
  assert.equal(gameAnswered(b01play, game, draftOf(b01play, { games: { [game.id]: { matched: half } } })), false);
  const full = Object.fromEntries(game.pairs.map((_, i) => [i, i]));
  const d = draftOf(b01play, { games: { [game.id]: { matched: full, misses: 2 } } });
  assert.equal(gameAnswered(b01play, game, d), true);
  const v = gameVerdict(b01play, game, d);
  assert.equal(v.correct, true);
  assert.match(v.explain, /2 lần nhầm/);
});

test('parsonsCode: ghép đúng thứ tự dòng, không lẫn dòng nhiễu', () => {
  const game = b01play.play.games.find((g) => g.type === 'parsons');
  const inOrder = game.lines.map((l) => l.id);
  const expected = [game.head, game.lines.map((l) => l.text).join('\n'), game.tail]
    .filter((p) => p !== '')
    .join('\n') + '\n';
  assert.equal(parsonsCode(game, inOrder), expected);
  for (const l of game.lines) assert.ok(parsonsCode(game, inOrder).includes(l.text));
  for (const d of game.distractors) assert.ok(!parsonsCode(game, inOrder).includes(d.text));
  assert.equal(typeof parsonsCode(game, ['khong-ton-tai']), 'string');
  assert.equal(gameVerdict(b01play, game, draftOf(b01play)), null);
});

test('scoreCheck: đúng lần đầu +10, chuỗi từ 3 thì +20, sửa rồi đúng +5', () => {
  let s = EMPTY_SCORE;
  const hit = (key) => {
    const r = scoreCheck(s, key, true);
    s = r.score;
    return r.gained;
  };
  assert.equal(hit('a'), 10);
  assert.equal(hit('b'), 10);
  assert.equal(hit('c'), 20);
  assert.equal(s.points, 40);
  assert.equal(s.combo, 3);
  assert.equal(s.bestCombo, 3);

  const missed = scoreCheck(s, 'd', false);
  assert.equal(missed.gained, 0);
  assert.equal(missed.score.combo, 0);
  assert.equal(missed.score.firstTry.d, false);
  assert.equal(missed.score.attempts.d, 1);

  const fixed = scoreCheck(missed.score, 'd', true);
  assert.equal(fixed.gained, 5);
  assert.equal(fixed.score.firstTry.d, false);
  assert.equal(fixed.score.points, 45);
  assert.equal(fixed.score.bestCombo, 3, 'chuỗi tốt nhất không được tụt');

  const again = scoreCheck(fixed.score, 'a', true);
  assert.equal(again.gained, 0);
  assert.equal(again.score.points, 45);
  assert.equal(again.score.attempts.a, 2);
});

test('quizPercent: tỉ lệ màn đúng ngay lần đầu trên tổng màn ĐƯỢC CHẤM', () => {
  const screens = buildScreens(b01);
  const graded = screens.filter((s) => isGraded(s.kind)).map((s) => s.key);
  assert.deepEqual(graded, ['s1-predict', 's2-mcq-0', 's2-mcq-1', 's2-self', 's3-scaffold', 's3-counter']);

  const pct = (firstTry, over = {}) =>
    quizPercent(screens, draftOf(b01, { score: { ...EMPTY_SCORE, firstTry }, ...over }), false);

  assert.equal(pct({}), 0);
  assert.equal(pct(Object.fromEntries(graded.map((k) => [k, true]))), 100);
  assert.equal(
    pct(Object.fromEntries(graded.map((k, i) => [k, i < 3]))),
    50,
  );
  assert.equal(pct(Object.fromEntries(graded.map((k, i) => [k, i < 5]))), 83);
  assert.equal(pct({ 's4-sandbox': true, recap: true }), 0);
});

test('quizPercent: mở gợi ý thì bị chặn trần 80, ở cửa boss là 60', () => {
  const screens = buildScreens(b01);
  const graded = screens.filter((s) => isGraded(s.kind)).map((s) => s.key);
  const all = Object.fromEntries(graded.map((k) => [k, true]));
  const run = (firstTry, assisted, boss) =>
    quizPercent(screens, draftOf(b01, { score: { ...EMPTY_SCORE, firstTry }, assisted }), boss);

  assert.equal(run(all, false, false), 100);
  assert.equal(run(all, true, false), 80);
  assert.equal(run(all, true, true), 60);
  const two = Object.fromEntries(graded.map((k, i) => [k, i < 2]));
  assert.equal(run(two, false, false), 33);
  assert.equal(run(two, true, false), 33);
  assert.equal(quizPercent([], draftOf(b01), false), 100);
});

test('đi hết bài B01 v2 như học viên thật: sai một màn thì % không còn 100', () => {
  const lessonV2 = b01play;
  const screens = buildScreens(lessonV2);
  let d = initialLessonDraft(lessonV2);

  const check = (scr) => {
    const v = screenVerdict(lessonV2, scr, d);
    const r = scoreCheck(d.score, scr.key, Boolean(v?.correct));
    d = { ...d, score: r.score };
    return { correct: Boolean(v?.correct), gained: r.gained };
  };

  const predict = screenByKey(screens, 's1-predict');
  const pOptions = lessonV2.step_1.predict.options;
  const pRight = pOptions.findIndex((o) => o.correct);
  const pWrong = pOptions.findIndex((o) => !o.correct);

  d = { ...d, predict: letterKey(pWrong) };
  assert.deepEqual(check(predict), { correct: false, gained: 0 });
  d = { ...d, predict: letterKey(pRight) };
  assert.deepEqual(check(predict), { correct: true, gained: 5 });

  const match = screenByKey(screens, 'g-match-0');
  const mGame = gameOf(lessonV2, match);
  d = {
    ...d,
    games: { ...d.games, [mGame.id]: { matched: Object.fromEntries(mGame.pairs.map((_, i) => [i, i])) } },
  };
  assert.deepEqual(check(match), { correct: true, gained: 10 });

  const spot = screenByKey(screens, 'g-spotError-2');
  const sGame = gameOf(lessonV2, spot);
  d = { ...d, games: { ...d.games, [sGame.id]: { line: sGame.lines?.[0] ?? sGame.line } } };
  assert.deepEqual(check(spot), { correct: true, gained: 10 });

  const parsons = screenByKey(screens, 'g-parsons-1');
  assert.equal(screenVerdict(lessonV2, parsons, d), null, 'parsons phải để Pyodide chấm');
  d = { ...d, score: scoreCheck(d.score, parsons.key, true).score };

  const graded = screens.filter((s) => isGraded(s.kind));
  assert.equal(graded.length, 4);
  assert.equal(quizPercent(screens, d, Boolean(lessonV2.play.boss)), 75);
  assert.equal(d.score.firstTry['s1-predict'], false);
  assert.equal(d.score.points, 45);
  assert.equal(d.score.bestCombo, 3);
  assert.equal(quizPercent(screens, { ...d, assisted: true }, false), 75);
});

const paBuild = JSON.parse(
  readFileSync(join(ROOT, 'scripts', 'pe-da', 'out', 'lessons.json'), 'utf8'),
);
const DA = paBuild.lessons.map((row) => [row.lesson_code, row.content_json]);
const daBy = (code) => {
  const found = DA.find(([c]) => c === code);
  assert.ok(found, `không có bài ${code} trong bản dựng pe-da`);
  return found[1];
};
const vz01 = daBy('VZ01');
const np02 = daBy('NP02');
const py02 = daBy('PY02');

const daBlocks = DA.flatMap(([, l]) => (l.step_1?.read ?? []).flat());

test('fixture bài đọc: bản dựng pe-da đúng hình dạng ReadBlock/PracticeItem', () => {
  assert.equal(DA.length, 179);
  for (const [code, l] of DA) {
    assert.equal(l.schema, 'studio-lesson/v2', code);
    assert.equal(l.step_3, undefined, code);
    assert.equal(l.play, undefined, code);
  }
  for (const [code, l] of DA) {
    const mcq = l.step_2?.mcq ?? [];
    assert.equal(mcq.length, 3, code);
    for (const q of mcq) {
      assert.equal(typeof q.question, 'string', code);
      assert.ok(q.options.length >= 2, code);
      assert.equal(correctIndex(q), q.options.findIndex((o) => o.correct === true), code);
      assert.equal(q.options.filter((o) => o.correct === true).length, 1, code);
    }
  }

  const coCa = DA.filter(([, l]) => (l.step_4?.tests ?? []).length);
  assert.ok(coCa.length > 0, 'bản dựng phải có bài tập được chấm');
  for (const [code, l] of coCa) {
    assert.ok(l.step_4.starterCode?.trim(), code);
    assert.ok(l.step_4.solutionCode?.trim(), code);
    const DUOC_TRON = new Set(['SY20']);
    for (const t of l.step_4.tests) {
      if ('call' in t) {
        assert.ok(DUOC_TRON.has(code), `${code}: ca dùng hợp đồng biểu thức mà không nằm trong danh sách ngoại lệ`);
        assert.ok(t.expect, `${code}: ca biểu thức thiếu expect`);
        continue;
      }
      assert.ok('input' in t && 'expected' in t, `${code}: ca thiếu input/expected`);
    }
  }
  const count = {};
  for (const b of daBlocks) count[b.type] = (count[b.type] ?? 0) + 1;
  assert.deepEqual(count, {
    paragraph: 819,
    code: 508,
    terminal: 17,
    figure: 80,
    table: 19,
    diagram: 3,
  });
  for (const d of vz01.step_2.practice) {
    assert.equal(typeof d.prompt, 'string');
    assert.equal(typeof d.answer, 'string');
    assert.equal(d.options, undefined);
    assert.equal(d.correct, undefined);
  }
});

test('bài đọc: renderer biết dựng ĐỦ 6 loại khối build phát ra', () => {
  assert.deepEqual([...READ_BLOCK_TYPES].sort(), [
    'code',
    'diagram',
    'figure',
    'paragraph',
    'table',
    'terminal',
  ]);
  const seen = [...new Set(daBlocks.map((b) => b.type))];
  const unhandled = seen.filter((t) => !READ_BLOCK_TYPES.includes(t));
  assert.deepEqual(
    unhandled,
    [],
    `loại khối build phát ra mà ReadScreen không có nhánh: ${unhandled.join(', ')}`,
  );
  assert.deepEqual([...seen].sort(), [...READ_BLOCK_TYPES].sort());

  for (const b of daBlocks) {
    if (b.type === 'paragraph') assert.equal(typeof b.text, 'string');
    if (b.type === 'code' || b.type === 'terminal') assert.equal(typeof b.code, 'string');
    if (b.type === 'table') {
      assert.ok(Array.isArray(b.headers) && Array.isArray(b.rows));
      for (const row of b.rows) assert.equal(row.length, b.headers.length);
    }
    if (b.type === 'figure') {
      assert.match(b.src, /^\/static\/da\/[\w.-]+\.png$/, b.src);
      assert.ok(
        existsSync(join(ROOT, 'frontend', 'public', b.src.replace(/^\//, ''))),
        `thiếu file ảnh ${b.src}`,
      );
      assert.ok(b.alt && b.alt.length > 0, b.src);
      assert.equal(b.caption, undefined, b.src);
    }
  }
});

test('bài đọc: khối figure KHÔNG dùng lại Figure/CSS của màn lý thuyết', () => {
  const screen = readFileSync(
    join(ROOT, 'frontend', 'src', 'components', 'python-studio', 'screens', 'ReadScreen.tsx'),
    'utf8',
  );
  assert.equal(
    /from '\.\/TheoryScreen'/.test(screen),
    false,
    'ReadScreen không được import Figure của TheoryScreen: LessonFigure.caption là bắt buộc mà khối figure của bài đọc không có',
  );
  assert.ok(screen.includes('c.readFigure'), 'khối figure phải dùng class .readFigure riêng');
  assert.equal(screen.includes('c.theoryFigure'), false);

  const css = readFileSync(
    join(ROOT, 'frontend', 'src', 'components', 'python-studio', 'studio-chrome.module.css'),
    'utf8',
  );
  const rule = css.match(/\.readFigure img \{[^}]*\}/);
  assert.ok(rule, 'thiếu quy tắc .readFigure img');
  assert.equal(/aspect-ratio/.test(rule[0]), false, rule[0]);
  const theory = css.match(/\.theoryFigure img \{[^}]*\}/);
  assert.ok(theory && /aspect-ratio: 2 \/ 1/.test(theory[0]));

  assert.ok(/\.practiceReveal:focus-visible \{[^}]*outline:/.test(css));
});

test('bài đọc: mỗi lát của step_1.read thành MỘT màn, đúng thứ tự', () => {
  assert.deepEqual(
    vz01.step_1.read.map((slice) => slice.map((b) => b.type).join(' ')),
    ['paragraph code figure', 'paragraph code figure', 'paragraph code figure'],
  );

  const screens = buildScreens(vz01);
  const read = screens.filter((s) => s.kind === 'read');
  assert.equal(read.length, 3);
  assert.deepEqual(
    read.map((s) => s.key),
    ['s1-read-0', 's1-read-1', 's1-read-2'],
  );
  assert.deepEqual(
    read.map((s) => s.index),
    [0, 1, 2],
  );
  for (const s of read) assert.equal(s.origin, 1);

  for (const [code, l] of DA)
    assert.equal(
      buildPlainScreens(l).filter((s) => s.kind === 'read').length,
      l.step_1.read.length,
      code,
    );
  assert.equal(
    buildScreens({ ...vz01, step_1: { ...vz01.step_1, read: vz01.step_1.read.slice(0, 2) } })
      .filter((s) => s.kind === 'read').length,
    2,
  );
  for (const [f, old] of V4)
    assert.equal(
      buildScreens(old).some((s) => s.kind === 'read'),
      false,
      f,
    );
});

test('bài đọc: mỗi câu step_2.practice thành MỘT màn, xếp sau mcq/classify', () => {
  for (const [code, l] of DA) {
    const practice = buildScreens(l).filter((s) => s.kind === 'practice');
    assert.equal(practice.length, l.step_2?.practice?.length ?? 0, code);
    assert.deepEqual(
      practice.map((s) => [s.key, s.index, s.origin]),
      (l.step_2?.practice ?? []).map((_, i) => [`s2-practice-${i}`, i, 2]),
      code,
    );
  }

  const mixed = {
    ...vz01,
    step_2: { mcq: b01.step_2.mcq, classify: b01.step_2.classify, practice: vz01.step_2.practice },
  };
  const kinds = buildScreens(mixed)
    .filter((s) => s.origin === 2)
    .map((s) => s.kind);
  const lastGraded = Math.max(kinds.lastIndexOf('mcq'), kinds.lastIndexOf('classify'));
  assert.ok(lastGraded >= 0, 'fixture B01 phải có mcq/classify');
  assert.ok(
    kinds.indexOf('practice') > lastGraded,
    'practice phải đứng sau mcq/classify, nhưng thứ tự là ' + kinds.join(' '),
  );
  assert.equal(kinds.filter((k) => k === 'mcq').length, b01.step_2.mcq.length);
});

test('bài đọc: màn read đứng TRƯỚC mọi màn khác của S1', () => {
  const [, v4] = V4[0];
  const mixed = { ...v4, play: undefined, step_1: { ...v4.step_1, read: vz01.step_1.read } };
  const s1 = buildScreens(mixed).filter((s) => s.origin === 1);
  const lastRead = s1.map((s) => s.kind).lastIndexOf('read');
  assert.equal(lastRead, 2);
  assert.equal(
    s1.slice(0, lastRead + 1).every((s) => s.kind === 'read'),
    true,
  );
  assert.ok(lastRead + 1 < s1.length, 'fixture phải còn màn S1 khác sau bài đọc');
  assert.equal(s1[lastRead + 1].kind, 'theory');
});

test('bài đọc: 3 màn trắc nghiệm ĐƯỢC chấm, màn đọc và luyện tập thì không', () => {
  assert.equal(isGraded('read'), false);
  assert.equal(isGraded('practice'), false);
  assert.equal(isGraded('mcq'), true);

  for (const [code, l] of DA) {
    const screens = buildScreens(l);
    assert.equal(screens.filter((s) => isGraded(s.kind)).length, 3, code);
    assert.deepEqual(
      screens.filter((s) => isGraded(s.kind)).map((s) => s.kind),
      ['mcq', 'mcq', 'mcq'],
      code,
    );
    assert.equal(quizPercent(screens, initialLessonDraft(l), false), 0, code);
    assert.equal(new Set(screens.map((s) => s.key)).size, screens.length, code);
    assert.equal(screens.at(-1).kind, 'recap', code);
  }

  assert.deepEqual(
    buildScreens(vz01).map((s) => s.kind),
    ['read', 'read', 'read', 'mcq', 'mcq', 'mcq',
      'practice', 'practice', 'practice', 'sandbox', 'recap'],
  );
  const d = initialLessonDraft(vz01);
  assert.deepEqual(d.practice, {});
  assert.deepEqual(d.practiceSeen, {});
  for (const s of buildScreens(vz01)) {
    const v = screenVerdict(vz01, s, d);
    if (isGraded(s.kind)) {
      assert.equal(v.correct, false, s.key);
      assert.equal(typeof v.explain, 'string', s.key);
    } else {
      assert.equal(v, null, s.key);
    }
  }
});

test('bài đọc: đi hết 3 câu trắc nghiệm như học viên thật — đúng hết thì 100%', () => {
  const screens = buildScreens(vz01);
  const mcqScreens = screens.filter((x) => isGraded(x.kind));
  assert.equal(mcqScreens.length, 3);

  const diHet = (chon) => {
    let d = initialLessonDraft(vz01);
    for (const scr of mcqScreens) {
      const i = scr.index;
      d = { ...d, mcq: { ...d.mcq, [i]: chon(vz01.step_2.mcq[i], i) } };
      const v = screenVerdict(vz01, scr, d);
      d = { ...d, score: scoreCheck(d.score, scr.key, Boolean(v?.correct)).score };
    }
    return quizPercent(screens, d, false);
  };

  assert.equal(diHet((q) => letterKey(correctIndex(q))), 100);

  assert.equal(
    diHet((q, i) =>
      letterKey(i === 0 ? (correctIndex(q) + 1) % q.options.length : correctIndex(q))),
    67,
  );

  assert.equal(
    diHet((q) => letterKey((correctIndex(q) + 1) % q.options.length)),
    0,
  );
});

test('bài đọc: MỌI bài có ca chấm đều có ô ví dụ đầu vào/đầu ra', () => {
  const coCaCham = DA.filter(([, l]) => (l.step_4?.tests ?? []).length > 0);
  assert.ok(coCaCham.length >= 130, `chỉ còn ${coCaCham.length} bài có ca chấm`);
  const thieu = coCaCham.filter(([, l]) => !(l.step_4?.task?.io ?? []).length);
  assert.deepEqual(thieu.map(([c]) => c), []);
});

test('bài đọc: ô ví dụ có nhãn DUY NHẤT — renderer dùng label làm React key', () => {
  for (const [code, l] of DA) {
    const vd = l.step_4?.task?.io;
    if (!vd) continue;
    assert.equal(vd.length, 2, `${code}: ô ví dụ phải đúng 2 hàng`);
    const nhan = vd.map((r) => r.label);
    assert.equal(new Set(nhan).size, 2, `${code}: nhãn trùng ${nhan.join(' / ')}`);
    for (const r of vd) {
      assert.equal(typeof r.value, 'string');
      assert.ok(r.value.length > 0, `${code}: hàng ${r.label} không có giá trị`);
    }
  }
});

test('bài đọc: ô ví dụ là repr PYTHON, không phải JSON', () => {
  const giaTri = DA.flatMap(([code, l]) =>
    (l.step_4?.task?.io ?? []).map((r) => [code, r.value]),
  );
  assert.ok(giaTri.length >= 260, `chỉ có ${giaTri.length} giá trị ví dụ`);
  for (const [code, v] of giaTri) {
    for (const tu of ['true', 'false', 'null']) {
      assert.ok(
        !new RegExp(`\\b${tu}\\b`).test(v),
        `${code}: ví dụ dùng từ khoá JSON "${tu}" thay cho Python: ${v.slice(0, 60)}`,
      );
    }
  }
  assert.ok(giaTri.some(([, v]) => v.includes("{'")), 'không ví dụ nào là dict Python');
});

test('bài đọc: khối terminal và khối table vẫn là hai loại riêng', () => {
  const term = py02.step_1.read.flat().filter((b) => b.type === 'terminal');
  assert.ok(term.length >= 2);
  for (const b of term) {
    assert.equal(b.type, 'terminal');
    assert.ok(b.expected.length > 20, b.expected);
  }
  const table = np02.step_1.read.flat().find((b) => b.type === 'table');
  assert.ok(table);
  assert.deepEqual(table.headers, ['Chỉ số', '0', '1', '2']);
  for (const row of table.rows) assert.equal(row.length, 4);
});
