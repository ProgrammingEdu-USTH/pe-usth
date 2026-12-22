/* Quán Mây for a first-year student (Founder, 22/12/2026; it said years 2–3 before): who the shop is for, how far the
   internship is, the learner's route in three drawn legs, and what they can already write alone. */
(() => {
'use strict';
const QM = window.QuanMay;
const { S, h, O, T, UI } = QM.lib;

/* what each episode gives you to talk about at an internship interview */
const SKILL = {
  ep1: O('CSS Flexbox', 'CSS Flexbox'), ep2: O('Lập lịch', 'Scheduling'), ep3: O('Truy vấn SQL', 'SQL queries'), ep4: O('Hàng chờ và xác suất', 'Queues and probability'),
  ep5: O('Chốt phạm vi', 'Scoping work'), ep6: O('Mạng và địa chỉ IP', 'Networking and IP'), ep7: O('Tìm kiếm và chỉ mục', 'Search and indexes'),
  ep8: O('Chống chèn SQL', 'Stopping SQL injection'), ep9: O('Ngưỡng cảnh báo', 'Alert thresholds'), ep10: O('Kể việc đã làm', 'Telling your work'),
};
const LEGS = [
  { title: O('Chặng 1 · Làm được việc', 'Leg 1 · Do the job'), draw: (p) => p.counter(0, 0, 2) + p.espresso(0.15, 0.1, 1.08) + p.register(1.2, 0.15, 1.08) },
  { title: O('Chặng 2 · Gỡ được sự cố', 'Leg 2 · Fix what breaks'), draw: (p) => p.rack(0, 0.1) + p.router(1.2, 0, 0.5) + p.desk(0.9, 0.9) },
  { title: O('Chặng 3 · Đi phỏng vấn', 'Leg 3 · Get interviewed'), draw: (p, k) => p.desk(0, 0.2) + k.pawn(0.5, 1.9, 0, 'blue', 0, { hair: true }) + p.shield(2.4, 0.2, 1.0) },
];

/* The learner's suggested order (themes.js), never putting an episode before one it builds on,
   cut into three legs; the interview closes the last one. */
function legs() {
  const left = QM.rank(QM.order.filter((id) => id !== 'ep10')), work = [];
  while (left.length) {
    const at = left.findIndex((id) => QM.world.NEEDS[id].every((need) => work.includes(need)));
    work.push(...left.splice(Math.max(0, at), 1));
  }
  return [work.slice(0, 3), work.slice(3, 6), [...work.slice(6), 'ep10']];
}

/* Assumes the usual internship in the summer after year 3, with a school year from September.
   Returns whole months until that June, or 0 when the time has come. */
function monthsToInternship(year, now = new Date()) {
  const y = Number(year);
  if (!(y >= 1 && y <= 4)) return null;
  const schoolYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const june = new Date(schoolYear + 1 + (3 - y), 5, 1);
  return Math.max(0, (june.getFullYear() - now.getFullYear()) * 12 + june.getMonth() - now.getMonth());
}

function audience() {
  const months = monthsToInternship(S.profile && S.profile.year);
  return h('div', { class: 'for-whom' },
    h('p', {}, T(O('Dành cho sinh viên năm nhất: thấy mã của mình chạy thành hình, rồi tự viết khi không còn hình.', 'For first-year students: watch your code move the shop, then write it with the picture gone.'))),
    months == null ? null : h('p', { class: 'countdown' },
      h('b', {}, months ? T(O(`Còn khoảng ${months} tháng`, `About ${months} months`)) : T(O('Đang là lúc thực tập', 'Internship time'))),
      h('span', {}, T(O('ước tính nếu bạn thực tập vào hè sau năm 3', 'assuming an internship in the summer after year 3')))));
}

const drawing = (leg, label) => {
  const k = window.QuanMayIso.kit(30);
  return window.QuanMayIso.wrap('-70 -52 164 142', k.box(-0.2, -0.3, -0.25, 3.1, 2.5, 0.25, 'floor') + leg.draw(k.parts, k), label, 'leg-art');
};

function strip() {
  if (!S.profile) return null;
  const parts = legs();
  const nextUp = parts.flat().find((id) => !S.done[id]);
  return h('section', { class: 'journey', 'aria-label': T(O('Lộ trình của bạn', 'Your route')) },
    h('h2', {}, T(O('Lộ trình của bạn', 'Your route'))),
    h('ol', { class: 'legs' }, LEGS.map((leg, i) => {
      const ids = parts[i], done = ids.filter((id) => S.done[id]).length;
      return h('li', { class: 'leg' + (done === ids.length ? ' done' : ids.includes(nextUp) ? ' now' : '') },
        h('div', { class: 'leg-head' }, h('span', { html: drawing(leg, T(leg.title)) }), h('div', {}, h('b', {}, T(leg.title)), h('small', {}, `${done}/${ids.length} ${T(O('tập đã xong', 'episodes done'))}`))),
        h('ul', {}, ids.map((id) => h('li', {}, h('a', { href: '#' + id, class: S.done[id] ? 'ok' : id === nextUp ? 'next' : '' },
          h('i', { 'aria-hidden': 'true' }, S.done[id] ? '✓' : String(QM.order.indexOf(id) + 1)), h('span', {}, T(SKILL[id])))))));
    })));
}

/* Only code written alone counts here: it is the one thing the shop can say you did unaided. */
const writable = () => Object.keys(QM.solo).map((id) => ({ id, done: !!(S.solo[id] && S.solo[id].done), clean: !!(S.solo[id] && S.solo[id].clean) }));
function readiness() {
  const items = writable(), passed = items.filter((x) => x.done).length;
  const name = (id) => (QM.eps[id] ? `${T(UI.ep)} ${QM.order.indexOf(id) + 1}` : `${T(O('Vụ', 'Case'))} ${QM.cases[id].letter}`);
  const skill = (id) => (QM.eps[id] ? T(SKILL[id]) : T(O('Đối chiếu hai bảng', 'Matching two tables')));
  return h('section', { class: 'panel readiness' },
    h('h2', {}, T(O('Sẵn sàng thực tập', 'Internship readiness'))),
    h('p', {}, h('b', {}, `${passed}/${items.length} `), T(O('bài bạn đã tự viết trên đề lạ', 'tasks written alone on an unseen problem'))),
    h('div', { class: 'ready-bar', 'aria-hidden': 'true' }, items.map((x) => h('i', { class: x.done ? 'ok' : '' }))),
    h('ul', {}, items.map((x) => h('li', {}, h('a', { href: '#' + x.id }, `${x.done ? '✓ ' : ''}${skill(x.id)}`), h('small', {}, ` ${name(x.id)}${x.done && x.clean ? T(O(' · không gợi ý', ' · no hints')) : ''}`)))),
    h('p', {}, T(O('Web, mạng và bảo mật chưa có bài tự viết. Tiếp theo: ', 'Web, networking and security have no write-it-alone task yet. Next: ')), h('a', { href: '#ep10' }, T(O('tập phỏng vấn', 'the interview episode'))), '.'));
}

/* The mark on an episode that asks for code. */
const tag = (id) => (QM.solo[id] ? h('span', { class: 'code-tag' }, T(O('có phần tự viết mã', 'you write code'))) : null);

QM.journey = { audience, strip, readiness, tag, legs, monthsToInternship, writable, SKILL };
})();
