import { arenaApi, describe, hasSession, whoAmI, account, identity } from './api.js';

export const SUBMIT_GAP_MS = 10_000;
export const MAX_SUBMISSIONS = 10;
const POLL_MS = 3000, POLL_HIDDEN_MS = 5000, IDLE_MS = 30_000, RETRY_MS = 10_000;

export class ArenaError extends Error {
  constructor(message, code, retryAfter) { super(message); this.code = code; this.retryAfter = retryAfter; }
}
const wrap = (e) => new ArenaError(describe(e), e?.code, e?.retryAfter);

const COLORS = ['#e4a33a', '#7b8bb5', '#c0773e', '#4f8a7a', '#b25b7c', '#5b6fb0', '#a0607a', '#5d8a4f', '#8a6bb0', '#3f7f9a'];
export const colorFor = (id) => COLORS[Math.abs(Number(id) || 0) % COLORS.length];

const S = {
  conn: 'idle',
  error: null,
  errStatus: null,
  requestId: null,
  started: false,
  playerName: '',
  offset: 0,
  me: { id: null, name: '', rating: 1000, wins: 0, losses: 0, draws: 0, rank: null },
  graderReady: true,
  daHoc: null,
  problems: [],
  history: [],
  board: [],
  raw: null,
  subs: [],
  pending: false,
};
let nextNet = 0, inflight = false, starting = null;

const subs = new Set();
function emit() { subs.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); }
export function subscribe(f) { subs.add(f); return () => subs.delete(f); }

const t = (iso) => { const v = Date.parse(iso ?? ''); return Number.isFinite(v) ? v - S.offset : null; };
function clockFrom(serverTime) { const v = Date.parse(serverTime ?? ''); if (Number.isFinite(v)) S.offset = v - Date.now(); }

function applyMatch(m, serverTime) {
  clockFrom(serverTime);
  const prev = S.raw;
  if (!m || m.status === 'cancelled') { S.raw = null; S.subs = []; return; }
  if (prev?.id !== m.id) S.subs = [];
  S.raw = m;
  if (m.me) { S.me.id = m.me.id; S.me.name = m.me.name; if (m.status !== 'finished') S.me.rating = m.me.rating; }
  if (m.status === 'finished' && prev?.status !== 'finished') void afterFinish(m.id);
}
async function afterFinish(id) {
  await Promise.allSettled([loadMe(), loadLists(), loadSubs(id)]);
  emit();
}
const num = (v, d) => (Number.isFinite(v) ? v : d);
function applyMe(r) {
  if (!r || !Number.isFinite(r.rating)) return;
  S.graderReady = r.graderReady !== false;
  S.daHoc = Array.isArray(r.lessonsDone) ? r.lessonsDone : null;
  Object.assign(S.me, { rating: r.rating, wins: num(r.wins, 0), losses: num(r.losses, 0), draws: num(r.draws, 0), rank: Number.isFinite(r.rank) ? r.rank : null, loaded: true });
}
const loadMe = () => arenaApi.me().then(applyMe);
async function loadSubs(id) {
  const list = await arenaApi.submissions(id);
  if (S.raw?.id === id) S.subs = list;
}
async function loadLists() {
  const [h, lb] = await Promise.all([arenaApi.history(20), arenaApi.leaderboard()]);
  S.history = Array.isArray(h?.items) ? h.items : [];
  const rows = Array.isArray(lb?.entries) ? lb.entries.slice() : [];
  if (lb?.me && !rows.some((e) => e.is_me)) rows.push(lb.me);
  S.board = rows;
}
async function loadProblems() {
  const p = await arenaApi.problems();
  S.problems = Array.isArray(p) ? p : [];
}

export { account, identity };

function hong(e) {
  S.conn = e?.status === 0 ? 'offline' : 'error';
  S.error = describe(e);
  S.errStatus = e?.status === 0 ? null : (e?.status ?? null);
  S.requestId = e?.requestId ?? null;
}
const hongKetNoi = () => S.conn === 'offline' || S.conn === 'error';

export function start({ quiet = false } = {}) {
  if (starting) return starting;
  if (!quiet) { S.conn = S.conn === 'ok' ? 'ok' : 'connecting'; S.error = null; S.errStatus = null; S.requestId = null; emit(); }
  starting = (async () => {
    try {
      const cur = await arenaApi.current();
      await Promise.all([loadMe(), loadProblems(), loadLists(), whoAmI().catch(() => null)]);
      if (!(S.raw?.status === 'finished' && !cur.match)) applyMatch(cur.match, cur.serverTime);
      if (S.raw && S.raw.status !== 'waiting') await loadSubs(S.raw.id).catch(() => {});
      S.conn = 'ok'; S.started = true;
    } catch (e) {
      hong(e);
    } finally {
      starting = null; nextNet = Date.now() + (hongKetNoi() ? RETRY_MS : POLL_MS); emit();
    }
  })();
  return starting;
}

async function net() {
  inflight = true;
  const m = S.raw;
  try {
    if (m && (m.status === 'waiting' || m.status === 'active')) {
      const env = await arenaApi.match(m.id);
      applyMatch(env.match, env.serverTime);
    } else if (!m) {
      const [cur] = await Promise.all([arenaApi.current(), loadMe()]);
      if (!S.raw) applyMatch(cur.match, cur.serverTime);
    }
    if (S.conn !== 'ok') { S.conn = 'ok'; S.error = null; S.errStatus = null; S.requestId = null; }
  } catch (e) {
    if (e?.status === 404 && m) { S.raw = null; S.subs = []; } else if (e?.status === 0 || e?.status >= 500) { hong(e); }
  } finally {
    inflight = false;
    const live = S.raw && (S.raw.status === 'waiting' || S.raw.status === 'active');
    nextNet = Date.now() + (live ? (document.hidden ? POLL_HIDDEN_MS : POLL_MS) : IDLE_MS);
    emit();
  }
}

