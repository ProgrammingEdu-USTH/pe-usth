import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { SkipThrottle, Throttle, seconds } from '@nestjs/throttler';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import { UpdateSettingsDto } from './dto/notifications.dto';

@Controller()
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('notifications')
  getSettings(@CurrentUserId() userId: number) {
    return this.notifications.getSettings(userId);
  }

  @Put('notifications')
  updateSettings(
    @CurrentUserId() userId: number,
    @Body() dto: UpdateSettingsDto,
  ) {
    return this.notifications.updateSettings(userId, dto);
  }

  @Get('notifications/feed')
  feed(@CurrentUserId() userId: number) {
    return this.notifications.getFeed(userId);
  }

  @Get('notifications/badge')
  @SkipThrottle({ ip_day: true })
  @Throttle({
    ip_hour: {
      limit: Number(process.env.THROTTLE_BADGE_LIMIT ?? 240),
      ttl: seconds(3600),
    },
  })
  badge(@CurrentUserId() userId: number) {
    return this.notifications.getBadge(userId);
  }

  @Post('notifications/feed/:id/read')
  @HttpCode(HttpStatus.OK)
  markRead(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.notifications.markRead(userId, id);
  }

  @Post('notifications/feed/read-all')
  @HttpCode(HttpStatus.OK)
  markAllRead(@CurrentUserId() userId: number) {
    return this.notifications.markAllRead(userId);
  }
}
