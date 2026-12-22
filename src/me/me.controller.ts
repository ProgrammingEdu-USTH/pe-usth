import { Controller, Get } from '@nestjs/common';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { MeService } from './me.service';

// Path tương đối; prefix '/api' do gateway áp tập trung. Route đầy đủ: GET /api/me/overview.
@Controller('me')
export class MeController {
  constructor(private readonly me: MeService) {}

  /** Số của Góc học cho chính người gọi, thay cho năm lượt gọi (#112). */
  @Get('overview')
  overview(@CurrentUserId() userId: number) {
    return this.me.getOverview(userId);
  }
}
