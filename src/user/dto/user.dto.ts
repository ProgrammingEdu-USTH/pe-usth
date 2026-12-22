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

/**
 * Form hồ sơ luôn gửi cả 4 trường; ô để trống gửi chuỗi rỗng.
 *
 * KHÔNG có @Transform thì '' đi thẳng xuống service và ghi đè users.email —
 * cột NOT NULL + UNIQUE. Hậu quả: (1) người đó mất email, không đăng nhập bằng
 * email được nữa; (2) người thứ hai làm vậy đụng lỗi trùng khoá. Quy '' về
 * undefined để service bỏ qua trường không nhập, đúng ngữ nghĩa "chỉ cập nhật
 * trường có gửi".
 */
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

  // Nhận chuỗi 'YYYY-MM-DD' (cột DB là @db.Date), service tự parse sang Date.
  @IsOptional()
  @IsString({ message: 'Ngày sinh không hợp lệ' })
  birthday?: string;
}

export class ChangePasswordDto {
  // current: KHÔNG siết min — mật khẩu cũ (kể cả loại ngắn từ thời chưa có
  // policy) vẫn phải xác nhận được; chỉ chặn trần chống payload quá khổ.
  @IsString({ message: 'Vui lòng nhập mật khẩu hiện tại' })
  @MinLength(1, { message: 'Vui lòng nhập mật khẩu hiện tại' })
  @MaxLength(128, { message: 'Mật khẩu không được vượt quá 128 ký tự' })
  current!: string;

  // Cùng policy 8..128 với đăng ký (register.dto.ts) — đổi mật khẩu không được
  // là đường vòng để đặt mật khẩu yếu hơn.
  @IsString({ message: 'Vui lòng nhập mật khẩu mới' })
  @MinLength(8, { message: 'Mật khẩu mới phải có ít nhất 8 ký tự' })
  @MaxLength(128, { message: 'Mật khẩu mới không được vượt quá 128 ký tự' })
  new!: string;
}

/** Mảng học (#108). `nhieu-mang` kèm `areas` xếp theo thứ tự thích. */
// `mon-hoc` là mục tiêu, không phải mảng (bộ ghép lộ trình #136 chỉ biết ba mảng).
export const AREAS = ['du-lieu', 'ai', 'database'] as const;
export const CAREER_TARGETS = [...AREAS, 'mon-hoc', 'nhieu-mang'] as const;
export const INTERESTS = ['music', 'game', 'football', 'cafe'] as const;

// Lỗi chỉ nêu TÊN trường, không lặp lại giá trị người gửi.
const INVALID = (field: string) => ({
  message: `Câu trả lời cho "${field}" không hợp lệ`,
});
const INVALID_EACH = (field: string) => ({ ...INVALID(field), each: true });
// shortcut: skill_detail, time, year chỉ kiểm HÌNH DẠNG mã; đổi sang @IsIn khi
// Giao_Trinh_PE#14 chốt danh sách giá trị.
const CODE = /^[a-z0-9_-]{1,40}$/;

/** `areas` chỉ hỏi khi chọn "nhiều mảng" (#106 điểm 1). */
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

/** Khảo sát định hướng. `skipped: true` là bấm "Để sau". */
export class SurveyDto {
  @IsOptional()
  @IsBoolean(INVALID('skipped'))
  skipped?: boolean;

  // Bắt buộc trừ khi bấm "Để sau": body rỗng không được tính là đã khảo sát.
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
