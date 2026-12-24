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
import { IsInt, IsOptional, IsString } from 'class-validator';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { LessonsService } from './lessons.service';

export class CompleteLessonDto {
  @IsOptional() @IsString() courseId?: string;
  @IsOptional() @IsString() course_id?: string;

  @IsOptional() @IsString() lessonTitle?: string;
  @IsOptional() @IsString() title?: string;

  @IsOptional() @IsInt() xpEarned?: number;
  @IsOptional() @IsInt() xp?: number;

  @IsOptional() @IsInt() quizScore?: number;
  @IsOptional() @IsInt() quiz_score?: number;
}

@Controller()
export class LessonsController {
  constructor(private readonly lessons: LessonsService) {}

  @Get('courses/:courseId/lessons/:lessonNo/content')
  content(
    @CurrentUserId() userId: number,
    @Param('courseId') courseId: string,
    @Param('lessonNo', ParseIntPipe) lessonNo: number,
  ) {
    return this.lessons.getLessonContent(userId, courseId, lessonNo);
  }

  @Post('lessons/:lessonNo/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @CurrentUserId() userId: number,
    @Param('lessonNo', ParseIntPipe) lessonNo: number,
    @Body() dto: CompleteLessonDto,
  ) {
    return this.lessons.completeLesson(userId, lessonNo, dto);
  }
}
