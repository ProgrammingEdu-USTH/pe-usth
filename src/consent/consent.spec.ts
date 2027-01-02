import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_PIPE } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { CachedUserService } from 'src/auth/cached-user.service';
import { AllExceptionsFilter } from 'src/common/filters/all-exceptions/all-exceptions.filter';
import { validationExceptionFactory } from 'src/common/filters/validation-exception.factory';
import { JwtAuthGuard } from 'src/common/guards/jwt-auth/jwt-auth.guard';
import { JwtStrategy } from 'src/common/guards/jwt-auth/jwt.strategy';
import { LOAI_NGUOI_DUNG } from 'src/common/security/loai-phien';
import { DiagnosticController } from 'src/diagnostic/diagnostic.controller';
import { DiagnosticService } from 'src/diagnostic/diagnostic.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { ConsentController } from './consent.controller';
import { ConsentService } from './consent.service';

type Hang = {
  id: number;
  userId: number;
  purpose: string;
  granted: boolean;
  version: string;
  createdAt: Date;
};

type Xep = Partial<Record<'createdAt' | 'id', 'asc' | 'desc'>>;

type Loc = { userId?: number; purpose?: { in: string[] } };

const V1 = '2027-01-15';
const V2 = '2027-03-01';
const KHONG_GI = { nghien_cuu: false, lien_he: false, ai: false };
const DONG_Y_HOC = { hoc_can_thiet: true, ...KHONG_GI };
const TAT_CA = {
  hoc_can_thiet: true,
  nghien_cuu: true,
  lien_he: true,
  ai: true,
};

function khoConsent() {
  const hang: Hang[] = [];
  const dongHo = { bayGio: new Date('2027-01-20T00:00:00Z'), buoc: 1000 };
  let seq = 0;
  const bang = {
    findMany: ({ where, orderBy }: { where: Loc; orderBy?: Xep[] }) => {
      const ra = hang.filter(
        (h) =>
          (where.userId === undefined || h.userId === where.userId) &&
          (where.purpose === undefined || where.purpose.in.includes(h.purpose)),
      );
      ra.sort((a, b) => {
        for (const o of orderBy ?? []) {
          for (const [k, chieu] of Object.entries(o)) {
            const khoa = k as 'createdAt' | 'id';
            const hieu = Number(a[khoa]) - Number(b[khoa]);
            if (hieu !== 0) return chieu === 'desc' ? -hieu : hieu;
          }
        }
        return 0;
      });
      return Promise.resolve(ra.map((h) => ({ ...h })));
    },
    createMany: ({ data }: { data: Omit<Hang, 'id' | 'createdAt'>[] }) => {
      dongHo.bayGio = new Date(dongHo.bayGio.getTime() + dongHo.buoc);
      for (const d of data) {
        hang.push({ ...d, id: ++seq, createdAt: dongHo.bayGio });
      }
      return Promise.resolve({ count: data.length });
    },
  };
  return { hang, bang, dongHo };
}

function dung(phienBan: string = V1) {
  const kho = khoConsent();
  const env = { phienBan };
  const svc = new ConsentService(
    { purposeConsent: kho.bang } as unknown as PrismaService,
    { get: () => env.phienBan } as unknown as ConfigService,
  );
  return { svc, env, ...kho };
}

async function ma(viec: Promise<unknown>): Promise<string> {
  try {
    await viec;
  } catch (e) {
    const than = (e as HttpException).getResponse() as { code?: string };
    return `${(e as HttpException).getStatus()} ${than.code ?? ''}`.trim();
  }
  return 'qua';
}

const theoMuc = (tt: {
  purposes: { purpose: string; granted: boolean | null }[];
}) => Object.fromEntries(tt.purposes.map((p) => [p.purpose, p.granted]));

const CHUA_TRA_LOI = {
  hoc_can_thiet: null,
  nghien_cuu: null,
  lien_he: null,
  ai: null,
};

