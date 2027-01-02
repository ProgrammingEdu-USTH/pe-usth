import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isGuestUser } from 'src/auth/khach';
import { ConsentService } from 'src/consent/consent.service';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  CauTrongDe,
  Chieu,
  CHIEU,
  chamCau,
  Diem,
  kiemCau,
  kiemCauTraLoi,
  KetQuaLuot,
  LoaiCau,
  LY_DO_CHUA_DO,
  PHIEN_BAN_CHAM,
  TEN_CHIEU,
  tongHop,
} from './cham';

export const KHOA_BAT = 'DIAGNOSTIC_ENABLED';

export const AN_HAN_MS = 2 * 60 * 1000;

const MAU_FORM = /^[A-Za-z0-9_-]{1,16}$/;

export type CauCongKhai = {
  itemKey: string;
  kind: LoaiCau;
  dimension: Chieu;
  dimensionLabel: string;
  prompt: unknown;
};

type CauDaNap = CauTrongDe & { id: number };

@Injectable()
export class DiagnosticService {
  private readonly logger = new Logger(DiagnosticService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly consent: ConsentService,
  ) {}

  private chanKhiTat(): void {
    if (this.config.get<boolean>(KHOA_BAT) !== true) {
      throw new NotFoundException('Bài chẩn đoán chưa mở');
    }
  }

