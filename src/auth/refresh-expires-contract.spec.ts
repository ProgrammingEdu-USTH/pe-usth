import { ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { REFRESH_COOKIE } from './refresh-cookie';
import { RefreshTokenService } from './refresh-token.service';

const DANG_NHAP = { email: 'a@b.c', password: 'p' } as never;

describe('hợp đồng refreshExpiresIn của /auth/*', () => {
  function resGia() {
    const cookies: Array<{
      ten: string;
      gtri: string;
      opts: Record<string, unknown>;
    }> = [];
    return {
      cookies,
      cookie(ten: string, gtri: string, opts: Record<string, unknown>) {
        cookies.push({ ten, gtri, opts });
      },
      clearCookie() {},
    };
  }

  function dungController(
    refreshExpires: string | undefined,
    email = 'that@example.com',
    guestRefreshExpires: string | undefined = '30d',
  ) {
    const config = new ConfigService({
      jwt: { refreshExpires, guestRefreshExpires },
    });
    const refreshTokens = new RefreshTokenService({} as never, config);
    const authService = {
      login: jest.fn(() =>
        Promise.resolve({
          ok: true,
          access: 'A',
          refresh: 'R',
          refreshExpiresInMs: refreshTokens.lifetimeMsFor(email),
        }),
      ),
    };
    const controller = new AuthController(
      authService as never,
      config,
      refreshTokens,
    );
    return { controller, refreshTokens };
  }

  it('nói ra hạn THẬT theo giây, khớp cookie nó vừa đặt — ca bắt lỗi', async () => {
    const { controller, refreshTokens } = dungController('24h');
    const res = resGia();
    const body = (await controller.login(DANG_NHAP, res as never)) as {
      refreshExpiresIn?: number;
    };

    expect(body.refreshExpiresIn).toBe(86_400);
    const cookie = res.cookies.find((c) => c.ten === REFRESH_COOKIE);
    expect(cookie).toBeDefined();
    expect(cookie?.opts.maxAge).toBe(refreshTokens.lifetimeMs);
    expect(body.refreshExpiresIn).toBe(
      Math.floor(Number(cookie?.opts.maxAge) / 1000),
    );
  });

  it('đổi JWT_REFRESH_EXPIRES là con số gửi ra đổi theo', async () => {
    for (const [cauHinh, giay] of [
      ['8h', 28_800],
      ['24h', 86_400],
      ['30d', 2_592_000],
      ['45m', 2_700],
    ] as const) {
      const { controller } = dungController(cauHinh);
      const body = (await controller.login(DANG_NHAP, resGia() as never)) as {
        refreshExpiresIn?: number;
      };
      expect(body.refreshExpiresIn).toBe(giay);
    }
  });

  it('cấu hình rác thì về mặc định 8h, không phải NaN', async () => {
    for (const rac of [undefined, '', 'tám tiếng', '8 giờ', '8hh']) {
      const { controller } = dungController(rac);
      const body = (await controller.login(DANG_NHAP, resGia() as never)) as {
        refreshExpiresIn?: number;
      };
      expect(body.refreshExpiresIn).toBe(28_800);
    }
  });

  it('khách được cửa sổ DÀI, tài khoản thật thì không — ca bắt lỗi', async () => {
    const khach = dungController('8h', 'abc123@guest.local');
    const resK = resGia();
    const bodyK = (await khach.controller.login(DANG_NHAP, resK as never)) as {
      refreshExpiresIn?: number;
    };
    expect(bodyK.refreshExpiresIn).toBe(2_592_000);
    expect(
      resK.cookies.find((c) => c.ten === REFRESH_COOKIE)?.opts.maxAge,
    ).toBe(khach.refreshTokens.guestLifetimeMs);

    const that = dungController('8h', 'admin@example.com');
    const resT = resGia();
    const bodyT = (await that.controller.login(DANG_NHAP, resT as never)) as {
      refreshExpiresIn?: number;
    };
    expect(bodyT.refreshExpiresIn).toBe(28_800);
    expect(
      resT.cookies.find((c) => c.ten === REFRESH_COOKIE)?.opts.maxAge,
    ).toBe(that.refreshTokens.lifetimeMs);
  });

  it('JWT_GUEST_REFRESH_EXPIRES rác thì về mặc định 30 ngày, không về 8 giờ', async () => {
    for (const rac of [undefined, '', 'ba mươi ngày', '30 ngày', '30dd']) {
      const { controller } = dungController('8h', 'x@guest.local', rac);
      const body = (await controller.login(DANG_NHAP, resGia() as never)) as {
        refreshExpiresIn?: number;
      };
      expect(body.refreshExpiresIn).toBe(2_592_000);
    }
  });

  it('KHÔNG để refresh token lọt vào body', async () => {
    const { controller } = dungController('24h');
    const body = (await controller.login(
      DANG_NHAP,
      resGia() as never,
    )) as Record<string, unknown>;
    expect(body).not.toHaveProperty('refresh');
    expect(body).not.toHaveProperty('refreshExpiresInMs');
    expect(body.access).toBe('A');
  });
});
