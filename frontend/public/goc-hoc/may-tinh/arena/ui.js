// Giao diện Arena trong PE-3d: sảnh → tìm đối thủ / phòng riêng → phòng thi → kết quả, kèm lịch sử và bảng xếp hạng.
// Chuyển từ demo_web/frontend/src/components/arena/{LobbyView,MatchView,ListViews}.tsx sang JS thuần
// (PE-3d không dùng React). Trạng thái lấy từ backend qua engine.js; UI chỉ hiển thị và gọi lệnh.
// "Chạy thử" chạy các ví dụ công khai ngay trên trình duyệt (grader.js, Pyodide); "Nộp bài" do server chấm.
// Chế độ thứ hai "Đoán output" (từ máy tính Góc học của pe-usth) nằm ở quiz.js; ui.js chỉ đổi qua lại hai chế độ.
import * as E from './engine.js';
import * as Q from './quiz.js';
import * as O from './offline.js';
import { levelPickerHTML, bindLevelPicker } from './bot-levels.js';
import { arenaApi, describe } from './api.js';
import { grade, warmUp, isLoaded, onLoadState } from './grader.js';

const DIFF = { easy: 'Dễ', medium: 'Trung bình' };
const REASON = { solved: 'Giải xong tất cả test', timeout: 'Hết giờ', forfeit: 'Đầu hàng', judged: 'Cả hai đã chốt bài' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const json = (v) => { try { const s = JSON.stringify(v); return s === undefined ? String(v) : s; } catch { return String(v); } };
const clock = (sec) => { const s = Math.max(0, Math.floor(sec)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
const delta = (n) => (n > 0 ? `+${n}` : String(n));
const minutes = (sec) => (sec % 60 === 0 ? `${sec / 60} phút` : `${Math.floor(sec / 60)} phút ${sec % 60} giây`);
const ago = (t) => {
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'vừa xong';
  const m = Math.floor(s / 60); if (m < 60) return `${m} phút trước`;
  const h = Math.floor(m / 60); if (h < 24) return `${h} giờ trước`;
  const d = Math.floor(h / 24); return d === 1 ? 'hôm qua' : d < 30 ? `${d} ngày trước` : new Date(t).toLocaleDateString('vi-VN');
};
const initials = (n) => n.split(' ').map((w) => w[0]).join('').slice(0, 2);
const draftKey = (id) => `pe-arena-draft-${E.account() || 'guest'}-${id}`;
const loadDraft = (id) => { try { return localStorage.getItem(draftKey(id)); } catch { return null; } };
const saveDraft = (id, c) => { try { localStorage.setItem(draftKey(id), c); } catch { /* bỏ qua */ } };
/** Trận với máy không sống qua lần tải trang, nên nháp của các trận cũ là rác. */
const donNhapVoiMay = () => { try { Object.keys(localStorage).filter((k) => /^pe-arena-draft-.*-off-/.test(k)).forEach((k) => localStorage.removeItem(k)); } catch { /* bỏ qua */ } };
const clearDraft = (id) => { try { localStorage.removeItem(draftKey(id)); } catch { /* bỏ qua */ } };
const COARSE = matchMedia('(pointer: coarse)');
/** Tiết kiệm dữ liệu hoặc mạng 2G/3G: chưa vào trận thì đừng tự tải Python (cùng luật với mangYeu ở src/lib/tai-python.ts). */
const mangYeu = () => { const c = navigator.connection; return !!c && (c.saveData || ['slow-2g', '2g', '3g'].includes(c.effectiveType)); };
const ico = (id) => `<svg class="i"><use href="#i-${id}"/></svg>`;

let root = null, ctx = {}, timer = null, unsub = null, unload = null;
/** Đổi tài khoản từ màn hình chính (hoặc phiên tab hết hạn): vẽ lại thanh tài khoản. */
const onAuth = () => { if (root) { tabKey = ''; render(true); } };
let view = '', tab = 'problems', lastStatus = null, runOut = null, busy = false, vsShownFor = null;
const MODE_KEY = 'pe-arena-mode';
let mode = (() => { try { return localStorage.getItem(MODE_KEY) === 'quiz' ? 'quiz' : 'code'; } catch { return 'code'; } })();
function setMode(m) { mode = m; try { localStorage.setItem(MODE_KEY, m); } catch { /* bỏ qua */ } render(true); }
// Trận đấu code đang chạy đến từ đâu: engine offline (đấu với máy) khi có trận với máy, còn lại là server.
const src = () => (O.active() ? O : E);
const snap = () => src().snapshot();
/** Đấu code với máy: chạy trên trình duyệt, không cần máy chủ (offline.js). */
const startBot = (problemId) => doAct(async () => { donNhapVoiMay(); O.start(problemId, { rating: E.snapshot().me.rating, name: ctx.playerName }); });

/* ================= mount ================= */
export function mount(el, options = {}) {
  unmount();
  root = el; ctx = options;
  if (options.playerName) E.setPlayerName(options.playerName);
  root.classList.add('arena');
  void E.start(); // tạo/khôi phục phiên khách, nạp hồ sơ + trận đang dở
  if (!mangYeu()) void warmUp(); // nạp Pyodide sẵn trong nền
  unload = onLoadState(() => updatePy());
  const u1 = E.subscribe(() => render()), u2 = O.subscribe(() => render());
  unsub = () => { u1(); u2(); };
  addEventListener('pearena:auth', onAuth);
  view = ''; lastStatus = null; runOut = null;
  render(true);
  timer = setInterval(() => {
    if (!root || !root.isConnected) return unmount();
    E.poll(); O.poll();
    tickUI();
  }, 500);
}
export function unmount() {
  clearInterval(timer); timer = null;
  unsub?.(); unsub = null; unload?.(); unload = null;
  removeEventListener('pearena:auth', onAuth);
  Q.unmount();
  root = null;
}
/** Tóm tắt cho menu bên ngoài phòng. */
export function status() {
  const s = O.active() ? O.poll() : E.poll();
  const m = s.match;
  if (m?.offline && m.status === 'active') return { text: `Đấu với máy · còn ${clock((m.deadlineAt - Date.now()) / 1000)}`, live: true, me: s.me };
  if (m?.status === 'active') return { text: `Đang đấu · còn ${clock((m.deadlineAt - Date.now()) / 1000)}`, live: true, me: s.me };
  if (m?.status === 'waiting') return { text: m.isPublic ? 'Đang tìm đối thủ…' : `Phòng ${m.code} · chờ bạn vào`, live: true, me: s.me };
  const qs = Q.status(); if (qs) return { ...qs, me: s.me };
  if (s.conn === 'offline') return { text: 'Đấu code 1v1 · máy chủ chưa chạy', live: false, me: s.me };
  if (s.conn === 'error') return { text: 'Đấu code 1v1 · máy chủ đang lỗi', live: false, me: s.me };
  if (s.conn !== 'ok') return { text: 'Đấu code 1v1 · trực tuyến', live: false, me: s.me };
  return { text: s.me.loaded ? `Đấu code 1v1 · Elo ${s.me.rating}` : 'Đấu code 1v1 · trực tuyến', live: false, me: s.me };
}

const toast = (t) => (ctx.toast ? ctx.toast(t) : console.info(t));
const $ = (s) => root?.querySelector(s);

/* ================= render ================= */
function render(force) {
  if (!root) return;
  const s = snap();
  const m = s.match;
  const codeLive = m && (m.status === 'waiting' || m.status === 'active');
  if (Q.hasLive() && !codeLive) mode = 'quiz';
  const next = !m ? (mode === 'quiz' ? 'quiz' : 'lobby') : m.status === 'waiting' ? 'waiting' : m.status === 'active' ? 'match' : 'result';
  if (view === 'quiz' && next !== 'quiz') Q.unmount();
  // đổi trạng thái waiting → active: chiếu màn "VS"
  if (lastStatus === 'waiting' && next === 'match' && vsShownFor !== m.id) { vsShownFor = m.id; showVS(s); }
  lastStatus = next;
  if (next !== view || force) {
    view = next;
    root.innerHTML = { lobby: lobbyHTML, quiz: quizHTML, waiting: waitingHTML, match: matchHTML, result: resultHTML }[next](s);
    // pe-usth: .arena là ô cuộn (cửa sổ), không phải cả trang như PE-3d — sang màn khác thì về đầu,
    // không thì phòng thi mở ra ở giữa (vị trí cuộn của sảnh) và che mất đồng hồ.
    root.scrollTop = 0;
    wire(next, s);
  } else if (next === 'quiz') {
    syncAccount();
    const c = $('#arConn'); const ch = connHTML(s); if (c && c.dataset.k !== ch) { c.dataset.k = ch; c.innerHTML = ch; wireConn(); }
  } else if (next === 'lobby') {
    syncAccount();
    $('#arHead').innerHTML = headStats(s.me);
    const c = $('#arConn'); const ch = connHTML(s); if (c && c.dataset.k !== ch) { c.dataset.k = ch; c.innerHTML = ch; wireConn(); }
    fillTab(); lockOnline(s);
  } else if (next === 'match') {
    updateMatch(s);
  } else if (next === 'result') {
    const g = $('#arGain'); if (g) g.innerHTML = gainHTML(s);
  }
  tickUI();
}

function headStats(me) {
  // Chưa lấy được hồ sơ đấu (offline / máy chủ đang khởi động): nói thẳng là chưa có số, đừng in 1000 Elo
  // mặc định như thể đó là của người chơi.
  if (!me.loaded) {
    return `<span class="pill glass" title="Chưa kết nối máy chủ Arena"><b>—</b>&nbsp;Elo</span>
    <span class="pill glass">Chưa có số liệu trận online</span>`;
  }
  return `<span class="pill glass"><b>${me.rating}</b>&nbsp;Elo</span>
    <span class="pill glass" title="Thắng / Thua / Hoà">${me.wins}T · ${me.losses}B · ${me.draws}H</span>
    <span class="pill glass" title="Hạng trên bảng Arena">Hạng ${me.rank || '–'}</span>`;
}
const pyChu = () => (isLoaded() ? 'Python sẵn sàng' : mangYeu() ? 'Python tải khi vào trận' : 'Đang nạp Python…');
function pyChip() {
  return `<span class="ar-py ${isLoaded() ? 'ok' : ''}" id="arPy">${pyChu()}</span>`;
}
function updatePy() { const c = $('#arPy'); if (c) { c.classList.toggle('ok', isLoaded()); c.textContent = pyChu(); } }

/* ---------- sảnh ---------- */
function connHTML(s) {
  if (s.conn === 'offline') return `<div class="ar-conn bad"><b>Offline · chưa kết nối được máy chủ Arena.</b><span>Đấu online tạm khoá, nhưng bạn vẫn <b>đấu với máy</b> được ngay (chấm bài trên trình duyệt). Máy chủ có thể đang khởi động (lần đầu mất khoảng một phút) hoặc bảo trì — đợi chút rồi bấm Thử lại.</span><button class="btn ghost" id="arRetry">Thử lại</button></div>`;
  if (s.conn === 'error') {
    const tieuDe = s.errStatus === 503 ? 'Máy chủ Arena đang bận' : `Máy chủ Arena đang gặp lỗi${s.errStatus ? ` (mã ${s.errStatus})` : ''}`;
    return `<div class="ar-conn bad"><b>${esc(tieuDe)}.</b><span>Đã kết nối được máy chủ nhưng nó trả lỗi${s.error ? `: ${esc(s.error)}` : ''} — không phải do mạng của bạn. Đấu online tạm khoá; <b>đấu với máy</b> vẫn chơi được ngay.${s.requestId ? ` Mã yêu cầu: <code>${esc(s.requestId)}</code>.` : ''}</span><button class="btn ghost" id="arRetry">Thử lại</button></div>`;
  }
  if (s.conn !== 'ok') return `<div class="ar-conn"><span class="ar-spin"></span><span>Đang kết nối máy chủ Arena…</span></div>`;
  return '';
}
/** Máy chủ nối được nhưng bộ chấm online chưa bật (thiếu cấu hình runner): nói trước ở sảnh, thay vì để người
 *  chơi ghép xong mới nhận 503. Chỉ dùng ở chế độ Đấu code; Đoán output online không cần bộ chấm. */
const graderHTML = (s) => (s.conn === 'ok' && s.graderReady === false
  ? `<div class="ar-conn bad" role="status"><b>Máy chấm online chưa bật.</b><span>Đấu code online, tạo phòng và vào phòng tạm khoá. <b>Đấu với máy</b> và <b>Đoán output</b> vẫn chơi được ngay.</span></div>` : '');
function wireConn() { $('#arRetry')?.addEventListener('click', () => { void E.start(); }); }
function modeHTML() {
  return `<div class="ar-mode" id="arMode" role="tablist" aria-label="Chế độ đấu">
    <button role="tab" data-mode="code" aria-selected="${mode === 'code'}">Đấu code 1v1</button>
    <button role="tab" data-mode="quiz" aria-selected="${mode === 'quiz'}">Đoán output nhanh</button></div>`;
}
function wireMode() { root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.mode !== mode && !Q.hasLive()) setMode(b.dataset.mode); })); }
/** Chế độ Đoán output: khung chung (tiêu đề, chọn chế độ, kết nối) + phần riêng do quiz.js vẽ. */
function quizHTML(s) {
  const ch = connHTML(s);
  return `<div class="pghead"><div><h1>Đấu trường</h1><p>Đoán output nhanh · 1 chọi 1 · 5 câu, 15 giây mỗi câu</p></div></div>
  ${accountBarHTML()}
  ${modeHTML()}
  <div id="arConn" data-k="${esc(ch)}">${ch}</div>
  <div id="qzRoot" class="qz"></div>`;
}
function lobbyHTML(s) {
  const ch = connHTML(s);
  return `<div class="pghead"><div><h1>Đấu trường</h1><p>Đấu code 1v1 · cùng một đề Python · người thắng được cộng Elo và XP</p></div>
    <div class="ar-head" id="arHead">${headStats(s.me)}</div></div>
  ${accountBarHTML()}
  ${modeHTML()}
  <div id="arConn" data-k="${esc(ch)}">${ch}</div>
  <div class="ar-lobby">
    <section class="ar-hero">
      <div class="ar-rays" aria-hidden="true"></div>
      <div class="eyebrow">Arena · Python</div>
      <h2>Tìm đối thủ</h2>
      <p>Cùng một đề Python, đua giải trước khi hết giờ. Đấu online với người thật, hoặc đấu với máy ngay cả khi offline.</p>
      <div class="ar-cta"><button class="btn ar-go" id="arQueue" data-online>${ico('play')}Đấu online</button><button class="btn ar-bot" id="arBot">Đấu với máy (mô phỏng)</button>${pyChip()}</div>
      ${levelPickerHTML()}
      <div id="arGrader">${graderHTML(s)}</div>
      <div class="ar-room-row">
        <button class="btn ghost" id="arCreate" data-online>Tạo phòng riêng</button>
        <form id="arJoin" class="ar-join"><input id="arJoinCode" maxlength="8" placeholder="Mã phòng" autocomplete="off" spellcheck="false" aria-label="Mã phòng 4–8 ký tự" data-online><button class="btn ghost" type="submit" data-online>Vào phòng</button></form>
      </div>
      <p class="ar-needlogin" id="arNeedLogin" hidden><span>Đấu online, tạo phòng và vào phòng cần <b>đăng nhập</b>. Tài khoản khách vẫn đấu với máy được.</span><a class="btn ghost" href="/login" target="_top">Đăng nhập</a></p>
      <ul class="ar-rules">
        <li><b>Online</b>: trận kết thúc khi <b>cả hai đã chốt bài</b> (đúng hết test, hết lượt nộp, hoặc bấm “Chốt bài”). Bài tốt nhất được phân định: đúng nhiều test hơn → <b>Big O thời gian</b> → Big O bộ nhớ → chạy nhanh hơn → tốn ít bộ nhớ hơn. Mỗi bài chạy trong sandbox Docker trên máy chủ.</li>
        <li><b>Hết giờ</b> mà chưa chốt: phân định luôn theo cùng thứ tự trên; mọi thứ ngang nhau thì ai đạt kết quả đó sớm hơn thắng.</li>
        <li><b>Nộp bài</b> tối đa 10 lần, cách nhau ít nhất 10 giây. <b>Chạy thử</b> thì không giới hạn.</li>
        <li><b>Đầu hàng</b> trước 60 giây, hoặc khi đối thủ chưa đúng test nào: không tính điểm.</li>
        <li><b>Với máy</b>: đối thủ là kịch bản mô phỏng chạy trên trình duyệt, <b>không phải AI</b>; chọn mức Dễ / Vừa / Khó. Bài của bạn vẫn được chấm thật bằng Python (Pyodide) ngay trên máy, nên chơi được cả khi mất mạng; trận luyện, không tính Elo.</li>
      </ul>
    </section>
    <section class="ar-panel glass">
      <div class="seg" role="tablist">
        <button role="tab" data-at="problems" aria-selected="${tab === 'problems'}">Đề online</button>
        <button role="tab" data-at="practice" aria-selected="${tab === 'practice'}">Đề với máy</button>
        <button role="tab" data-at="history" aria-selected="${tab === 'history'}">Lịch sử</button>
        <button role="tab" data-at="rank" aria-selected="${tab === 'rank'}">Xếp hạng</button>
      </div>
      <div id="arTab" class="ar-tab"></div>
    </section>
  </div>`;
}
let tabKey = '';
function fillTab() {
  const el = $('#arTab'); if (!el) return;
  let html;
  if (tab === 'problems' || tab === 'practice') {
    const practice = tab === 'practice';
    const online = E.snapshot().conn === 'ok';
    const list = practice ? O.problems() : E.problems();
    html = list.length ? `<ul class="ar-list ar-probs">${list.map((p) => `<li><span class="ar-dot ${p.difficulty}"></span>
      <span><b>${esc(p.title)}</b><small>${p.topic ? `${esc(p.topic)} · ` : ''}${DIFF[p.difficulty] || p.difficulty} · ${minutes(p.durationSec)}${p.testCount ? ` · ${p.testCount} test` : ''}</small></span>
      <span class="ar-pbtn">${practice
        ? `<button class="btn ghost" data-bot="${esc(p.id)}">Với máy</button>`
        : `<button class="btn ghost" data-challenge="${esc(p.id)}" data-online ${online ? '' : 'disabled'}>Tạo phòng</button>`}</span></li>`).join('')}</ul>`
      : '<p class="ar-empty">Kho đề online cần kết nối máy chủ. Bạn có thể mở tab Đề với máy để luyện.</p>';
  } else if (tab === 'history') {
    const h = E.history();
    html = h.length ? `<ul class="ar-list">${h.map((x) => `<li><span class="ar-res ${x.outcome}">${x.outcome === 'win' ? 'Thắng' : x.outcome === 'loss' ? 'Thua' : 'Hoà'}</span>
      <span><button class="ar-review-link" type="button" data-review="${x.id}">${esc(x.problemTitle)}</button><small>gặp ${esc(x.opponentName)} · ${REASON[x.endReason] || ''} · ${ago(x.finishedAt)}</small></span>
      <span class="ar-d ${x.ratingDelta > 0 ? 'up' : x.ratingDelta < 0 ? 'down' : ''}">${x.unscored ? 'không tính' : delta(x.ratingDelta)}${x.xp ? `<small>+${x.xp} XP</small>` : ''}</span></li>`).join('')}</ul>`
      : `<p class="ar-empty">Chưa có trận nào. Bấm “Tìm trận ngay” để bắt đầu.</p>`;
  } else {
    const lb = E.leaderboard();
    html = lb.length ? `<ul class="ar-list ar-lb">${lb.map((e) => `<li class="${e.isMe ? 'ar-me' : ''}"><span class="rk">${e.rank}</span>
      <span class="av" style="background:${e.color}">${esc(initials(e.name))}</span>
      <span><b>${esc(e.name)}${e.isMe ? ' (bạn)' : ''}</b><small>${e.wins}T · ${e.losses}B · ${e.draws}H</small></span><span class="el">${e.rating}</span></li>`).join('')}</ul>`
      : `<p class="ar-empty">Chưa ai đấu trận nào. Người đầu tiên lên bảng có thể là bạn.</p>`;
  }
  if (html === tabKey && el.innerHTML) return; // không vẽ lại khi không đổi (giữ focus/hover)
  tabKey = html; el.innerHTML = html;
  el.querySelectorAll('[data-challenge]').forEach((b) => b.addEventListener('click', () => doAct(() => E.createRoom(b.dataset.challenge))));
  el.querySelectorAll('[data-bot]').forEach((b) => b.addEventListener('click', () => startBot(b.dataset.bot)));
  el.querySelectorAll('[data-review]').forEach((b) => b.addEventListener('click', () => openReview(b.dataset.review)));
}

