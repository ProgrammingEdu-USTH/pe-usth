import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class ForgotPasswordDto {
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email!: string;
}

export class ResetPasswordDto {
  @IsString({ message: 'Liên kết không hợp lệ' })
  @MaxLength(300, { message: 'Liên kết không hợp lệ' })
  token!: string;

  // Cùng luật với đăng ký (Django validate_password_field: 8..128).
  @IsString({ message: 'Mật khẩu không được để trống' })
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự' })
  @MaxLength(128, { message: 'Mật khẩu không được vượt quá 128 ký tự' })
  password!: string;
}
