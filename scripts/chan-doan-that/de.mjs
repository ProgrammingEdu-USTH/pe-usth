// ĐỀ của ProgFeed viết lại theo đúng khuôn đề Đấu trường, để mã chẩn đoán của trang chạy nguyên bản trên đó.
//
// `giai` là lời giải mẫu do nhóm viết từ đề bài công khai của họ, không chép bài của sinh viên nào. `boc` nối hàm trong đề với
// hàm `solve` mà bộ chấm gọi, và lo những ràng buộc mà khuôn đầu vào không nói được (ba cạnh đã xếp tăng dần, hai danh sách
// cùng độ dài). Chữ hoa chữ thường và số lẻ làm tròn cũng được bỏ qua đúng như máy chấm gốc. `biet` là các bài thử có sẵn của máy chấm gốc.
const n = (tu, den) => ({ kieu: 'nguyen', tu, den });
const ds = (cua, a, b) => ({ kieu: 'ds', cua, dai: [a, b] });
const chu = (...tap) => ({ kieu: 'chu', tap });
const bo = (...cac) => ({ kieu: 'bo', cac });
const LZ = `def _lz(l):
    n = len(l)
    if n < 2: return n
    k = 2
    while k < n and (l[k-1] - l[k-2]) * (l[k] - l[k-1]) < 0: k += 1
    return k
`;
const NHUAN = 'def is_leap_year(y):\n    return y % 400 == 0 or (y % 4 == 0 and y % 100 != 0)\n';
const XEP = (ham) => `def solve(a, b, c):\n    a, b, c = sorted((a, b, c))\n    ra = ${ham}(a, b, c)\n    return ra.lower() if isinstance(ra, str) else ra\n`;
// Đề không nói hai số kề nhau BẰNG nhau thì tính thế nào, nên không đem chỗ đó ra bắt lỗi
const KHAC = (ham) => `def solve(l):\n    return ${ham}([x for i, x in enumerate(l) if not i or x != l[i-1]])\n`;

