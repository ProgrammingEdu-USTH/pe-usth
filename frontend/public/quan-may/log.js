/* Quán Mây: what the shop records about learning, and only with consent.
   Nothing is sent unless this browser already holds a site session AND the server says this
   account agreed (the same consent, wording and 90-day limit as the lessons). This page never
   creates an account. No code, no typed text, no name, year or goal is ever sent: only which
   job was open, in which story, and whether answers and runs were right. */
(() => {
'use strict';
const QM = window.QuanMay;
const { h, btn, O, T } = QM.lib;

const COURSE = 'quan_may';
const BATCH = 20, MOST = 50, EVERY = 10000;
/* the words the consent record refers to: kept identical to frontend/src/lib/log-consent.ts */
const CONSENT = {
  tieuDe: 'Cho phép ghi lại quá trình học của bạn?',
  thu: [
    'Bạn mở bài nào, đã tới những màn nào, và bỏ dở ở đâu.',
    'Mỗi lần bấm Chạy: ca chấm nào đạt, ca nào trượt, lỗi là lỗi gì.',
    'Lần thử này có giống lần trước không, và bạn đã sửa mấy lần giữa hai lần chạy.',
    'Câu trắc nghiệm bạn chọn đáp án nào.',
    'Ở các ô "đoán trước khi chạy": bạn đoán đúng hay sai — chỉ đúng/sai, không phải chữ bạn gõ.',
    'Bạn có bấm xem đáp án mẫu hoặc mở IDE từ một ví dụ hay không.',
    'Khi ôn lại một câu cũ: bạn trả lời đúng hay sai.',
  ],
  khongThu: [
    'KHÔNG gửi mã Python bạn viết — kể cả dưới dạng mã băm (hash).',
    'KHÔNG gửi chữ bạn gõ vào ô đoán hay ô trả lời.',
    'KHÔNG có tên, email hay thông tin cá nhân nào trong bản ghi.',
  ],
  hanLuu: 'Chúng tôi xoá toàn bộ sau 90 ngày.',
  dungDeLam: 'Để biết bài nào đang làm người học mắc kẹt, và sửa chính bài đó. Không dùng để chấm điểm hay xếp hạng bạn.',
  rutLai: 'Bạn đổi ý lúc nào cũng được — từ chối bây giờ không ảnh hưởng gì tới bài học.',
};

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const token = () => read('pe_access');
const origin = () => String(window.__PE_API_ORIGIN || '');

let granted = false, stopped = false, queue = [], timer = 0, refreshing = null;
const opened = new Set();

/* One request with the session the visitor already has. A refused token is refreshed once; if
   that fails the page stops recording and leaves the session alone. */
async function call(path, options = {}) {
  const send = (access) => fetch(origin() + path, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${access}` } });
  const used = token();
  let res = await send(used);
  if (res.status !== 401) return res;
  /* another tab may have refreshed meanwhile: use its token before asking for one */
  let next = token();
  if (!next || next === used) next = await refresh();
  if (!next) { stopped = true; return res; }
  res = await send(next);
  if (res.status === 401) stopped = true;
  return res;
}
function refresh() {
  if (!refreshing) {
    refreshing = fetch(origin() + '/auth/refresh', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      .then(async (res) => {
        const access = res.ok ? (await res.json()).access : null;
        if (typeof access !== 'string' || !access) return null;
        try { localStorage.setItem('pe_access', access); } catch { /* private window */ }
        return access;
      })
      .catch(() => null)
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

function flush() {
  clearTimeout(timer); timer = 0;
  if (!granted || stopped || !queue.length) return;
  const events = queue.splice(0, MOST);
  call('/api/events', { method: 'POST', keepalive: true, body: JSON.stringify({ events, sentAt: new Date().toISOString() }) }).catch(() => {});
  if (queue.length) flush();
}

const uuid = () => (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : null);
function record(kind, screenKey, payload = {}) {
  if (!granted || stopped) return;
  const eid = uuid();
  if (!eid) return;
  queue.push({ eid, kind, courseId: COURSE, screenKey, payload: { ...payload, pack: QM.interest() }, clientAt: new Date().toISOString() });
  if (queue.length >= BATCH) flush();
  else if (!timer) timer = setTimeout(flush, EVERY);
}
/* every screen once per change; every job once per visit */
let lastScreen = '';
QM.log = (kind, screenKey, payload) => {
  /* nothing counts as seen before consent: the screen on show is said again once it arrives */
  if (!granted || stopped) return;
  if (kind === 'X-Screen.View') {
    const job = screenKey.split('/')[0];
    if (!opened.has(job)) { opened.add(job); record('X-Lesson.Open', job); }
    if (screenKey === lastScreen) return;
    lastScreen = screenKey;
  }
  record(kind, screenKey, payload);
};

/* ---------- consent ---------- */
/* The question comes up by itself once per browser. The cookie holds the version of the wording that was
   shown, never the answer: the answer is on the server, and no answer still means nothing is recorded.
   Same cookie as the lessons (frontend/src/lib/da-hoi-dong-y.ts). */
function firstTime(version) {
  /* an older server names no version: ask the old way, every visit */
  if (typeof version !== 'string' || !version) return true;
  const mark = `pe_da_hoi=${encodeURIComponent(version)}`;
  if (String(document.cookie || '').split(';').some((c) => c.trim() === mark)) return false;
  document.cookie = `${mark}; path=/; max-age=15552000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  return true;
}

let box = null, note = null, known = {};
const both = (vi, en) => [h('span', { lang: 'vi' }, vi), h('span', { lang: 'en' }, en)];
function learned(state) {
  const before = granted;
  known = state;
  granted = state.granted === true;
  if (granted && !before) { lastScreen = ''; opened.clear(); QM.seen(); }
  drawNote();
}
/* one quiet line under every screen: on or off, and the way to change it later */
function drawNote() {
  if (note) note.remove();
  note = null;
  if (typeof known.version !== 'string' || !known.version || (box && !box.inline)) return;
  note = h('p', { class: 'consent-note' },
    h('button', { type: 'button', 'aria-expanded': box ? 'true' : 'false', onclick: () => { if (box) shut(); else ask(true); } },
      h('span', {}, known.granted === true ? both('Ghi lại quá trình học: đang bật', 'Learning record: on') : both('Ghi lại quá trình học: đang tắt', 'Learning record: off')),
      h('u', {}, box ? both('Đóng lại', 'Close') : both('Thay đổi', 'Change'))));
  document.querySelector('#app').append(note);
  if (box) document.querySelector('#app').append(box.el);
}
/* the line is redrawn, so the keyboard is handed back to it by hand */
function shut(state) {
  const back = box && box.inline;
  if (box) box.el.remove();
  box = null;
  if (state) learned(state); else drawNote();
  if (back && note) note.querySelector('button').focus();
}
/* inline: the visitor opened it from the line, so it sits under that line instead of over the page */
function ask(inline) {
  const say = h('p', { class: 'consent-say', role: 'status' });
  const decide = (yes) => {
    if (say.dataset.busy) return;
    say.dataset.busy = '1';
    say.textContent = '';
    /* "no" takes effect here at once, whatever the network does */
    if (!yes) { granted = false; queue = []; }
    call('/api/events/consent', { method: 'POST', body: JSON.stringify({ granted: yes }) })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then(shut)
      .catch(() => {
        delete say.dataset.busy;
        say.textContent = T(O('Chưa lưu được lựa chọn của bạn. Hãy thử lại sau ít phút.', 'Your choice was not saved. Please try again in a few minutes.'));
        /* they did answer: do not leave the box stuck over the page. Opened from the line, the line closes it. */
        if (!inline && !el.dataset.closable) {
          el.dataset.closable = '1';
          row.prepend(h('button', { type: 'button', class: 'consent-close', onclick: () => shut() }, T(O('Đóng lại', 'Close'))));
        }
      });
  };
  /* two equal buttons, "no" first: agreeing must not be the easier press (same rule as ConsentBanner.tsx) */
  const row = h('div', { class: 'row' }, btn(T(O('Không', 'No')), () => decide(false)), btn(T(O('Đồng ý', 'Agree')), () => decide(true)));
  const el = h('section', { class: 'consent' + (inline ? ' inline' : ''), role: 'dialog', tabindex: '-1', 'aria-label': CONSENT.tieuDe, lang: 'vi' },
    h('div', { class: 'consent-body' },
      h('b', {}, CONSENT.tieuDe),
      h('p', {}, CONSENT.dungDeLam, ' ', CONSENT.hanLuu),
      h('ul', { class: 'no' }, CONSENT.khongThu.map((line) => h('li', {}, line))),
      h('p', {}, CONSENT.rutLai),
      h('details', {}, h('summary', {}, 'Ghi lại những gì'), h('ul', {}, CONSENT.thu.map((line) => h('li', {}, line))))),
    say,
    row);
  box = { el, inline };
  document.querySelector('#app').append(el);
  drawNote();
  if (inline) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); }
}

async function start() {
  if (!token() || !origin()) return;
  try {
    const res = await call('/api/events/consent');
    if (!res.ok) return;
    const state = await res.json();
    learned(state);
    if (!granted && state.shouldAsk === true && firstTime(state.version)) ask(false);
  } catch { /* no network: record nothing */ }
}
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
document.addEventListener('DOMContentLoaded', start);
QM.logKit = { CONSENT, flush };
})();
