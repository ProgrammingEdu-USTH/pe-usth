import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { Throttle, days, seconds } from '@nestjs/throttler';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { IdeRunService } from './ide-run.service';

export class IdeRunDto {
  @IsString({ message: 'Mã nguồn phải là văn bản' })
  @MinLength(1, { message: 'Mã nguồn không được để trống' })
  @MaxLength(100_000, { message: 'Mã nguồn tối đa 100000 ký tự' })
  // eslint-disable-next-line no-control-regex -- cố ý cấm ký tự NUL
  @Matches(/^[^\u0000]*$/, { message: 'Mã nguồn chứa ký tự không hợp lệ' })
  code!: string;

  @IsOptional()
  @IsString({ message: 'Dữ liệu vào phải là văn bản' })
  @MaxLength(64 * 1024, { message: 'Dữ liệu vào tối đa 65536 ký tự' })
  stdin?: string;
}

/**
 * Bàn thí nghiệm chạy trên máy chấm — xem ide-run.service.ts. Route: GET /api/python/status,
 * POST /api/python/run. Không @Public(): JwtAuthGuard toàn cục đòi đăng nhập; khách bị service chặn.
 */
@Controller('python')
export class IdeRunController {
  constructor(private readonly ide: IdeRunService) {}

  @Get('status')
  status() {
    return this.ide.status();
  }

  @Post('run')
  @HttpCode(HttpStatus.OK)
  // Bấm Chạy liên tục khi đang sửa mã là bình thường; 30 lượt/phút vẫn chặn được vòng lặp tự động.
  @Throttle({
    ip_hour: { limit: 30, ttl: seconds(60) },
    ip_day: { limit: 2000, ttl: days(1) },
  })
  run(@CurrentUserId() userId: number, @Body() dto: IdeRunDto) {
    return this.ide.run(userId, dto.code, dto.stdin ?? '');
  }
}
