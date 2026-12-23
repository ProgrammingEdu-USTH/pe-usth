/**
 * Đầu vào lớn dần để MÁY ĐO Big O của bài nộp (src/arena/complexity.ts).
 *
 * Mỗi đề: `py` là MỘT biểu thức Python trả về danh sách tham số của solve() cho cỡ `n` (có sẵn `n` và
 * `R = random.Random(n)` để dữ liệu ngẫu nhiên nhưng lặp lại được). Biểu thức do server viết, chạy
 * trong sandbox, sinh dữ liệu NGAY TRONG container (không gửi danh sách 64 000 phần tử qua mạng).
 * Đầu vào chọn để lộ trường hợp XẤU NHẤT (đáp án nằm cuối, phải sắp xếp, mọi ký tự khác nhau…)
 * — nếu không, lời giải O(n²) có thể dừng sớm và trông như O(n).
 *
 * `sizes` tăng gấp đôi; bộ đo dừng sớm khi một lần gọi > 300 ms hoặc tổng > 2,5 s, nên lời giải chậm
 * chỉ chạy vài cỡ đầu.
 */
export interface ProblemProbe {
  /** n nghĩa là gì — hiện cho người chơi. */
  label: string;
  sizes: number[];
  py: string;
}

// Bắt đầu từ 250: lời giải O(n²) (chậm thêm vì tracemalloc) vượt 300 ms ngay ở n ≈ 2 000, cần vài cỡ nhỏ để có đủ điểm.
// Dừng ở 32 000: mỗi lượt đo bài O(n) tốn ~0,1–0,2 giây-CPU — đủ rẻ để đo cả khi 1000 người đang đấu.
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
  // Cặp đáp án ở cuối danh sách: hai vòng lặp phải duyệt gần hết.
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
  // Giá trị cần tìm nằm gần cuối: tìm tuần tự O(n), tìm nhị phân O(log n).
  'first-sorted-index': {
    label: 'n = độ dài danh sách',
    sizes: DOUBLING,
    py: '[[i // 2 for i in range(n)], (n - 1) // 2]',
  },
  // Đoạn trộn ngẫu nhiên: buộc phải sắp xếp thật (đoạn xếp ngược thì Timsort của Python sắp trong O(n)).
  'merge-intervals': {
    label: 'n = số đoạn',
    sizes: DOUBLING,
    py: '[[[i, i + 1] for i in R.sample(range(n), n)]]',
  },
  // Mọi ký tự khác nhau: cửa sổ trượt O(n), thử mọi điểm đầu O(n²).
  'longest-unique-window': {
    label: 'n = độ dài chuỗi',
    sizes: DOUBLING,
    py: "[''.join(chr(0x4E00 + i) for i in range(n))]",
  },
  // n = số ô (lưới vuông √n × √n, không chướng ngại): quy hoạch động O(n), đệ quy thuần là hàm mũ.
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
  // Mọi khách đều ghé cả hai ngày, thứ tự ngược nhau: dò từng người trong danh sách thì phải đi gần hết.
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
  // Ký tự duy nhất nằm cuối cùng: đếm lại từ đầu cho từng ký tự thì phải đi hết chuỗi.
  'first-unique-char': {
    label: 'n = độ dài chuỗi',
    sizes: DOUBLING,
    py: "[''.join(chr(200 + i % (n // 4)) for i in range(n // 4 * 2)) + 'z']",
  },
};

export const getProbe = (problemId: string): ProblemProbe | undefined =>
  PROBES[problemId];