/* ---------- tài khoản: khách hoặc đăng nhập ---------- */
/** Thanh tài khoản ngay dưới tiêu đề Đấu trường — hiện ở cả hai chế độ (đấu code, đoán output). */
function syncAccount() { const a = $('#arAccount'); const h = accountHTML(); if (a && a.dataset.k !== h) { a.dataset.k = h; a.innerHTML = h; } }
function accountBarHTML() {
  return `<div class="ar-accbar" id="arAccount">${accountHTML()}</div>`;
}
// pe-usth: Arena dùng chung phiên của app (khách tự tạo hoặc tài khoản đã đăng nhập ở /login).
// Đăng nhập mở ở cửa sổ trên cùng (target=_top): trang /login là của app, không nằm trong máy tính.
function accountHTML() {
  const w = E.identity();
  if (!w) return '';
  return w.guest
    ? `<div class="ar-account"><span>Đang chơi bằng <b>tài khoản khách</b> trên máy này: chỉ đấu với máy. Đăng nhập để đấu online, giữ Elo và lịch sử trên mọi máy.</span>
        <a class="btn ghost" href="/login" target="_top">Đăng nhập</a></div>`
    : `<div class="ar-account"><span class="ar-acc-who"><span class="av">${esc(initials(w.name || '?').toUpperCase())}</span>Đang chơi bằng tài khoản <b>${esc(w.name)}</b></span></div>`;
}
function wireAccount() { /* không còn nút nào cần nối: đăng nhập/đăng xuất là việc của app */ }

