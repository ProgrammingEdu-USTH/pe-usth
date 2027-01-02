import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { IsArray, IsBoolean, IsISO8601, IsOptional } from 'class-validator';
import { Throttle, seconds } from '@nestjs/throttler';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';

import { LearningEventsService } from './learning-events.service';

export class RecordEventsDto {
  @IsArray({ message: 'Trường `events` phải là một mảng sự kiện.' })
  events!: unknown[];

  @IsOptional()
  @IsISO8601({}, { message: '`sentAt` phải là mốc thời gian ISO 8601.' })
  sentAt?: string;
}

export class SetConsentDto {
  @IsBoolean({ message: '`granted` phải là true hoặc false.' })
  granted!: boolean;

  @IsOptional()
  @IsBoolean({ message: '`webVitals` phải là true hoặc false.' })
  webVitals?: boolean;
}

@Controller('events')
export class LearningEventsController {
  constructor(private readonly events: LearningEventsService) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @Throttle({
    ip_hour: {
      limit: Number(process.env.THROTTLE_EVENTS_LIMIT ?? 600),
      ttl: seconds(Number(process.env.THROTTLE_EVENTS_TTL_SECONDS ?? 3600)),
    },
  })
  record(@CurrentUserId() userId: number, @Body() dto: RecordEventsDto) {
    return this.events.record(userId, dto.events, dto.sentAt);
  }

  @Get('consent')
  consent(@CurrentUserId() userId: number) {
    return this.events.trangThaiDongY(userId);
  }

  @Post('consent')
  @Throttle({
    ip_hour: {
      limit: Number(process.env.THROTTLE_CONSENT_LIMIT ?? 20),
      ttl: seconds(Number(process.env.THROTTLE_CONSENT_TTL_SECONDS ?? 3600)),
    },
  })
  setConsent(@CurrentUserId() userId: number, @Body() dto: SetConsentDto) {
    return this.events.ghiDongY(userId, dto.granted, dto.webVitals);
  }
}
