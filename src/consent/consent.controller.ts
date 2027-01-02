import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { Throttle, seconds } from '@nestjs/throttler';
import { IsBoolean, IsIn, IsObject, IsString } from 'class-validator';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { MUC_DICH, type MucDich } from './consent';
import { ConsentService } from './consent.service';

export class DecideConsentDto {
  @IsString({ message: '`version` phải là chuỗi' })
  version!: string;

  @IsBoolean({ message: '`adult` phải là true hoặc false' })
  adult!: boolean;

  @IsObject({ message: '`purposes` phải là object theo mục đích' })
  purposes!: Record<string, unknown>;
}

export class WithdrawConsentDto {
  @IsIn(MUC_DICH, {
    message: `\`purpose\` phải là một trong ${MUC_DICH.join(', ')}`,
  })
  purpose!: MucDich;
}

const HAN_MUC_DONG_Y = {
  ip_hour: {
    limit: Number(process.env.THROTTLE_CONSENT_LIMIT ?? 20),
    ttl: seconds(Number(process.env.THROTTLE_CONSENT_TTL_SECONDS ?? 3600)),
  },
};

@Controller('consents')
export class ConsentController {
  constructor(private readonly consent: ConsentService) {}

  @Get()
  xem(@CurrentUserId() userId: number) {
    return this.consent.xem(userId);
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle(HAN_MUC_DONG_Y)
  quyetDinh(@CurrentUserId() userId: number, @Body() dto: DecideConsentDto) {
    return this.consent.quyetDinh(userId, dto.version, dto.adult, dto.purposes);
  }

  @Post('withdraw')
  @HttpCode(HttpStatus.OK)
  @Throttle(HAN_MUC_DONG_Y)
  rut(@CurrentUserId() userId: number, @Body() dto: WithdrawConsentDto) {
    return this.consent.rut(userId, dto.purpose);
  }
}