/* ---------- chờ ghép trận / chờ bạn vào phòng ---------- */
function waitingHTML(s) {
  const m = s.match;
  const room = !m.isPublic;
  return `<div class="ar-wait">
    <div class="ar-radar" aria-hidden="true"><i></i><i></i><i></i><span>${esc(initials(s.me.name || 'Bạn'))}</span></div>
    <h2>${m.offline ? 'Máy đang vào trận…' : room ? 'Phòng riêng đã mở' : 'Đang tìm đối thủ…'}</h2>
    ${room ? `<p>Gửi mã này cho bạn cùng đấu, họ bấm “Vào phòng” và nhập mã:</p>
    <div class="ar-code"><b aria-label="Mã phòng ${esc(m.code.split('').join(' '))}">${esc(m.code)}</b><button class="btn ghost" id="arCopy">Chép mã</button></div>` : ''}
    <p>${m.offline ? 'Đấu với máy · offline · không tính Elo' : `Đề hiện ra khi trận bắt đầu · Elo của bạn ${s.me.rating}`}</p>
    <p class="ar-mono" id="arWaitT">0:00</p>
    <div class="ar-cta">${pyChip()}<button class="btn ghost" id="arCancel">${room ? 'Đóng phòng' : 'Huỷ tìm'}</button></div>
  </div>`;
}

