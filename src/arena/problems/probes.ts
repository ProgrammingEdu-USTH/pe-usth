export interface ProblemProbe {
  label: string;
  sizes: number[];
  py: string;
}

const DOUBLING = [250, 500, 1000, 2000, 4000, 8000, 16000, 32000];

export const PROBES: Readonly<Record<string, ProblemProbe>> = {
  'sum-of-evens': {
    label: 'n = độ dài danh sách',
    sizes: DOUBLING,
    py: '[list(range(n))]',
  },
  fizzbuzz: { label: 'n', sizes: DOUBLING, py: '[n]' },
  palindrome: { label: 'n = độ dài chuỗi', sizes: DOUBLING, py: "['a' * n]" },
  'max-subarray': {
    label: 'n = độ dài danh sách',
    sizes: DOUBLING,
    py: '[[R.randint(-1000, 1000) for _ in range(n)]]',
  },
  'top-word': {
    label: 'n = số từ',
    sizes: DOUBLING,
    py: "[' '.join('w%d' % (i % max(1, n // 4)) for i in range(n))]",
  },
  'pair-sum-indices': {
    label: 'n = độ dài danh sách',
    sizes: DOUBLING,
    py: '[list(range(n)), 2 * n - 3]',
  },
  'balanced-brackets': {
    label: 'n = độ dài chuỗi',
    sizes: DOUBLING,
    py: "['(' * (n // 2) + ')' * (n // 2)]",
  },
  'first-sorted-index': {
    label: 'n = độ dài danh sách',
    sizes: DOUBLING,
    py: '[[i // 2 for i in range(n)], (n - 1) // 2]',
  },
  'merge-intervals': {
    label: 'n = số đoạn',
    sizes: DOUBLING,
    py: '[[[i, i + 1] for i in R.sample(range(n), n)]]',
  },
  'longest-unique-window': {
    label: 'n = độ dài chuỗi',
    sizes: DOUBLING,
    py: "[''.join(chr(0x4E00 + i) for i in range(n))]",
  },
  'grid-paths-with-walls': {
    label: 'n = số ô lưới',
    sizes: [16, 36, 64, 144, 256, 576, 1024, 2304, 4096],
    py: '[[[0] * int(round(n ** 0.5)) for _ in range(int(round(n ** 0.5)))]]',
  },
  'longest-rise': {
    label: 'n = số ngày',
    sizes: DOUBLING,
    py: '[list(range(n))]',
  },
  'second-largest': {
    label: 'n = độ dài danh sách',
    sizes: DOUBLING,
    py: '[[R.randint(0, 10 * n) for _ in range(n)]]',
  },
  'fix-sensor': {
    label: 'n = số lần đo',
    sizes: DOUBLING,
    py: '[[R.randint(0, 12) for _ in range(n)], 2, 8]',
  },
  'count-notes': {
    label: 'n = số tiền',
    sizes: DOUBLING,
    py: '[n]',
  },
  'running-total': {
    label: 'n = số ngày',
    sizes: DOUBLING,
    py: '[[R.randint(0, 9) for _ in range(n)]]',
  },
  'both-days': {
    label: 'n = số khách mỗi ngày',
    sizes: DOUBLING,
    py: "[['k%d' % i for i in range(n)], ['k%d' % i for i in range(n - 1, -1, -1)]]",
  },
  'compress-text': {
    label: 'n = độ dài chuỗi',
    sizes: DOUBLING,
    py: "['ab' * (n // 2)]",
  },
  'long-words': {
    label: 'n = số từ',
    sizes: DOUBLING,
    py: "[' '.join('w%d' % i for i in range(n)), 3]",
  },
  'rotate-queue': {
    label: 'n = số người',
    sizes: DOUBLING,
    py: '[list(range(n)), n // 2]',
  },
  'missing-ticket': {
    label: 'n = số vé',
    sizes: DOUBLING,
    py: '[list(range(2, n + 1))]',
  },
  'empty-seats': {
    label: 'n = số ghế',
    sizes: DOUBLING,
    py: '[[0] * n]',
  },
  'merge-sorted': {
    label: 'n = độ dài mỗi danh sách',
    sizes: DOUBLING,
    py: '[list(range(0, 2 * n, 2)), list(range(1, 2 * n, 2))]',
  },
  'first-unique-char': {
    label: 'n = độ dài chuỗi',
    sizes: DOUBLING,
    py: "[''.join(chr(200 + i % (n // 4)) for i in range(n // 4 * 2)) + 'z']",
  },
};

export const getProbe = (problemId: string): ProblemProbe | undefined =>
  PROBES[problemId];
