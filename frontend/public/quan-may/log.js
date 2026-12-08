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
    'Bạn mở trang nào, trang nào gặp lỗi, và mã số tài khoản của bạn.',
    'Câu trả lời của bạn cho khảo sát ngắn, nếu bạn chọn trả lời.',
  ],
  khongThu: [
    'KHÔNG gửi mã Python bạn viết — kể cả dưới dạng mã băm (hash).',
    'KHÔNG gửi chữ bạn gõ vào ô đoán hay ô trả lời trong bài.',
    'KHÔNG có tên, email hay số điện thoại trong bản ghi.',
    'KHÔNG quay lại màn hình của bạn.',
  ],
  hanLuu: 'Bản ở máy chủ của chúng tôi xoá sau 90 ngày. Bản ở PostHog (dịch vụ phân tích, máy chủ tại Mỹ) giữ tối đa 1 năm.',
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
function banner() {
  const decide = (yes) => {
    box.remove();
    call('/api/events/consent', { method: 'POST', body: JSON.stringify({ granted: yes }) })
      .then((res) => (res.ok ? res.json() : null))
      .then((state) => { granted = !!(state && state.granted === true); if (granted) { lastScreen = ''; opened.clear(); QM.seen(); } })
      .catch(() => {});
  };
  const box = h('section', { class: 'consent', role: 'dialog', 'aria-label': CONSENT.tieuDe, lang: 'vi' },
    h('b', {}, CONSENT.tieuDe),
    h('p', {}, CONSENT.dungDeLam, ' ', CONSENT.hanLuu),
    h('details', {}, h('summary', {}, 'Ghi lại những gì'), h('ul', {}, CONSENT.thu.map((line) => h('li', {}, line)))),
    h('ul', { class: 'no' }, CONSENT.khongThu.map((line) => h('li', {}, line))),
    h('p', {}, CONSENT.rutLai),
    h('div', { class: 'row' }, btn(T(O('Đồng ý', 'Agree')), () => decide(true), 'primary'), btn(T(O('Không', 'No')), () => decide(false))));
  document.querySelector('#app').append(box);
}

async function start() {
  if (!token() || !origin()) return;
  try {
    const res = await call('/api/events/consent');
    if (!res.ok) return;
    const state = await res.json();
    granted = state.granted === true;
    if (granted) QM.seen();
    else if (state.shouldAsk === true) banner();
  } catch { /* no network: record nothing */ }
}
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
document.addEventListener('DOMContentLoaded', start);
QM.logKit = { CONSENT, flush };
})();
