import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { checkPassword } from 'src/common/security/check-password';
import { WerkzeugScryptHasher } from 'src/common/security/werkzeug-scrypt-hasher';
import { AccountController } from './account.controller';
import { AuthController, oauthReason } from './auth.controller';
import { AuthService, OAUTH_EMAIL_HAS_PASSWORD } from './auth.service';
import {
  PasswordResetService,
  RESET_COOLDOWN_MS,
  RESET_TTL_MS,
} from './password-reset.service';
import { REFRESH_COOKIE, SESSION_ONLY_COOKIE } from './refresh-cookie';

// "Ghi nhớ phiên học", "Quên mật khẩu", nút Google/Facebook theo cấu hình, và khách đăng nhập mạng xã hội giữ tiến độ.

const BASE = new ConfigService({
  app: { frontendUrl: 'https://web.test' },
  jwt: { accessSecret: 'k'.repeat(40) },
});

type Row = {
  id: number;
  email: string;
  password: string;
  oauthProvider: string | null;
};

function dungReset(rows: Row[], mailEnabled = true) {
  const sent: Array<{ to: string; text: string }> = [];
  const mail = {
    enabled: mailEnabled,
    send: jest.fn((to: string, _s: string, text: string) => {
      sent.push({ to, text });
      return Promise.resolve();
    }),
  };
  const prisma = {
    user: {
      findUnique: jest.fn(({ where }: { where: Partial<Row> }) =>
        Promise.resolve(
          rows.find((r) => r.email === where.email || r.id === where.id) ??
            null,
        ),
      ),
      updateMany: jest.fn(
        ({ where, data }: { where: Partial<Row>; data: Partial<Row> }) => {
          const r = rows.find(
            (x) => x.id === where.id && x.password === where.password,
          );
          if (r) Object.assign(r, data);
          return Promise.resolve({ count: r ? 1 : 0 });
        },
      ),
    },
  };
  const refresh = { revokeAllForUser: jest.fn(() => Promise.resolve()) };
  const svc = new PasswordResetService(
    prisma as never,
    BASE,
    mail as never,
    refresh as never,
    { invalidate: jest.fn() } as never,
  );
  const token = () => /#token=(\S+)/.exec(sent.at(-1)?.text ?? '')?.[1] ?? '';
  return { svc, sent, mail, refresh, token };
}

const nguoi = async (): Promise<Row> => ({
  id: 5,
  email: 'a@b.com',
  password: await WerkzeugScryptHasher.encode('mat-khau-cu'),
  oauthProvider: null,
});

