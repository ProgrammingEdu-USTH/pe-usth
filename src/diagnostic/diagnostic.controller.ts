import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { IsObject } from 'class-validator';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { DiagnosticService } from './diagnostic.service';

export class SubmitDiagnosticDto {
  /** `{ [itemKey]: câu trả lời }`. Câu không có khoá = bỏ qua, không phải sai. */
  @IsObject({ message: 'Câu trả lời phải là object theo mã câu' })
  answers!: Record<string, unknown>;
}

/**
 * Bài chẩn đoán (T-11). Mọi route đòi JWT như phần còn lại của API; `userId` chỉ lấy từ token.
 * Cả module trả 404 khi `DIAGNOSTIC_ENABLED` chưa bật.
 */
@Controller('diagnostic')
export class DiagnosticController {
  constructor(private readonly diagnostic: DiagnosticService) {}

  @Get('forms/:form')
  xemDe(@CurrentUserId() userId: number, @Param('form') form: string) {
    return this.diagnostic.xemDe(userId, form);
  }

  @Post('forms/:form/start')
  @HttpCode(HttpStatus.OK)
  moLuot(@CurrentUserId() userId: number, @Param('form') form: string) {
    return this.diagnostic.moLuot(userId, form);
  }

  @Post('attempts/:id/submit')
  @HttpCode(HttpStatus.OK)
  nop(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SubmitDiagnosticDto,
  ) {
    return this.diagnostic.nop(userId, id, dto.answers);
  }

  @Get('attempts/:id/result')
  ketQua(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.diagnostic.ketQua(userId, id);
  }
}
