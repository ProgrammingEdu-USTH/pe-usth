(() => {
'use strict';
const QM = window.QuanMay;
const { h, btn, O, T } = QM.lib;

const COURSE = 'quan_may';
const BATCH = 20, MOST = 50, EVERY = 10000;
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

async function call(path, options = {}) {
  const send = (access) => fetch(origin() + path, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), Authorization: `Bearer ${access}` } });
  const used = token();
  let res = await send(used);
  if (res.status !== 401) return res;
  let next = token();
  if (next && next === used) next = await refresh();
  if (!next || otherPerson(used, next)) { stopped = true; return res; }
  res = await send(next);
  if (res.status === 401) stopped = true;
  return res;
}
const owner = (access) => {
  try { return String(JSON.parse(atob(access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub ?? '') || null; } catch { return null; }
};
const otherPerson = (a, b) => !!(owner(a) && owner(b) && owner(a) !== owner(b));
const oneAtATime = (job) => (typeof navigator !== 'undefined' && navigator.locks ? navigator.locks.request('pe-phien', job) : job());
function refresh() {
  if (!refreshing) {
    const before = token();
    refreshing = oneAtATime(async () => {
      if (token() !== before) return token();
      const res = await fetch(origin() + '/auth/refresh', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}',
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(30000) : undefined });
      const access = res.ok ? (await res.json()).access : null;
      if (token() !== before) return token();
      if (typeof access !== 'string' || !access) return null;
      try { localStorage.setItem('pe_access', access); } catch {  }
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
let lastScreen = '';
QM.log = (kind, screenKey, payload) => {
  if (QM.session.guest || !granted || stopped) return;
  if (kind === 'X-Screen.View') {
    const job = screenKey.split('/')[0];
    if (!opened.has(job)) { opened.add(job); record('X-Lesson.Open', job); }
    if (screenKey === lastScreen) return;
    lastScreen = screenKey;
  }
  record(kind, screenKey, payload);
};

function firstTime(version) {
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
function shut(state) {
  const back = box && box.inline;
  if (box) box.el.remove();
  box = null;
  if (state) learned(state); else drawNote();
  if (back && note) note.querySelector('button').focus();
}
function ask(inline) {
  const say = h('p', { class: 'consent-say', role: 'status' });
  const decide = (yes) => {
    if (say.dataset.busy) return;
    say.dataset.busy = '1';
    say.textContent = '';
    if (!yes) { granted = false; queue = []; }
    call('/api/events/consent', { method: 'POST', body: JSON.stringify({ granted: yes }) })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then(shut)
      .catch(() => {
        delete say.dataset.busy;
        say.textContent = T(O('Chưa lưu được lựa chọn của bạn. Hãy thử lại sau ít phút.', 'Your choice was not saved. Please try again in a few minutes.'));
        if (!inline && !el.dataset.closable) {
          el.dataset.closable = '1';
          row.prepend(h('button', { type: 'button', class: 'consent-close', onclick: () => shut() }, T(O('Đóng lại', 'Close'))));
        }
      });
  };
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
  if (QM.session.guest || !token() || !origin()) return;
  try {
    const res = await call('/api/events/consent');
    if (!res.ok) return;
    const state = await res.json();
    learned(state);
    if (!granted && state.shouldAsk === true && firstTime(state.version)) ask(false);
  } catch { }
}
window.addEventListener('storage', (e) => {
  if (e.key !== 'pe_access' || !owner(e.oldValue) || owner(e.oldValue) === owner(e.newValue)) return;
  granted = false; stopped = true; queue = [];
});
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
document.addEventListener('DOMContentLoaded', start);
QM.logKit = { CONSENT, flush };
})();
