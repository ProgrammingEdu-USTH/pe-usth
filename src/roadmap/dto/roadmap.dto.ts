import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class SaveRoadmapDto {
  @IsOptional() @IsString() title?: string;
  @IsOptional() nodes?: unknown;
  @IsOptional() edges?: unknown;
  @IsOptional() @IsString() mermaid_def?: string;
  @IsOptional() @IsString() mermaid?: string;
}

export class UpdateRoadmapItemDto {
  @IsString({ message: 'Thiếu roadmap_id' })
  roadmap_id!: string;

  @IsOptional() @IsBoolean() done?: boolean;
}
