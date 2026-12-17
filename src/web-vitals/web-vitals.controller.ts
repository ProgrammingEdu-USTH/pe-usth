import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Throttle, seconds } from '@nestjs/throttler';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { parseVital } from './dto/create-web-vital.dto';
import { WebVitalsService } from './web-vitals.service';

/**
 * `@Controller('web-vitals')` — KHÔNG `api/v1/web-vitals`: cùng luật với
 * `LearningEventsController`, đường thật là `POST /api/web-vitals` qua
 * gateway. Xem src/api-gateway/README.md.
 */
@Controller('web-vitals')
export class WebVitalsController {
  constructor(private readonly vitals: WebVitalsService) {}

  /**
   * 204, không 202: khác `/api/events` (ghi-rồi-quên, luôn 2xx), route này chỉ
   * chạy SAU KHI người học đã đồng ý — một 403 ở đây là tín hiệu thật (xem
   * `WebVitalsService.record`), nên mã thành công phải phân biệt được với nó.
   *
   * RATE LIMIT theo TÀI KHOẢN (CustomThrottlerGuard đếm `user:${sub}` khi đã
   * có `req.user`, và route này không `@Public()`): 60 lượt/giờ mặc định —
   * rộng hơn ca thật nhiều lần (trình duyệt gửi tối đa 4 chỉ số MỘT LẦN mỗi
   * lượt xem trang: `visibilitychange`→hidden hoặc `pagehide`), nhưng vẫn chặn
   * được một client hỏng gửi liên tục. Đọc trước khi đổi: để trống biến thì
   * `?? 60` không áp (chuỗi rỗng không phải undefined), `Number('')` ra 0, mọi
   * lượt ghi bị 429 — biến vẫn phải khai ở env.validation.ts để app từ chối
   * khởi động khi nó sai, đúng luật đã áp cho `THROTTLE_EVENTS_LIMIT`.
   */
  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({
    ip_hour: {
      limit: Number(process.env.THROTTLE_WEB_VITALS_LIMIT ?? 60),
      ttl: seconds(Number(process.env.THROTTLE_WEB_VITALS_TTL_SECONDS ?? 60)),
    },
  })
  record(@CurrentUserId() userId: number, @Body() body: unknown) {
    // `parseVital` nhận `unknown` — KHÔNG một DTO `class-validator` — vì
    // `ValidationPipe` toàn cục áp TRƯỚC khi handler chạy, và nó sẽ CHUYỂN KIỂU
    // body theo DTO khai trong chữ ký tham số; khai `unknown` ở đây giữ cho
    // `forbidNonWhitelisted` không tự ý bỏ hay ép bất kỳ trường nào trước khi
    // `parseVital` (Joi, `.strict().unknown(false)`) tự kiểm toàn bộ.
    return this.vitals.record(userId, parseVital(body));
  }
}