export function poll() {
  if (!S.started) {
    if (!starting && hasSession() && S.conn === 'idle') void start();
    else if (!starting && hongKetNoi() && Date.now() >= nextNet) void start({ quiet: true });
  } else if (!inflight && !starting && Date.now() >= nextNet) void net();
  return snapshot();
}

export function snapshot() {
  return { conn: S.conn, error: S.error, errStatus: S.errStatus, requestId: S.requestId, graderReady: S.graderReady, daHoc: S.daHoc, me: { ...S.me }, match: view() };
}
function view() {
  const m = S.raw; if (!m) return null;
  const p = m.problem;
  const T = p?.testCount ?? null;
  const r = m.result;
  const list = S.subs.map((x) => ({ ...x, createdAt: t(x.createdAt) }));
  if (S.pending) list.unshift({ id: 'pending', status: 'pending', createdAt: Date.now(), publicResults: [] });
  return {
    id: m.id, code: m.code, status: m.status, isPublic: m.isPublic, role: m.role,
    createdAt: t(m.createdAt), startedAt: t(m.startedAt), deadlineAt: t(m.deadlineAt), finishedAt: t(m.finishedAt),
    opponent: m.opponent ? { ...m.opponent, color: colorFor(m.opponent.id) } : null,
    mySubmissionCount: m.mySubmissionCount, myBestPassed: m.myBestPassed,
    meDone: !!m.me?.done,
    lastSubmitAt: list.find((x) => x.status !== 'pending')?.createdAt ?? null,
    pending: S.pending,
    submissions: list,
    problem: p, fit: m.fit ?? null,
    problemMeta: p ? { id: p.id, title: p.title, difficulty: p.difficulty, durationSec: p.durationSec } : null,
    result: r ? { ...r, total: T, unscored: !r.isDraw && r.myRatingDelta === 0 && r.opponentRatingDelta === 0 && r.myXp === 0 } : null,
  };
}
export const problems = () => S.problems.slice();
export const history = () => S.history.map((x) => ({ ...x, finishedAt: Date.parse(x.finishedAt), unscored: x.outcome !== 'draw' && x.ratingDelta === 0 && x.xp === 0 }));
export const leaderboard = () => S.board.map((e) => ({ id: e.id, name: e.name, rating: e.value, rank: e.rank, wins: e.wins, losses: e.losses, draws: e.draws, isMe: e.is_me, color: colorFor(e.id) }));

async function act(fn) {
  try {
    const env = await fn();
    applyMatch(env.match, env.serverTime);
    nextNet = Date.now() + POLL_MS;
    return snapshot();
  } catch (e) {
    if (e?.code === 'ALREADY_IN_MATCH' || e?.code === 'MATCH_NOT_ACTIVE' || e?.code === 'MATCH_NOT_WAITING') nextNet = 0;
    throw wrap(e);
  } finally { emit(); }
}
export const queue = () => act(() => arenaApi.queue());
export const createRoom = (problemId) => act(() => arenaApi.createRoom(problemId));
export const joinRoom = (code) => act(() => arenaApi.joinRoom(String(code || '').trim().toUpperCase()));
export function cancel() { const m = S.raw; if (!m) return Promise.resolve(snapshot()); return act(() => arenaApi.cancel(m.id)); }
export function forfeit() {
  const m = S.raw; if (!m || m.status !== 'active') return Promise.reject(new ArenaError('Trận không còn diễn ra.', 'MATCH_NOT_ACTIVE'));
  return act(() => arenaApi.forfeit(m.id));
}
export function finalize() {
  const m = S.raw; if (!m || m.status !== 'active') return Promise.reject(new ArenaError('Trận không còn diễn ra.', 'MATCH_NOT_ACTIVE'));
  return act(() => arenaApi.finalize(m.id));
}
export function dismiss() { if (S.raw && S.raw.status !== 'waiting' && S.raw.status !== 'active') { S.raw = null; S.subs = []; nextNet = 0; emit(); } }

export async function submit(code, review) {
  const m = S.raw;
  if (!m || m.status !== 'active') throw new ArenaError('Trận không còn diễn ra (đã hết giờ hoặc kết thúc).', 'MATCH_NOT_ACTIVE');
  if (typeof code !== 'string' || !code.trim()) throw new ArenaError('Chưa có mã để nộp.', 'INVALID_CODE');
  if (S.pending) throw new ArenaError('Bài trước đang được chấm.', 'SUBMIT_PENDING');
  S.pending = true; emit();
  try {
    const r = await arenaApi.submit(m.id, code, review);
    if (S.raw?.id === m.id) S.subs = [r.submission, ...S.subs.filter((x) => x.id !== r.submission.id)];
    applyMatch(r.match, r.serverTime);
    return { submission: r.submission, ...snapshot() };
  } catch (e) {
    if (e?.code === 'MATCH_NOT_ACTIVE') nextNet = 0;
    throw wrap(e);
  } finally {
    S.pending = false; nextNet = Math.min(nextNet, Date.now() + POLL_MS); emit();
  }
}

export function setPlayerName(name) {
  const n = String(name || '').trim(); if (!n) return;
  S.playerName = n;
}
