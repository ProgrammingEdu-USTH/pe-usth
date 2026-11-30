import { classify, estimateComplexity } from './complexity';

const SIZES = [1000, 2000, 4000, 8000, 16000, 32000, 64000];
/** Sinh số đo giả: c·f(n) nhân nhiễu ±noise (cố định theo chỉ số để test lặp lại được). */
const series = (f: (n: number) => number, c: number, noise = 0.08) =>
  SIZES.map((n, i) => c * f(n) * (1 + noise * Math.sin(i * 2.3)));
const lg = Math.log2;

describe('classify (thời gian)', () => {
  it.each([
    ['O(1)', () => 1, 0.04],
    ['O(log n)', (n: number) => lg(n), 0.008],
    ['O(n)', (n: number) => n, 0.00005],
    // n log n thuần ở 1k–64k có độ dốc ~1,08: nằm trong vùng không tách được với O(n)
    ['O(n) / O(n log n)', (n: number) => n * lg(n), 0.00002],
    ['O(n log n)', (n: number) => n * lg(n) ** 2.5, 0.000002],
    ['O(n²)', (n: number) => n * n, 0.0000005],
  ])('nhận ra %s', (label, f, c) => {
    expect(classify(SIZES, series(f, c), { floor: 0.02 })!.label).toBe(label);
  });

  it('O(n³) và hàm mũ (dừng sớm vì quá chậm)', () => {
    const n3 = [1000, 2000, 4000].map((n) => 1e-8 * n ** 3);
    expect(
      classify([1000, 2000, 4000], n3, { floor: 0.02, stoppedEarly: true })!
        .label,
    ).toBe('O(n³)');
    const grid = [64, 144, 256, 576];
    const exp = grid.map((n) => (0.001 * 2 ** (Math.sqrt(n) * 2)) / 1e6);
    expect(
      classify(grid, exp, { floor: 0.02, stoppedEarly: true })!.label,
    ).toBe('O(2ⁿ) hoặc tệ hơn');
  });

  it('không nhầm O(n) thành O(n log n) vì nhiễu 8 %', () => {
    for (const c of [0.00003, 0.00008, 0.0002]) {
      expect(
        classify(
          SIZES,
          series((n) => n, c),
          { floor: 0.02 },
        )!.label,
      ).toBe('O(n)');
    }
  });
});

describe('dưới ngưỡng nhiễu', () => {
  it('mỗi lần gọi ~1 µs: báo thật là không tách được O(1) và O(log n)', () => {
    expect(
      classify(
        SIZES,
        SIZES.map((n) => 0.0005 * Math.log2(n)),
        { floor: 0.02 },
      )!.label,
    ).toBe('O(1) / O(log n)');
  });
});

describe('classify (bộ nhớ)', () => {
  it('O(1) khi luôn dưới 2 KB; O(n) khi tỉ lệ với n', () => {
    expect(
      classify(
        SIZES,
        SIZES.map(() => 400),
        { floor: 2048, maxRank: 5 },
      )!.label,
    ).toBe('O(1) / O(log n)');
    expect(
      classify(
        SIZES,
        SIZES.map((n) => 8 * n + 500),
        { floor: 2048, maxRank: 5 },
      )!.label,
    ).toBe('O(n)');
  });
});

describe('estimateComplexity', () => {
  it('ghép thời gian + bộ nhớ, báo dừng sớm, bỏ điểm lỗi', () => {
    const e = estimateComplexity(
      [
        { n: 1000, ms: 1, bytes: 100 },
        { n: 2000, ms: 4.1, bytes: 100 },
        { n: 4000, ms: 16.5, bytes: 120 },
        { n: 8000, ms: 330, bytes: 120 },
        { n: 16000, error: 'TIMEOUT' },
      ],
      'n = độ dài danh sách',
      SIZES,
    )!;
    expect(e.stoppedEarly).toBe(true);
    expect(e.space!.label).toBe('O(1) / O(log n)');
    expect(['O(n²)', 'O(n³)', 'O(2ⁿ) hoặc tệ hơn']).toContain(e.time!.label);
    expect(e.points).toHaveLength(5);
  });
  it('ít hơn 2 điểm đo được → null', () => {
    expect(estimateComplexity([{ n: 1000, ms: 1 }], 'n', SIZES)).toBeNull();
  });
});
