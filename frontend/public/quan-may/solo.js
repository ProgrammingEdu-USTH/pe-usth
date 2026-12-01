/* Quán Mây: the phase where the learner's own code drives the picture, then writes one alone.
   An episode joins by registering QM.solo[id] = { tasks: [watch, alone] } (see solo-ep7.js);
   a case may register one task to write alone. Python runs in the site's own worker
   (/static/js/ide.worker.js), SQL in sql-worker.js; nothing is loaded before the first run,
   and no code or text ever leaves the browser. */
(() => {
'use strict';
const QM = window.QuanMay;
const { S, save, persist, h, btn, O, T, rich, later, onLeave, calm } = QM.lib;

const MARK = '@@QM@@';

/* Runs inside Python. It executes the learner's file once per case, watching which lines run
   and which list positions are read, and prints one line of JSON for the page to draw. */
const HARNESS = `
import ast, contextlib, io, json, sys

_SRC = __SRC__
_FN = __FN__
_WATCH = __WATCH__
_BANNED = __BANNED__
DATA = json.loads(__DATA__)
_FILE = "bai_lam.py"


class _Stop(BaseException):
    pass


class Seen:
    """A read-only list that remembers which positions were looked at."""

    def __init__(self, data, log, cap=None):
        self._data, self._log, self._cap, self.seen = data, log, cap, set()

    def __len__(self):
        return len(self._data)

    def __getitem__(self, i):
        if isinstance(i, slice):
            raise TypeError("QM:slice")
        value = self._data[i]
        k = i % len(self._data)
        if k not in self.seen:
            self.seen.add(k)
            if self._cap and len(self.seen) > self._cap:
                raise _Stop("reads")
        self._log(["r", k])
        return value


__SETUP__


def _line_of(error):
    line, tb = None, error.__traceback__
    while tb:
        if tb.tb_frame.f_code.co_filename == _FILE:
            line = tb.tb_lineno
        tb = tb.tb_next
    return line


def _banned():
    for node in ast.walk(ast.parse(_SRC, _FILE)):
        names = []
        if isinstance(node, ast.Import):
            names = [a.name for a in node.names]
        elif isinstance(node, ast.ImportFrom):
            names = [node.module or ""]
        elif isinstance(node, ast.Constant) and isinstance(node.value, str):
            names = [node.value]
        for name in names:
            if name.split(".")[0] in _BANNED:
                return name
    return None


def _run(case):
    events, count = [], [0]

    def log(event):
        if case["trace"] and len(events) < case.get("events", 200):
            events.append(event)

    def local(frame, event, arg):
        if event == "line":
            count[0] += 1
            if count[0] > case.get("lines", 20000):
                raise _Stop("lines")
            if case["trace"]:
                seen = frame.f_locals
                log(["l", frame.f_lineno, {n: seen[n] for n in _WATCH if type(seen.get(n)) is int}])
        return local

    def trace(frame, event, arg):
        return local if frame.f_code.co_filename == _FILE else None

    result, out = {"id": case["id"], "ok": False}, io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            scope = {"__name__": "bai_lam"}
            exec(compile(_SRC, _FILE, "exec"), scope)
            fn = scope.get(_FN)
            if not callable(fn):
                result["error"] = {"kind": "missing"}
            else:
                sys.settrace(trace)
                try:
                    # the task decides how to call the learner's function and fills in the verdict
                    case["play"](fn, log, result)
                finally:
                    sys.settrace(None)
    except _Stop as stop:
        result["error"] = {"kind": str(stop), "line": _line_of(stop)}
    except BaseException as error:
        kind = "slice" if str(error) == "QM:slice" else "error"
        result["error"] = {"kind": kind, "type": type(error).__name__, "known": type(error).__module__ == "builtins",
                           "msg": str(error)[:200], "line": _line_of(error)}
    finally:
        sys.settrace(None)
    result["trace"] = events
    result["out"] = out.getvalue()[:600]
    return result


def _main():
    try:
        banned = _banned()
    except SyntaxError as error:
        return {"error": {"kind": "syntax", "msg": str(error.msg)[:200], "line": error.lineno}, "cases": []}
    if banned:
        return {"error": {"kind": "banned", "msg": banned}, "cases": []}
    return {"cases": [_run(case) for case in CASES]}


print(${JSON.stringify(MARK)} + json.dumps(_main(), ensure_ascii=False))
`;

/* JSON.stringify of a string is also a Python string literal. */
const program = (task, source) => {
  const parts = {
    __SRC__: JSON.stringify(source), __FN__: JSON.stringify(task.fn), __WATCH__: JSON.stringify(task.watch || []),
    __BANNED__: JSON.stringify(task.banned || []), __DATA__: JSON.stringify(JSON.stringify(task.cases)), __SETUP__: task.setup,
  };
  return HARNESS.replace(/__(SRC|FN|WATCH|BANNED|DATA|SETUP)__/g, (key) => parts[key]);
};
function parse(stdout) {
  const line = String(stdout || '').split('\n').reverse().find((l) => l.startsWith(MARK));
  try { return line ? JSON.parse(line.slice(MARK.length)) : null; } catch { return null; }
}
const passed = (task, report) => !!report && !report.error && report.cases.length === task.cases.length && report.cases.every((c) => c.ok);

/* ---------- one worker per language, kept between runs ---------- */
const engine = (spawn) => {
  let worker = null, booted = null, queue = Promise.resolve();
  const stop = () => { if (worker) worker.terminate(); worker = null; booted = null; };
  /* One question, one answer, with a time limit; an endless program is only stopped from outside. */
  const ask = (message, wanted, limit) => new Promise((resolve, reject) => {
    const fail = (why) => { clearTimeout(timer); stop(); reject(new Error(why)); };
    const timer = setTimeout(() => fail('timeout'), limit);
    worker.onerror = () => fail('load');
    worker.onmessage = ({ data }) => {
      if (data.type === 'fatal') fail('load');
      else if (wanted(data)) { clearTimeout(timer); resolve(data.result); }
    };
    worker.postMessage(message);
  });
  function boot() {
    if (!booted) {
      worker = spawn();
      booted = ask({ type: 'warmup' }, (d) => d.type === 'ready', 90000).catch((e) => { stop(); throw new Error(e.message === 'timeout' ? 'load' : e.message); });
    }
    return booted;
  }
  const run = (message, onReady, limit) => {
    const job = queue.then(async () => {
      await boot();
      if (onReady) onReady();
      return ask({ type: 'run', ...message }, (d) => d.type === 'result' && d.loai === 'run', limit);
    });
    queue = job.catch(() => {});
    return job;
  };
  return { run, loaded: () => !!booted };
};
const Py = engine(() => new Worker('/static/js/ide.worker.js', { type: 'module' }));
const Sql = engine(() => new Worker('/quan-may/sql-worker.js'));

/* Either language answers with the same report: one verdict per case. */
const LANG = {
  python: {
    name: 'Python', label: O('Mã Python của bạn', 'Your Python code'),
    loading: O('Đang nạp Python (khoảng 6 MB, chỉ lần đầu)…', 'Loading Python (about 6 MB, first time only)…'),
    timeout: O('Quá 10 giây chưa xong nên đã dừng. Kiểm tra vòng lặp có thu hẹp dần không.', 'Stopped after 10 seconds. Check that your loop gets closer to the end.'),
    engine: Py,
    run: (task, source, onReady) => Py.run({ code: program(task, source) }, onReady, 10000)
      .then((result) => ({ report: parse(result.stdout), raw: (result.stderr || result.stdout || '').slice(-600) })),
  },
  sql: {
    name: 'SQL', label: O('Câu SQL của bạn', 'Your SQL query'),
    loading: O('Đang nạp SQLite (dưới 1 MB, chỉ lần đầu)…', 'Loading SQLite (under 1 MB, first time only)…'),
    timeout: O('Câu truy vấn chạy quá 5 giây nên đã dừng.', 'The query ran for more than 5 seconds and was stopped.'),
    engine: Sql,
    run: (task, source, onReady) => Sql.run({ sql: source, cases: task.cases.map(({ id, setup, want }) => ({ id, setup, want })), ordered: !!task.ordered }, onReady, 5000)
      .then((report) => ({ report })),
  },
};
const langOf = (task) => LANG[task.lang || 'python'];

/* ---------- the editor ---------- */
function editor(source, label, wrap, onchange, onrun) {
  /* Python keeps its lines unbroken (indentation carries meaning); a long query may wrap */
  const area = h('textarea', { class: 'editor' + (wrap ? ' wraps' : ''), 'aria-label': label, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', wrap: wrap ? 'soft' : 'off' });
  area.value = source;
  const fit = () => { area.rows = Math.max(9, area.value.split('\n').length + 1); };
  let leave = false;
  const put = (text) => { area.setRangeText(text, area.selectionStart, area.selectionEnd, 'end'); fit(); onchange(area.value); };
  area.addEventListener('input', () => { fit(); onchange(area.value); });
  area.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); onrun(); return; }
    /* Tab indents; Esc then Tab moves on, so a keyboard user is never trapped. */
    if (e.key === 'Escape') { leave = true; return; }
    if (e.key === 'Tab' && !e.shiftKey && !leave) { e.preventDefault(); put('    '); return; }
    if (e.key === 'Enter' && !e.shiftKey) {
      const before = area.value.slice(0, area.selectionStart).split('\n').pop();
      const indent = before.match(/^ */)[0] + (/:\s*(#.*)?$/.test(before) ? '    ' : '');
      if (indent) { e.preventDefault(); put('\n' + indent); }
    }
    if (e.key !== 'Shift') leave = false;
  });
  fit();
  return { el: area, set: (v) => { area.value = v; fit(); onchange(v); } };
}

/* Why a case failed, in words. */
function reason(task, c) {
  const own = task.why && task.why(c);
  if (own) return own;
  const e = c.error;
  if (e && e.kind === 'empty') return O('chưa có câu `SELECT` nào trả về kết quả', 'there is no `SELECT` that returns a result yet');
  if (e && e.kind === 'sql') return O(`SQLite báo: \`${e.msg}\``, `SQLite says: \`${e.msg}\``);
  if (!e && c.diff) {
    const d = c.diff;
    if (d.loai === 'so-cot') return O(`kết quả có **${d.nhanDuoc} cột**, đề cần ${d.mongDoi}`, `**${d.nhanDuoc} columns**, the task asks for ${d.mongDoi}`);
    if (d.loai === 'so-hang') return O(`kết quả có **${d.nhanDuoc} hàng**, đáng ra ${d.mongDoi}`, `**${d.nhanDuoc} rows**, expected ${d.mongDoi}`);
    return task.ordered ? O('đủ số hàng nhưng sai giá trị hoặc sai thứ tự', 'right row count, wrong values or wrong order') : O('đủ số hàng nhưng sai giá trị', 'right row count, wrong values');
  }
  if (!e) return c.right ? O(`đúng kết quả nhưng xem **${c.reads}** phần tử`, `right answer, but looked at **${c.reads}** items`) : O(`trả về \`${c.got}\`, chưa đúng`, `returned \`${c.got}\`, which is wrong`);
  if (e.kind === 'missing') return O(`không thấy hàm \`${task.fn}\``, `no function called \`${task.fn}\``);
  if (e.kind === 'lines') return O('chạy mãi không dừng', 'never stops');
  if (e.kind === 'reads') return O('xem quá nhiều phần tử', 'looks at far too many items');
  if (e.kind === 'slice') return O('có cắt lát danh sách; mỗi lần chỉ xem một phần tử', 'slices the list; look at one item at a time');
  return O(`lỗi ở dòng ${e.line || '?'}: \`${e.type}: ${e.msg}\``, `error on line ${e.line || '?'}: \`${e.type}: ${e.msg}\``);
}
function topError(error) {
  if (error.kind === 'syntax') return O(`Python chưa đọc được mã: dòng **${error.line || '?'}**, \`${error.msg}\`.`, `Python cannot read the code: line **${error.line || '?'}**, \`${error.msg}\`.`);
  return O(`Bài này để bạn tự viết, đừng dùng \`${error.msg}\`.`, `This one is yours to write: do not use \`${error.msg}\`.`);
}

/* ---------- the screen ---------- */
function view(ep, ui) {
  const run = ui.run, pack = QM.solo[ep.id];
  if (!run.draft || typeof run.draft !== 'object') run.draft = {};
  /* the last task is the one written alone; an episode has a watched one before it */
  const last = pack.tasks.length - 1;
  const tab = Math.min(last, run.soloTab === 1 ? 1 : 0);
  const task = pack.tasks[tab], alone = tab === last, lang = langOf(task);
  const solved = () => !!(S.solo[ep.id] && S.solo[ep.id].done);
  const passedTab = (i) => (i === last ? solved() : !!run.watched);
  const tabText = (t, i) => `${i + 1} · ${T(t.tab)}${passedTab(i) ? ' ✓' : ''}`;
  const exit = ui.exit || { label: QM.lib.UI.wrap, go: () => ui.go('debrief') };
  /* busy: a run is waiting for its answer; unfinished: its verdict, still waiting for the animation */
  let alive = true, timers = 0, busy = false, unfinished = null, ran = '';
  const started = Date.now();
  onLeave(() => { alive = false; });

  const goals = () => ui.goals(pack.tasks.map((t, i) => ({ ok: passedTab(i), label: t.goal })));
  const tabs = last ? h('div', { class: 'solo-tabs', role: 'tablist' }, pack.tasks.map((t, i) => h('button', {
    type: 'button', role: 'tab', 'aria-selected': String(i === tab), onclick: () => { run.soloTab = i; ui.go('solo'); },
  }, tabText(t, i)))) : null;

  const draft = () => (typeof run.draft[task.id] === 'string' ? run.draft[task.id] : T(task.starter));
  const code = editor(draft(), T(lang.label), task.lang === 'sql', (v) => { run.draft[task.id] = v; persist(); }, () => exec());
  const lines = h('ol', { class: 'solo-lines', hidden: true, 'aria-label': T(O('Mã đang chạy', 'Running code')) });
  const printed = h('pre', { class: 'solo-out', hidden: true });
  const status = h('p', { class: 'solo-status', 'aria-live': 'polite' });
  const picture = h('div', { class: 'solo-picture' });
  const list = h('ul', { class: 'solo-cases' });
  const hintBox = h('ol', { class: 'solo-hints' });

  const runButton = btn('▶ ' + T(alone ? O('Chấm bài', 'Grade it') : O('Chạy', 'Run')), () => exec(), 'primary');
  const editButton = btn('✎ ' + T(O('Sửa mã', 'Edit code')), () => edit(), 'ghost');
  const resetButton = btn(T(O('Về mã ban đầu', 'Start over')), () => { edit(); code.set(T(task.starter)); }, 'ghost');
  const hintButton = btn('', () => hint(), 'ghost');
  editButton.hidden = true;

  const shownHints = () => Math.min(task.hints.length, Number(run.draft[task.id + ':hints']) || 0);
  function drawHints() {
    const n = shownHints();
    hintBox.replaceChildren(...task.hints.slice(0, n).map((t) => h('li', { html: rich(T(t)) })));
    hintButton.textContent = n < task.hints.length ? `${T(O('Xin gợi ý', 'Ask for a hint'))} (${n}/${task.hints.length}) · −${QM.lib.money(60000)}` : T(O('Hết gợi ý', 'No more hints'));
    hintButton.disabled = n >= task.hints.length;
  }
  function hint() {
    if (shownHints() >= task.hints.length) return;
    run.draft[task.id + ':hints'] = shownHints() + 1;
    if (alone) S.hinted[ep.id] = (Number(S.hinted[ep.id]) || 0) + 1;
    QM.log('Resource.View', `${ep.id}/${task.id}`, { resource: 'hint', level: shownHints(), task: task.id });
    QM.world.slip(ep.id);
    persist();
    drawHints();
  }

  const lock = (on) => { busy = on; runButton.disabled = on; resetButton.disabled = on; };
  function edit() {
    timers++; board.classList.remove('running'); lines.hidden = true; code.el.hidden = false; editButton.hidden = true;
    /* cutting the animation short still shows what the run concluded */
    const rest = unfinished; unfinished = null;
    if (rest) rest();
  }
  /* the lines shown are the ones that ran, even if the editor has changed since */
  function showLines() {
    lines.replaceChildren(...ran.replace(/\n+$/, '').split('\n').map((l) => h('li', {}, l || ' ')));
    code.el.hidden = true; lines.hidden = false; editButton.hidden = false;
  }
  const mark = (n, cls) => [...lines.children].forEach((li, i) => { li.className = i === n - 1 ? cls : ''; });

  /* Plays one case: the running line lights up while the picture follows the variables. */
  function replay(c, then) {
    const spec = task.cases.find((x) => x.id === c.id);
    const scene = (task.scene || pack.scene)(picture, spec, c);
    /* SQL has no running line: the query stays editable beside its result */
    if (c.trace.length) showLines();
    /* on a narrow screen the picture moves above the code, so both are in view while it plays */
    board.classList.add('running');
    if (window.matchMedia && matchMedia('(max-width: 900px)').matches) board.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
    const mine = ++timers;
    const wait = calm ? 0 : Math.max(70, Math.min(330, 9000 / Math.max(1, c.trace.length)));
    const finish = () => {
      scene.end(c, task);
      if (c.error && c.error.line) mark(c.error.line, 'err');
      then();
    };
    const step = (i) => {
      if (!alive || mine !== timers) return;
      if (i >= c.trace.length) { finish(); return; }
      const e = c.trace[i];
      /* lines light up the code; every other event belongs to the picture, which may ask for more time */
      let hold = 0;
      if (e[0] === 'l') { mark(e[1], 'on'); if (scene.line) scene.line(e[2]); } else hold = scene.event(e, wait) || 0;
      later(Math.max(wait, hold), () => step(i + 1));
    };
    if (calm) { c.trace.forEach((e) => { if (e[0] !== 'l') scene.event(e, 0); else if (scene.line) scene.line(e[2]); }); finish(); }
    else step(0);
  }

  function drawCases(report, onpick) {
    list.replaceChildren(...task.cases.map((spec) => {
      const c = report.cases.find((x) => x.id === spec.id);
      if (!c) return null;
      return h('li', { class: c.ok ? 'ok' : 'no' }, h('i', { 'aria-hidden': 'true' }, c.ok ? '✓' : '✗'),
        h('span', {}, h('b', {}, T(spec.label)), c.ok ? null : h('small', { html: rich(T(reason(task, c))) })),
        onpick && c.trace.length ? h('button', { type: 'button', class: 'linkbtn', onclick: () => onpick(c) }, T(O('Xem lại', 'Replay'))) : null);
    }));
  }

  /* what a run tells the record: which cases failed and what kind of failure, never the code or its messages */
  const tell = (ok, failed, errorType) => {
    const attempts = (Number(run.draft[task.id + ':tries']) || 0) + 1;
    run.draft[task.id + ':tries'] = attempts;
    if (!run.draft[task.id + ':since']) run.draft[task.id + ':since'] = started;
    QM.log(alone ? 'Submit' : 'Run.Test', `${ep.id}/${task.id}`, {
      passed: ok, total: task.cases.length, failed: failed.slice(0, 12), errorType, attemptNo: attempts,
      hints: alone ? Number(S.hinted[ep.id]) || 0 : shownHints(), sinceStartMs: Date.now() - run.draft[task.id + ':since'],
    });
  };

  const failureOf = (c) => {
    if (!c) return null;
    if (!c.error) return c.right ? 'reads' : 'wrong';
    if (!c.error.type) return c.error.kind;
    return c.error.known ? c.error.type : 'custom';
  };
  /* What a run settles is kept the moment it arrives, whatever happens to the animation. */
  function settle(ok, report) {
    const wrong = report.cases.filter((c) => !c.ok);
    tell(ok, wrong.map((c) => c.id), failureOf(wrong[0]));
    if (ok && !alone) run.watched = true;
    if (ok && alone) {
      const clean = !(Number(S.hinted[ep.id]) > 0);
      S.solo[ep.id] = { done: true, clean: clean || !!(S.solo[ep.id] && S.solo[ep.id].clean) };
      QM.world.regrade(ep.id);
      save();
    }
    persist();
  }
  function done(ok, report) {
    if (!alone) {
      if (ok) {
        ui.say('linh', task.win, 'wow');
        ui.actions(btn(T(O('Tự viết, đề lạ', 'Write one alone')) + ' →', () => { run.soloTab = last; ui.go('solo'); }, 'primary'), skip());
      } else ui.say('ban', task.lose(report.cases.find((c) => !c.ok)), 'think');
    } else if (ok) {
      const hinted = Number(S.hinted[ep.id]) > 0;
      /* only an episode has a third star to cap; a case does not */
      const note = QM.eps[ep.id] ? O('Qua hết rồi. Lần này có xin gợi ý nên tập này tối đa hai sao; viết được vẫn là viết được.', 'All cases pass. You asked for a hint, so this episode caps at two stars; writing it still counts.')
        : O('Qua hết rồi. Lần này có xin gợi ý; viết được vẫn là viết được.', 'All cases pass. You asked for a hint; writing it still counts.');
      ui.say('linh', hinted ? note : task.win, 'wow');
      ui.actions(btn(T(exit.label) + ' →', exit.go, 'primary'));
    } else {
      ui.say('ban', O('Còn ca chưa qua. Đọc tên từng ca: nó nói tình huống nào bạn chưa nghĩ tới.', 'Some cases still fail. Their names say which situation you have not handled.'), 'think');
    }
    if (tabs) tabs.children[tab].textContent = tabText(task, tab);
    persist();
    goals();
  }

  function exec() {
    if (busy) return;
    edit();
    lock(true);
    list.replaceChildren(); printed.hidden = true;
    if (!alone) picture.replaceChildren(); else idle();
    const running = T(O('Đang chạy…', 'Running…'));
    status.textContent = lang.engine.loaded() ? running : T(lang.loading);
    const source = draft();
    lang.run(task, source, () => { if (alive) status.textContent = running; }).then(({ report, raw }) => {
      if (!alive) return;
      lock(false); status.textContent = ''; ran = source;
      if (!report) { printed.hidden = false; printed.textContent = raw; status.textContent = T(O('Chương trình dừng trước khi chấm xong.', 'The program stopped before grading finished.')); return; }
      if (report.error) { tell(false, [], report.error.kind); showLines(); mark(report.error.line, 'err'); ui.say('ban', topError(report.error), 'think'); status.innerHTML = rich(T(topError(report.error))); return; }
      const out = report.cases.map((c) => c.out).find(Boolean);
      printed.hidden = !out; printed.textContent = out || '';
      const ok = passed(task, report);
      settle(ok, report);
      if (!alone) {
        const again = (c) => replay(c, () => {});
        unfinished = () => { drawCases(report, again); done(ok, report); };
        replay(report.cases.find((c) => !c.ok) || report.cases[0], () => { const rest = unfinished; unfinished = null; if (rest) rest(); });
      } else {
        drawCases(report, null);
        done(ok, report);
        /* the picture is the reward: it appears only once the code passes */
        if (ok) replay(report.cases[0], () => {});
      }
    }, (error) => {
      if (!alive) return;
      lock(false);
      if (error.message === 'timeout') QM.log('X-Run.Interrupted', `${ep.id}/${task.id}`, { reason: 'timeout', submit: alone });
      else QM.log('X-Runtime.Failure', `${ep.id}/${task.id}`, { reason: 'load' });
      status.textContent = T(error.message === 'timeout' ? lang.timeout : O(`Chưa nạp được ${lang.name}. Kiểm tra mạng rồi bấm lại.`, `${lang.name} did not load. Check the connection and try again.`));
    });
  }

  const board = h('div', { class: 'solo' },
    h('div', { class: 'solo-code' }, code.el, lines, h('div', { class: 'row' }, runButton, editButton, resetButton, hintButton), hintBox, printed),
    h('div', { class: 'solo-view' }, status, picture, list));

  const idle = () => {
    picture.replaceChildren(h('div', { class: 'solo-veil' }, h('b', {}, T(O('Chưa có hình', 'No picture yet'))),
      h('span', {}, T(O('Bậc này bạn tự hình dung. Viết đúng thì cảnh hiện ra.', 'At this step you picture it yourself. Pass and the scene appears.')))));
  };
  /* skipping is always allowed: nobody is locked out of the story by code */
  function skip() { return btn(T(O('Để sau', 'Later')), exit.go, 'ghost'); }

  ui.stage.replaceChildren(...[
    h('div', { class: 'stage-top' }, h('b', {}, T(task.title)), h('span', { class: 'count' }, lang.name)),
    tabs,
    h('p', { class: 'solo-brief', html: rich(T(task.brief)) }),
    task.table ? task.table() : null,
    board].filter(Boolean));
  if (alone) idle(); else (task.scene || pack.scene)(picture, task.cases[0]);
  drawHints();
  ui.ctl.replaceChildren();
  ui.say(alone ? 'ban' : 'linh', task.ask, 'think');
  ui.actions(solved() ? btn(T(exit.label) + ' →', exit.go, 'primary') : skip());
  goals();
}

QM.soloView = view;
QM.soloKit = { program, parse, passed };
})();
