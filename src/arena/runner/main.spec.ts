import { parseJob } from './main';

describe('arena-runner parseJob', () => {
  it('nhận job hợp lệ', () => {
    expect(
      parseJob(
        JSON.stringify({ code: 'x=1', calls: [{ index: 0, args: [1, [2]] }] }),
      ),
    ).toEqual({
      code: 'x=1',
      calls: [{ index: 0, args: [1, [2]] }],
    });
  });

  it.each([
    ['không phải JSON', '{'],
    ['thiếu code', JSON.stringify({ calls: [] })],
    ['code quá dài', JSON.stringify({ code: 'x'.repeat(100_001), calls: [] })],
    ['calls không phải mảng', JSON.stringify({ code: '', calls: {} })],
    [
      'quá nhiều calls',
      JSON.stringify({
        code: '',
        calls: Array.from({ length: 201 }, (_, i) => ({ index: i, args: [] })),
      }),
    ],
    [
      'index âm',
      JSON.stringify({ code: '', calls: [{ index: -1, args: [] }] }),
    ],
    [
      'args không phải mảng',
      JSON.stringify({ code: '', calls: [{ index: 0, args: 'rm -rf /' }] }),
    ],
  ])('từ chối: %s', (_name, raw) => {
    expect(parseJob(raw)).toBeNull();
  });

  it('bỏ qua trường lạ (vd harness gửi từ ngoài): runner chỉ dùng harness của chính nó', () => {
    const job = parseJob(
      JSON.stringify({ code: '', calls: [], harness: 'import os' }),
    );
    expect(job).toEqual({ code: '', calls: [] });
  });
});
