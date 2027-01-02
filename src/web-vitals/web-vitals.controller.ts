import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle, seconds } from '@nestjs/throttler';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { parseVital } from './dto/create-web-vital.dto';
import { WebVitalsService } from './web-vitals.service';

@Controller('web-vitals')
export class WebVitalsController {
  constructor(private readonly vitals: WebVitalsService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({
    ip_hour: {
      limit: Number(process.env.THROTTLE_WEB_VITALS_LIMIT ?? 60),
      ttl: seconds(Number(process.env.THROTTLE_WEB_VITALS_TTL_SECONDS ?? 60)),
    },
  })
  record(@CurrentUserId() userId: number, @Body() body: unknown) {
    return this.vitals.record(userId, parseVital(body));
  }
}
