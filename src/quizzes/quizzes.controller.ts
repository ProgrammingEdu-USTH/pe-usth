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
import { IsArray } from 'class-validator';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { QuizzesService } from './quizzes.service';

export class SubmitQuizDto {
  @IsArray({ message: 'Danh sách câu trả lời không hợp lệ' })
  answers!: unknown[];
}

@Controller()
export class QuizzesController {
  constructor(private readonly quizzes: QuizzesService) {}

  @Post('courses/:id/quiz/generate')
  @HttpCode(HttpStatus.OK)
  generate(@CurrentUserId() userId: number, @Param('id') courseId: string) {
    return this.quizzes.generateQuiz(userId, courseId);
  }

  @Get('quiz/today')
  todayLessons(@CurrentUserId() userId: number) {
    return this.quizzes.getTodayLessons(userId);
  }

  @Post('quiz/generate-today')
  @HttpCode(HttpStatus.OK)
  generateToday(@CurrentUserId() userId: number) {
    return this.quizzes.generateTodayQuiz(userId);
  }

  @Post('quiz/generate-review')
  @HttpCode(HttpStatus.OK)
  generateDailyReview(@CurrentUserId() userId: number) {
    return this.quizzes.generateDailyReviewQuiz(userId);
  }

  @Post('courses/:id/quiz/generate-review')
  @HttpCode(HttpStatus.OK)
  generateReview(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
  ) {
    return this.quizzes.generateReviewQuiz(userId, courseId);
  }

  @Get('courses/:id/post-test')
  postTestStatus(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
  ) {
    return this.quizzes.getPostTestStatus(userId, courseId);
  }

  @Post('courses/:id/post-test/generate')
  @HttpCode(HttpStatus.OK)
  generatePostTest(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
  ) {
    return this.quizzes.generatePostTest(userId, courseId);
  }

  @Get('courses/:id/module-tests')
  moduleTests(@CurrentUserId() userId: number, @Param('id') courseId: string) {
    return this.quizzes.getModuleTests(userId, courseId);
  }

  @Post('courses/:id/module-tests/:unit/generate')
  @HttpCode(HttpStatus.OK)
  generateModuleTest(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
    @Param('unit') unit: string,
  ) {
    return this.quizzes.generateModuleTest(userId, courseId, unit);
  }

  @Post('courses/:id/cups/:unit/generate')
  @HttpCode(HttpStatus.OK)
  generateCupCheck(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
    @Param('unit') unit: string,
  ) {
    return this.quizzes.generateCupCheck(userId, courseId, unit);
  }

  @Post('quizzes/:id/submit')
  @HttpCode(HttpStatus.OK)
  submit(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) quizId: number,
    @Body() dto: SubmitQuizDto,
  ) {
    return this.quizzes.submitQuiz(userId, quizId, dto.answers);
  }

  @Get('quizzes/:id')
  get(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) quizId: number,
  ) {
    return this.quizzes.getQuiz(userId, quizId);
  }

  @Get('courses/:id/quiz/status')
  quizStatus(@CurrentUserId() userId: number, @Param('id') courseId: string) {
    return this.quizzes.getCourseQuizStatus(userId, courseId);
  }

  @Get('courses/:id/quiz/history')
  history(@CurrentUserId() userId: number, @Param('id') courseId: string) {
    return this.quizzes.getQuizHistory(userId, courseId);
  }
}
