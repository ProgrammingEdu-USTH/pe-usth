import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CachedUserService } from 'src/auth/cached-user.service';
import { SurveyDto } from './dto/survey.dto';
import { daKhaoSat, laKhaoSatThat } from './survey';

/**
 * `POST /api/survey` và `GET /api/survey` (#108).
 *
 * Khác bản trước:
 *  · KHÔNG còn sinh lộ trình: bản trước luôn upsert một hàng `roadmaps` với `nodes_json: []`, tức một "lộ trình"
 *    rỗng mà màn nào đọc cũng thấy là có. Lộ trình nay do bộ luật ở frontend ghép từ câu trả lời (#114).
 *  · Bấm "Để sau" vẫn lưu một hàng (`skipped: true`): `roadmaps.generated_from_survey_id` là NOT NULL, nên lộ trình
 *    tự chỉnh về sau cần một hàng survey để trỏ vào.
 *  · Mỗi lần gửi là một hàng mới (lịch sử), đọc lại lấy hàng mới nhất.
 */
@Injectable()
export class SurveyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cachedUsers: CachedUserService,
  ) {}

  async submit(userId: number, dto: SurveyDto) {
    if (dto.areas?.length && dto.career_target !== 'nhieu-mang') {
      throw new BadRequestException({
        message: ['Chỉ chọn mảng quan tâm khi mục tiêu là "nhiều mảng"'],
        fields: {
          areas: 'Chỉ chọn mảng quan tâm khi mục tiêu là "nhiều mảng"',
        },
      });
    }
    // Chỉ lưu các khoá đã khai: DTO đã lọc qua whitelist, nhưng giữ data_json gọn để phân tích về sau.
    const data = Object.fromEntries(
      Object.entries({ ...dto, skipped: dto.skipped === true }).filter(
        ([, v]) => v !== undefined,
      ),
    );
    const daXong = !data.skipped;

    const survey = await this.prisma.$transaction(async (tx) => {
      const row = await tx.survey.create({
        data: { userId, dataJson: data },
      });
      // Cờ cũ vẫn bật khi khảo sát thật, để bản Django (dùng chung DB) không hỏi lại. Nó KHÔNG còn là nguồn của
      // "đã khảo sát" ở bản này (xem src/user/survey.ts), và "Để sau" không bật nó.
      if (daXong) {
        await tx.user.update({
          where: { id: userId },
          data: { questionnaireCompleted: true },
        });
      }
      return row;
    });
    if (daXong) this.cachedUsers.invalidate(userId);

    return {
      ok: true,
      survey: { id: survey.id, data, created_at: survey.createdAt },
      completed: daXong || (await daKhaoSat(this.prisma, userId)),
    };
  }

  /** Câu trả lời mới nhất của CHÍNH người gọi; chưa có thì `survey: null`, không lỗi. */
  async getMine(userId: number) {
    const rows = await this.prisma.survey.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { id: true, dataJson: true, createdAt: true },
    });
    const moi = rows[0];
    return {
      ok: true,
      survey: moi
        ? { id: moi.id, data: moi.dataJson, created_at: moi.createdAt }
        : null,
      completed: rows.some((r) => laKhaoSatThat(r.dataJson)),
    };
  }
}
