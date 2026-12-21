import { buildSha } from './build-info';

describe('buildSha (/health.build, T-06)', () => {
  it('đọc RENDER_GIT_COMMIT mà Render tự đặt, trả 7 ký tự chữ thường', () => {
    expect(
      buildSha({
        RENDER_GIT_COMMIT: 'C8D2FE9A1B2C3D4E5F60718293A4B5C6D7E8F901',
      }),
    ).toBe('c8d2fe9');
  });

  it('BUILD_SHA (đặt tay) thắng RENDER_GIT_COMMIT', () => {
    expect(
      buildSha({ BUILD_SHA: 'abcdef1', RENDER_GIT_COMMIT: 'c8d2fe9' }),
    ).toBe('abcdef1');
  });

  it('không có biến nào thì "unknown"', () => {
    expect(buildSha({})).toBe('unknown');
  });

  // Endpoint công khai không được phản chiếu chữ tuỳ ý từ một biến đặt sai.
  it('giá trị không phải SHA hex thì "unknown", không lặp lại nguyên văn', () => {
    expect(buildSha({ RENDER_GIT_COMMIT: '<script>x</script>' })).toBe(
      'unknown',
    );
    expect(buildSha({ BUILD_SHA: 'main' })).toBe('unknown');
    expect(buildSha({ BUILD_SHA: 'abc12' })).toBe('unknown');
  });
});
