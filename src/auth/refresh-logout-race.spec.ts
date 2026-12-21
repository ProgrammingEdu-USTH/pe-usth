// T-03 (#140): đăng xuất chen vào GIỮA một lượt rotate không được để lại token sống.
//
// Dựng bằng một bảng auth_sessions trong bộ nhớ chứ không mockResolvedValue: câu cần hỏi là "sau hai việc đan
// vào nhau, còn hàng nào sống không", và chỉ một bảng có trạng thái mới trả lời được. Đăng xuất được cho chạy
// ở TỪNG khoảng giữa hai truy vấn của rotate, không chỉ ở khoảng ta đoán là hỏng.
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/prisma/prisma.service';
import { RefreshTokenService } from './refresh-token.service';

type Hang = {
  id: number;
  userId: number;
  token: string;
  familyId: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
};
type Loc = Partial<Pick<Hang, 'id' | 'token' | 'familyId' | 'userId'>> & {
  revokedAt?: null;
};

function bang(truocTruyVan: (soThu: number) => Promise<void>) {
  const hang: Hang[] = [];
  let soTruyVan = 0;
  const moc = () => truocTruyVan(++soTruyVan);
  const khop = (h: Hang, w: Loc) =>
    Object.entries(w).every(([k, v]) => h[k as keyof Hang] === v);
  const authSession = {
    create: async ({ data }: { data: Omit<Hang, 'id' | 'revokedAt'> }) => {
      await moc();
      hang.push({ ...data, id: hang.length + 1, revokedAt: null });
      return { id: hang.length };
    },
    findFirst: async ({ where }: { where: Loc }) => {
      await moc();
      const h = hang.find((x) => khop(x, where));
      return h ? { ...h, user: { email: 'a@x.vn' } } : null;
    },
    updateMany: async ({
      where,
      data,
    }: {
      where: Loc;
      data: Partial<Hang>;
    }) => {
      await moc();
      const trung = hang.filter((x) => khop(x, where));
      for (const h of trung) Object.assign(h, data);
      return { count: trung.length };
    },
  };
  return {
    hang,
    prisma: { authSession } as unknown as PrismaService,
    song: () => hang.filter((h) => !h.revokedAt).length,
  };
}

const config = { get: () => undefined } as unknown as ConfigService;

describe('đăng xuất chen giữa một lượt refresh', () => {
  // khoảng 1 = trước truy vấn đầu tiên của rotate, ... 4 = sau bước ghi cuối cùng.
  it.each([1, 2, 3, 4])(
    'đăng xuất ở khoảng %i thì không còn token nào sống',
    async (khoang) => {
      let dem = 0;
      let dangXuat: (() => Promise<void>) | null = null;
      const db = bang(async (soThu) => {
        dem = soThu;
        if (dangXuat && soThu === moDau + khoang) {
          const chay = dangXuat;
          dangXuat = null;
          await chay();
        }
      });
      const service = new RefreshTokenService(db.prisma, config);
      const cu = await service.issue(1, 'fam');
      const moDau = dem;
      dangXuat = () => service.revoke(cu);

      await service.rotateAndBlacklist(cu).catch(() => undefined);
      // rotate ít truy vấn hơn khoảng đang thử -> đăng xuất chạy sau nó.
      if (dangXuat) await (dangXuat as () => Promise<void>)();

      expect(db.song()).toBe(0);
    },
  );
});
