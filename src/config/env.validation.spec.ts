import { envValidationSchema } from './env.validation';

const BAT_BUOC = {
  DATABASE_URL: 'postgresql://u:p@host/db',
  DIRECT_URL: 'postgresql://u:p@host/db',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
  FRONTEND_URL: 'https://programmingedu.io.vn',
  ALLOWED_ORIGINS: 'https://programmingedu.io.vn',
};

const validate = (extra: Record<string, string>) => {
  const r = envValidationSchema.validate(
    { ...BAT_BUOC, ...extra },
    { allowUnknown: true, abortEarly: false },
  );
  return { error: r.error, value: r.value as unknown };
};

describe('envValidationSchema — biến số phải ra SỐ, không phải chuỗi', () => {
  const SO: ReadonlyArray<readonly [string, string]> = [
    ['PORT', '5000'],
    ['THROTTLE_IP_HOUR_LIMIT', '20000'],
    ['THROTTLE_IP_DAY_LIMIT', '200000'],
    ['THROTTLE_SWEEP_INTERVAL_MS', '60000'],
    ['THROTTLE_MAX_KEYS', '200000'],
    ['TRUST_PROXY_HOPS', '1'],
    ['POSTTEST_DELAY_DAYS', '7'],
  ];

  it.each(SO)('%s nhập dạng chuỗi được ép về number', (key, mau) => {
    const { error, value } = validate({ [key]: mau });
    expect(error).toBeUndefined();
    expect(typeof (value as Record<string, unknown>)[key]).toBe('number');
  });

  it.each(SO)('%s không đặt thì có mặc định dạng number', (key) => {
    const { error, value } = validate({});
    expect(error).toBeUndefined();
    expect(typeof (value as Record<string, unknown>)[key]).toBe('number');
  });

  it('cộng hai mốc đã ép kiểu ra SỐ, không nối chuỗi', () => {
    const { value } = validate({
      THROTTLE_SWEEP_INTERVAL_MS: '60000',
      THROTTLE_MAX_KEYS: '200000',
    });
    const v = value as Record<string, number>;
    expect(v.THROTTLE_SWEEP_INTERVAL_MS + v.THROTTLE_MAX_KEYS + 10_000).toBe(
      270_000,
    );
  });

  it('biến KHÔNG khai trong schema giữ nguyên dạng chuỗi — đây là lớp lỗi', () => {
    const { error, value } = validate({ MOT_BIEN_KHONG_KHAI: '30000' });
    expect(error).toBeUndefined();
    expect((value as Record<string, unknown>).MOT_BIEN_KHONG_KHAI).toBe(
      '30000',
    );
  });
});

describe('envValidationSchema — ARENA_*', () => {
  const RUNNER = 'https://pe-arena.example.com';

  it('không đặt gì → pyodide, boot được (máy dev chưa có runner)', () => {
    const { error, value } = validate({});
    expect(error).toBeUndefined();
    expect((value as Record<string, unknown>).ARENA_GRADER_SANDBOX).toBe(
      'pyodide',
    );
  });

  it('remote thiếu URL hoặc secret thì từ chối khởi động', () => {
    expect(
      validate({
        ARENA_GRADER_SANDBOX: 'remote',
        ARENA_RUNNER_SECRET: 'x'.repeat(32),
      }).error,
    ).toBeDefined();
    expect(
      validate({ ARENA_GRADER_SANDBOX: 'remote', ARENA_RUNNER_URL: RUNNER })
        .error,
    ).toBeDefined();
    expect(
      validate({
        ARENA_GRADER_SANDBOX: 'remote',
        ARENA_RUNNER_URL: RUNNER,
        ARENA_RUNNER_SECRET: '',
      }).error,
    ).toBeDefined();
  });

  it('remote: secret dưới 16 ký tự bị chặn, URL phải là URI', () => {
    expect(
      validate({
        ARENA_GRADER_SANDBOX: 'remote',
        ARENA_RUNNER_URL: RUNNER,
        ARENA_RUNNER_SECRET: 'x'.repeat(15),
      }).error,
    ).toBeDefined();
    expect(
      validate({
        ARENA_GRADER_SANDBOX: 'remote',
        ARENA_RUNNER_URL: 'khong-phai-url',
        ARENA_RUNNER_SECRET: 'x'.repeat(32),
      }).error,
    ).toBeDefined();
    expect(
      validate({
        ARENA_GRADER_SANDBOX: 'remote',
        ARENA_RUNNER_URL: RUNNER,
        ARENA_RUNNER_SECRET: 'x'.repeat(16),
      }).error,
    ).toBeUndefined();
  });

  it('giá trị lạ của ARENA_GRADER_SANDBOX và ARENA_SANDBOX_MEMORY bị chặn', () => {
    expect(validate({ ARENA_GRADER_SANDBOX: 'Remote' }).error).toBeDefined();
    expect(validate({ ARENA_SANDBOX_MEMORY: '256' }).error).toBeDefined();
    expect(validate({ ARENA_SANDBOX_MEMORY: '256m' }).error).toBeUndefined();
  });

  it('.env.example (URL thật, secret trống, sandbox mặc định) vẫn boot được', () => {
    expect(
      validate({ ARENA_RUNNER_URL: RUNNER, ARENA_RUNNER_SECRET: '' }).error,
    ).toBeUndefined();
  });
});

