import { IsOptional, IsString, MinLength } from 'class-validator';

export class RefreshDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  refresh?: string;
}

export class LogoutDto {
  @IsOptional()
  @IsString()
  refresh?: string;
}
