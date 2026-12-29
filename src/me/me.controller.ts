import { Controller, Get } from '@nestjs/common';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { MeService } from './me.service';

@Controller('me')
export class MeController {
  constructor(private readonly me: MeService) {}

  @Get('overview')
  overview(@CurrentUserId() userId: number) {
    return this.me.getOverview(userId);
  }
}
