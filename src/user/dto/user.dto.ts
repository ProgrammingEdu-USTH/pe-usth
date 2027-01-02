import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  Validate,
  ValidateIf,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from 'class-validator';
import {
  emptyToUndefined,
  PHONE_MESSAGE,
  PHONE_REGEX,
} from 'src/auth/dto/register.dto';

export class UpdateProfileDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: 'Họ tên không hợp lệ' })
  @MaxLength(100, { message: 'Họ tên tối đa 100 ký tự' })
  name?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Matches(PHONE_REGEX, { message: PHONE_MESSAGE })
  phone?: string;

  @IsOptional()
  @IsString({ message: 'Ngày sinh không hợp lệ' })
  birthday?: string;
}

export class ChangePasswordDto {
  @IsString({ message: 'Vui lòng nhập mật khẩu hiện tại' })
  @MinLength(1, { message: 'Vui lòng nhập mật khẩu hiện tại' })
  @MaxLength(128, { message: 'Mật khẩu không được vượt quá 128 ký tự' })
  current!: string;

  @IsString({ message: 'Vui lòng nhập mật khẩu mới' })
  @MinLength(8, { message: 'Mật khẩu mới phải có ít nhất 8 ký tự' })
  @MaxLength(128, { message: 'Mật khẩu mới không được vượt quá 128 ký tự' })
  new!: string;
}

export const AREAS = ['du-lieu', 'ai', 'database'] as const;
export const CAREER_TARGETS = [...AREAS, 'mon-hoc', 'nhieu-mang'] as const;
export const INTERESTS = ['music', 'game', 'football', 'cafe'] as const;

const INVALID = (field: string) => ({
  message: `Câu trả lời cho "${field}" không hợp lệ`,
});
const INVALID_EACH = (field: string) => ({ ...INVALID(field), each: true });
const CODE = /^[a-z0-9_-]{1,40}$/;

@ValidatorConstraint({ name: 'areasOnlyWithMulti' })
class AreasOnlyWithMulti implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments): boolean {
    const o = args.object as SurveyDto;
    return o.areas === undefined || o.career_target === 'nhieu-mang';
  }
  defaultMessage(): string {
    return 'Câu trả lời cho "areas" chỉ hợp lệ khi chọn nhiều mảng';
  }
}

export class SurveyDto {
  @IsOptional()
  @IsBoolean(INVALID('skipped'))
  skipped?: boolean;

  @ValidateIf(
    (o: SurveyDto) => o.skipped !== true || o.career_target !== undefined,
  )
  @IsIn(CAREER_TARGETS, INVALID('career_target'))
  career_target?: string;

  @IsOptional()
  @IsArray(INVALID('areas'))
  @ArrayUnique(INVALID('areas'))
  @Validate(AreasOnlyWithMulti)
  @IsIn(AREAS, INVALID_EACH('areas'))
  areas?: string[];

  @IsOptional()
  @IsArray(INVALID('skill_detail'))
  @ArrayMaxSize(30, INVALID('skill_detail'))
  @ArrayUnique(INVALID('skill_detail'))
  @Matches(CODE, INVALID_EACH('skill_detail'))
  skill_detail?: string[];

  @IsOptional()
  @IsString(INVALID('time'))
  @Matches(CODE, INVALID('time'))
  time?: string;

  @IsOptional()
  @IsIn(INTERESTS, INVALID('interest'))
  interest?: string;

  @IsOptional()
  @IsString(INVALID('year'))
  @Matches(CODE, INVALID('year'))
  year?: string;
}