export const DE_THAT = {
  is_edge_sorted: { vao: [n(1, 20), n(1, 20), n(1, 20)], giai: 'def is_edge_sorted(a, b, c):\n    return a <= b <= c\n',
    biet: [[1, 2, 3], [3, 2, 1], [5, 5, 5], [2, 2, 3], [2, 3, 3], [7, 7, 6], [10, 20, 19], [20, 19, 10], [10, 10, 11], [9, 8, 9]] },
  classify_by_angles: { vao: [n(1, 25), n(1, 25), n(1, 25)], boc: XEP('classify_by_angles'),
    giai: "def classify_by_angles(a, b, c):\n    if a + b <= c: return 'invalid'\n    if a*a + b*b == c*c: return 'right'\n    return 'obtuse' if a*a + b*b < c*c else 'acute'\n",
    biet: [[3, 4, 5], [5, 12, 13], [7, 24, 25], [3, 3, 4], [8, 15, 17], [10, 10, 15], [6, 8, 10], [2, 3, 4], [1, 2, 3], [5, 6, 7]] },
  classify_by_edges: { vao: [n(1, 12), n(1, 12), n(1, 12)], boc: XEP('classify_by_edges'),
    giai: "def classify_by_edges(a, b, c):\n    if a + b <= c: return 'invalid'\n    if a == b == c: return 'equilateral'\n    return 'isosceles' if a == b or b == c else 'scalene'\n",
    biet: [[3, 3, 3], [5, 5, 8], [7, 7, 10], [6, 8, 10], [2, 3, 4], [1, 2, 3], [2, 4, 6], [5, 6, 7]] },
  count_strings: { vao: [ds(chu('a', 'bb', 'ccc', 'dddd', 'eeeee'), 0, 6), n(0, 6)], giai: 'def count_strings(lst, n):\n    return len([s for s in lst if len(s) >= n])\n',
    biet: [[['a', 'bb', 'ccc'], 1], [[], 2], [['dddd', 'bb'], 2], [['a'], 0], [['ccc', 'ccc'], 3]] },
  is_prime: { vao: [n(2, 130)], moc: [2], giai: 'def is_prime(n):\n    return all(n % i for i in range(2, int(n ** 0.5) + 1))\n',
    biet: [[2], [3], [4], [5], [25], [97], [100]] },
  is_zigzag: { vao: [ds(n(0, 9), 0, 6)], giai: LZ + 'def is_zigzag(lst):\n    return len(lst) < 3 or _lz(lst) == len(lst)\n',
    biet: [[[1, 3, 2, 4, 3]], [[1, 2, 3]], [[3, 1, 2]], [[1, 1, 1]], [[5, 1, 5, 1]], [[1, 3, 2, 2]]] },
  get_names: { vao: [ds(chu('An', 'Ben', 'Leo'), 0, 3), ds(chu('Ray', 'Sky', 'Lee'), 0, 3)], giai: "def get_names(f, l):\n    return [a + ' ' + b for a in f for b in l]\n",
    biet: [[['An'], ['Ray']], [['Ben', 'Leo'], ['Sky']], [['An'], ['Ray', 'Lee']], [['An', 'Ben'], ['Sky', 'Lee']]] },
  average_scores: { vao: [ds(ds(bo(n(0, 100), n(0, 5)), 1, 4), 0, 3)],
    giai: 'def average_scores(s):\n    k = {0: 1, 1: 0.9, 2: 0.75, 3: 0.5}\n    return [sum(g * k.get(l, 0) for g, l in x) / len(x) for x in s]\n',
    biet: [[[[[100, 0], [80, 0], [90, 0]]]], [[[[100, 1], [80, 1], [60, 1]]]], [[[[100, 0], [80, 1], [60, 2], [40, 3]]]], [[[[100, 0], [50, 1], [0, 2]], [[90, 0], [70, 0], [50, 1], [30, 3]]]], [[[[100, 4], [50, 4], [75, 0]]]]] },
  count_words: { vao: [ds(chu('a', 'b', 'hi', 'cat'), 0, 7)], boc: 'def solve(w):\n    return count_words(tuple(w))\n',
    giai: 'def count_words(w):\n    d = {}\n    for x in w: d[x] = d.get(x, 0) + 1\n    return d\n',
    biet: [[[]], [['hi']], [['hi', 'hi']], [['a', 'b', 'a', 'b', 'a']]] },
  average_prices: { vao: [ds(bo(chu('milk', 'eggs', 'bread'), n(1, 9)), 0, 7)], boc: 'def solve(c):\n    d = average_prices(tuple(c))\n    return {k: round(v, 1) for k, v in d.items()} if isinstance(d, dict) else d\n',
    giai: 'def average_prices(c):\n    d = {}\n    for n, p in c: d.setdefault(n, []).append(p)\n    return {n: sum(v) / len(v) for n, v in d.items()}\n',
    biet: [[[]], [[['milk', 4]]], [[['milk', 4], ['milk', 6]]], [[['milk', 4], ['eggs', 2]]], [[['milk', 4], ['milk', 6], ['eggs', 2], ['eggs', 4], ['bread', 3]]]] },
  // Khoá là bộ hai từ nên không viết ra JSON được: trải thành [từ, từ, số lần]
  count_bigrams: { vao: [ds(chu('a', 'b', 'hi', 'cat'), 0, 7)],
    boc: 'def solve(w):\n    d = count_bigrams(tuple(w))\n    return sorted([*k, v] for k, v in d.items()) if isinstance(d, dict) else d\n',
    giai: 'def count_bigrams(w):\n    d = {}\n    for i in range(len(w) - 1):\n        k = (w[i], w[i+1]); d[k] = d.get(k, 0) + 1\n    return d\n',
    biet: [[[]], [['hi']], [['hi', 'hi']], [['hi', 'hi', 'hi']], [['a', 'b', 'cat']], [['cat', 'hi', 'cat', 'hi']]] },
  max_recursive: { vao: [ds(n(1, 30), 1, 7)], giai: 'def max_recursive(l):\n    return max(l)\n', biet: [[[5]], [[1, 2]], [[2, 1]], [[10, 5, 7]], [[5, 5, 5, 5]], [[28, 27, 26, 30]]] },
  sum_lists_recursive: { vao: [ds(bo(n(0, 20), n(0, 20)), 0, 6)], boc: 'def solve(cap):\n    return sum_lists_recursive([a for a, _ in cap], [b for _, b in cap])\n',
    giai: 'def sum_lists_recursive(a, b):\n    return sum(a) + sum(b)\n', biet: [[[]], [[[5, 7]]], [[[1, 3], [2, 4]]], [[[10, 1], [20, 2], [3, 3]]]] },
  combine_lists: { vao: [ds(n(0, 9), 1, 7), ds(n(0, 9), 1, 5)], boc: 'def solve(a, b):\n    return combine_lists(a[:len(a) - 1 + len(a) % 2], b)\n',
    giai: 'def combine_lists(a, b):\n    a.insert(0, b[0]); a.append(b[-1]); a.pop(len(a) // 2); return a\n', biet: [[[1, 2, 3], [4, 5, 6, 7]], [[1, 2, 3, 4, 5], [4, 5, 6, 7]], [[1], [2]]] },
  classify_by_length: { vao: [ds(n(0, 9), 0, 6)], giai: "def classify_by_length(a):\n    return 'empty' if not a else ('odd_length' if len(a) % 2 else 'even_length')\n", biet: [[[1, 2, 3]], [[1, 2, 2, 3]], [[]], [[1]]] },
  filter_positive: { vao: [ds(n(-9, 9), 0, 6)], moc: [0], giai: 'def filter_positive(n):\n    return [x for x in n if x > 0]\n', biet: [[[1, -3, 5, 0, -2, 7]], [[-5, -1, -9]], [[9, 2, -3, 4]], [[]]] },
  is_leap_year: { vao: [n(1890, 2110)], moc: [1900, 2000, 2100], giai: NHUAN, biet: [[2000], [1900], [2012], [2019]] },
  list_leap_years: { vao: [n(1890, 2100), n(0, 14)], moc: [1900, 2000], boc: 'def solve(a, n):\n    return list_leap_years(a, a + n)\n', kem: ['is_leap_year', NHUAN],
    giai: 'def list_leap_years(a, b):\n    return [y for y in range(a, b + 1) if is_leap_year(y)]\n', biet: [[1995, 10], [1896, 9], [2019, 2], [2011, 2]] },
  longest_zigzag_from_start: { vao: [ds(n(0, 9), 0, 7)], boc: KHAC('longest_zigzag_from_start'), giai: LZ + 'def longest_zigzag_from_start(l):\n    return _lz(l)\n', biet: [[[1, 3, 2, 4, 3]], [[1, 2, 3, 4, 5]], [[3, 1, 4, 2, 5, 6]], [[7]], [[1, 3, 2, 1, 2, 3, 4]]] },
  zigzag_lengths_from_all_starts: { vao: [ds(n(0, 9), 0, 6)], boc: KHAC('zigzag_lengths_from_all_starts'), kem: ['longest_zigzag_from_start', LZ + 'longest_zigzag_from_start = _lz\n'], giai: LZ + 'def zigzag_lengths_from_all_starts(l):\n    return [_lz(l[i:]) for i in range(len(l))]\n', biet: [[[1, 3, 2, 4, 3]], [[1, 2, 3, 4, 5]], [[3, 1, 4, 2, 5, 6]], [[7]]] },
  merge_dicts: { vao: [0, 1].map(() => ({ kieu: 'tu-dien', khoa: ['a', 'b', 'c', 'd'], gia: n(1, 9), dai: [0, 4] })),
    giai: 'def merge_dicts(a, b):\n    r = dict(a)\n    for k, v in b.items(): r[k] = r.get(k, 0) + v\n    return r\n', biet: [[{ a: 1, b: 2 }, { b: 3, c: 4 }], [{ a: 8 }, { b: 9 }], [{}, { a: 5 }], [{ a: 1, b: 2, c: 3 }, { b: 5, d: 9 }]] },
  pyramid: { vao: [n(1, 9)], giai: "def pyramid(n):\n    return ''.join(' '.join(str(i) for i in range(s, 0, -1)) + '\\n' for s in range(n, 0, -1))\n", biet: [[1], [4], [5], [3]] },
};

/** Mã của một người (hay lời giải mẫu) kèm phần nối: phần nối đứng SAU, nên số dòng của mã gốc không đổi. */
export const ghep = (ten, code) => {
  const d = DE_THAT[ten];
  // Dữ liệu chỉ giữ thân hàm: dòng import và hàm phụ ở đầu tệp của họ bị cắt mất, nên trả lại ở đây
  const kem = (/\bmath\./.test(code) && !/\bimport\b.*math|from math/.test(code) ? 'import math\n' : '')
    + (d.kem && !new RegExp(`def ${d.kem[0]}\\b`).test(code) ? d.kem[1] : '');
  return `${code.trimEnd()}\n${kem}${d.boc ?? `solve = ${ten}\n`}`;
};
/** Đề đúng khuôn mà cham.js đọc. `thu` điền lúc chạy, từ chính lời giải mẫu. */
export const deCua = (ten) => {
  const d = DE_THAT[ten];
  return { ma: ten, kieu: 'ham', vao: d.vao.map((k, i) => ({ ten: `v${i}`, ...k })), ra: null, giai: ghep(ten, d.giai), moc: d.moc ?? [], loi: [], thu: [], soViDu: 2 };
};
