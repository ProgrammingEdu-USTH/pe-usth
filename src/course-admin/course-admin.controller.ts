import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AdminGuard } from 'src/common/guards/admin/admin.guard';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { LessonImportService } from './lesson-import.service';
import {
  CreateCourseDto,
  CreateLessonDto,
  UpdateCourseDto,
  UpdateLessonDto,
} from './dto/course-admin.dto';
import { CourseAdminService } from './course-admin.service';

@Controller('admin')
@UseGuards(AdminGuard)
export class CourseAdminController {
  constructor(
    private readonly admin: CourseAdminService,
    private readonly importer: LessonImportService,
  ) {}

  @Post('lessons/import')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 8 * 1024 * 1024, files: 1 },
    }),
  )
  importLesson(
    @UploadedFile()
    file?: {
      originalname: string;
      buffer: Buffer;
      mimetype?: string;
    },
  ) {
    if (!file) throw new BadRequestException('Chưa chọn file để nhập');
    return this.importer.importFile(file);
  }

  @Get('courses')
  listCourses() {
    return this.admin.listCourses();
  }

  @Post('courses')
  @HttpCode(HttpStatus.OK)
  createCourse(@Body() dto: CreateCourseDto, @CurrentUserId() userId: number) {
    return this.admin.createCourse(dto, userId);
  }

  @Put('courses/:id')
  updateCourse(@Param('id') id: string, @Body() dto: UpdateCourseDto) {
    return this.admin.updateCourse(id, dto);
  }

  @Delete('courses/:id')
  @HttpCode(HttpStatus.OK)
  deleteCourse(@Param('id') id: string) {
    return this.admin.deleteCourse(id);
  }

  @Get('courses/:id/lessons')
  listLessons(@Param('id') id: string) {
    return this.admin.listLessonsByCourse(id);
  }

  @Post('lessons')
  @HttpCode(HttpStatus.OK)
  createLesson(@Body() dto: CreateLessonDto) {
    return this.admin.createLesson(dto);
  }

  @Put('lessons/:id')
  updateLesson(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLessonDto,
  ) {
    return this.admin.updateLesson(id, dto);
  }

  @Delete('lessons/:id')
  @HttpCode(HttpStatus.OK)
  deleteLesson(@Param('id', ParseIntPipe) id: number) {
    return this.admin.deleteLesson(id);
  }
}