describe('quên mật khẩu', () => {
  it('gửi liên kết dùng một lần; đặt lại xong thì đăng nhập được bằng mật khẩu mới và mọi phiên bị thu hồi', async () => {
    const rows = [await nguoi()];
    const { svc, sent, refresh, token } = dungReset(rows);
    await svc.request('  A@B.com ', 1_000);
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('a@b.com');
    expect(sent[0].text).toContain('https://web.test/reset-password#token=5.');

    const t = token();
    await svc.confirm(t, 'mat-khau-moi-1', 2_000);
    expect(await checkPassword(rows[0].password, 'mat-khau-moi-1')).toBe(true);
    expect(refresh.revokeAllForUser).toHaveBeenCalledWith(5);
    // Dùng lại đúng token đó: hash đã đổi nên chữ ký hỏng.
    await expect(svc.confirm(t, 'mat-khau-moi-2', 3_000)).rejects.toThrow(
      BadRequestException,
    );
    expect(await checkPassword(rows[0].password, 'mat-khau-moi-1')).toBe(true);
  });

  it('token hết hạn, bị sửa, hoặc đổi sang user khác đều bị từ chối', async () => {
    const rows = [
      await nguoi(),
      { ...(await nguoi()), id: 6, email: 'c@d.com' },
    ];
    const { svc, token } = dungReset(rows);
    await svc.request('a@b.com', 1_000);
    const t = token();
    const [, exp, sig] = t.split('.');
    for (const [thu, luc] of [
      [t, 1_000 + RESET_TTL_MS + 1],
      [t.slice(0, -1) + (t.endsWith('A') ? 'B' : 'A'), 2_000],
      [`6.${exp}.${sig}`, 2_000],
      [`5.${Number(exp) + 999_999}.${sig}`, 2_000],
      ['rac', 2_000],
      [`${t}.thua`, 2_000],
    ] as const) {
      await expect(svc.confirm(thu, 'mat-khau-moi-1', luc)).rejects.toThrow(
        BadRequestException,
      );
    }
    for (const r of rows) {
      expect(await checkPassword(r.password, 'mat-khau-cu')).toBe(true);
    }
  });

  it('không gửi gì cho email lạ, tài khoản khách/SĐT/OAuth; và có thời gian chờ giữa hai thư', async () => {
    const rows = [
      await nguoi(),
      { id: 7, email: 'g_1@guest.local', password: '', oauthProvider: null },
      { id: 8, email: '09@phone.local', password: 'x', oauthProvider: null },
      { id: 9, email: 'o@gg.com', password: '', oauthProvider: 'google' },
    ];
    const { svc, sent } = dungReset(rows);
    for (const e of [
      'khong@co.vn',
      'g_1@guest.local',
      '09@phone.local',
      'o@gg.com',
    ]) {
      await svc.request(e, 1_000);
    }
    expect(sent).toHaveLength(0);
    await svc.request('a@b.com', 1_000);
    await svc.request('a@b.com', 1_000 + RESET_COOLDOWN_MS - 1);
    expect(sent).toHaveLength(1);
    await svc.request('a@b.com', 1_000 + RESET_COOLDOWN_MS);
    expect(sent).toHaveLength(2);
  });

  it('chưa cấu hình thư thì từ chối rõ ràng', async () => {
    const { svc } = dungReset([], false);
    await expect(svc.request('a@b.com')).rejects.toThrow(/chưa được bật/);
  });
});

describe('GET /api/auth/providers', () => {
  const ctl = (oauth: Record<string, unknown>, mailEnabled = false) =>
    new AccountController(
      new ConfigService({ oauth }),
      { enabled: mailEnabled } as never,
      {} as never,
    );
  const du = (callbackUrl: string) => ({
    clientId: 'i',
    clientSecret: 's',
    callbackUrl,
  });
  const cu = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = cu;
  });

  it('chỉ bật nút khi đủ khoá; ở production callback localhost coi như chưa cấu hình', () => {
    process.env.NODE_ENV = 'production';
    expect(
      ctl({
        google: du('https://api.test/auth/google/callback'),
        facebook: du('http://localhost:5000/auth/facebook/callback'),
      }).providers(),
    ).toMatchObject({
      google: true,
      facebook: false,
      ghiNho: true,
      quenMatKhau: false,
    });
    expect(
      ctl(
        { google: { clientId: 'i', callbackUrl: 'https://x' } },
        true,
      ).providers(),
    ).toMatchObject({ google: false, facebook: false, quenMatKhau: true });
  });
});

describe('ghi nhớ phiên học (cookie)', () => {
  type C = { ten: string; opts: Record<string, unknown> };
  const resGia = () => {
    const cookies: C[] = [];
    const cleared: string[] = [];
    return {
      cookies,
      cleared,
      cookie: (ten: string, _v: string, opts: Record<string, unknown>) =>
        cookies.push({ ten, opts }),
      clearCookie: (ten: string) => cleared.push(ten),
    };
  };
  const tokens = {
    access: 'A',
    refresh: 'R',
    refreshExpiresInMs: 8 * 3_600_000,
  };
  const ctl = () =>
    new AuthController(
      {
        login: () => Promise.resolve({ ok: true, ...tokens }),
        refresh: () => Promise.resolve(tokens),
        logout: () => Promise.resolve({ ok: true }),
      } as never,
      BASE,
      {} as never,
    );
  const rt = (r: ReturnType<typeof resGia>) =>
    r.cookies.find((c) => c.ten === REFRESH_COOKIE);

  it('bỏ chọn → cookie refresh là cookie PHIÊN, kèm cờ; chọn (mặc định) → có maxAge và xoá cờ', async () => {
    const tam = resGia();
    await ctl().login(
      { email: 'a', password: 'p', remember: false },
      tam as never,
    );
    expect(rt(tam)?.opts.maxAge).toBeUndefined();
    expect(tam.cookies.some((c) => c.ten === SESSION_ONLY_COOKIE)).toBe(true);

    const nho = resGia();
    await ctl().login({ email: 'a', password: 'p' }, nho as never);
    expect(rt(nho)?.opts.maxAge).toBe(tokens.refreshExpiresInMs);
    expect(nho.cleared).toContain(SESSION_ONLY_COOKIE);
  });

  it('lần xoay token giữ đúng loại phiên theo cờ trên request', async () => {
    for (const [cookie, maxAge] of [
      [`pe_refresh=R; ${SESSION_ONLY_COOKIE}=1`, undefined],
      ['pe_refresh=R', tokens.refreshExpiresInMs],
    ] as const) {
      const res = resGia();
      await ctl().refresh({}, { headers: { cookie } } as never, res as never);
      expect(rt(res)?.opts.maxAge).toBe(maxAge);
    }
  });

  it('đăng xuất xoá cả cookie refresh lẫn cờ', async () => {
    const res = resGia();
    await ctl().logoutPost({}, { headers: {} } as never, res as never);
    expect(res.cleared).toEqual([REFRESH_COOKIE, SESSION_ONLY_COOKIE]);
  });
});

