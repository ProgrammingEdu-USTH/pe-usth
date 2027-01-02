import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from 'src/prisma/prisma.service';
import {
  docLuaChon,
  duocPhep,
  hangMoiNhat,
  MUC_BAT_BUOC,
  MUC_DICH,
  MUC_TUOI,
  MucDich,
  trangThai,
} from './consent';

export const KHOA_PHIEN_BAN = 'CONSENT_TEXT_VERSION';

const MOI_TRUOC = [{ createdAt: 'desc' }, { id: 'desc' }] as const;

@Injectable()
export class ConsentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private phienBan(): string {
    return this.config.get<string>(KHOA_PHIEN_BAN) ?? '';
  }

  private phienBanDangMo(): string {
    const phienBan = this.phienBan();
    if (!phienBan) {
      throw new ForbiddenException({
        code: 'CONSENT_DISABLED',
        message: 'Phần đồng ý dữ liệu chưa mở',
      });
    }
    return phienBan;
  }

  private async moiNhatCua(userId: number) {
    const rows = await this.prisma.purposeConsent.findMany({
      where: { userId },
      orderBy: [...MOI_TRUOC],
    });
    return hangMoiNhat(rows);
  }

  private async ghi(
    userId: number,
    version: string,
    hang: { purpose: string; granted: boolean }[],
  ): Promise<void> {
    if (hang.length === 0) return;
    await this.prisma.purposeConsent.createMany({
      data: hang.map(({ purpose, granted }) => ({
        userId,
        purpose,
        granted,
        version,
      })),
    });
  }

  async xem(userId: number) {
    const phienBan = this.phienBanDangMo();
    return trangThai(await this.moiNhatCua(userId), phienBan);
  }

  async quyetDinh(
    userId: number,
    version: string,
    adult: boolean,
    purposes: Record<string, unknown>,
  ) {
    const phienBan = this.phienBanDangMo();
    const chon = docLuaChon(purposes);
    if (!chon) {
      throw new BadRequestException(
        `Trường \`purposes\` phải có đúng các khoá ${MUC_DICH.join(', ')}, mỗi khoá là true hoặc false`,
      );
    }
    if (!adult) {
      await this.rutHet(userId, phienBan);
      throw new ForbiddenException({
        code: 'UNDER_18',
        message: 'Đợt thử này chỉ dành cho người từ đủ 18 tuổi',
      });
    }
    if (version !== phienBan) {
      throw new ConflictException({
        code: 'CONSENT_VERSION_MISMATCH',
        message: 'Văn bản đồng ý đã thay đổi, tải lại trang rồi chọn lại',
      });
    }
    await this.ghi(userId, phienBan, [
      { purpose: MUC_TUOI, granted: true },
      ...MUC_DICH.map((purpose) => ({ purpose, granted: chon[purpose] })),
    ]);
    return this.xem(userId);
  }

  private async rutHet(userId: number, phienBan: string): Promise<void> {
    const moiNhat = await this.moiNhatCua(userId);
    await this.ghi(
      userId,
      phienBan,
      [...moiNhat.values()]
        .filter((h) => h.granted)
        .map((h) => ({ purpose: h.purpose, granted: false })),
    );
  }

  async rut(userId: number, purpose: MucDich) {
    const phienBan = this.phienBan();
    const dangCo = (await this.moiNhatCua(userId)).get(purpose);
    if (dangCo?.granted) {
      await this.ghi(userId, phienBan || dangCo.version, [
        { purpose, granted: false },
      ]);
    }
    return trangThai(await this.moiNhatCua(userId), phienBan);
  }

  async doiDongY(userId: number, purpose: MucDich): Promise<void> {
    const phienBan = this.phienBan();
    if (
      !phienBan ||
      !duocPhep(await this.moiNhatCua(userId), purpose, phienBan)
    ) {
      throw new ForbiddenException({
        code: 'CONSENT_REQUIRED',
        message: 'Bạn cần đồng ý sử dụng dữ liệu trước khi dùng phần này',
      });
    }
  }

  async nguoiDongY(purpose: MucDich): Promise<number[]> {
    const phienBan = this.phienBan();
    if (!phienBan) return [];
    const rows = await this.prisma.purposeConsent.findMany({
      where: { purpose: { in: [MUC_TUOI, ...MUC_BAT_BUOC, purpose] } },
      orderBy: [...MOI_TRUOC],
    });
    const theoNguoi = new Map<number, typeof rows>();
    for (const r of rows) {
      const cua = theoNguoi.get(r.userId);
      if (cua) cua.push(r);
      else theoNguoi.set(r.userId, [r]);
    }
    return [...theoNguoi]
      .filter(([, cua]) => duocPhep(hangMoiNhat(cua), purpose, phienBan))
      .map(([userId]) => userId)
      .sort((a, b) => a - b);
  }
}
