/* Episode 7, written in code: first make the machine's search flip as few cards as a person
   did, then write a search nobody has shown, on different data, with no picture. */
(() => {
'use strict';
const QM = window.QuanMay;
const { h, O, T, calm } = QM.lib;

/* Same order codes as the card game of the episode. */
const CODES = Array.from({ length: 31 }, (_, i) => 104 + i * 23 + ((i * 7) % 11));
const MOST = 5;

/* One case = one list, one number looked for, the right answer, and for big lists a hard cap
   on reads so that walking the list cannot pass by being patient. */
const SETUP = `
def _make(c):
    data = list(range(7, 7 + 3 * c["big"], 3)) if c.get("big") else c["data"]

    def play(fn, log, result):
        orders = Seen(data, log, c.get("cap"))
        got = fn(orders, c["arg"])
        reads = len(orders.seen)
        right = type(got) is int and got == c["want"]
        result.update(got=got if type(got) is int else repr(got)[:60], reads=reads, right=right,
                      ok=right and not (c.get("most") and reads > c["most"]))

    return {"id": c["id"], "play": play, "trace": bool(c.get("trace"))}


CASES = [_make(c) for c in DATA]
`;

const find = (id, index, label) => ({ id, data: CODES, arg: CODES[index], want: index, most: MOST, trace: true, label });

const WATCH = {
  id: 'watch', fn: 'find', watch: ['lo', 'hi', 'mid'], setup: SETUP,
  tab: O('Mã thành hình', 'Code you can watch'),
  title: O('Mã của bạn lật bài', 'Your code flips the cards'),
  goal: O(`Mã của bạn tìm đúng, lật tối đa **${MOST} lá**`, `Your code finds it, flipping at most **${MOST} cards**`),
  brief: O('Đây là mã tìm đơn đang chạy ở quán. Bấm **Chạy** để xem nó lật từng lá theo đúng từng dòng, rồi sửa cho tới khi mọi ca chỉ cần **5 lá**. `orders[i]` là lật lá ở vị trí `i`.', 'This is the search the shop runs now. Press **Run** to watch it flip cards line by line, then fix it until every case needs only **5 cards**. `orders[i]` flips the card at position `i`.'),
  starter: O(
    'def find(orders, target):\n    lo, hi = 0, len(orders) - 1\n    while lo <= hi:\n        mid = lo              # nên nhìn vào đâu?\n        if orders[mid] == target:\n            return mid\n        elif orders[mid] < target:\n            lo = lo + 1       # bỏ được bao nhiêu lá?\n        else:\n            hi = hi - 1\n    return -1',
    'def find(orders, target):\n    lo, hi = 0, len(orders) - 1\n    while lo <= hi:\n        mid = lo              # where should it look?\n        if orders[mid] == target:\n            return mid\n        elif orders[mid] < target:\n            lo = lo + 1       # how many cards can go?\n        else:\n            hi = hi - 1\n    return -1'),
  cases: [
    find('far', 26, O(`Đơn #${CODES[26]}, gần cuối dãy`, `Order #${CODES[26]}, near the end`)),
    find('near', 5, O(`Đơn #${CODES[5]}, gần đầu dãy`, `Order #${CODES[5]}, near the start`)),
    find('first', 0, O('Đơn đầu tiên', 'The very first order')),
    find('last', 30, O('Đơn cuối cùng', 'The very last order')),
    { id: 'gone', data: CODES, arg: CODES[17] + 1, want: -1, most: MOST, trace: true, label: O(`Đơn #${CODES[17] + 1} không tồn tại (trả về -1)`, `Order #${CODES[17] + 1} does not exist (return -1)`) },
  ],
  ask: O('Máy sẽ làm **đúng y** từng dòng bạn viết. Sai thì bạn thấy nó sai ở đâu.', 'The machine does **exactly** what each line says. If it is wrong you will see where.'),
  win: O('Năm lá là đủ cho cả năm ca. Giờ thử **tự viết** một hàm chưa ai chỉ bạn.', 'Five cards cover all five cases. Now **write one** nobody has shown you.'),
  lose(c) {
    if (c.error) return c.error.kind === 'lines'
      ? O('Vòng lặp không thu hẹp: sau mỗi bước, `lo` hoặc `hi` phải vượt qua `mid`.', 'The range never shrinks: after each step `lo` or `hi` must move past `mid`.')
      : O('Chương trình dừng giữa chừng. Dòng được tô là chỗ nó vấp.', 'The program stopped midway. The marked line is where it tripped.');
    if (!c.right) return O(`Trả về \`${c.got}\` trong khi đúng là \`${wanted(c.id)}\`. Xem lại lúc nó bỏ nửa nào.`, `It returned \`${c.got}\` instead of \`${wanted(c.id)}\`. Look at which half it drops.`);
    return O(`Đúng đơn, nhưng lật tới **${c.reads} lá**. Chọn lá nào để dù lớn hay nhỏ cũng bỏ được nhiều nhất?`, `Right order, but **${c.reads} cards** flipped. Which card throws away the most, whichever way it goes?`);
  },
  hints: [
    O('Xem lá bị lật đầu tiên. Lật ở **giữa** thì dù đơn lớn hay nhỏ cũng bỏ được một nửa.', 'Watch the first card. Flipping in the **middle** drops half either way.'),
    O('Vị trí giữa của đoạn còn lại: `mid = (lo + hi) // 2`.', 'The middle of what is left: `mid = (lo + hi) // 2`.'),
    O('Lá giữa nhỏ hơn thứ cần tìm thì cả nửa trái bỏ được: `lo = mid + 1`. Ngược lại `hi = mid - 1`.', 'If the middle card is smaller, the whole left half goes: `lo = mid + 1`. Otherwise `hi = mid - 1`.'),
  ],
};
const wanted = (id) => WATCH.cases.find((c) => c.id === id).want;

const PRICES = [15000, 20000, 20000, 25000, 30000, 30000, 30000, 45000];
const price = (id, data, arg, want, label) => ({ id, data, arg, want, label });
const ALONE = {
  id: 'alone', fn: 'first_at_least', watch: ['lo', 'hi', 'mid'], banned: ['bisect'], setup: SETUP,
  tab: O('Tự viết, không hình', 'On your own, no picture'),
  title: O('Món đầu tiên vừa túi', 'The first drink at a budget'),
  goal: O('Tự viết, đề lạ: qua **mọi ca ẩn**', 'On your own, new problem: pass **every hidden case**'),
  brief: O('Giá món đã xếp **tăng dần**, có thể trùng nhau. Viết `first_at_least(prices, budget)` trả về **vị trí đầu tiên** có giá `>= budget`; không món nào thì trả về `len(prices)`. Ví dụ `[15000, 20000, 20000, 25000]` với `20000` cho `1`. Thực đơn thật có tới 100.000 dòng.', 'Prices are sorted **ascending** and may repeat. Write `first_at_least(prices, budget)` returning the **first position** whose price is `>= budget`, or `len(prices)` if none. For example `[15000, 20000, 20000, 25000]` with `20000` gives `1`. The real menu has 100,000 rows.'),
  starter: O('def first_at_least(prices, budget):\n    # tự viết phần thân; dùng prices[i] và len(prices)\n    pass', 'def first_at_least(prices, budget):\n    # write the body; use prices[i] and len(prices)\n    pass'),
  cases: [
    Object.assign(price('sample', PRICES, 30000, 4, O('Ví dụ: thực đơn tám món', 'Sample: an eight-item menu')), { trace: true }),
    price('empty', [], 20000, 0, O('Thực đơn rỗng', 'An empty menu')),
    price('one', [20000], 20000, 0, O('Một món, đúng bằng ngân sách', 'One item, exactly the budget')),
    price('short', [20000], 25000, 1, O('Một món, rẻ hơn ngân sách', 'One item, below the budget')),
    price('twins', [10000, 20000, 20000, 20000, 30000], 20000, 1, O('Nhiều món bằng giá', 'Several items at the same price')),
    price('none', [10000, 20000, 30000], 99000, 3, O('Không món nào đủ giá', 'No item reaches the budget')),
    price('cheap', [10000, 20000, 30000], 5000, 0, O('Món đầu tiên đã đủ', 'The first item already qualifies')),
    /* the long menu is 7, 10, 13, …: position i costs 7 + 3i */
    { id: 'long', big: 100000, arg: 7 + 3 * 73421 - 1, want: 73421, cap: 40, label: O('100.000 món: chỉ được xem 40 món', '100,000 items: only 40 may be looked at') },
    { id: 'past', big: 100000, arg: 1000000000, want: 100000, cap: 40, label: O('100.000 món, ngân sách quá cao', '100,000 items, budget beyond all of them') },
  ],
  ask: O('Đề này khác bài vừa làm và **không có hình**. Tự hình dung khoảng còn lại, rồi viết.', 'This differs from what you just did and has **no picture**. Picture the remaining range yourself, then write.'),
  win: O('Qua hết, không cần ai chỉ. Đây mới là lúc ý **chia đôi** thành của bạn. Cảnh bên cạnh là mã của bạn đang chạy.', 'All pass, unaided. This is when **halving** becomes yours. The scene is your code running.'),
  hints: [
    O('Gặp một món bằng ngân sách chưa chắc đã là món đầu tiên: bên trái có thể còn món cùng giá.', 'Finding the budget is not enough: an equal price may sit further left.'),
    O('Giữ đoạn `lo, hi = 0, len(prices)` và thu hẹp tới khi `lo == hi`.', 'Keep `lo, hi = 0, len(prices)` and narrow until `lo == hi`.'),
    O('Nếu `prices[mid] < budget` thì `lo = mid + 1`, còn lại `hi = mid`. Cuối cùng trả về `lo`.', 'If `prices[mid] < budget` then `lo = mid + 1`, else `hi = mid`. Return `lo`.'),
  ],
};

/* The card row both tasks draw on: cards turn over as they are read, the range dims
   around lo and hi, and small tags show where the variables point. */
function deck(host, spec) {
  /* order codes are three digits, prices are in the thousands */
  const money = !!spec.data && spec.data[0] >= 1000;
  const face = (v) => (money ? `${v / 1000}k` : '#' + v);
  const cards = (spec.data || []).map((v, i) => h('div', { class: 'card7' }, h('small', {}, String(i)), h('b', {}, '?'), h('u', { class: 'ptr' })));
  const goal = money
    ? T(O(`Ngân sách ${spec.arg / 1000}k`, `Budget ${spec.arg / 1000}k`))
    : T(O(`Đang tìm đơn #${spec.arg}`, `Looking for order #${spec.arg}`));
  const note = h('p', { class: 'big-n', 'aria-live': 'polite' });
  let reads = 0;
  host.replaceChildren(h('p', { class: 'solo-goal' }, h('b', {}, goal), h('span', {}, T(O('số nhỏ là vị trí, đếm từ 0', 'small numbers are positions, from 0')))),
    h('div', { class: 'deck solo-deck' }, cards), note);
  return {
    event(e) { if (e[0] === 'r') this.read(e[1]); },
    read(i) {
      const card = cards[i];
      if (!card || card.classList.contains('open')) return;
      reads++;
      card.classList.add('open');
      card.children[1].textContent = face(spec.data[i]);
      if (!calm && card.animate) card.animate([{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(0)' }], { duration: 240, easing: 'ease-out' });
    },
    line(v) {
      cards.forEach((card, i) => {
        card.classList.toggle('out', (v.lo != null && i < v.lo) || (v.hi != null && i > v.hi));
        card.children[2].textContent = ['lo', 'mid', 'hi'].filter((n) => v[n] === i).join(' ');
      });
    },
    end(c) {
      const at = typeof c.got === 'number' ? c.got : null;
      if (at != null && cards[at]) { this.read(at); cards[at].classList.add(c.right ? 'hit' : 'miss'); }
      note.className = 'big-n ' + (c.ok ? 'good' : 'bad');
      note.textContent = c.error ? T(O('Dừng giữa chừng', 'Stopped midway'))
        : T(O(`Trả về ${c.got} sau ${reads} lá`, `Returned ${c.got} after ${reads} cards`));
    },
  };
}

QM.solo.ep7 = { tasks: [WATCH, ALONE], scene: deck };
})();
