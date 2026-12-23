import { challenge } from './online-challenges';
import { buildHidden, type ArenaProblem } from './types';

/**
 * Đề chỉ cần vòng lặp, điều kiện, list, chuỗi và hàm (tới bài 16 của khoá Python). Kho cũ có 5 đề dễ, nên hai người mới
 * học xong bài hàm gặp nhau vài trận là hết đề. Hàm tham chiếu viết bằng TypeScript để sinh `expected`; lời giải Python ở
 * scripts/arena/online.json, dùng để biết đề cần những bài nào và để chấm thử (arena-grader.spec.ts).
 */
const day = (n: number, f: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => f(i));

const longestRise = (sold: number[]): number => {
  let best = 0;
  let run = 0;
  sold.forEach((x, i) => {
    run = i > 0 && x > sold[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
};

const secondLargest = (nums: number[]): number =>
  [...new Set(nums)].sort((a, b) => b - a)[1];

const fixSensor = (temps: number[], low: number, high: number): number[] => {
  let last = low;
  return temps.map((t) => {
    if (t >= low && t <= high) last = t;
    return last;
  });
};

const countNotes = (amount: number): number[] =>
  [100, 50, 20, 10, 5, 1].map((note) => {
    const n = Math.floor(amount / note);
    amount %= note;
    return n;
  });

const runningTotal = (sold: number[]): number[] => {
  let sum = 0;
  return sold.map((x) => (sum += x));
};

const bothDays = (first: string[], second: string[]): string[] => {
  const s = new Set(second);
  return [...new Set(first)].filter((x) => s.has(x));
};

const compress = (text: string): string =>
  text.replace(/(.)\1*/g, (run, ch: string) => `${ch}${run.length}`);

const longWords = (text: string, k: number): number =>
  text.split(' ').filter((w) => w.length > k).length;

const rotate = (queue: string[], k: number): string[] => {
  if (queue.length === 0) return [];
  const cut = k % queue.length;
  return [...queue.slice(cut), ...queue.slice(0, cut)];
};

const missing = (tickets: number[]): number => {
  const n = tickets.length + 1;
  return (n * (n + 1)) / 2 - tickets.reduce((a, b) => a + b, 0);
};

const emptySeats = (seats: number[]): number => {
  let best = 0;
  let run = 0;
  for (const s of seats) {
    run = s === 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};

const mergeSorted = (a: number[], b: number[]): number[] =>
  [...a, ...b].sort((x, y) => x - y);

const firstUnique = (text: string): string =>
  [...text].find((ch) => text.split(ch).length === 2) ?? '';

export const basicChallenges: ArenaProblem[] = [
  challenge(
    'longest-rise',
    'Chuỗi ngày bán tăng',
    'Vòng lặp và điều kiện',
    'def solve(sold):',
    'Danh sách sold ghi số cốc bán được mỗi ngày. Tìm số ngày của đoạn liên tiếp dài nhất mà ngày sau bán NHIỀU HƠN ngày trước. Ví dụ [3, 5, 6, 2] có đoạn 3, 5, 6 nên trả về 3. Bán bằng nhau thì đoạn bị ngắt. Danh sách rỗng trả về 0.',
    buildHidden([[[3, 5, 6, 2]], [[4, 4, 4]], [[]]], longestRise),
    buildHidden(
      [
        [[7]],
        [[1, 2, 3, 4, 5]],
        [[5, 4, 3]],
        [[1, 2, 2, 3, 4]],
        [[-3, -2, 0, -1, 8]],
        [day(8000, (i) => i % 1000)],
      ],
      longestRise,
    ),
    'easy',
  ),
  challenge(
    'second-largest',
    'Điểm cao thứ nhì',
    'Danh sách',
    'def solve(nums):',
    'Trả về giá trị lớn thứ nhì trong nums, tính các giá trị KHÁC NHAU. Ví dụ [9, 9, 7] trả về 7. Đảm bảo nums luôn có ít nhất hai giá trị khác nhau.',
    buildHidden([[[9, 9, 7]], [[5, 8]], [[1, 2, 3]]], secondLargest),
    buildHidden(
      [
        [[4, 4, 4, 1]],
        [[-1, -5, -3]],
        [[0, -2]],
        [[10, 3, 10, 8, 8]],
        [day(8000, (i) => (i * 37) % 7001)],
      ],
      secondLargest,
    ),
    'easy',
  ),
  challenge(
    'fix-sensor',
    'Chữa số đo nhiệt độ',
    'Danh sách',
    'def solve(temps, low, high):',
    'Cảm biến tủ lạnh đôi khi báo số sai. Số đo hợp lệ nằm trong khoảng từ low tới high, tính cả hai đầu. Trả về danh sách mới, trong đó mỗi số không hợp lệ được thay bằng số hợp lệ gần nhất đứng TRƯỚC nó. Chưa có số hợp lệ nào đứng trước thì dùng low.',
    buildHidden(
      [
        [[4, 99, 5], 2, 8],
        [[-40, 3], 2, 8],
        [[], 2, 8],
      ],
      fixSensor,
    ),
    buildHidden(
      [
        [[2, 8], 2, 8],
        [[1, 9, 50], 2, 8],
        [[5, 0, 0, 6, 100], 2, 8],
        [[-3, -10, -1], -5, -1],
        [day(8000, (i) => i % 13), 2, 8],
      ],
      fixSensor,
    ),
    'easy',
  ),
  challenge(
    'count-notes',
    'Trả lại tiền thừa',
    'Chia lấy phần nguyên và phần dư',
    'def solve(amount):',
    'Quán trả lại amount nghìn đồng, luôn dùng tờ lớn nhất có thể trước. Các tờ, đơn vị nghìn đồng: 100, 50, 20, 10, 5, 1. Trả về danh sách 6 số: số tờ mỗi loại theo đúng thứ tự đó. Ví dụ amount = 186 trả về [1, 1, 1, 1, 1, 1].',
    buildHidden([[186], [0], [40]], countNotes),
    buildHidden([[4], [99], [100], [1234], [65], [999999]], countNotes),
    'easy',
  ),
  challenge(
    'running-total',
    'Doanh thu cộng dồn',
    'Vòng lặp và biến tích lũy',
    'def solve(sold):',
    'Danh sách sold ghi doanh thu từng ngày. Trả về danh sách cùng độ dài, phần tử thứ i là tổng doanh thu từ ngày đầu tới hết ngày i. Ví dụ [2, 3, 5] trả về [2, 5, 10].',
    buildHidden([[[2, 3, 5]], [[]], [[7]]], runningTotal),
    buildHidden(
      [
        [[0, 0, 4]],
        [[-2, 5, -3]],
        [[10, 20, 30, 40]],
        [day(8000, (i) => (i % 9) - 3)],
      ],
      runningTotal,
    ),
    'easy',
  ),
  challenge(
    'both-days',
    'Khách ghé cả hai ngày',
    'So sánh hai nhóm',
    'def solve(first, second):',
    'Hai danh sách ghi tên khách ghé ngày thứ nhất và ngày thứ hai. Trả về tên những khách có mặt CẢ HAI ngày, theo thứ tự xuất hiện lần đầu trong first. Mỗi tên chỉ ghi một lần dù khách ghé nhiều lần.',
    buildHidden(
      [
        [
          ['An', 'Bình', 'An', 'Chi'],
          ['Chi', 'An'],
        ],
        [['An'], ['Bình']],
        [[], ['An']],
      ],
      bothDays,
    ),
    buildHidden(
      [
        [['An', 'An'], ['An']],
        [
          ['c', 'b', 'a'],
          ['a', 'b', 'c', 'c'],
        ],
        [['An'], []],
        [['An', 'an'], ['an']],
        [
          Array.from({ length: 3000 }, (_, i) => `k${i}`),
          Array.from({ length: 3000 }, (_, i) => `k${i * 2}`),
        ],
      ],
      bothDays,
    ),
    'easy',
  ),
  challenge(
    'compress-text',
    'Nén chuỗi lặp',
    'Chuỗi',
    'def solve(text):',
    'Thay mỗi đoạn ký tự giống nhau đứng liền nhau bằng ký tự đó kèm số lần lặp. Ví dụ "aaabcc" thành "a3b1c2". Chữ hoa và chữ thường là hai ký tự khác nhau. text chỉ gồm chữ cái không dấu; chuỗi rỗng trả về chuỗi rỗng.',
    buildHidden([['aaabcc'], ['x'], ['']], compress),
    buildHidden(
      [
        ['abab'],
        ['zzzzzzzzzzzz'],
        ['aAa'],
        ['aabbaa'],
        ['ab'.repeat(1500) + 'c'.repeat(2000)],
      ],
      compress,
    ),
    'easy',
  ),
  challenge(
    'long-words',
    'Đếm từ dài',
    'Chuỗi',
    'def solve(text, k):',
    'Đếm số từ dài hơn k ký tự trong text. Các từ cách nhau đúng một dấu cách. Từ dài đúng k ký tự thì không tính.',
    buildHidden(
      [
        ['hoc lap trinh moi ngay', 3],
        ['mot hai', 3],
        ['a', 0],
      ],
      longWords,
    ),
    buildHidden(
      [
        ['python python', 6],
        ['python python', 5],
        ['x yy zzz', 0],
        ['quán cà phê mở cửa', 2],
        [Array.from({ length: 4000 }, (_, i) => `w${i}`).join(' '), 4],
      ],
      longWords,
    ),
    'easy',
  ),
  challenge(
    'rotate-queue',
    'Xoay hàng chờ',
    'Danh sách',
    'def solve(queue, k):',
    'Lặp lại k lần: người đứng đầu hàng chuyển xuống cuối hàng. Trả về hàng sau k lần. Ví dụ hàng ["A", "B", "C"] với k = 1 thành ["B", "C", "A"]. k có thể lớn hơn số người; hàng rỗng thì trả về [].',
    buildHidden(
      [
        [['A', 'B', 'C'], 1],
        [['A', 'B'], 4],
        [[], 3],
      ],
      rotate,
    ),
    buildHidden(
      [
        [['A', 'B', 'C'], 0],
        [['A'], 7],
        [['A', 'B', 'C', 'D'], 3],
        [['A', 'B', 'C'], 1000000001],
        [Array.from({ length: 5000 }, (_, i) => `k${i}`), 2500],
      ],
      rotate,
    ),
    'easy',
  ),
  challenge(
    'missing-ticket',
    'Vé bị thiếu',
    'Vòng lặp và biến tích lũy',
    'def solve(tickets):',
    'Các vé đánh số liên tiếp từ 1 tới n, bị mất đúng MỘT vé. Danh sách tickets là số của n - 1 vé còn lại, thứ tự lộn xộn. Trả về số của vé bị mất. Danh sách rỗng nghĩa là chỉ có vé số 1 và nó bị mất.',
    buildHidden([[[1, 2, 4]], [[2]], [[]]], missing),
    buildHidden(
      [
        [[1]],
        [[5, 3, 1, 2]],
        [[2, 3, 4]],
        [day(6000, (i) => (i < 4321 ? i + 1 : i + 2)).reverse()],
      ],
      missing,
    ),
    'easy',
  ),
  challenge(
    'empty-seats',
    'Dãy ghế trống dài nhất',
    'Vòng lặp và điều kiện',
    'def solve(seats):',
    'Danh sách seats ghi một hàng ghế: 0 là ghế trống, 1 là ghế có người. Trả về số ghế trống liền nhau nhiều nhất. Không có ghế trống nào thì trả về 0.',
    buildHidden([[[0, 0, 1, 0]], [[1, 1]], [[]]], emptySeats),
    buildHidden(
      [
        [[0, 0, 0]],
        [[1, 0, 0, 0, 1, 0, 0]],
        [[1, 0]],
        [[0, 1, 0, 1, 0, 0]],
        [day(8000, (i) => (i % 97 === 0 ? 1 : 0))],
      ],
      emptySeats,
    ),
    'easy',
  ),
  challenge(
    'merge-sorted',
    'Gộp hai hàng đã sắp',
    'Danh sách',
    'def solve(a, b):',
    'Hai danh sách số a và b đều đã sắp từ nhỏ tới lớn. Trả về một danh sách gồm mọi số của cả hai, cũng sắp từ nhỏ tới lớn. Số nào có ở cả hai danh sách thì giữ đủ số lần.',
    buildHidden(
      [
        [
          [1, 4],
          [2, 3, 9],
        ],
        [[], [5]],
        [[2, 2], [2]],
      ],
      mergeSorted,
    ),
    buildHidden(
      [
        [[], []],
        [
          [-5, 0],
          [-6, -5],
        ],
        [
          [1, 2, 3],
          [7, 8],
        ],
        [day(4000, (i) => i * 2), day(4000, (i) => i * 3)],
      ],
      mergeSorted,
    ),
    'easy',
  ),
  challenge(
    'first-unique-char',
    'Ký tự chỉ có một lần',
    'Dictionary',
    'def solve(text):',
    'Trả về ký tự ĐẦU TIÊN xuất hiện đúng một lần trong text. Chữ hoa và chữ thường là hai ký tự khác nhau. Không có ký tự nào như vậy thì trả về chuỗi rỗng.',
    buildHidden([['aabcb'], ['zz'], ['']], firstUnique),
    buildHidden(
      [
        ['a'],
        ['aA'],
        ['xyzxy'],
        ['ca phe'],
        ['ab'.repeat(2000) + 'c' + 'ab'.repeat(500)],
      ],
      firstUnique,
    ),
    'easy',
  ),
];