describe('khách đăng nhập mạng xã hội giữ tiến độ', () => {
  const google = {
    provider: 'google',
    providerId: 'g-9',
    email: 'moi@gmail.com',
    emailVerified: true,
    name: 'Mới',
  };
  const setup = (current: Record<string, unknown> | null) => {
    const user = {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue(current),
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 3 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn().mockResolvedValue({ id: 99 }),
    };
    const refresh = {
      revokeAllForUser: jest.fn(() => Promise.resolve()),
      peekUserId: jest.fn(() => Promise.resolve(3)),
    };
    const service = Object.create(AuthService.prototype) as AuthService;
    Object.assign(service as object, {
      prisma: { user },
      cachedUsers: { invalidate: jest.fn() },
      refreshTokenService: refresh,
    });
    return { service, user, refresh };
  };
  const khach = {
    id: 3,
    email: 'guest_x@guest.local',
    password: '',
    oauthProvider: null,
  };

  it('khách: UPDATE chính hàng của khách (giữ user_id), thu hồi phiên cũ, không tạo user mới', async () => {
    const { service, user, refresh } = setup(khach);
    const kq = await service.validateOAuthLogin(google, 3);
    expect(kq.id).toBe(3);
    expect(user.updateMany).toHaveBeenCalledTimes(1);
    const [[arg]] = user.updateMany.mock.calls as unknown as [[unknown]];
    expect(arg).toMatchObject({
      where: { id: 3, password: '', email: khach.email, oauthProvider: null },
      data: { email: 'moi@gmail.com', oauthProvider: 'google' },
    });
    expect(refresh.revokeAllForUser).toHaveBeenCalledWith(3);
    expect(user.create).not.toHaveBeenCalled();
  });

  it('người đang có tài khoản thật (hoặc không có phiên): KHÔNG ghi đè, tạo user mới', async () => {
    for (const [cur, id] of [
      [{ ...khach, email: 'that@x.vn', password: 'scrypt:h' }, 3],
      [null, undefined],
    ] as const) {
      const { service, user } = setup(cur);
      await service.validateOAuthLogin(google, id);
      expect(user.updateMany).not.toHaveBeenCalled();
      expect(user.create).toHaveBeenCalledTimes(1);
    }
  });

  it('đọc chủ cookie refresh mà không xoay token; không cookie thì thôi', async () => {
    const { service, refresh } = setup(khach);
    expect(await service.guestIdFromRefresh('rt')).toBe(3);
    expect(await service.guestIdFromRefresh(undefined)).toBeUndefined();
    expect(refresh.peekUserId).toHaveBeenCalledTimes(1);
  });

  it('mã lý do cho frontend không phụ thuộc chữ tuỳ ý', () => {
    expect(oauthReason(OAUTH_EMAIL_HAS_PASSWORD)).toBe('co_mat_khau');
    expect(oauthReason('Gọi số này để lấy lại tài khoản')).toBe('khac');
    expect(oauthReason(undefined)).toBe('khac');
  });
});
