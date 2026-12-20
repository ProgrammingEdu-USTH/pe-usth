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
