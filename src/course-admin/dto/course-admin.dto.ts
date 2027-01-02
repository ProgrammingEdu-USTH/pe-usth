import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { emptyToUndefined } from 'src/auth/dto/register.dto';
export { ARCHIVED_SORT_ORDER } from '../course-lesson-count';

export const COURSE_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;

const LEVEL_MESSAGE = 'Cấp độ phải là beginner, intermediate hoặc advanced';

export const COURSE_META_FIELDS = [
  'subtitle',
  'description',
  'duration',
  'tag',
  'image',
  'color',
] as const;

export class CreateCourseDto {
  @IsString({ message: 'Thiếu mã khoá học' }) id!: string;
  @IsOptional() @IsString() title?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsIn(COURSE_LEVELS, { message: LEVEL_MESSAGE })
  level?: string;

  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() accent_color?: string;
  @IsOptional() @IsString() accentColor?: string;
  @IsOptional() @IsInt() xp_reward?: number;
  @IsOptional() @IsInt() instructorId?: number;

  @IsOptional() @IsString() subtitle?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() duration?: string;
  @IsOptional() @IsString() tag?: string;
  @IsOptional() @IsString() image?: string;
  @IsOptional() @IsString() color?: string;
}

export class UpdateCourseDto {
  @IsOptional() @IsString() id?: string;

  @IsOptional() @IsString() title?: string;

  @Transform(emptyToUndefined)
  @IsOptional()
  @IsIn(COURSE_LEVELS, { message: LEVEL_MESSAGE })
  level?: string;

  @IsOptional() @IsString() language?: string;
  @IsOptional() @IsString() accent_color?: string;
  @IsOptional() @IsString() accentColor?: string;
  @IsOptional() @IsInt() xp_reward?: number;

  @IsOptional() @IsString() subtitle?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() duration?: string;
  @IsOptional() @IsString() tag?: string;
  @IsOptional() @IsString() image?: string;
  @IsOptional() @IsString() color?: string;
}

export class CreateLessonDto {
  @IsString({ message: 'Thiếu mã khoá học' }) course_id!: string;
  @IsInt({ message: 'Thiếu thứ tự bài học' }) sort_order!: number;
  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() module?: string;
  @IsOptional() @IsString() content?: string;
  @IsOptional() @IsString() lesson_code?: string;
  @IsOptional() @IsInt() xp_reward?: number;
}

export class UpdateLessonDto {
  @IsOptional() @IsString() course_id?: string;

  @IsOptional() @IsString() title?: string;
  @IsOptional() @IsString() module?: string;
  @IsOptional() @IsString() content?: string;
  @IsOptional() @IsString() lesson_code?: string;
  @IsOptional()
  @IsInt({ message: 'Thứ tự bài học phải là số' })
  sort_order?: number;
  @IsOptional() @IsInt() xp_reward?: number;
}
