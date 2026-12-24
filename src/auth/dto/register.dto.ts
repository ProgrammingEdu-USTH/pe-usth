import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { RequireAtLeastOne } from './email-or-phone.validator';

export const PHONE_REGEX = /^(0\d{9}|\+\d{1,3}\d{9})$/;
export const PHONE_MESSAGE =
  'Số điện thoại phải có 10 số (VD: 0912345678) hoặc mã quốc gia + 9 số (VD: +84912345678)';

export const emptyToUndefined = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

export class RegisterDto {
  @IsString({ message: 'Tên không được để trống' })
  @MinLength(1, { message: 'Tên không được để trống' })
  @MaxLength(100, { message: 'Tên không được vượt quá 100 ký tự' })
  name!: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: PHONE_MESSAGE })
  @Matches(PHONE_REGEX, { message: PHONE_MESSAGE })
  phone?: string;

  @IsString({ message: 'Mật khẩu không được để trống' })
  @MinLength(8, { message: 'Mật khẩu phải có ít nhất 8 ký tự' })
  @MaxLength(128, { message: 'Mật khẩu không được vượt quá 128 ký tự' })
  @RequireAtLeastOne(['email', 'phone'])
  password!: string;
}
