import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
} from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { StatsService } from './stats.service';

export class CompleteMissionDto {
  @IsOptional()
  @IsString({ message: 'Thiếu mã nhiệm vụ' })
  mission_id?: string;

  @IsOptional()
  @IsString({ message: 'Thiếu mã khoá học' })
  course_id?: string;

  @IsOptional()
  @IsString()
  condition?: string;

  @IsOptional()
  @IsString()
  action?: string;
}

@Controller()
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('stats')
  getStats(@CurrentUserId() userId: number) {
    return this.stats.getStats(userId);
  }

  @Get('stats/xp-by-course')
  xpByCourse(@CurrentUserId() userId: number) {
    return this.stats.getXpByCourse(userId);
  }

  @Post('mission/complete')
  @HttpCode(HttpStatus.OK)
  completeMission(
    @CurrentUserId() userId: number,
    @Body() dto: CompleteMissionDto,
  ) {
    const courseId = dto.course_id ?? dto.mission_id;
    if (!courseId) {
      throw new BadRequestException('Thiếu mã nhiệm vụ');
    }
    return this.stats.completeMission(userId, { ...dto, course_id: courseId });
  }

  @Get('streak/review-quiz-status')
  reviewQuizStatus(@CurrentUserId() userId: number) {
    return this.stats.getReviewQuizStatus(userId);
  }
}
