import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  ValidateIf,
} from 'class-validator';
import {
  MANG,
  MUC_TIEU,
  NAM_HOC,
  SO_THICH,
  THOI_GIAN,
  VIEC_DA_LAM,
} from '../survey';

/**
 * Khảo sát đầu vào, sáu câu (#108; nội dung câu hỏi ở Giao_Trinh_PE#14).
 *
 * Mọi trường CHỈ nhận giá trị trong danh sách ở `src/user/survey.ts`: bản trước nhận chuỗi bất kỳ, không giới hạn
 * độ dài, và cột `data_json` lưu nguyên văn. Lời báo lỗi nói TÊN trường sai, không lặp lại giá trị người gửi
 * (message tự viết ở đây, vì message mặc định của `each: true` là tiếng Anh và không bắt đầu bằng tên trường nên
 * `validationExceptionFactory` không dịch được).
 *
 * Luật liên trường (`areas` chỉ đi với `nhieu-mang`) nằm ở `SurveyService`: nó cần cả hai trường đã hợp lệ.
 */
const SAI = (truong: string) => ({
  message: `Câu trả lời cho "${truong}" không nằm trong các lựa chọn`,
});
const SAI_DS = (truong: string) => ({
  message: `Câu trả lời cho "${truong}" phải là danh sách các lựa chọn, không trùng nhau`,
  each: false,
});

export class SurveyDto {
  /** Bấm "Để sau": vẫn lưu một hàng (roadmaps.generated_from_survey_id cần nó), nhưng không tính là đã khảo sát. */
  @IsOptional()
  @IsBoolean({ message: 'Trường "skipped" phải là true hoặc false' })
  skipped?: boolean;

  /** Bắt buộc, trừ khi bấm "Để sau". */
  @ValidateIf(
    (o: SurveyDto) => o.skipped !== true || o.career_target !== undefined,
  )
  @IsIn(MUC_TIEU, SAI('career_target'))
  career_target?: (typeof MUC_TIEU)[number];

  @IsOptional()
  @IsArray(SAI_DS('areas'))
  @ArrayUnique(SAI_DS('areas'))
  @ArrayMaxSize(MANG.length, SAI_DS('areas'))
  @IsIn(MANG, { ...SAI('areas'), each: true })
  areas?: Array<(typeof MANG)[number]>;

  @IsOptional()
  @IsArray(SAI_DS('skill_detail'))
  @ArrayUnique(SAI_DS('skill_detail'))
  @ArrayMaxSize(VIEC_DA_LAM.length, SAI_DS('skill_detail'))
  @IsIn(VIEC_DA_LAM, { ...SAI('skill_detail'), each: true })
  skill_detail?: Array<(typeof VIEC_DA_LAM)[number]>;

  @IsOptional()
  @IsIn(THOI_GIAN, SAI('time'))
  time?: (typeof THOI_GIAN)[number];

  @IsOptional()
  @IsIn(SO_THICH, SAI('interest'))
  interest?: (typeof SO_THICH)[number];

  /** Form gửi số 2 hay chuỗi "2" đều được; quy về chuỗi như Quán Mây lưu. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'number' ? String(value) : value,
  )
  @IsIn(NAM_HOC, SAI('year'))
  year?: (typeof NAM_HOC)[number];
}
