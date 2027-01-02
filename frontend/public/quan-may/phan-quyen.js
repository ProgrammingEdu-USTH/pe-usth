(() => {
'use strict';
const QM = window.QuanMay;
const { h, btn, O, T, $ } = QM.lib;

const LOGIN = '/login', REGISTER = '/register';
const go = (path, key) => `${path}?next=${encodeURIComponent('/quan-may#' + key)}`;

function invite(key) {
  const ep = QM.eps[key], c = QM.cases[key];
  const what = ep ? `${T(QM.lib.UI.ep)} ${QM.order.indexOf(key) + 1}` : `${T(O('Vụ việc', 'Case'))} ${c.letter}`;
  const first = QM.order[0];
  const title = h('h2', { tabindex: '-1' }, T(O('Đăng nhập để chơi tiếp', 'Sign in to keep playing')));
  $('#view').replaceChildren(
    h('div', { class: 'ep-head' },
      h('div', {}, h('span', { class: 'eyebrow' }, what), h('h1', {}, T((ep || c).title))),
      h('div', { class: 'ep-meta' }, h('a', { class: 'chip', href: '#home' }, T(O('Về sơ đồ quán', 'Back to the map'))))),
    h('section', { class: 'stage invite' }, title,
      h('p', {}, T(O(`Khách chơi thử được ${T(QM.lib.UI.ep).toLowerCase()} ${QM.order.indexOf(first) + 1}. Đăng nhập để mở đủ mười tập và ba vụ việc, và để Quán Mây nhớ tiến độ của bạn.`,
        `Guests can try episode ${QM.order.indexOf(first) + 1}. Sign in to open all ten episodes and three cases, and to have the shop remember your progress.`))),
      h('div', { class: 'row' },
        h('a', { class: 'btn primary big', href: go(LOGIN, key) }, T(O('Đăng nhập', 'Sign in'))),
        h('a', { class: 'btn', href: go(REGISTER, key) }, T(O('Tạo tài khoản', 'Create an account'))),
        h('a', { class: 'btn ghost', href: '#' + first }, T(O('Chơi thử tập đầu', 'Try the first episode'))))));
  try { title.focus(); } catch {  }
}

function panel() {
  if (!QM.session.guest) return null;
  return h('section', { class: 'panel guest-panel' },
    h('h2', {}, T(O('Bạn đang chơi thử', 'You are trying it out'))),
    h('p', {}, T(O('Khách chơi được tập đầu. Quán Mây không lưu gì của khách trên máy này: tải lại trang là bắt đầu lại.', 'Guests can play the first episode. The shop keeps nothing of a guest on this device: reload the page and you start over.'))),
    h('div', { class: 'row' },
      h('a', { class: 'btn primary', href: go(LOGIN, 'home') }, T(O('Đăng nhập', 'Sign in'))),
      h('a', { class: 'btn', href: go(REGISTER, 'home') }, T(O('Tạo tài khoản', 'Create an account')))));
}

const parse = (raw) => { try { const v = JSON.parse(raw); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } };
const meaningful = (raw) => {
  const v = parse(raw);
  return !!v && Object.entries(v).some(([k, x]) => k !== 'lang' && (x && typeof x === 'object' ? Object.keys(x).length > 0 : typeof x === 'string' ? x !== '' : x != null && x !== false));
};
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const mark = (owner) => `quanmay.legacy:u${owner}`;
const remembered = (owner) => { try { return typeof sessionStorage !== 'undefined' && !!sessionStorage.getItem(mark(owner)); } catch { return false; } };
const remember = (owner, answer) => { try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(mark(owner), answer); } catch {  } };

function adopt() {
  let kept = false;
  for (const base of [QM.store.KEY, QM.store.RUNS_KEY]) {
    const old = get(base);
    const mine = QM.store.slotKey(base);
    if (!meaningful(old) || !mine) continue;
    if (meaningful(get(mine))) { kept = true; continue; }
    try { localStorage.setItem(mine, old); localStorage.removeItem(base); } catch { kept = true; }
  }
  return kept;
}

function legacyAsk() {
  const owner = QM.session.owner;
  if (!owner || QM.session.changed() || remembered(owner)) return;
  if (![QM.store.KEY, QM.store.RUNS_KEY].some((base) => meaningful(get(base)))) return;
  const host = document.body || document.querySelector('#app');
  const app = document.body ? document.querySelector('#app') : null;
  let box = null;
  const close = (answer) => {
    remember(owner, answer);
    QM.access.ask = null;
    box.remove();
    if (app) app.inert = false;
  };
  const note = (kept) => {
    box.replaceChildren(h('p', {}, kept
      ? T(O('Tài khoản của bạn đã có tiến độ Quán Mây, nên Quán Mây giữ nguyên cả hai và không ghi đè. Tiến độ cũ vẫn nằm trên máy này.', 'Your account already has Quán Mây progress, so both are kept and nothing is overwritten. The old progress stays on this device.'))
      : T(O('Đã chuyển tiến độ cũ sang tài khoản của bạn.', 'The old progress now belongs to your account.'))),
    btn(T(O('Đã hiểu', 'Got it')), () => close(kept ? 'conflict' : 'yes'), 'primary'));
  };
  const yes = () => { const kept = adopt(); QM.store.reload(); QM.lib.route(); note(kept); };
  const title = h('b', { tabindex: '-1', id: 'legacy-title' }, T(O('Máy này có tiến độ Quán Mây chưa gắn với tài khoản nào', 'This device holds Quán Mây progress that belongs to no account')));
  box = h('section', { class: 'legacy', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'legacy-title' }, title,
    h('p', {}, T(O('Máy này có tiến độ Quán Mây chưa gắn với tài khoản nào. Đây có phải của bạn không?', 'This device has Quán Mây progress that is not tied to any account. Is it yours?'))),
    h('div', { class: 'row' }, btn(T(O('Có', 'Yes')), yes, 'primary'), btn(T(O('Không', 'No')), () => close('no'))));
  box.addEventListener('keydown', (e) => { if (e.key === 'Escape') close('no'); });
  host.append(box);
  QM.access.ask = { yes, no: () => close('no') };
  if (app) app.inert = true;
  try { title.focus(); } catch {  }
}
document.addEventListener('DOMContentLoaded', legacyAsk);

QM.access = { invite, panel, legacyAsk, adopt, meaningful, ask: null };
})();
