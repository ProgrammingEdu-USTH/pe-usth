import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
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

const toCommaString = ({ value }: { value: unknown }) => {
  if (Array.isArray(value)) {
    const joined = value
      .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
      .join(', ');
    return joined === '' ? undefined : joined;
  }
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
};

const INVALID = (field: string) => ({
  message: `Câu trả lời cho "${field}" không hợp lệ`,
});

export class SurveyDto {
  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('nghề nghiệp'))
  job?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('mục đích học'))
  purpose?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('kinh nghiệm'))
  experience?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('ngôn ngữ đã biết'))
  language?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('trình độ'))
  level?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('kỹ năng muốn học'))
  skill_detail?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('mục tiêu'))
  goal?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('lĩnh vực quan tâm'))
  domain?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('định hướng nghề nghiệp'))
  career_target?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('thời gian học mỗi tuần'))
  time?: string;

  @IsOptional()
  @Transform(toCommaString)
  @IsString(INVALID('thời hạn đạt mục tiêu'))
  timeline?: string;
}