/* ---------- phòng thi ---------- */
function matchHTML(s) {
  const m = s.match, p = m.problem;
  const code = loadDraft(m.id) ?? p.starterCode;
  return `<div class="ar-score" id="arScore">${scoreHTML(s)}</div>
  <div class="lesson ar-room">
    <div class="lx ar-prob">
      <div class="eyebrow">${DIFF[p.difficulty]} · ${minutes(p.durationSec)} · ${p.testCount} test (${p.examples.length} công khai)</div>
      <h2>${esc(p.title)}</h2>
      <pre class="ar-stmt">${esc(p.statement)}</pre>
      <div class="ar-sig"><small>Viết hàm</small><code>${esc(p.signature)}</code></div>
      <table class="ar-ex"><thead><tr><th>#</th><th>Đầu vào</th><th>Kết quả mong đợi</th></tr></thead><tbody>
        ${p.examples.map((e, i) => `<tr><td>${i + 1}</td><td><code>${esc(e.args.map(json).join(', '))}</code></td><td><code>${esc(json(e.expected))}</code></td></tr>`).join('')}
      </tbody></table>
    </div>
    <div class="edx">
      <div class="bar"><b>solution.py</b><span class="ar-clock" id="arClock">${clock((m.deadlineAt - Date.now()) / 1000)}</span>
        <button class="btn ar-run" id="arRun">${ico('play')}Chạy thử</button>
        <button class="btn run" id="arSubmit">${ico('send')}Nộp bài</button>
        ${m.offline ? '' : '<button class="btn ghost ar-final" id="arFinalize" title="Không nộp thêm; trận kết thúc khi cả hai đã chốt">Chốt bài</button>'}</div>
      <div class="ar-ed"><pre class="gut" id="arGut" aria-hidden="true"></pre><textarea id="arCode" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Mã Python của bạn">${esc(code)}</textarea></div>
      ${m.offline ? '' : `<div class="ar-review-options">
        <p>Trận kết thúc khi <b>cả hai đã chốt bài</b> (đúng hết test, hết lượt nộp, hoặc bấm “Chốt bài”). Máy phân định bằng bài tốt nhất: đúng nhiều test hơn → <b>Big O thời gian</b> → Big O bộ nhớ → chạy nhanh hơn → tốn ít bộ nhớ hơn.</p></div>`}
      <div class="out ar-out" id="arOut">${outHTML(s)}</div>
    </div>
  </div>`;
}
function scoreHTML(s) {
  const m = s.match, o = m.opponent, T = m.problem.testCount;
  const left = m.deadlineAt ? (m.deadlineAt - Date.now()) / 1000 : 0;
  const bar = (n) => `<div class="prog"><i style="width:${Math.round((n / T) * 100)}%"></i></div>`;
  return `<div class="ar-side ar-me"><span class="av" style="background:var(--amber)">${esc(initials(s.me.name || 'Bạn'))}</span>
      <div><b>Bạn <small>${s.me.rating}</small></b>${bar(m.myBestPassed)}<small>${m.myBestPassed}/${T} test · nộp ${m.mySubmissionCount}/${E.MAX_SUBMISSIONS}${m.meDone ? ' · <span class="ar-done">đã chốt</span>' : ''}</small></div></div>
    <div class="ar-mid"><span class="ar-big${left <= 60 ? ' low' : ''}" id="arBigClock">${clock(left)}</span>${
      m.meDone && o.done ? '<span class="ar-judging"><span class="ar-spin"></span>Đang đo Big O để phân định…</span>'
      : m.meDone ? '<span class="ar-judging">Đã chốt · chờ đối thủ</span>'
      : '<button class="ar-link" id="arForfeit">Đầu hàng</button>'}</div>
    <div class="ar-side op"><span class="av" style="background:${o.color}">${esc(initials(o.name))}</span>
      <div><b>${esc(o.name)} <small>${o.rating}</small></b>${bar(o.bestPassed)}<small>${o.bestPassed}/${T} test · nộp ${o.submissionCount} lần${o.done ? ' · <span class="ar-done">đã chốt</span>' : ''}</small></div></div>`;
}
function outHTML(s) {
  const m = s.match;
  const parts = [];
  if (runOut) parts.push(runOut);
  const subs = m.submissions;
  if (subs.length) {
    parts.push(`<small>Bài đã nộp</small><ul class="ar-subs">${subs.map((x, i) => `<li class="${x.status}">
      <span class="n">#${subs.length - i}</span>
      ${x.status === 'pending' ? '<span class="ar-spin"></span><span>Đang chấm…</span>'
        : x.status === 'graded' ? `<span class="sc ${x.passed === x.total ? 'full' : ''}">${x.passed}/${x.total}</span><span>${x.publicResults.filter((r) => r.passed).length}/${x.publicResults.length} công khai · ${x.hiddenPassed}/${x.hiddenTotal} ẩn</span>`
        : `<span class="sc bad">${x.status === 'rejected' ? 'Bị từ chối' : 'Lỗi'}</span><span>${esc(x.message || '')}</span>`}
      <span class="t">${new Date(x.createdAt).toLocaleTimeString('vi-VN', { hour12: false })}</span></li>`).join('')}</ul>`);
  }
  if (!parts.length) parts.push(`<small>Kết quả</small><pre class="ar-hint">Chạy thử: chạy 3 ví dụ công khai, không tính lượt.\nNộp bài: chấm cả test ẩn.${COARSE.matches ? '' : ' Ctrl+Enter để chạy thử.'}</pre>`);
  return parts.join('');
}
function updateMatch(s) {
  const sc = $('#arScore'); if (sc) { sc.innerHTML = scoreHTML(s); $('#arForfeit')?.addEventListener('click', onForfeit); }
  const out = $('#arOut'); if (out) out.innerHTML = outHTML(s);
}