describe('ConsentService (T-13a)', () => {
  it('tắt (chưa có văn bản duyệt): xem và đồng ý đều 403 CONSENT_DISABLED, không ai được coi là đã đồng ý, không ghi gì', async () => {
    const { svc, env, hang } = dung('');
    expect(await ma(svc.xem(1))).toBe('403 CONSENT_DISABLED');
    expect(await ma(svc.quyetDinh(1, '', true, TAT_CA))).toBe(
      '403 CONSENT_DISABLED',
    );
    expect(hang).toHaveLength(0);
    env.phienBan = V1;
    await svc.quyetDinh(1, V1, true, TAT_CA);
    env.phienBan = '';
    expect(await ma(svc.doiDongY(1, 'hoc_can_thiet'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    expect(await svc.nguoiDongY('hoc_can_thiet')).toEqual([]);
  });

  it('tắt vẫn rút được: bật lại đúng bản cũ thì mục đã rút không sống lại', async () => {
    const { svc, env, hang } = dung();
    await svc.quyetDinh(1, V1, true, TAT_CA);
    env.phienBan = '';
    await svc.rut(1, 'nghien_cuu');
    expect(hang).toHaveLength(6);
    env.phienBan = V1;
    expect(theoMuc(await svc.xem(1))).toEqual({
      ...TAT_CA,
      nghien_cuu: false,
    });
    expect(await svc.nguoiDongY('nghien_cuu')).toEqual([]);
  });

  it('rút mục bắt buộc là ra khỏi đợt thử: không còn trong báo cáo nào, kể cả mục chưa rút', async () => {
    const { svc } = dung();
    await svc.quyetDinh(1, V1, true, TAT_CA);
    await svc.quyetDinh(2, V1, true, TAT_CA);
    await svc.rut(1, 'hoc_can_thiet');
    for (const muc of ['nghien_cuu', 'lien_he', 'ai'] as const) {
      expect(await svc.nguoiDongY(muc)).toEqual([2]);
      expect(await ma(svc.doiDongY(1, muc))).toBe('403 CONSENT_REQUIRED');
    }
  });

  it('khai dưới 18 kèm phiên bản cũ thì vẫn rút hết chứ không dừng ở báo lệch bản', async () => {
    const { svc } = dung();
    await svc.quyetDinh(1, V1, true, TAT_CA);
    expect(await ma(svc.quyetDinh(1, V2, false, TAT_CA))).toBe('403 UNDER_18');
    expect(await svc.nguoiDongY('hoc_can_thiet')).toEqual([]);
  });

  it('chưa trả lời: mọi mục là null, không ô nào chọn sẵn, và bị chặn', async () => {
    const { svc, hang } = dung();
    const tt = await svc.xem(1);
    expect(theoMuc(tt)).toEqual(CHUA_TRA_LOI);
    expect(tt.version).toBe(V1);
    expect(tt.adultConfirmed).toBe(false);
    expect(tt.needsDecision).toBe(true);
    expect(tt.purposes.map((p) => p.required)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    expect(await ma(svc.doiDongY(1, 'hoc_can_thiet'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    expect(hang).toHaveLength(0);
  });

  it('thiếu khoá, khoá lạ hay giá trị không phải boolean → 400, không ghi', async () => {
    const { svc, hang } = dung();
    const sai: Record<string, unknown>[] = [
      {},
      { hoc_can_thiet: true },
      { ...TAT_CA, quang_cao: true },
      { hoc_can_thiet: true, nghien_cuu: true, lien_he: true, khac: true },
      { ...TAT_CA, ai: 'true' },
      { ...TAT_CA, ai: null },
    ];
    for (const s of sai) {
      await expect(svc.quyetDinh(1, V1, true, s)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
    expect(hang).toHaveLength(0);
  });

  it('lệch phiên bản → 409 CONSENT_VERSION_MISMATCH, không ghi', async () => {
    const { svc, hang } = dung();
    await expect(svc.quyetDinh(1, V2, true, TAT_CA)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(await ma(svc.quyetDinh(1, V2, true, TAT_CA))).toBe(
      '409 CONSENT_VERSION_MISMATCH',
    );
    expect(hang).toHaveLength(0);
  });

  it('dưới 18: 403 UNDER_18 và không ghi gì khi trước đó chưa có đồng ý', async () => {
    const { svc, hang } = dung();
    await expect(svc.quyetDinh(1, V1, false, TAT_CA)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(await ma(svc.quyetDinh(1, V1, false, TAT_CA))).toBe('403 UNDER_18');
    expect(hang).toHaveLength(0);
  });

  it('khai lại là dưới 18 thì rút hết đồng ý đang có, lịch sử còn', async () => {
    const { svc, hang } = dung();
    await svc.quyetDinh(1, V1, true, TAT_CA);
    await svc.quyetDinh(2, V1, true, TAT_CA);
    expect(await ma(svc.quyetDinh(1, V1, false, TAT_CA))).toBe('403 UNDER_18');
    const tt = await svc.xem(1);
    expect(theoMuc(tt)).toEqual({
      hoc_can_thiet: false,
      nghien_cuu: false,
      lien_he: false,
      ai: false,
    });
    expect(tt.adultConfirmed).toBe(false);
    expect(hang.filter((h) => h.userId === 1)).toHaveLength(10);
    expect(await svc.nguoiDongY('nghien_cuu')).toEqual([2]);
  });

  it('từ chối mọi mục tuỳ chọn vẫn qua được hoc_can_thiet', async () => {
    const { svc } = dung();
    const tt = await svc.quyetDinh(1, V1, true, DONG_Y_HOC);
    expect(tt.needsDecision).toBe(false);
    expect(tt.adultConfirmed).toBe(true);
    await expect(svc.doiDongY(1, 'hoc_can_thiet')).resolves.toBeUndefined();
    expect(await ma(svc.doiDongY(1, 'nghien_cuu'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    expect(await svc.nguoiDongY('nghien_cuu')).toEqual([]);
  });

  it('lưu từng mục đích kèm phiên bản và thời điểm', async () => {
    const { svc, hang } = dung();
    const tt = await svc.quyetDinh(1, V1, true, DONG_Y_HOC);
    expect(hang.map((h) => [h.purpose, h.granted, h.version])).toEqual([
      ['du_18_tuoi', true, V1],
      ['hoc_can_thiet', true, V1],
      ['nghien_cuu', false, V1],
      ['lien_he', false, V1],
      ['ai', false, V1],
    ]);
    expect(tt.purposes[0]).toEqual({
      purpose: 'hoc_can_thiet',
      required: true,
      granted: true,
      version: V1,
      decidedAt: hang[1].createdAt,
    });
  });

  it('rút: chặn ngay, biến khỏi báo cáo, chỉ thêm hàng, gọi lại không thêm nữa; đồng ý lại được', async () => {
    const { svc, hang } = dung();
    await svc.quyetDinh(1, V1, true, TAT_CA);
    const truoc = structuredClone(hang);
    const tt = await svc.rut(1, 'nghien_cuu');
    expect(theoMuc(tt)).toEqual({ ...TAT_CA, nghien_cuu: false });
    await svc.rut(1, 'nghien_cuu');
    expect(hang).toHaveLength(6);
    expect(hang.slice(0, 5)).toEqual(truoc);
    expect(await svc.nguoiDongY('nghien_cuu')).toEqual([]);
    expect(await ma(svc.doiDongY(1, 'nghien_cuu'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    await expect(svc.doiDongY(1, 'hoc_can_thiet')).resolves.toBeUndefined();

    await svc.rut(1, 'hoc_can_thiet');
    expect(await ma(svc.doiDongY(1, 'hoc_can_thiet'))).toBe(
      '403 CONSENT_REQUIRED',
    );

    await svc.quyetDinh(1, V1, true, TAT_CA);
    await expect(svc.doiDongY(1, 'nghien_cuu')).resolves.toBeUndefined();
    expect(await svc.nguoiDongY('nghien_cuu')).toEqual([1]);
    expect(hang).toHaveLength(12);
  });

  it('rút mục chưa từng trả lời thì không ghi gì, mục vẫn là null', async () => {
    const { svc, hang } = dung();
    const tt = await svc.rut(1, 'ai');
    expect(theoMuc(tt)).toEqual(CHUA_TRA_LOI);
    expect(hang).toHaveLength(0);
  });

  it('văn bản mới: đồng ý cũ hết hiệu lực và phải hỏi lại, nhưng vẫn rút được', async () => {
    const { svc, env, hang } = dung();
    await svc.quyetDinh(1, V1, true, TAT_CA);
    env.phienBan = V2;
    const tt = await svc.xem(1);
    expect(theoMuc(tt)).toEqual(CHUA_TRA_LOI);
    expect(tt.purposes[0].version).toBe(V1);
    expect(tt.adultConfirmed).toBe(false);
    expect(tt.needsDecision).toBe(true);
    expect(await ma(svc.doiDongY(1, 'hoc_can_thiet'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    expect(await svc.nguoiDongY('hoc_can_thiet')).toEqual([]);

    const sau = await svc.rut(1, 'ai');
    expect(theoMuc(sau).ai).toBe(false);
    expect(hang.at(-1)).toMatchObject({
      purpose: 'ai',
      granted: false,
      version: V2,
    });

    env.phienBan = V1;
    expect(await ma(svc.doiDongY(1, 'ai'))).toBe('403 CONSENT_REQUIRED');
    await expect(svc.doiDongY(1, 'nghien_cuu')).resolves.toBeUndefined();
  });

  it('thiếu lời khai 18 tuổi ở bản hiện hành thì đồng ý mục đích không đủ', async () => {
    const { svc, bang } = dung();
    await bang.createMany({
      data: [
        { userId: 1, purpose: 'hoc_can_thiet', granted: true, version: V1 },
      ],
    });
    expect(await ma(svc.doiDongY(1, 'hoc_can_thiet'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    expect(await svc.nguoiDongY('hoc_can_thiet')).toEqual([]);
  });

  it('người này rút không ảnh hưởng người kia', async () => {
    const { svc } = dung();
    await svc.quyetDinh(2, V1, true, TAT_CA);
    await svc.quyetDinh(1, V1, true, TAT_CA);
    await svc.rut(1, 'hoc_can_thiet');
    await expect(svc.doiDongY(2, 'hoc_can_thiet')).resolves.toBeUndefined();
    expect(await svc.nguoiDongY('hoc_can_thiet')).toEqual([2]);
    expect(theoMuc(await svc.xem(3))).toEqual(CHUA_TRA_LOI);
  });

  it('hai hàng cùng created_at thì id lớn thắng, ở cả kiểm tra, báo cáo và trạng thái', async () => {
    const { svc, dongHo } = dung();
    dongHo.buoc = 0;
    await svc.quyetDinh(1, V1, true, TAT_CA);
    await svc.rut(1, 'nghien_cuu');
    expect(theoMuc(await svc.xem(1)).nghien_cuu).toBe(false);
    expect(await ma(svc.doiDongY(1, 'nghien_cuu'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    expect(await svc.nguoiDongY('nghien_cuu')).toEqual([]);
  });

  it('thời điểm đứng trước id: hàng id lớn nhưng cũ hơn không thắng', async () => {
    const { svc, hang } = dung();
    await svc.quyetDinh(1, V1, true, TAT_CA);
    hang.push({
      id: 999,
      userId: 1,
      purpose: 'ai',
      granted: false,
      version: V1,
      createdAt: new Date('2027-01-01T00:00:00Z'),
    });
    await expect(svc.doiDongY(1, 'ai')).resolves.toBeUndefined();
  });
});

const BI_MAT = 'khoa-bi-mat-chi-dung-trong-test-khong-phai-that';

async function dungApp() {
  const kho = khoConsent();
  const env: Record<string, unknown> = {
    CONSENT_TEXT_VERSION: V1,
    DIAGNOSTIC_ENABLED: true,
    'jwt.accessSecret': BI_MAT,
  };
  const luot: Record<string, unknown>[] = [];
  const traLoi: unknown[] = [];
  const prisma = {
    purposeConsent: kho.bang,
    user: {
      findUnique: () =>
        Promise.resolve({
          email: 'a@x.vn',
          password: 'scrypt:abc',
          oauthProvider: null,
        }),
    },
    diagnosticForm: {
      findFirst: () =>
        Promise.resolve({
          form: 'A',
          version: 1,
          title: 'Đề giả A',
          minutes: 40,
          rubricVersion: 'rb-test-1',
        }),
    },
    diagnosticItem: {
      findMany: () =>
        Promise.resolve([
          {
            id: 11,
            itemKey: 'A01',
            kind: 'mcq',
            dimension: 'doc_code',
            skill: 'bien',
            difficulty: 1,
            prompt: { question: 'In ra gì?', options: ['1', '2'] },
            answer: { correct: 0 },
          },
        ]),
    },
    diagnosticAttempt: {
      createMany: ({ data }: { data: Record<string, unknown>[] }) => {
        if (luot.length === 0) {
          luot.push({
            id: 101,
            status: 'started',
            late: false,
            result: null,
            ...data[0],
          });
        }
        return Promise.resolve({ count: 1 });
      },
      findUnique: () => Promise.resolve(luot[0] ?? null),
      findFirst: () => Promise.resolve(luot[0] ?? null),
      updateMany: ({ data }: { data: Record<string, unknown> }) => {
        Object.assign(luot[0], data);
        return Promise.resolve({ count: 1 });
      },
    },
    diagnosticResponse: {
      createMany: ({ data }: { data: unknown[] }) => {
        traLoi.push(...data);
        return Promise.resolve({ count: data.length });
      },
    },
    $transaction: (fn: (tx: unknown) => Promise<unknown>) => fn(prisma),
  };
  const mod = await Test.createTestingModule({
    controllers: [ConsentController, DiagnosticController],
    providers: [
      ConsentService,
      DiagnosticService,
      JwtStrategy,
      { provide: PrismaService, useValue: prisma },
      {
        provide: ConfigService,
        useValue: {
          get: (k: string) => env[k],
          getOrThrow: (k: string) => env[k],
        },
      },
      {
        provide: CachedUserService,
        useValue: {
          findById: (id: number) =>
            Promise.resolve({
              id,
              email: id === 9 ? 'guest_1@guest.local' : 'a@x.vn',
              password: id === 9 ? '' : 'scrypt:abc',
              oauthProvider: null,
              role: 'Học viên',
            }),
        },
      },
      { provide: APP_GUARD, useClass: JwtAuthGuard },
      { provide: APP_FILTER, useClass: AllExceptionsFilter },
      {
        provide: APP_PIPE,
        useValue: new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
          exceptionFactory: validationExceptionFactory,
        }),
      },
    ],
  }).compile();
  const app = mod.createNestApplication({ logger: false });
  app.setGlobalPrefix('api');
  await app.init();
  return { app, env, luot, traLoi, hang: kho.hang };
}

type Than = {
  error?: { code?: string };
  purposes?: { purpose: string; granted: boolean | null }[];
  attempt?: { id: number };
};

function goi(
  app: INestApplication,
  cach: 'get' | 'post',
  duong: string,
  than?: object,
  nguoi: number | null = 1,
) {
  const may = request(app.getHttpServer() as Parameters<typeof request>[0]);
  const r = may[cach](`/api/${duong}`);
  if (nguoi !== null) {
    const token = new JwtService().sign(
      { sub: nguoi, loai: LOAI_NGUOI_DUNG },
      { secret: BI_MAT },
    );
    void r.set('Authorization', `Bearer ${token}`);
  }
  return than ? r.send(than) : r;
}

async function ketQua(r: request.Test): Promise<string> {
  const res = await r;
  const code = (res.body as Than).error?.code ?? '';
  return `${res.status} ${code}`.trim();
}

const NOP = { answers: { A01: 0 } };
const GUI = { version: V1, adult: true, purposes: DONG_Y_HOC };

describe('Đồng ý qua HTTP (T-13a)', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  it('không token hoặc token của hàng khách → 401', async () => {
    const m = await dungApp();
    app = m.app;
    expect(await ketQua(goi(app, 'get', 'consents', undefined, null))).toBe(
      '401',
    );
    expect(await ketQua(goi(app, 'post', 'consents', GUI, 9))).toBe('401');
    expect(
      await ketQua(
        goi(app, 'post', 'consents/withdraw', { purpose: 'ai' }, null),
      ),
    ).toBe('401');
    expect(m.hang).toHaveLength(0);
  });

  it('gọi thẳng API khi thiếu đồng ý → 403 CONSENT_REQUIRED ở xem đề, mở lượt, nộp', async () => {
    const m = await dungApp();
    app = m.app;
    expect(await ketQua(goi(app, 'get', 'diagnostic/forms/A'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    expect(await ketQua(goi(app, 'post', 'diagnostic/forms/A/start'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    expect(
      await ketQua(goi(app, 'post', 'diagnostic/attempts/101/submit', NOP)),
    ).toBe('403 CONSENT_REQUIRED');
    expect(m.luot).toHaveLength(0);

    await goi(app, 'post', 'consents', {
      ...GUI,
      purposes: { ...DONG_Y_HOC, hoc_can_thiet: false },
    }).expect(200);
    expect(await ketQua(goi(app, 'post', 'diagnostic/forms/A/start'))).toBe(
      '403 CONSENT_REQUIRED',
    );
    expect(m.luot).toHaveLength(0);
  });

  it('đồng ý rồi thì làm được; rút thì không nộp được nhưng kết quả đã có vẫn xem được', async () => {
    const m = await dungApp();
    app = m.app;
    await goi(app, 'post', 'consents', GUI).expect(200);
    await goi(app, 'get', 'diagnostic/forms/A').expect(200);
    await goi(app, 'post', 'diagnostic/forms/A/start').expect(200);
    await goi(app, 'post', 'consents/withdraw', {
      purpose: 'hoc_can_thiet',
    }).expect(200);
    expect(
      await ketQua(goi(app, 'post', 'diagnostic/attempts/101/submit', NOP)),
    ).toBe('403 CONSENT_REQUIRED');
    expect(m.traLoi).toHaveLength(0);
    expect(m.luot[0].status).toBe('started');

    await goi(app, 'post', 'consents', GUI).expect(200);
    await goi(app, 'post', 'diagnostic/attempts/101/submit', NOP).expect(200);
    await goi(app, 'post', 'consents/withdraw', {
      purpose: 'hoc_can_thiet',
    }).expect(200);
    await goi(app, 'get', 'diagnostic/attempts/101/result').expect(200);
  });

  it('thân request sai → 400, lệch bản → 409, dưới 18 → 403, mục lạ khi rút → 400; không ghi gì', async () => {
    const m = await dungApp();
    app = m.app;
    const sai: object[] = [
      {},
      { version: V1, adult: true },
      { ...GUI, adult: 'true' },
      { ...GUI, purposes: { hoc_can_thiet: true } },
      { ...GUI, purposes: [true, true, true, true] },
      { ...GUI, birthday: '2000-01-01' },
    ];
    for (const s of sai) {
      expect(await ketQua(goi(app, 'post', 'consents', s))).toBe('400');
    }
    expect(
      await ketQua(goi(app, 'post', 'consents', { ...GUI, version: V2 })),
    ).toBe('409 CONSENT_VERSION_MISMATCH');
    expect(
      await ketQua(goi(app, 'post', 'consents', { ...GUI, adult: false })),
    ).toBe('403 UNDER_18');
    for (const purpose of ['du_18_tuoi', 'quang_cao']) {
      expect(
        await ketQua(goi(app, 'post', 'consents/withdraw', { purpose })),
      ).toBe('400');
    }
    expect(m.hang).toHaveLength(0);
  });

  it('công tắc tắt → xem và đồng ý 403 CONSENT_DISABLED, riêng rút vẫn 200', async () => {
    const m = await dungApp();
    app = m.app;
    m.env.CONSENT_TEXT_VERSION = '';
    expect(await ketQua(goi(app, 'get', 'consents'))).toBe(
      '403 CONSENT_DISABLED',
    );
    expect(await ketQua(goi(app, 'post', 'consents', GUI))).toBe(
      '403 CONSENT_DISABLED',
    );
    expect(
      await ketQua(goi(app, 'post', 'consents/withdraw', { purpose: 'ai' })),
    ).toBe('200');
    expect(m.hang).toHaveLength(0);
  });
});
