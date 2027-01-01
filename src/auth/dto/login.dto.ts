import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';
import { emptyToUndefined } from './register.dto';
import { RequireAtLeastOne } from './email-or-phone.validator';

export class LoginDto {
  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: 'Email không hợp lệ' })
  email?: string;

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsString({ message: 'Số điện thoại không hợp lệ' })
  phone?: string;

  @IsString({ message: 'Mật khẩu không được để trống' })
  @MinLength(1, { message: 'Mật khẩu không được để trống' })
  @RequireAtLeastOne(['email', 'phone'])
  password!: string;

  @IsOptional()
  @IsBoolean({ message: 'remember phải là true hoặc false' })
  remember?: boolean;
}