  private async chiThanhVien(userId: number): Promise<void> {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { password: true, email: true, oauthProvider: true },
    });
    if (!u || isGuestUser(u)) {
      throw new ForbiddenException(
        'Đăng nhập bằng tài khoản của bạn để làm bài chẩn đoán',
      );
    }
  }

  private async deDangMo(form: string) {
    if (!MAU_FORM.test(form)) throw new NotFoundException('Không có đề này');
    const de = await this.prisma.diagnosticForm.findFirst({
      where: { form, active: true },
    });
    if (!de) throw new NotFoundException('Không có đề này');
    return de;
  }

  private async napCau(form: string, formVersion: number): Promise<CauDaNap[]> {
    const rows = await this.prisma.diagnosticItem.findMany({
      where: { form, formVersion },
      orderBy: { position: 'asc' },
    });
    if (rows.length === 0) {
      this.logger.error(`Đề ${form} v${formVersion} không có câu nào`);
      throw new ServiceUnavailableException(
        'Đề đang được chuẩn bị, thử lại sau',
      );
    }
    const cau: CauDaNap[] = [];
    for (const r of rows) {
      const loi = kiemCau(r);
      if (
        loi.length > 0 ||
        !(CHIEU as readonly string[]).includes(r.dimension)
      ) {
        this.logger.error(
          `Đề ${form} v${formVersion} câu ${r.itemKey} hỏng: ${loi.join('; ') || 'dimension lạ'}`,
        );
        throw new ServiceUnavailableException(
          'Đề đang được chuẩn bị, thử lại sau',
        );
      }
      cau.push({
        id: r.id,
        itemKey: r.itemKey,
        kind: r.kind,
        prompt: r.prompt,
        answer: r.answer,
        dimension: r.dimension as Chieu,
        skill: r.skill,
        difficulty: r.difficulty,
      } as CauDaNap);
    }
    return cau;
  }

  private congKhai(c: CauDaNap): CauCongKhai {
    return {
      itemKey: c.itemKey,
      kind: c.kind,
      dimension: c.dimension,
      dimensionLabel: TEN_CHIEU[c.dimension],
      prompt: c.prompt,
    };
  }

  private bangChieu(cau: CauDaNap[]) {
    const co = new Set(cau.map((c) => c.dimension));
    return {
      measured: CHIEU.filter((k) => co.has(k)).map((k) => ({
        dimension: k,
        label: TEN_CHIEU[k],
        items: cau.filter((c) => c.dimension === k).length,
      })),
      notMeasured: CHIEU.filter((k) => !co.has(k)).map((k) => ({
        dimension: k,
        label: TEN_CHIEU[k],
        reason: LY_DO_CHUA_DO,
      })),
    };
  }

  async xemDe(userId: number, form: string) {
    this.chanKhiTat();
    await this.chiThanhVien(userId);
    await this.consent.doiDongY(userId, 'hoc_can_thiet');
    const de = await this.deDangMo(form);
    const cau = await this.napCau(de.form, de.version);
    const luot = await this.prisma.diagnosticAttempt.findUnique({
      where: {
        userId_form_formVersion: {
          userId,
          form: de.form,
          formVersion: de.version,
        },
      },
      select: { id: true, status: true, startedAt: true, deadlineAt: true },
    });
    return {
      form: de.form,
      version: de.version,
      title: de.title,
      minutes: de.minutes,
      itemCount: cau.length,
      ...this.bangChieu(cau),
      nature: 'tham_khao' as const,
      supervision: 'unsupervised' as const,
      attempt: luot,
    };
  }

  async moLuot(userId: number, form: string) {
    this.chanKhiTat();
    await this.chiThanhVien(userId);
    await this.consent.doiDongY(userId, 'hoc_can_thiet');
    const de = await this.deDangMo(form);
    const cau = await this.napCau(de.form, de.version);

    const now = new Date();
    await this.prisma.diagnosticAttempt.createMany({
      data: [
        {
          userId,
          form: de.form,
          formVersion: de.version,
          rubricVersion: de.rubricVersion,
          scoringVersion: PHIEN_BAN_CHAM,
          supervision: 'unsupervised',
          startedAt: now,
          deadlineAt: new Date(now.getTime() + de.minutes * 60_000),
        },
      ],
      skipDuplicates: true,
    });
    const luot = await this.prisma.diagnosticAttempt.findUnique({
      where: {
        userId_form_formVersion: {
          userId,
          form: de.form,
          formVersion: de.version,
        },
      },
      select: {
        id: true,
        status: true,
        startedAt: true,
        deadlineAt: true,
        supervision: true,
      },
    });
    if (!luot) {
      throw new ConflictException('Không mở được lượt làm bài, thử lại');
    }
    return {
      attempt: luot,
      form: de.form,
      version: de.version,
      minutes: de.minutes,
      nature: 'tham_khao' as const,
      items:
        luot.status === 'submitted' ? [] : cau.map((c) => this.congKhai(c)),
    };
  }

  async nop(
    userId: number,
    attemptId: number,
    answers: Record<string, unknown>,
  ) {
    this.chanKhiTat();
    await this.consent.doiDongY(userId, 'hoc_can_thiet');
    const luot = await this.prisma.diagnosticAttempt.findFirst({
      where: { id: attemptId, userId },
    });
    if (!luot) throw new NotFoundException('Không tìm thấy lượt làm bài');
    if (luot.status === 'submitted') return this.daNop(luot);

    const cau = await this.napCau(luot.form, luot.formVersion);
    const theoKhoa = new Map(cau.map((c) => [c.itemKey, c]));

    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
      throw new BadRequestException('Câu trả lời phải là object theo mã câu');
    }
    for (const k of Object.keys(answers)) {
      if (!theoKhoa.has(k)) {
        throw new BadRequestException(
          'Có câu trả lời cho một câu không thuộc đề này',
        );
      }
    }

    const diem = new Map<string, Diem>();
    for (const c of cau) {
      const given = answers[c.itemKey];
      const loi = kiemCauTraLoi(c, given);
      if (loi) throw new BadRequestException(`Câu ${c.itemKey}: ${loi}`);
      diem.set(c.itemKey, chamCau(c, given));
    }
    const ketQua = tongHop(cau, diem);

    const now = new Date();
    const late = now.getTime() > luot.deadlineAt.getTime() + AN_HAN_MS;

    const daChot = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.diagnosticAttempt.updateMany({
        where: { id: luot.id, userId, status: 'started' },
        data: {
          status: 'submitted',
          submittedAt: now,
          late,
          result: ketQua,
        },
      });
      if (claimed.count === 0) return false;
      await tx.diagnosticResponse.createMany({
        data: cau.map((c) => {
          const d = diem.get(c.itemKey)!;
          const given = answers[c.itemKey];
          return {
            attemptId: luot.id,
            userId,
            itemId: c.id,
            outcome: d.outcome,
            scoreNum: d.num,
            scoreDen: d.den,
            given:
              given === undefined || given === null ? Prisma.DbNull : given,
            rubricVersion: luot.rubricVersion,
            observedAt: now,
          };
        }),
      });
      return true;
    });

    if (!daChot) {
      const moi = await this.prisma.diagnosticAttempt.findFirst({
        where: { id: attemptId, userId },
      });
      if (moi?.status === 'submitted') return this.daNop(moi);
      throw new ConflictException('Lượt làm bài đã thay đổi, tải lại trang');
    }
    return {
      attemptId: luot.id,
      status: 'submitted' as const,
      late,
      supervision: luot.supervision,
      result: ketQua,
    };
  }

  private daNop(luot: {
    id: number;
    late: boolean;
    supervision: string;
    result: Prisma.JsonValue | null;
  }) {
    return {
      attemptId: luot.id,
      status: 'submitted' as const,
      late: luot.late,
      supervision: luot.supervision,
      result: luot.result as unknown as KetQuaLuot,
    };
  }

  async ketQua(userId: number, attemptId: number) {
    this.chanKhiTat();
    const luot = await this.prisma.diagnosticAttempt.findFirst({
      where: { id: attemptId, userId },
    });
    if (!luot) throw new NotFoundException('Không tìm thấy lượt làm bài');
    if (luot.status !== 'submitted') {
      throw new ConflictException('Lượt này chưa nộp');
    }
    return {
      ...this.daNop(luot),
      form: luot.form,
      version: luot.formVersion,
      rubricVersion: luot.rubricVersion,
      scoringVersion: luot.scoringVersion,
      startedAt: luot.startedAt,
      submittedAt: luot.submittedAt,
    };
  }
}
