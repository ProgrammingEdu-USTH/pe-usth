/* Quán Mây: interest packs and the three-question intake.
   A pack re-tells the same tasks inside another world. It replaces text only, keyed on the
   original Vietnamese sentence (theme-*.js); rules, numbers, code and graders stay, so every
   learner does the same work. scripts/quan-may-strings.mjs lists the sentences. */
(() => {
'use strict';
const QM = window.QuanMay;
const { S, save, h, btn, O, T, rich } = QM.lib;

const CHOICES = [
  { key: 'interest', ask: O('Bạn thích gì ngoài giờ học?', 'What do you enjoy outside class?'), options: [
    ['music', O('Âm nhạc', 'Music')], ['game', O('Game', 'Games')], ['football', O('Bóng đá', 'Football')], ['cafe', O('Giữ chuyện quán nước', 'Keep the café story')]] },
  { key: 'year', ask: O('Bạn đang học năm mấy?', 'Which year are you in?'), options: [
    ['1', O('Năm 1', 'Year 1')], ['2', O('Năm 2', 'Year 2')], ['3', O('Năm 3', 'Year 3')], ['4', O('Năm 4 trở lên', 'Year 4 or later')]] },
  { key: 'goal', ask: O('Bạn muốn thực tập mảng nào?', 'Which internship do you want?'), options: [
    ['web', O('Web', 'Web')], ['data', O('Dữ liệu', 'Data')], ['ai', O('AI', 'AI')], ['systems', O('Hệ thống', 'Systems')]] },
];
const allowed = (key, value) => CHOICES.find((c) => c.key === key).options.some(([v]) => v === value);

if (!S.profile || typeof S.profile !== 'object') S.profile = null;
if (!S.bets || typeof S.bets !== 'object') S.bets = {};

/* ---------- packs ---------- */
const PACKS = {};
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* "Tìm đơn #{} trong 31 đơn" matches the sentence whatever number was put in */
const matcher = (template) => new RegExp('^' + template.split('{}').map(escapeRe).join('([\\s\\S]*?)') + '$');
const fill = (template, values) => template.replace(/\{(\d)\}/g, (_, i) => values[Number(i)] ?? '');

QM.addTheme = (id, pack) => {
  const exact = new Map(), patterns = [];
  for (const [from, vi, en, fromEn] of pack.text) {
    if (from.includes('{}')) patterns.push({ vi: matcher(from), en: matcher(fromEn || from), to: [vi, en] });
    else exact.set(from, { vi, en });
  }
  PACKS[id] = { exact, patterns, text: pack.text };
};
QM.packs = PACKS;

/* ?goi=music shows a pack without saving anything: for demos and for sharing a link */
let demo = null;
try { const asked = new URLSearchParams(window.location && window.location.search || '').get('goi'); if (asked && allowed('interest', asked)) demo = asked; } catch { /* no URL to read */ }
/* What the learner already told the site's survey (/khao-sat), read from the snapshot the app writes and never written here
   (docs/ho-so-nguoi-hoc.md). What they pick inside the shop always wins. */
const GOAL = { 'du-lieu': 'data', database: 'data', ai: 'ai' };
QM.hoSo = {};
try {
  const c = JSON.parse(localStorage.getItem('pe-ho-so-chup-v1') || 'null');
  if (c && c.v === 1 && c.khaoSat && typeof c.khaoSat === 'object') QM.hoSo = { interest: c.khaoSat.interest, year: c.khaoSat.year, goal: GOAL[c.khaoSat.career_target] };
} catch { /* missing, broken or blocked: use the defaults */ }
QM.who = () => {
  const own = S.profile && !S.profile.skipped ? S.profile : {};
  const take = (key) => [own[key], QM.hoSo[key]].find((v) => allowed(key, v));
  return { interest: demo || take('interest') || 'cafe', year: take('year'), goal: take('goal') };
};
QM.interest = () => QM.who().interest;

QM.themed = (o) => {
  const pack = PACKS[QM.interest()];
  /* `plain` marks a sentence that belongs to a part no pack re-tells */
  if (!pack || !o || o.plain || typeof o.vi !== 'string') return o;
  const hit = pack.exact.get(o.vi);
  if (hit) return hit;
  for (const p of pack.patterns) {
    const vi = o.vi.match(p.vi);
    if (!vi) continue;
    const en = String(o.en ?? '').match(p.en) || vi;
    return { vi: fill(p.to[0], vi.slice(1)), en: fill(p.to[1], en.slice(1)) };
  }
  return o;
};

/* ---------- which job to suggest first ---------- */
const AREA = { ep1: 'web', ep2: 'systems', ep3: 'data', ep4: 'systems', ep5: 'web', ep6: 'systems', ep7: 'data', ep8: 'web', ep9: 'data', ep10: 'job' };
const ROUTES = {
  web: ['ep1', 'ep5', 'ep8', 'ep3', 'ep6', 'ep7', 'ep2', 'ep4', 'ep9', 'ep10'],
  data: ['ep1', 'ep3', 'ep7', 'ep9', 'ep4', 'ep2', 'ep5', 'ep8', 'ep6', 'ep10'],
  ai: ['ep1', 'ep3', 'ep9', 'ep7', 'ep4', 'ep2', 'ep5', 'ep6', 'ep8', 'ep10'],
  systems: ['ep1', 'ep2', 'ep6', 'ep4', 'ep3', 'ep7', 'ep5', 'ep8', 'ep9', 'ep10'],
};
/* Areas where an opening guess was wrong come first, then the order that serves the internship goal. */
QM.rank = (ids) => {
  const route = ROUTES[QM.who().goal] || QM.order;
  const wrong = {};
  Object.entries(S.bets).forEach(([id, right]) => { if (right === false && AREA[id]) wrong[AREA[id]] = (wrong[AREA[id]] || 0) + 1; });
  return [...ids].sort((a, b) => (wrong[AREA[b]] || 0) - (wrong[AREA[a]] || 0) || route.indexOf(a) - route.indexOf(b));
};
QM.areaOf = (id) => AREA[id];

/* ---------- the intake ---------- */
let editing = false;
function intake() {
  const now = QM.who(), picked = { interest: now.interest, year: now.year || '2', goal: now.goal || 'web' };
  const groups = CHOICES.map((c) => {
    const row = h('div', { class: 'picks', role: 'group', 'aria-label': T(c.ask) });
    const draw = () => row.replaceChildren(...c.options.map(([v, label]) => h('button', { type: 'button', class: 'pick', 'data-k': c.key, 'data-v': v, 'aria-pressed': String(picked[c.key] === v), onclick: () => { picked[c.key] = v; draw(); } }, T(label))));
    draw();
    return h('div', { class: 'pick-group' }, h('b', {}, T(c.ask)), row);
  });
  const close = (profile) => { S.profile = profile; editing = false; save(); QM.lib.route(); };
  return h('section', { class: 'panel intake' },
    h('h2', {}, T(O('Chọn thế giới của bạn', 'Choose your world'))),
    h('p', { html: rich(T(O('Ba câu, đổi lại lúc nào cũng được. Kiến thức và cách chấm **giữ nguyên**, chỉ câu chuyện và dữ liệu đổi theo bạn.', 'Three questions, changeable any time. The lessons and grading **stay the same**; the story and data follow you.'))) }),
    groups,
    h('div', { class: 'row' }, btn(T(O('Vào quán', 'Enter the shop')) + ' →', () => close({ ...picked }), 'primary'),
      btn(T(O('Để sau', 'Later')), () => close(S.profile || { interest: 'cafe', skipped: true }), 'ghost')));
}
const nameOf = (key, value) => { const found = CHOICES.find((c) => c.key === key).options.find(([v]) => v === value); return found ? T(found[1]) : ''; };
/* On the map: the questions until they are answered or put off, afterwards one line to change them. */
QM.profileCard = () => {
  if (demo) return null;
  if (!S.profile || editing) return intake();
  const parts = [nameOf('interest', S.profile.interest), nameOf('year', S.profile.year), nameOf('goal', S.profile.goal)].filter(Boolean);
  return h('p', { class: 'profile-line' }, h('span', {}, `${T(O('Thế giới của bạn', 'Your world'))}: `, h('b', {}, parts.join(' · '))),
    h('button', { type: 'button', class: 'linkbtn', onclick: () => { editing = true; QM.lib.route(); } }, T(O('Đổi', 'Change'))));
};
QM.choices = CHOICES;
})();
