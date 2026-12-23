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

  // ---------- Task 131 ----------
  @Post('courses/:id/quiz/generate')
  @HttpCode(HttpStatus.OK)
  generate(@CurrentUserId() userId: number, @Param('id') courseId: string) {
    return this.quizzes.generateQuiz(userId, courseId);
  }

  // ---------- Task 141 ----------
  /** Bộ đếm "hôm nay đã học gì" — danh sách bài + số câu hỏi rút được. */
  @Get('quiz/today')
  todayLessons(@CurrentUserId() userId: number) {
    return this.quizzes.getTodayLessons(userId);
  }

  // ---------- Task 142 ----------
  /** Đề tổng hợp từ đúng những bài đã học hôm nay. Không giới hạn số lần. */
  @Post('quiz/generate-today')
  @HttpCode(HttpStatus.OK)
  generateToday(@CurrentUserId() userId: number) {
    return this.quizzes.generateTodayQuiz(userId);
  }

  // ---------- Task 138 ----------
  /**
   * Đề ôn HẰNG NGÀY — không gắn với khoá nào, trộn câu từ mọi khoá đã học.
   * Mỗi ngày học chỉ một đề; đã nộp hôm nay thì trả 400 kèm lời nhắc.
   */
  @Post('quiz/generate-review')
  @HttpCode(HttpStatus.OK)
  generateDailyReview(@CurrentUserId() userId: number) {
    return this.quizzes.generateDailyReviewQuiz(userId);
  }

  // ---------- Task 137 ----------
  /**
   * Đề ôn tập CÓ TRỌNG SỐ — ưu tiên bài học viên hay sai. Là route RIÊNG chứ
   * không phải cờ trên `generate`, để luồng random cũ giữ nguyên hợp đồng.
   * Request/response giống hệt `generate` nên FE dùng chung mã xử lý.
   */
  @Post('courses/:id/quiz/generate-review')
  @HttpCode(HttpStatus.OK)
  generateReview(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
  ) {
    return this.quizzes.generateReviewQuiz(userId, courseId);
  }

  // ---------- Bài hậu kiểm CÓ TRỄ ----------
  /**
   * Trạng thái cổng hậu kiểm. SERVER quyết định "đã đến lúc" — xem
   * `getPostTestStatus`. Không trả câu hỏi nào.
   */
  @Get('courses/:id/post-test')
  postTestStatus(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
  ) {
    return this.quizzes.getPostTestStatus(userId, courseId);
  }

  /**
   * Phát đề hậu kiểm — MỘT LẦN mỗi khoá, chỉ hỏi về bài đã học từ
   * `POSTTEST_DELAY_DAYS` ngày trước. Nộp bằng `POST quizzes/:id/submit` như
   * mọi đề khác: không có cơ chế chấm thứ hai.
   *
   * Route RIÊNG chứ không phải cờ trên `generate`, đúng lý do mà
   * `generate-review` là route riêng: luồng cũ giữ nguyên hợp đồng.
   */
  @Post('courses/:id/post-test/generate')
  @HttpCode(HttpStatus.OK)
  generatePostTest(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
  ) {
    return this.quizzes.generatePostTest(userId, courseId);
  }

  // ---------- Bài kiểm tra CUỐI PHẦN ----------
  /** Trạng thái "đã vững" của từng phần trong khoá. Không trả câu hỏi. */
  @Get('courses/:id/module-tests')
  moduleTests(@CurrentUserId() userId: number, @Param('id') courseId: string) {
    return this.quizzes.getModuleTests(userId, courseId);
  }

  /**
   * Phát đề kiểm tra cuối phần (không đòi đã học). Nộp bằng `POST quizzes/:id/submit`. Route RIÊNG, đúng lý do của
   * `generate-review` và `post-test/generate`: luồng cũ giữ nguyên hợp đồng.
   */
  @Post('courses/:id/module-tests/:unit/generate')
  @HttpCode(HttpStatus.OK)
  generateModuleTest(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
    @Param('unit') unit: string,
  ) {
    return this.quizzes.generateModuleTest(userId, courseId, unit);
  }

  /**
   * Phát đề lần 2 để cúp của một phần lên vàng (luật ở `cup.ts`). Trạng thái cúp nằm trong `GET module-tests`, trường `cup`.
   */
  @Post('courses/:id/cups/:unit/generate')
  @HttpCode(HttpStatus.OK)
  generateCupCheck(
    @CurrentUserId() userId: number,
    @Param('id') courseId: string,
    @Param('unit') unit: string,
  ) {
    return this.quizzes.generateCupCheck(userId, courseId, unit);
  }

  // ---------- Task 132 ----------
  @Post('quizzes/:id/submit')
  @HttpCode(HttpStatus.OK)
  submit(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) quizId: number,
    @Body() dto: SubmitQuizDto,
  ) {
    return this.quizzes.submitQuiz(userId, quizId, dto.answers);
  }

  // ---------- Task 133 ----------
  @Get('quizzes/:id')
  get(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) quizId: number,
  ) {
    return this.quizzes.getQuiz(userId, quizId);
  }

  /**
   * "Mở được đề ôn chưa" cho MỘT khoá — hỏi TRƯỚC khi hiện nút.
   * Không trả câu hỏi nào, chỉ trả số. Xem `getCourseQuizStatus`.
   */
  @Get('courses/:id/quiz/status')
  quizStatus(@CurrentUserId() userId: number, @Param('id') courseId: string) {
    return this.quizzes.getCourseQuizStatus(userId, courseId);
  }

  // ---------- Task 134 ----------
  @Get('courses/:id/quiz/history')
  history(@CurrentUserId() userId: number, @Param('id') courseId: string) {
    return this.quizzes.getQuizHistory(userId, courseId);
  }
}