describe('envValidationSchema — THROTTLE_* và TRUST_PROXY_HOPS', () => {
  const THROTTLE: ReadonlyArray<readonly [string, number]> = [
    ['THROTTLE_IP_HOUR_LIMIT', 1000],
    ['THROTTLE_IP_DAY_LIMIT', 10000],
    ['THROTTLE_LOGIN_LIMIT', 20],
    ['THROTTLE_LOGIN_TTL_SECONDS', 60],
    ['THROTTLE_REGISTER_LIMIT', 10],
    ['THROTTLE_REGISTER_TTL_SECONDS', 60],
    ['THROTTLE_GUEST_LIMIT', 120],
    ['THROTTLE_GUEST_TTL_SECONDS', 3600],
    ['THROTTLE_BADGE_LIMIT', 240],
    ['THROTTLE_FORUM_POST_LIMIT', 10],
    ['THROTTLE_FORUM_POST_TTL_SECONDS', 600],
    ['THROTTLE_FORUM_COMMENT_LIMIT', 30],
    ['THROTTLE_FORUM_COMMENT_TTL_SECONDS', 600],
    ['THROTTLE_SWEEP_INTERVAL_MS', 60_000],
    ['THROTTLE_MAX_KEYS', 200_000],
  ];

  it.each(THROTTLE)('%s để trống bị từ chối (không thành 0)', (key) => {
    expect(validate({ [key]: '' }).error).toBeDefined();
  });

  it.each(THROTTLE)('%s không phải số bị từ chối (không thành NaN)', (key) => {
    expect(validate({ [key]: '1o' }).error).toBeDefined();
  });

  it.each(THROTTLE)('%s = 0 bị từ chối', (key) => {
    expect(validate({ [key]: '0' }).error).toBeDefined();
  });

  it.each(THROTTLE)(
    '%s không đặt → mặc định %d, TRÙNG với `?? <số>` ở nơi dùng',
    (key, macDinh) => {
      const { error, value } = validate({});
      expect(error).toBeUndefined();
      expect((value as Record<string, unknown>)[key]).toBe(macDinh);
    },
  );

  it('giá trị đang đặt trên production vẫn qua (không chặn deploy)', () => {
    const { error } = validate({
      THROTTLE_IP_HOUR_LIMIT: '20000',
      THROTTLE_IP_DAY_LIMIT: '200000',
      TRUST_PROXY_HOPS: '1',
    });
    expect(error).toBeUndefined();
  });

  it.each(['0', '1', '2', '3'])('TRUST_PROXY_HOPS=%s được nhận', (v) => {
    const { error, value } = validate({ TRUST_PROXY_HOPS: v });
    expect(error).toBeUndefined();
    expect((value as Record<string, unknown>).TRUST_PROXY_HOPS).toBe(Number(v));
  });

  it.each(['', 'one', '1.5', '-1', '4', 'true'])(
    'TRUST_PROXY_HOPS=%p bị từ chối',
    (v) => {
      expect(validate({ TRUST_PROXY_HOPS: v }).error).toBeDefined();
    },
  );

  it('TRUST_PROXY_HOPS không đặt → 0, trùng `?? 0` trong api-gateway.setup.ts', () => {
    const { value } = validate({});
    expect((value as Record<string, unknown>).TRUST_PROXY_HOPS).toBe(0);
  });

  it.each(['', 'bảy', '-1', '3.5', '31', '400'])(
    'POSTTEST_DELAY_DAYS=%p bị từ chối',
    (v) => {
      expect(validate({ POSTTEST_DELAY_DAYS: v }).error).toBeDefined();
    },
  );

  it('POSTTEST_DELAY_DAYS không đặt → 7, trùng SO_NGAY_TRE_MAC_DINH', () => {
    const { value } = validate({});
    expect((value as Record<string, unknown>).POSTTEST_DELAY_DAYS).toBe(7);
  });
});

describe('envValidationSchema — CONSENT_TEXT_VERSION (T-13a)', () => {
  const doc = (v?: string) =>
    validate(v === undefined ? {} : { CONSENT_TEXT_VERSION: v });

  it('không đặt thì rỗng, tức phần đồng ý TẮT', () => {
    const { error, value } = doc();
    expect(error).toBeUndefined();
    expect(
      (value as { CONSENT_TEXT_VERSION: string }).CONSENT_TEXT_VERSION,
    ).toBe('');
    expect(doc('').error).toBeUndefined();
  });

  it('nhận chuỗi phiên bản, giữ nguyên dạng chuỗi', () => {
    const { error, value } = doc('2027-01-15');
    expect(error).toBeUndefined();
    expect(
      (value as { CONSENT_TEXT_VERSION: string }).CONSENT_TEXT_VERSION,
    ).toBe('2027-01-15');
  });

  it.each(['v 1', "v'1", 'x'.repeat(33), '<v1>'])('từ chối %s', (v) => {
    expect(doc(v).error).toBeDefined();
  });
});
