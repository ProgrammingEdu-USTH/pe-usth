/* Episode 2, written in code: the shop asks the learner's function who to serve next, and
   the shift plays out exactly as it answers; then a round-robin queue on a different machine,
   written from an empty body. */
(() => {
'use strict';
const QM = window.QuanMay;
const { h, O, T, rich, enter, later, loop, calm, num } = QM.lib;

const NAMES = {
  A: O('Cà phê muối', 'Salt coffee'), B: O('Trà đào', 'Peach tea'), C: O('Sinh tố', 'Smoothie'),
  D: O('Nước chanh', 'Lemonade'), E: O('Trà sữa', 'Milk tea'), P: O('Đơn tiệc', 'Party order'),
};
const SMALL = 9, PARTY = 20, SWITCH = 0.5;
const job = (id, burst, arrive) => ({ id, burst, arrive });

/* The same rules as the scheduler of the episode: arrivals join at the back, an unfinished
   order goes behind them, and changing to another order costs half a minute. */
const SHIFT = `
def _make(c):
    def play(fn, log, result):
        arrive = {j["id"]: j["arrive"] for j in c["jobs"]}
        left = {j["id"]: j["burst"] for j in c["jobs"]}
        pending = sorted(c["jobs"], key=lambda j: j["arrive"])
        sim = {"slices": [], "start": {}, "finish": {}, "turn": {}, "end": 0}
        result["sim"] = sim
        now, nxt, queue, last = 0, 0, [], None

        def admit():
            nonlocal nxt
            while nxt < len(pending) and pending[nxt]["arrive"] <= now + 1e-9:
                queue.append(pending[nxt]["id"])
                nxt += 1

        admit()
        while queue or nxt < len(pending):
            if not queue:
                now = pending[nxt]["arrive"]
                admit()
                continue
            view = [{"id": k, "left": left[k], "arrived": arrive[k]} for k in queue]
            answer = fn(view, now)
            if not (isinstance(answer, (tuple, list)) and len(answer) == 2):
                raise _Stop("turn")
            index, minutes = answer
            if type(index) is not int or not 0 <= index < len(queue):
                raise _Stop("turn")
            if type(minutes) not in (int, float) or not minutes >= min(1, left[queue[index]]) - 1e-9:
                raise _Stop("turn")
            k = queue.pop(index)
            if last is not None and last != k:
                sim["slices"].append({"id": None, "from": now, "to": now + ${SWITCH}})
                now += ${SWITCH}
                admit()
            run = min(minutes, left[k])
            sim["start"].setdefault(k, now)
            sim["slices"].append({"id": k, "from": now, "to": now + run})
            log(["s", len(sim["slices"]) - 1])
            now += run
            sim["end"] = now
            left[k] -= run
            admit()
            if left[k] > 1e-9:
                queue.append(k)
            else:
                sim["finish"][k] = now
                sim["turn"][k] = now - arrive[k]
            last = k
        late = [k for k in sim["turn"] if (sim["finish"][k] > ${PARTY} + 1e-9 if k == "P" else sim["turn"][k] > ${SMALL} + 1e-9)]
        result.update(late=late, right=True, ok=not late)

    return {"id": c["id"], "play": play, "trace": True, "events": 300}


CASES = [_make(c) for c in DATA]
`;

const minutes = (v) => num(v) + '′';
function lateness(c) {
  if (c.error && c.error.kind === 'turn') return O('hàm phải trả về `(vị trí trong queue, số phút)`, mỗi lượt ít nhất 1 phút hoặc hết phần còn lại', 'return `(position in queue, minutes)`, each turn at least 1 minute or all that is left');
  if (c.error || !c.late || !c.late.length) return null;
  const small = c.late.filter((id) => id !== 'P');
  if (small.length) {
    const worst = small.sort((a, b) => c.sim.turn[b] - c.sim.turn[a])[0];
    const told = QM.themed(NAMES[worst]);
    return O(`${told.vi} mất **${minutes(c.sim.turn[worst])}** mới xong (hạn ${SMALL}′)`, `${told.en} took **${minutes(c.sim.turn[worst])}** (limit ${SMALL}′)`);
  }
  return O(`đơn tiệc xong ở phút **${minutes(c.sim.finish.P)}** (hạn ${PARTY}′)`, `the party order finished at minute **${minutes(c.sim.finish.P)}** (limit ${PARTY}′)`);
}

/* The episode's own counter and timeline, driven by the recorded run. */
function shift(host, spec, c) {
  const orders = spec.jobs.map((j) => ({ ...j, name: NAMES[j.id], party: j.id === 'P' }));
  const raw = (c && c.sim) || { slices: [], start: {}, finish: {}, turn: {}, end: 0 };
  /* an order never reached is simply not started and not finished */
  const sim = { slices: raw.slices, turn: raw.turn, end: raw.end, start: {}, finish: {} };
  orders.forEach((o) => { sim.start[o.id] = o.id in raw.start ? raw.start[o.id] : Infinity; sim.finish[o.id] = o.id in raw.finish ? raw.finish[o.id] : Infinity; });
  const screen = { stage: h('div', { class: 'solo-shift' }), run: { level: 0 } };
  const board = QM.shiftBoard(screen, orders, spec.label, Math.max(24, Math.ceil(sim.end)));
  const count = screen.stage.querySelector('.count');
  if (count) count.textContent = T(O(`hạn: đơn lẻ ${SMALL}′ · tiệc ${PARTY}′`, `limits: small ${SMALL}′ · party ${PARTY}′`));
  orders.forEach((o) => { board.cards[o.id].tabIndex = -1; });
  screen.stage.append(h('div', { class: 'pool fixed' }, orders.map((o) => board.cards[o.id])), board.machine, board.g.el, board.result);
  host.replaceChildren(screen.stage);
  board.reset();
  board.g.load(sim);
  let at = 0, stop = null;
  const show = (t) => { at = t; board.paint(sim, t, SMALL); };
  return {
    event(e) {
      if (e[0] !== 's') return 0;
      const to = sim.slices[e[1]].to, from = at;
      if (stop) stop();
      if (calm) { show(to); return 0; }
      const ms = Math.max(280, Math.min(900, (to - from) * 150));
      let t = 0;
      stop = loop((dt) => { t = Math.min(1, t + dt / ms); show(from + (to - from) * t); return t < 1; });
      return ms;
    },
    end(result) {
      if (stop) stop();
      if (sim.slices.length) show(sim.end);
      const problem = result.error ? O('Dừng giữa chừng', 'Stopped midway') : lateness(result) || O('Kịp mọi hạn', 'Every limit met');
      board.result.replaceChildren(enter(h('p', { class: 'score ' + (result.ok ? 'good' : 'bad') }, h('span', { html: rich(T(problem)) }))));
    },
  };
}

const WATCH = {
  id: 'watch', fn: 'next_turn', setup: SHIFT, scene: shift,
  tab: O('Mã thành hình', 'Code you can watch'),
  title: O('Mã của bạn đứng quầy', 'Your code runs the counter'),
  goal: O(`Mã của bạn giữ **mọi hạn** ở cả hai ca`, 'Your code meets **every limit** in both shifts'),
  brief: O(`Mỗi khi máy rảnh, quán gọi \`next_turn(queue, minute)\`. \`queue\` là các đơn đang chờ (đơn đứng đầu chờ lâu nhất), mỗi đơn có \`"left"\` là số phút còn lại. Hãy trả về **vị trí đơn** sẽ pha và **số phút** pha lượt này. Đơn lẻ phải xong trong **${SMALL}′** kể từ lúc đến, đơn tiệc xong trước phút **${PARTY}**; đổi sang đơn khác mất 0,5′.`, `Whenever the machine is free the shop calls \`next_turn(queue, minute)\`. \`queue\` holds the waiting orders (the first has waited longest), each with \`"left"\` minutes. Return the **position** to serve and the **minutes** for this turn. Small orders must finish within **${SMALL}′** of arriving, the party order by minute **${PARTY}**; switching orders costs 0.5′.`),
  starter: O(
    'def next_turn(queue, minute):\n    index = 0                     # đơn chờ lâu nhất\n    minutes = queue[index]["left"]  # pha một mạch tới xong\n    return index, minutes',
    'def next_turn(queue, minute):\n    index = 0                     # longest waiting order\n    minutes = queue[index]["left"]  # brew it to the end\n    return index, minutes'),
  cases: [
    { id: 'party', jobs: [job('P', 12, 0), job('B', 2, 1), job('D', 1, 2), job('E', 3, 3)], trace: true, label: O('Ca trưa: đơn tiệc đến trước', 'Lunch: the party order lands first') },
    { id: 'late', jobs: [job('P', 10, 0), job('A', 3, 0), job('B', 2, 4), job('C', 1, 8)], trace: true, label: O('Ca chiều: khách đến rải rác', 'Afternoon: guests trickle in') },
  ],
  ask: O('Máy pha làm **đúng y** câu trả lời của bạn. Chạy thử mã đang có để thấy ai phải đợi.', 'The machine does **exactly** what you answer. Run the current code to see who waits.'),
  win: O('Cả hai ca đều kịp. Giờ thử **tự viết** một hàng đợi khác, không có hình.', 'Both shifts make it. Now **write** another queue yourself, with no picture.'),
  why: lateness,
  lose(c) {
    if (c.error) return lateness(c) || O('Chương trình dừng giữa chừng. Dòng được tô là chỗ nó vấp.', 'The program stopped midway. The marked line is where it tripped.');
    /* the inner sentence is told in the learner's world before it is put inside this one */
    const late = QM.themed(lateness(c));
    return O(`Chưa kịp: ${late.vi}. Ai đang giữ máy trong lúc người đó đợi?`, `Too slow: ${late.en}. Who holds the machine while that guest waits?`);
  },
  hints: [
    O('Đơn tiệc giữ máy tới khi xong, nên ai đến sau cũng phải đợi nó. Có nhất thiết pha một mạch không?', 'The party order holds the machine until done, so everyone after it waits. Must it be brewed in one go?'),
    O('Pha mỗi đơn một lượt ngắn; đơn chưa xong tự về cuối hàng: chỉ cần đổi `minutes` thành số nhỏ hơn phần còn lại.', 'Give each order a short turn; an unfinished one rejoins the back: just make `minutes` smaller than what is left.'),
    O('Lượt ngắn quá thì tốn phút đổi ly. Thử `minutes = min(3, queue[index]["left"])`.', 'Too short a turn wastes minutes switching. Try `minutes = min(3, queue[index]["left"])`.'),
  ],
};

const QUEUE = `
def _make(c):
    def play(fn, log, result):
        got = fn([(name, need) for name, need in c["jobs"]], c["q"])
        right = type(got) is dict and got == c["want"]
        result.update(got=repr(got)[:80], right=right, ok=right)

    return {"id": c["id"], "play": play, "trace": bool(c.get("trace")), "lines": 40000}


CASES = [_make(c) for c in DATA]
`;

const printing = (id, jobs, q, label) => {
  const finish = QM.simulate(jobs.map(([name, need]) => job(name, need, 0)), 'rr', q, 0).finish;
  return { id, jobs, q, want: finish, label };
};
const SAMPLE = [['A', 3], ['B', 1], ['C', 2]];
const ALONE = {
  id: 'alone', fn: 'round_robin', setup: QUEUE, scene: printer,
  tab: O('Tự viết, không hình', 'On your own, no picture'),
  title: O('Máy in của phòng lab', 'The lab printer'),
  goal: O('Tự viết, đề lạ: qua **mọi ca ẩn**', 'On your own, new problem: pass **every hidden case**'),
  brief: O('Máy in phòng lab chia lượt: `jobs` là danh sách `(tên, số phút cần)` đang chờ sẵn theo thứ tự. Mỗi lượt in việc đứng đầu **tối đa `q` phút**; chưa xong thì về **cuối hàng**. Viết `round_robin(jobs, q)` trả về dict `{tên: phút in xong}`. Ví dụ `[("A", 3), ("B", 1), ("C", 2)]` với `q = 1` cho `{"B": 2, "C": 5, "A": 6}`.', 'The lab printer takes turns: `jobs` lists `(name, minutes needed)` already waiting in order. Each turn prints the first job for **at most `q` minutes**; if unfinished it goes to the **back**. Write `round_robin(jobs, q)` returning a dict `{name: finishing minute}`. For example `[("A", 3), ("B", 1), ("C", 2)]` with `q = 1` gives `{"B": 2, "C": 5, "A": 6}`.'),
  starter: O('def round_robin(jobs, q):\n    # tự viết phần thân; trả về {tên: phút in xong}\n    pass', 'def round_robin(jobs, q):\n    # write the body; return {name: finishing minute}\n    pass'),
  cases: [
    Object.assign(printing('sample', SAMPLE, 1, O('Ví dụ: ba việc, mỗi lượt 1 phút', 'Sample: three jobs, 1-minute turns')), { trace: true }),
    printing('empty', [], 2, O('Không có việc nào', 'No jobs at all')),
    printing('one', [['A', 5]], 2, O('Một việc, nhiều lượt', 'One job, several turns')),
    printing('exact', [['A', 4], ['B', 4]], 4, O('Vừa khít một lượt', 'Exactly one turn each')),
    printing('wide', [['A', 2], ['B', 7], ['C', 1]], 10, O('Lượt dài hơn mọi việc', 'A turn longer than any job')),
    printing('odd', [['A', 5], ['B', 2], ['C', 4]], 2, O('Có việc dư một phút ở lượt cuối', 'A job with one minute left over')),
    printing('many', Array.from({ length: 40 }, (_, i) => [`J${i}`, 1 + ((i * 5) % 7)]), 3, O('Bốn mươi việc', 'Forty jobs')),
  ],
  ask: O('Cùng ý chia lượt, nhưng lần này **bạn** giữ hàng đợi và đồng hồ. Không có hình.', 'The same idea of taking turns, but now **you** keep the queue and the clock. No picture.'),
  win: O('Qua hết. Bạn vừa viết đúng **round robin**, thứ hệ điều hành làm hàng nghìn lần mỗi giây. Cảnh bên cạnh là lịch in của ví dụ.', 'All pass. You just wrote **round robin**, which an operating system does thousands of times a second. The scene shows the sample schedule.'),
  hints: [
    O('Cần hai thứ: hàng đợi gồm `(tên, phút còn lại)` và một biến đồng hồ.', 'You need two things: a queue of `(name, minutes left)` and a clock.'),
    O('Mỗi lượt lấy việc đầu hàng, in `min(q, còn lại)` phút rồi cộng vào đồng hồ.', 'Each turn take the first job, print `min(q, left)` minutes and add them to the clock.'),
    O('Còn dư thì đưa `(tên, còn lại - số vừa in)` về cuối hàng; hết thì ghi `done[tên] = đồng hồ`.', 'If some is left, put `(name, left - printed)` at the back; otherwise set `done[name] = clock`.'),
  ],
};

/* The reward: the sample schedule, drawn one turn at a time. */
function printer(host, spec) {
  const jobs = spec.jobs.map(([name, need]) => job(name, need, 0));
  const sim = QM.simulate(jobs, 'rr', spec.q, 0);
  const track = h('div', { class: 'g-track' });
  const note = h('ol', { class: 'tries' });
  host.replaceChildren(h('p', { class: 'solo-goal' }, h('b', {}, T(O(`Lịch in, mỗi lượt ${spec.q}′`, `Print schedule, ${spec.q}′ turns`)))),
    h('div', { class: 'gantt' }, h('div', { class: 'g-wrap' }, track)), note);
  return {
    event() { return 0; },
    end() {
      sim.slices.forEach((s, i) => later(calm ? 0 : i * 420, () => {
        track.append(enter(h('b', { class: 'slice t-' + s.id, style: `left:${(s.from / sim.end) * 100}%;width:${((s.to - s.from) / sim.end) * 100}%` }, s.id), 0, 'scale(.4)'));
        if (sim.finish[s.id] === s.to) note.append(h('li', { class: 'good' }, h('span', { class: 'mono' }, s.id), h('b', {}, T(O(`xong ở phút ${s.to}`, `done at minute ${s.to}`)))));
      }));
    },
  };
}

QM.solo.ep2 = { tasks: [WATCH, ALONE] };
})();
