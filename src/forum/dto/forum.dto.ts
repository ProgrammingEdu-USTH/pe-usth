import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

const MAX_CONTENT = 10_000;

const MAX_TITLE = 300;

const MAX_CATEGORY = 50;

export class CreatePostDto {
  @IsString({ message: 'Nội dung bài viết không được để trống' })
  @MaxLength(MAX_CONTENT, {
    message: `Nội dung không được vượt quá ${MAX_CONTENT} ký tự`,
  })
  content!: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_TITLE, {
    message: `Tiêu đề không được vượt quá ${MAX_TITLE} ký tự`,
  })
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_CATEGORY, {
    message: `Danh mục không được vượt quá ${MAX_CATEGORY} ký tự`,
  })
  category?: string;
}

export class UpdatePostDto {
  @IsOptional()
  @IsString()
  @MaxLength(MAX_CONTENT, {
    message: `Nội dung không được vượt quá ${MAX_CONTENT} ký tự`,
  })
  content?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_TITLE, {
    message: `Tiêu đề không được vượt quá ${MAX_TITLE} ký tự`,
  })
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(MAX_CATEGORY, {
    message: `Danh mục không được vượt quá ${MAX_CATEGORY} ký tự`,
  })
  category?: string;
}

export class ReactDto {
  @IsOptional()
  @IsString({ message: 'Loại cảm xúc không hợp lệ' })
  reaction?: string;

  @IsOptional()
  @IsString({ message: 'Loại cảm xúc không hợp lệ' })
  type?: string;
}

export class CreateCommentDto {
  @IsString({ message: 'Nội dung bình luận không được để trống' })
  @MaxLength(MAX_CONTENT, {
    message: `Bình luận không được vượt quá ${MAX_CONTENT} ký tự`,
  })
  content!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  parent_comment_id?: number;
}

export class UpdateCommentDto {
  @IsString({ message: 'Nội dung bình luận không được để trống' })
  @MaxLength(MAX_CONTENT, {
    message: `Bình luận không được vượt quá ${MAX_CONTENT} ký tự`,
  })
  content!: string;
}