/* ---------- kết quả ---------- */
function resultHTML(s) {
  const m = s.match, r = m.result, o = m.opponent;
  const kind = r.isDraw ? 'draw' : r.winnerId === s.me.id ? 'win' : 'loss';
  const title = { win: 'Bạn thắng!', loss: 'Bạn thua', draw: 'Hoà' }[kind];
  return `<div class="ar-result ${kind}">
    <div class="ar-rays" aria-hidden="true"></div>
    <div class="eyebrow">${esc(m.problemMeta.title)} · ${REASON[r.endReason]}</div>
    <h2>${title}</h2>
    <div class="ar-vs"><div><span class="av" style="background:var(--amber)">${esc(initials(s.me.name || 'Bạn'))}</span><b>${r.myBestPassed}/${r.total}</b><small>Bạn</small></div>
      <span class="x">vs</span>
      <div><span class="av" style="background:${o.color}">${esc(initials(o.name))}</span><b>${r.opponentBestPassed}/${r.total}</b><small>${esc(o.name)}</small></div></div>
    <div class="ar-gain" id="arGain">${gainHTML(s)}</div>
    ${r.judge ? judgeHTML(r, o) : ''}
    ${r.unscored && !r.practice ? '<p>Đầu hàng quá sớm hoặc người thắng chưa đúng test nào nên không cộng trừ điểm.</p>' : ''}
    ${m.offline ? '' : '<div class="ar-bigo" id="arBigO" aria-live="polite"><p class="ar-bigo-wait"><span class="ar-spin"></span>Máy đang đo Big O của hai bài…</p></div>'}
    <div class="ar-cta">${m.offline ? '' : '<button class="btn ar-go" id="arReview">Đối chiếu bài làm</button>'}<button class="btn ghost" id="arAgain">${ico('play')}Đấu trận mới</button><button class="btn ghost" id="arLobby">Về sảnh</button></div>
  </div>`;
}

/** "Thắng nhờ …": tiêu chí đã phân định thắng thua (server: arena-scoring.ts judgeBest). */
function judgeHTML(r, o) {
  const j = r.judge, me = j.mine, op = j.opponent;
  const num = (n, d = 2) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d }).format(n);
  const at = j.n ? ` ở n = ${num(j.n, 0)}` : ' trên bộ test';
  const why = {
    tests: `đúng nhiều test hơn (${me.passed} so với ${op.passed})`,
    'bigO-time': `Big O thời gian tốt hơn (${me.time} so với ${op.time})`,
    'bigO-space': `Big O bộ nhớ tốt hơn (${me.space} so với ${op.space})`,
    runtime: `chạy nhanh hơn${at} (${num(me.ms ?? 0, 3)} ms so với ${num(op.ms ?? 0, 3)} ms)`,
    memory: `tốn ít bộ nhớ hơn${at} (${num((me.bytes ?? 0) / 1024, 1)} KiB so với ${num((op.bytes ?? 0) / 1024, 1)} KiB)`,
    earlier: 'đạt kết quả đó sớm hơn (các chỉ số khác ngang nhau)',
  }[j.decidedBy];
  if (r.isDraw || !why) return '<p class="ar-why">Hoà: hai bài ngang nhau ở mọi tiêu chí.</p>';
  const iWon = r.winnerId !== o.id;
  // why viết theo phía "mình"; người thắng là đối thủ thì đảo hai vế cho đúng
  const flip = (t) => t.replace(/\((.+) so với (.+)\)/, '($2 so với $1)');
  return `<p class="ar-why"><b>${iWon ? 'Bạn' : esc(o.name)}</b> thắng nhờ ${esc(iWon ? why : flip(why))}.</p>`;
}

/**
 * Khung Big O ở màn kết quả: máy đo bài tốt nhất của hai bên NGAY khi trận kết thúc (server, ~1–5 s);
 * hỏi lại mỗi 2 s tới khi có số đo (tối đa ~40 s) rồi hiện thời gian / bộ nhớ của cả hai.
 */
async function loadBigO(matchId) {
  const box = () => $('#arBigO');
  for (let tries = 0; tries < 20 && box(); tries++) {
    let r;
    try {
      r = await arenaApi.review(matchId);
    } catch {
      await new Promise((ok) => setTimeout(ok, 2000));
      continue;
    }
    const el = box();
    if (!el) return;
    const sides = [r.mine, r.opponent].filter(Boolean);
    const measuring = sides.some((x) => ['pending', 'queued'].includes(x.submission?.complexityStatus));
    el.innerHTML = bigOResultHTML(r, measuring);
    if (!measuring) return;
    await new Promise((ok) => setTimeout(ok, 2000));
  }
}
function bigOResultHTML(r, measuring) {
  // Nhãn Big O + dòng nhỏ mức tin cậy (không chen vào nhãn)
  const one = (sub, kind) => {
    const g = sub.complexity?.[kind];
    return g ? `<code>${esc(g.label)}</code>${g.confidence === 'cao' ? '' : `<small>tin cậy ${esc(g.confidence)}</small>`}` : `<code>${esc(bigO(sub, kind))}</code>`;
  };
  const cell = (side) => {
    const sub = side?.submission;
    if (!sub) return { time: `<code>${side?.unavailable === 'private' ? 'Không chia sẻ' : 'Chưa nộp'}</code>`, space: '' };
    return { time: one(sub, 'time'), space: one(sub, 'space') };
  };
  const me = cell(r.mine), op = cell(r.opponent);
  const tm = r.mine?.submission?.complexity?.time, to = r.opponent?.submission?.complexity?.time;
  const verdict = tm && to && tm.rank !== to.rank
    ? `<p class="ar-bigo-verdict">${tm.rank < to.rank ? 'Bài bạn' : `Bài của ${esc(r.opponent?.name || 'đối thủ')}`} có độ phức tạp thời gian tốt hơn.</p>` : '';
  return `<div class="ar-bigo-head">Big O do máy đo${measuring ? ' <span class="ar-spin"></span>' : ''}</div>
    <div class="ar-bigo-grid">
      <span></span><b>Thời gian</b><b>Bộ nhớ</b>
      <span>Bạn</span><div>${me.time}</div><div>${me.space}</div>
      <span>${esc(r.opponent?.name || 'Đối thủ')}</span><div>${op.time}</div><div>${op.space}</div>
    </div>${verdict}`;
}

/** Big O do máy đo cho một bài nộp; kèm mức tin cậy. Bài cũ có thể còn Big O người chơi tự khai. */
function bigO(s, kind) {
  const g = s.complexity?.[kind];
  if (g) return `${g.label}${g.confidence === 'cao' ? '' : ` (tin cậy ${g.confidence})`}`;
  if (s.complexityStatus === 'pending' || s.complexityStatus === 'queued') return 'Đang đo…';
  if (s.complexityStatus === 'skipped') return 'Chưa đo (máy đang bận chấm bài)';
  if (s.complexityStatus === 'failed') return 'Không đo được';
  const declared = kind === 'time' ? s.timeComplexity : s.spaceComplexity;
  if (declared) return `${declared} (tự khai)`;
  // Bài chỉ trượt vì quá giờ vẫn được đo, nên trượt mà không có số đo nghĩa là có đáp án sai.
  return s.passed === s.total ? 'Chưa đo được' : 'Không đo (có test sai)';
}
/** Chi tiết số đo Big O của một bên: các cỡ n và thời gian / bộ nhớ ở mỗi cỡ. */
function probeHTML(side, number) {
  const c = side?.submission?.complexity;
  if (!c?.points?.length) return '';
  const pts = c.points.map((p) => p.error
    ? `<tr><td>${number(p.n, 0)}</td><td colspan="2">dừng: ${esc(p.error === 'gen' ? 'không sinh được đầu vào' : p.error)}</td></tr>`
    : `<tr><td>${number(p.n, 0)}</td><td>${number(p.ms, 3)} ms</td><td>${number((p.bytes ?? 0) / 1024, 1)} KiB</td></tr>`).join('');
  return `<details class="ar-probe"><summary>Số đo Big O (${esc(c.sizeLabel)})${c.stoppedEarly ? ' · dừng sớm vì quá chậm' : ''}</summary>
    <table class="ar-ex"><thead><tr><th>n</th><th>Thời gian</th><th>Bộ nhớ</th></tr></thead><tbody>${pts}</tbody></table></details>`;
}

