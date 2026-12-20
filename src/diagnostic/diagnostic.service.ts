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
import { isGuestUser } from 'src/auth/auth.service';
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

/** Khoá biến môi trường bật module. Mặc định TẮT (env.validation.ts). */
export const KHOA_BAT = 'DIAGNOSTIC_ENABLED';

/**
 * Nộp trễ hơn hạn chừng này thì vẫn chấm nhưng gắn cờ `late`. Có ân hạn vì đồng hồ máy người học và độ trễ
 * mạng: người bấm "Nộp" ở giây cuối không nên bị gắn cờ. Không vứt bài nộp trễ: mất dữ liệu thì không sửa lại
 * được, còn cờ thì người đọc kết quả tự quyết có tính hay không (chính sách thuộc T-10).
 */
export const AN_HAN_MS = 2 * 60 * 1000;

/** Mã form hợp lệ trên URL. Khác mẫu này là 404, không đi xuống DB. */
const MAU_FORM = /^[A-Za-z0-9_-]{1,16}$/;

/** Câu đã gỡ đáp án, đúng thứ người học nhận. */
export type CauCongKhai = {
  itemKey: string;
  kind: LoaiCau;
  dimension: Chieu;
  dimensionLabel: string;
  prompt: unknown;
};

type CauDaNap = CauTrongDe & { id: number };

/**
 * BÀI CHẨN ĐOÁN (T-11). Bốn việc: xem đề đang mở, mở lượt làm, nộp, xem kết quả.
 *
 * Ranh giới tin cậy (card T-11, chỉ đạo pilot 6.3):
 *  · Đáp án KHÔNG BAO GIỜ rời máy chủ, kể cả SAU khi nộp: kết quả chỉ nói từng câu đúng/sai/bỏ qua. Kho đề là
 *    kho được bảo vệ, câu nào lộ đáp án là hết dùng được làm bằng chứng.
 *  · Chấm ở máy chủ theo câu đọc từ DB, không theo thứ client nói.
 *  · `userId` chỉ lấy từ JWT. Client không gửi được user, nhóm hay chế độ giám sát: chế độ giám sát do máy chủ
 *    ghi, và bản 1 chỉ ghi 'unsupervised' vì chưa có danh sách người trông thi đã duyệt.
 *  · Mở lượt và nộp bài chịu được bấm đúp và request song song: ràng buộc UNIQUE của DB làm việc đó, không phải
 *    một phép "đọc rồi ghi" ở đây.
 *  · Tài khoản khách bị từ chối: khách đổi máy là thành người khác, kết quả không gắn được với ai.
 */
@Injectable()
export class DiagnosticService {
  private readonly logger = new Logger(DiagnosticService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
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

  /**
   * Đọc câu của MỘT phiên bản đề, theo `position`. Câu nào hỏng hình dạng thì cả đề dừng (503): chấm sai cả
   * lớp tệ hơn không cho làm. Lý do cụ thể chỉ vào log máy chủ, không vào phản hồi.
   */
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

  /** Gỡ đáp án. Chỉ chép những trường liệt kê ở đây: thêm trường vào bảng không tự lọt ra ngoài. */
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

  /** `GET /diagnostic/forms/:form` — đề đang mở và lượt của chính người gọi (nếu có). */
  async xemDe(userId: number, form: string) {
    this.chanKhiTat();
    await this.chiThanhVien(userId);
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

  /**
   * `POST /diagnostic/forms/:form/start` — mở lượt, hoặc trả lại lượt đang có.
   *
   * IDEMPOTENT dưới request song song: `createMany({ skipDuplicates })` là `INSERT ... ON CONFLICT DO NOTHING`
   * trên UNIQUE (user_id, form, form_version), nên hai lần bấm cùng lúc chỉ để lại MỘT hàng và cả hai đọc ra
   * cùng hàng đó. Hạn nộp tính từ lần mở ĐẦU TIÊN: mở lại không gia hạn.
   */
  async moLuot(userId: number, form: string) {
    this.chanKhiTat();
    await this.chiThanhVien(userId);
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
      // Chỉ xảy ra nếu hàng bị xoá giữa hai câu lệnh (dọn tài khoản). Không giả vờ thành công.
      throw new ConflictException('Không mở được lượt làm bài, thử lại');
    }
    return {
      attempt: luot,
      form: de.form,
      version: de.version,
      minutes: de.minutes,
      nature: 'tham_khao' as const,
      // Đã nộp rồi thì không phát lại đề: người học xem kết quả.
      items:
        luot.status === 'submitted' ? [] : cau.map((c) => this.congKhai(c)),
    };
  }

  /**
   * `POST /diagnostic/attempts/:id/submit` — chấm và chốt.
   *
   * Lượt của người khác và lượt không tồn tại trả CÙNG một 404, để không dò được id của người khác.
   * Nộp lại một lượt đã chốt (bấm đúp, mạng chập chờn gửi lại) trả đúng kết quả đã lưu, không chấm lại câu
   * trả lời mới: lần nộp ĐẦU là lần được tính.
   */
  async nop(
    userId: number,
    attemptId: number,
    answers: Record<string, unknown>,
  ) {
    this.chanKhiTat();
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
        // Không lặp lại khoá người gửi: nó là chữ tuỳ ý từ client.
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
      // CHỐT bằng UPDATE có điều kiện: hai request song song cùng đọc ra 'started' ở trên, nhưng chỉ một
      // request đổi được hàng này. Request thua ghi 0 hàng và không ghi câu trả lời nào.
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

  /** `GET /diagnostic/attempts/:id/result` — chỉ chủ lượt, chỉ khi đã nộp. */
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
