import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from 'src/prisma/prisma.service';
import { Logger, NotFoundException } from '@nestjs/common';
import { HealthController, describeDbError } from './health.controller';
import { docBuildSha } from './build-sha';

describe('HealthController', () => {
  let controller: HealthController;
  let prisma: { $queryRaw: jest.Mock };

  const envGoc = { ...process.env };
  afterEach(() => {
    process.env = { ...envGoc };
  });

  beforeEach(async () => {
    delete process.env.RENDER_GIT_COMMIT;
    delete process.env.GIT_COMMIT_SHA;
    prisma = { $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]) };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('/health/proxy (đo TRUST_PROXY_HOPS)', () => {
    const cu = process.env.HEALTH_PROXY_PROBE;
    afterEach(() => {
      if (cu === undefined) delete process.env.HEALTH_PROXY_PROBE;
      else process.env.HEALTH_PROXY_PROBE = cu;
    });
    const req = {
      ip: '198.51.100.7',
      headers: { 'x-forwarded-for': '198.51.100.7, 10.0.0.2' },
    } as never;

    it('mặc định 404 như route không tồn tại', () => {
      delete process.env.HEALTH_PROXY_PROBE;
      expect(() => controller.proxy(req)).toThrow(NotFoundException);
    });

    it('HEALTH_PROXY_PROBE=true thì trả số mục, không trả IP nào', () => {
      process.env.HEALTH_PROXY_PROBE = 'true';
      const r = controller.proxy(req);
      expect(r.forwardedEntries).toBe(2);
      expect(JSON.stringify(r)).not.toContain('198.51');
    });
  });

  it('trả về ok kèm trạng thái db khi query được database', async () => {
    await expect(controller.check()).resolves.toEqual({
      status: 200,
      message: 'ok',
      db: 'up',
      sha: null,
    });
    expect(prisma.$queryRaw).toHaveBeenCalled();
  });

  it('VẪN trả 200 khi database lỗi, nhưng báo rõ db=down (không làm sập liveness probe)', async () => {
    prisma.$queryRaw.mockRejectedValue(new Error('DB down'));

    await expect(controller.check()).resolves.toEqual({
      status: 200,
      message: 'ok',
      db: 'down',
      sha: null,
    });
  });

  it('CACHE kết quả: gọi liên tiếp chỉ truy vấn database MỘT lần', async () => {
    await controller.check();
    await controller.check();
    await controller.check();

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('GỘP các lời gọi song song thành MỘT truy vấn duy nhất', async () => {
    let release: (v: unknown) => void = () => {};
    prisma.$queryRaw.mockReturnValue(
      new Promise((r) => {
        release = r;
      }),
    );

    const all = Promise.all([
      controller.check(),
      controller.check(),
      controller.check(),
    ]);
    release([{ '?column?': 1 }]);
    await all;

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  describe('GET /health/ready — readiness cho giám sát ngoài', () => {
    const resGia = () => {
      const r = {
        status: jest.fn(),
      } as unknown as import('express').Response & {
        status: jest.Mock;
      };
      return r;
    };

    it('DB sống: 200 và db=up', async () => {
      const res = resGia();
      await expect(controller.ready(res)).resolves.toEqual({
        status: 200,
        message: 'ready',
        db: 'up',
        sha: null,
      });
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it('DB chết: trả 503 — KHÁC /health, vốn vẫn 200', async () => {
      prisma.$queryRaw.mockRejectedValue(
        new Error('28P01 password authentication failed'),
      );
      const res = resGia();
      await expect(controller.ready(res)).resolves.toEqual({
        status: 503,
        message: 'DB không với tới được',
        db: 'down',
        sha: null,
      });
      expect(res.status).toHaveBeenCalledWith(503);
    });

    it('cùng một sự cố: /health 200 còn /health/ready 503 — đúng chỗ phân vai', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('DB down'));
      const res = resGia();
      const [live, ready] = [
        await controller.check(),
        await controller.ready(res),
      ];
      expect(live.status).toBe(200);
      expect(ready.status).toBe(503);
    });

    it('KHÔNG trả thông điệp lỗi gốc ra ngoài', async () => {
      prisma.$queryRaw.mockRejectedValue(
        new Error('password authentication failed for user "neondb_owner"'),
      );
      const res = resGia();
      const body = JSON.stringify(await controller.ready(res));
      expect(body).not.toMatch(/neondb_owner|password|authentication/i);
    });
  });

  it('log nêu nguyên nhân kể cả khi message rỗng (name, code, cause)', async () => {
    const goc = Object.assign(new Error('ENOTFOUND host'), {
      code: 'ENOTFOUND',
    });
    const loi = new Error('', { cause: goc });
    loi.name = 'DriverAdapterError';
    const spy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    prisma.$queryRaw.mockRejectedValue(loi);
    await controller.ready({ status: jest.fn() } as never);
    expect(String(spy.mock.calls[0][0])).toContain('DriverAdapterError');
    expect(String(spy.mock.calls[0][0])).toContain('ENOTFOUND');
    spy.mockRestore();
  });

  it('describeDbError không ném với giá trị lạ', () => {
    expect(describeDbError(undefined)).toBe('không rõ nguyên nhân');
    expect(describeDbError('chuỗi')).toBe('chuỗi');
  });

  describe('SHA bản dựng (T-06)', () => {
    const dung = async () => {
      const module = await Test.createTestingModule({
        controllers: [HealthController],
        providers: [{ provide: PrismaService, useValue: prisma }],
      }).compile();
      return module.get<HealthController>(HealthController);
    };

    it('có RENDER_GIT_COMMIT thì /health và /health/ready đều trả sha', async () => {
      process.env.RENDER_GIT_COMMIT =
        'C8D2FE9A1B2C3D4E5F60718293A4B5C6D7E8F901';
      const c = await dung();
      const sha = 'c8d2fe9a1b2c3d4e5f60718293a4b5c6d7e8f901';
      expect((await c.check()).sha).toBe(sha);
      expect((await c.ready({ status: jest.fn() } as never)).sha).toBe(sha);
    });

    it('docBuildSha: Render trước, GIT_COMMIT_SHA sau, không có thì null', () => {
      expect(docBuildSha({})).toBeNull();
      expect(docBuildSha({ GIT_COMMIT_SHA: 'abc1234' })).toBe('abc1234');
      expect(
        docBuildSha({
          RENDER_GIT_COMMIT: 'def5678',
          GIT_COMMIT_SHA: 'abc1234',
        }),
      ).toBe('def5678');
      expect(docBuildSha({ RENDER_GIT_COMMIT: '  def5678\n' })).toBe('def5678');
    });

    it('docBuildSha: giá trị không phải 7–40 hex thì KHÔNG trả ra', () => {
      for (const v of [
        'postgres://u:matkhau@host/db',
        'abc12',
        'a'.repeat(41),
        'main',
        'g123456',
        '',
      ]) {
        expect(docBuildSha({ RENDER_GIT_COMMIT: v })).toBeNull();
      }
      expect(
        docBuildSha({ RENDER_GIT_COMMIT: 'main', GIT_COMMIT_SHA: 'abc1234' }),
      ).toBe('abc1234');
    });
  });
});