function reviewHTML(r) {
  const sides = [r.mine, r.opponent];
  const submissions = sides.map((side) => side?.submission);
  const number = (n, d = 2) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d }).format(n);
  // Số đo đủ bộ test (bản cũ không có testCount = đủ). Chỉ số đo đủ bộ mới đem so hơn/kém.
  const full = (s) => !!s?.metrics && (s.metrics.testCount == null || s.metrics.total == null || s.metrics.testCount === s.metrics.total);
  const part = (s) => (full(s) ? '' : ` <small class="ar-dim">(đo trên ${s.metrics.testCount}/${s.metrics.total} test chạy xong)</small>`);
  const cmpMetric = (s, k) => (full(s) ? s.metrics[k] : undefined);
  // [nhãn, cách hiện, số để so (nhỏ hơn là tốt hơn; null = không so)]
  const rows = [
    ['Test đạt', (s) => `${s.passed}/${s.total}`, (s) => -s.passed],
    ['Big O thời gian · máy đo', (s) => bigO(s, 'time'), (s) => s.complexity?.time?.rank],
    ['Big O bộ nhớ · máy đo', (s) => bigO(s, 'space'), (s) => s.complexity?.space?.rank],
    ['Tổng thời gian chạy', (s) => s.metrics ? `${number(s.metrics.totalRunMs)} ms${part(s)}` : 'Không đo được (mọi test hết giờ hoặc lỗi)', (s) => cmpMetric(s, 'totalRunMs')],
    ['Bộ nhớ Python đỉnh', (s) => s.metrics ? `${number(s.metrics.peakPythonBytes / 1024, 1)} KiB${part(s)}` : 'Không đo được (mọi test hết giờ hoặc lỗi)', (s) => cmpMetric(s, 'peakPythonBytes')],
  ];
  // Đánh dấu bên tốt hơn khi cả hai có số đo và chênh nhau rõ (> 5 %, tránh nhiễu đo).
  const better = (key) => {
    if (!key || !submissions[0] || !submissions[1]) return -1;
    const [a, b] = submissions.map(key);
    if (typeof a !== 'number' || typeof b !== 'number' || a === b) return -1;
    // Hạng Big O và số test là số nguyên: khác nhau là khác thật; số đo thời gian/bộ nhớ thì bỏ qua chênh ≤ 5 %.
    const exact = key === rows[0][2] || key === rows[1][2] || key === rows[2][2];
    if (!exact && Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * 0.05) return -1;
    return a < b ? 0 : 1;
  };
  const [me, op] = submissions;
  const opName = r.opponent?.name || 'Đối thủ';
  const verdict = [];
  if (me && op) {
    const ta = me.complexity?.time, tb = op.complexity?.time;
    if (ta && tb && ta.rank !== tb.rank) verdict.push([ta.rank < tb.rank ? 'ok' : '', `${ta.rank < tb.rank ? 'Bài bạn' : `Bài của ${esc(opName)}`} có độ phức tạp thời gian tốt hơn: ${esc(ta.rank < tb.rank ? ta.label : tb.label)} so với ${esc(ta.rank < tb.rank ? tb.label : ta.label)}`]);
    if (me.passed !== op.passed) verdict.push([me.passed > op.passed ? 'ok' : '', `${me.passed > op.passed ? 'Bạn' : esc(opName)} đúng nhiều test hơn (${Math.max(me.passed, op.passed)} so với ${Math.min(me.passed, op.passed)})`]);
    const a = cmpMetric(me, 'totalRunMs'), b = cmpMetric(op, 'totalRunMs');
    if (a > 0 && b > 0 && Math.abs(a - b) > Math.max(a, b) * 0.05) verdict.push([a < b ? 'ok' : '', `${a < b ? 'Bài bạn' : `Bài của ${esc(opName)}`} chạy nhanh hơn ${number(Math.max(a, b) / Math.min(a, b), 1)}×`]);
    const x = cmpMetric(me, 'peakPythonBytes'), y = cmpMetric(op, 'peakPythonBytes');
    if (x > 0 && y > 0 && Math.abs(x - y) > Math.max(x, y) * 0.05) verdict.push([x < y ? 'ok' : '', `${x < y ? 'Bài bạn' : `Bài của ${esc(opName)}`} tốn ít bộ nhớ hơn ${number(Math.max(x, y) / Math.min(x, y), 1)}×`]);
  }
  const where = { remote: 'sandbox Docker trên máy chủ', docker: 'sandbox Docker trên máy chủ', pyodide: 'Pyodide trên máy chủ' }[me?.sandbox || op?.sandbox] || 'máy chủ';
  return `<p class="ar-review-title">${esc(r.problemTitle)}<small>· chấm bằng ${where}</small></p>
    ${verdict.length ? `<div class="ar-verdict">${verdict.map(([c, t]) => `<span class="${c}">${t}</span>`).join('')}</div>` : ''}
    <table class="ar-ex ar-review-table"><thead><tr><th scope="col">Chỉ số</th><th scope="col">Bạn</th><th scope="col">${esc(opName)}</th></tr></thead>
    <tbody>${rows.map(([label, show, key]) => { const w = better(key); return `<tr><th scope="row">${label}</th>${submissions.map((s, i) => `<td${w === i ? ' class="ar-better"' : ''}>${s ? esc(show(s)) : '—'}${w === i ? ' <small>tốt hơn</small>' : ''}</td>`).join('')}</tr>`; }).join('')}</tbody></table>
    <p><b>Big O do máy đo</b>: sandbox chạy <code>solve</code> với đầu vào lớn dần (n tăng gấp đôi tới 32 000, đầu vào kiểu xấu nhất), đo thời gian và bộ nhớ Python (<code>tracemalloc</code>) ở từng cỡ rồi xem chúng tăng nhanh cỡ nào — đây là ước lượng thực nghiệm. Bài quá chậm thì máy dừng sớm. "O(n) / O(n log n)": ở các cỡ n này hai lớp chỉ chênh ~10 %, ngang nhiễu đo, nên máy không tách được; tương tự "O(1) / O(log n)" khi mỗi lần chạy chỉ vài micro giây. "Tổng thời gian chạy" và "Bộ nhớ Python đỉnh" đo trên chính bộ test, kể cả test trả sai; test hết giờ hoặc lỗi thì không có số đo nên được ghi rõ "đo trên x/y test", và chỉ hai bài chạy đủ bộ test mới được so nhanh/chậm.</p>
    <div class="ar-review-code">${sides.map((side, i) => `<section><h3>${i === 0 ? 'Bài của bạn' : `Bài của ${esc(side?.name || 'đối thủ')}`}</h3>
      ${side?.submission ? `<pre><code>${esc(side.submission.code)}</code></pre>${probeHTML(side, number)}` : `<p>${side?.unavailable === 'private' ? 'Bài nộp chưa được chia sẻ.' : side?.pending ? 'Bài đang được chấm.' : 'Chưa có bài nộp.'}</p>`}
    </section>`).join('')}</div>
    ${sides.some((s) => s?.pending) ? '<p>Có bài đang chấm. <button class="btn ghost" type="button" data-review-retry>Tải lại</button></p>'
      : sides.some((s) => ['pending', 'queued'].includes(s?.submission?.complexityStatus)) ? '<p>Máy đang đo Big O, bảng tự cập nhật sau vài giây. <button class="btn ghost" type="button" data-review-retry>Tải lại</button></p>' : ''}`;
}

function openReview(id) {
  if (!root || $('#arReviewDialog')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'ar-review-dialog';
  dialog.id = 'arReviewDialog';
  dialog.setAttribute('aria-labelledby', 'arReviewHeading');
  dialog.innerHTML = `<header><h2 id="arReviewHeading">Đối chiếu bài làm</h2><form method="dialog"><button class="btn ghost" autofocus>Đóng</button></form></header>
    <div class="ar-review-body" aria-live="polite"></div>`;
  root.append(dialog);
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  const body = dialog.querySelector('.ar-review-body');
  let tries = 0;
  const load = async () => {
    if (!tries) body.textContent = 'Đang tải bài làm…';
    try {
      const r = await arenaApi.review(id);
      body.innerHTML = reviewHTML(r);
      // Big O đo ở nền sau khi chấm: tự hỏi lại vài lần cho tới khi có số đo (hộp còn mở).
      const measuring = [r.mine, r.opponent].some((x) => ['pending', 'queued'].includes(x?.submission?.complexityStatus));
      if (measuring && tries++ < 6) setTimeout(() => { if (dialog.isConnected) void load(); }, 2500);
    } catch (e) {
      body.innerHTML = `<p>${esc(describe(e))}</p><button class="btn ghost" type="button" data-review-retry>Thử lại</button>`;
    }
    body.querySelector('[data-review-retry]')?.addEventListener('click', load);
  };
  dialog.showModal();
  void load();
}

function gainHTML(s) {
  const r = s.match.result;
  if (r.practice) return '<span class="pill glass">Trận luyện với máy · offline · không tính Elo</span>';
  return r.unscored ? '<span class="pill glass">Trận không tính điểm</span>'
    : `<span class="pill glass ${r.myRatingDelta >= 0 ? 'up' : 'down'}"><b>${delta(r.myRatingDelta)}</b>&nbsp;Elo → ${s.me.rating}</span><span class="pill glass"><b>+${r.myXp}</b>&nbsp;XP</span>`;
}

/* ================= sự kiện ================= */
function wire(v, s) {
  if (v === 'quiz') {
    wireConn(); wireMode(); wireAccount();
    Q.mount($('#qzRoot'), { toast, playerName: ctx.playerName });
  } else if (v === 'lobby') {
    wireConn(); wireMode(); wireAccount();
    $('#arQueue').addEventListener('click', () => doAct(() => E.queue()));
    $('#arBot').addEventListener('click', () => startBot());
    bindLevelPicker(root);
    lockOnline(s);
    $('#arCreate').addEventListener('click', () => doAct(() => E.createRoom()));
    $('#arJoin').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const c = $('#arJoinCode').value.trim();
      if (c.length < 4) { toast('Mã phòng gồm 4–8 ký tự'); return; }
      doAct(() => E.joinRoom(c));
    });
    root.querySelectorAll('[data-at]').forEach((b) => b.addEventListener('click', () => {
      tab = b.dataset.at;
      root.querySelectorAll('[data-at]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      tabKey = ''; fillTab();
    }));
    tabKey = ''; fillTab();
  } else if (v === 'waiting') {
    $('#arCancel').addEventListener('click', () => doAct(() => src().cancel(), s.match.offline ? '' : s.match.isPublic ? 'Đã huỷ tìm trận' : 'Đã đóng phòng'));
    $('#arCopy')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(s.match.code); toast(`Đã chép mã phòng ${s.match.code}`); } catch { toast(`Mã phòng: ${s.match.code}`); }
    });
  } else if (v === 'match') {
    runOut = null;
    void warmUp();
    const ta = $('#arCode');
    const sync = () => { $('#arGut').textContent = Array.from({ length: ta.value.split('\n').length }, (_, i) => i + 1).join('\n'); };
    sync();
    ta.addEventListener('input', () => { sync(); saveDraft(s.match.id, ta.value); });
    ta.addEventListener('scroll', () => { $('#arGut').scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', onKey);
    $('#arRun').addEventListener('click', onRun);
    $('#arSubmit').addEventListener('click', onSubmit);
    $('#arFinalize')?.addEventListener('click', onFinalize);
    $('#arForfeit').addEventListener('click', onForfeit);
  } else if (v === 'result') {
    clearDraft(s.match.id);
    const off = !!s.match.offline;
    $('#arAgain').addEventListener('click', () => { src().dismiss(); if (off) startBot(); else doAct(() => E.queue()); });
    $('#arLobby').addEventListener('click', () => { src().dismiss(); });
    $('#arReview')?.addEventListener('click', () => openReview(s.match.id));
    if (!off) void loadBigO(s.match.id);
    const card = root.querySelector('.ar-result');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) card.animate([{ opacity: 0, transform: 'scale(.92) translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
}

/** Chạy một lệnh gọi server; khoá nút trong lúc chờ, lỗi thì báo bằng toast. */
async function doAct(fn, okMsg) {
  if (busy) return;
  busy = true;
  root?.querySelectorAll('.ar-lobby .btn, .ar-wait .btn').forEach((b) => { b.disabled = true; });
  try { await fn(); if (okMsg) toast(okMsg); } catch (e) { toast(e.message); }
  busy = false;
  root?.querySelectorAll('.ar-lobby .btn, .ar-wait .btn').forEach((b) => { b.disabled = false; });
  lockOnline(E.snapshot());
}
/** Không có máy chủ, hoặc đang là khách: khoá các nút đấu online, giữ nút đấu với máy.
 *  Khách bị máy chủ trả LOGIN_REQUIRED ở ghép / tạo phòng / vào phòng (ArenaService.assertMember) —
 *  khoá sẵn ở đây chỉ để không mời bấm một nút chắc chắn hỏng, và chỉ ra chỗ đăng nhập. Chưa biết
 *  người chơi là ai (identity null, lúc mới kết nối) thì chưa khoá: máy chủ vẫn chặn nếu là khách. */
function lockOnline(s) {
  const off = s.conn !== 'ok';
  const guest = E.identity()?.guest === true;
  root?.querySelectorAll('[data-online]').forEach((b) => {
    b.disabled = off || busy || guest;
    b.title = s.conn === 'error' ? 'Máy chủ Arena đang lỗi' : off ? 'Cần máy chủ Arena — đang offline' : guest ? 'Đăng nhập để đấu online' : '';
  });
  // Bộ chấm online chưa bật: khoá thêm các nút cần chấm (ghép, tạo phòng, vào phòng, thách đấu một đề).
  if (!off && s.graderReady === false) {
    root?.querySelectorAll('[data-online]').forEach((b) => { b.disabled = true; b.title = 'Máy chấm online chưa bật'; });
  }
  const gr = $('#arGrader'); if (gr) { const h = graderHTML(s); if (gr.dataset.k !== h) { gr.dataset.k = h; gr.innerHTML = h; } }
  const note = $('#arNeedLogin'); if (note) note.hidden = !guest;
}

function onKey(e) {
  const ta = e.target;
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); return e.shiftKey ? onSubmit() : onRun(); }
  if (e.key === 'Tab') {
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b, value: v } = ta;
    if (e.shiftKey) {
      const ls = v.lastIndexOf('\n', a - 1) + 1;
      const rm = v.slice(ls, ls + 4).match(/^ {1,4}/)?.[0].length || 0;
      if (rm) { ta.setRangeText('', ls, ls + rm, 'preserve'); ta.selectionStart = ta.selectionEnd = Math.max(ls, a - rm); }
    } else ta.setRangeText('    ', a, b, 'end');
    ta.dispatchEvent(new Event('input'));
  } else if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    const { selectionStart: a, selectionEnd: b, value: v } = ta;
    const line = v.slice(v.lastIndexOf('\n', a - 1) + 1, a);
    let ind = line.match(/^\s*/)[0];
    if (/:\s*$/.test(line)) ind += '    ';
    ta.setRangeText('\n' + ind, a, b, 'end');
    ta.dispatchEvent(new Event('input'));
  }
}

/** Điện thoại: khung kết quả nằm dưới ô soạn mã, ngoài màn. Gập bàn phím rồi cuộn tới nó. */
function thayKetQua() {
  if (COARSE.matches) $('#arCode')?.blur();
  $('#arOut')?.scrollIntoView({ block: 'nearest' });
}

async function onRun() {
  const s = snap(); const m = s.match;
  if (!m || m.status !== 'active' || busy) return;
  const p = m.problem;
  busy = true; setBtns();
  runOut = `<small>Chạy thử</small><pre class="ar-hint">${isLoaded() ? 'Đang chạy…' : 'Đang nạp Python (lần đầu mất vài giây)…'}</pre>`;
  updateMatch(snap()); thayKetQua();
  try {
    const r = await grade($('#arCode')?.value ?? '', p.examples, { perTestMs: 2000 });
    if (r.status !== 'graded') runOut = `<small>Chạy thử</small><pre class="ar-err">${r.status === 'rejected' ? 'Mã bị từ chối: ' : ''}${esc(r.message)}</pre>`;
    else runOut = `<small>Chạy thử · ${r.passed}/${r.total} ví dụ đúng (chưa tính lượt nộp)</small><ul class="ar-runs">${r.details.map((d) => `<li class="${d.passed ? 'ok' : 'no'}">
      <span class="k">${d.passed ? ico('check') : '✗'}</span><span><code>solve(${esc(d.args.map(json).join(', '))})</code>
      <small>${d.error ? `<em>${esc(d.error)}</em>` : `trả về <code>${esc(d.got ?? '')}</code>`}${d.passed ? '' : ` · mong đợi <code>${esc(json(d.expected))}</code>`}</small></span></li>`).join('')}</ul>`;
  } catch (e) {
    runOut = `<small>Chạy thử</small><pre class="ar-err">${esc(e.message)}</pre>`;
  }
  busy = false;
  if (view === 'match') { updateMatch(snap()); setBtns(); thayKetQua(); }
}

async function onSubmit() {
  const m = snap().match;
  if (!m || m.status !== 'active' || busy) return;
  const code = $('#arCode')?.value ?? '';
  busy = true; setBtns();
  try {
    const review = m.offline ? undefined : { shareForReview: true };
    const r = await src().submit(code, review);
    const x = r.submission;
    if (x.status === 'graded') toast(x.passed === x.total ? 'Đúng hết bộ test!' : `Đúng ${x.passed}/${x.total} test`);
    else toast(x.status === 'rejected' ? 'Mã bị từ chối khi kiểm tra' : (x.message || 'Có lỗi khi chấm'));
  } catch (e) {
    toast(e.message);
  }
  busy = false;
  if (view === 'match') { setBtns(); thayKetQua(); }
}

function onFinalize() {
  const m = snap().match; if (!m || m.status !== 'active' || m.meDone) return;
  const b = $('#arFinalize');
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Bấm lần nữa để chốt'; setTimeout(() => { if (b.isConnected && !snap().match?.meDone) { b.dataset.sure = ''; b.textContent = 'Chốt bài'; } }, 3000); return; }
  busy = true; setBtns();
  E.finalize()
    .then((r) => toast(r.match?.status === 'finished' ? 'Cả hai đã chốt — xem kết quả phân định' : 'Đã chốt bài · chờ đối thủ chốt'))
    .catch((e) => toast(e.message))
    .finally(() => { busy = false; setBtns(); });
}

function onForfeit() {
  const m = snap().match; if (!m || m.status !== 'active') return;
  const b = $('#arForfeit');
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Bấm lần nữa để đầu hàng'; setTimeout(() => { if (b.isConnected) { b.dataset.sure = ''; b.textContent = 'Đầu hàng'; } }, 3000); return; }
  src().forfeit().catch((e) => toast(e.message));
}

function setBtns() {
  const m = snap().match; if (!m || view !== 'match') return;
  const run = $('#arRun'), sub = $('#arSubmit'); if (!run || !sub) return;
  run.disabled = busy;
  const wait = m.lastSubmitAt ? Math.ceil((E.SUBMIT_GAP_MS - (Date.now() - m.lastSubmitAt)) / 1000) : 0;
  const left = E.MAX_SUBMISSIONS - m.mySubmissionCount;
  sub.disabled = busy || m.pending || wait > 0 || left <= 0 || m.meDone;
  sub.innerHTML = m.meDone ? 'Đã chốt bài' : m.pending ? '<span class="ar-spin"></span>Đang chấm' : left <= 0 ? 'Hết lượt nộp' : wait > 0 ? `Nộp lại sau ${wait}s` : `${ico('send')}Nộp bài`;
  const fin = $('#arFinalize');
  if (fin) { fin.disabled = busy || m.pending || m.meDone || m.mySubmissionCount === 0; if (m.meDone) fin.textContent = 'Đã chốt'; }
  const ed = $('#arCode'); if (ed) ed.readOnly = !!m.meDone;
}

/* nhịp 0,5 s: đồng hồ, nút */
function tickUI() {
  if (!root) return;
  const md = $('#arMode'); if (md) md.hidden = Q.hasLive(); // đang trong trận đoán output: không đổi chế độ
  root.classList.toggle('ar-live', view === 'quiz' && Q.hasLive());
  const m = snap().match;
  if (view === 'waiting' && m) { const el = $('#arWaitT'); if (el) { const t = Math.floor((Date.now() - m.createdAt) / 1000); el.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; } }
  if (view === 'match' && m?.deadlineAt) {
    const left = (m.deadlineAt - Date.now()) / 1000;
    const txt = clock(left);
    const a = $('#arClock'), b = $('#arBigClock');
    if (a) a.textContent = txt;
    if (b) { b.textContent = txt; b.classList.toggle('low', left <= 60); }
    setBtns();
  }
}

/* màn "VS" khi ghép xong */
function showVS(s) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const o = s.match.opponent;
  const d = document.createElement('div'); d.className = 'ar-vsfx';
  d.innerHTML = `<div class="l"><span class="av" style="background:var(--amber)">${esc(initials(s.me.name || 'Bạn'))}</span><b>Bạn</b><small>${s.me.rating}</small></div>
    <div class="bolt">VS</div>
    <div class="r"><span class="av" style="background:${o.color}">${esc(initials(o.name))}</span><b>${esc(o.name)}</b><small>${o.rating}</small></div>`;
  document.body.appendChild(d);
  d.animate([{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1900, easing: 'ease-out' }).finished.then(() => d.remove());
  d.querySelector('.l').animate([{ transform: 'translateX(-60vw)' }, { transform: 'none', offset: 0.3 }, { transform: 'translateX(-10px)' }], { duration: 1900, easing: 'cubic-bezier(.22,1,.36,1)' });
  d.querySelector('.r').animate([{ transform: 'translateX(60vw)' }, { transform: 'none', offset: 0.3 }, { transform: 'translateX(10px)' }], { duration: 1900, easing: 'cubic-bezier(.22,1,.36,1)' });
  d.querySelector('.bolt').animate([{ transform: 'scale(3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.35 }, { transform: 'scale(1.1)' }], { duration: 1900, easing: 'cubic-bezier(.3,1.4,.5,1)' });
}
