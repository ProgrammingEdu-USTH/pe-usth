import { BadRequestException } from '@nestjs/common';
import Joi from 'joi';

/**
 * Dùng Joi (không phải `class-validator` như các DTO khác của module này) vì
 * cần MỘT bước vừa validate vừa CHUẨN HOÁ (`route()` dưới đây) trước khi dữ
 * liệu tới service — `class-validator` làm tốt việc đầu nhưng việc thứ hai
 * phải tự viết tay dù dùng thư viện nào, nên gộp cả hai vào một hàm thuần,
 * dễ test độc lập (`create-web-vital.dto.spec.ts`), không cần dựng Nest.
 */
export interface CreateWebVitalDto {
  metric: string;
  value: number;
  pagePath: string;
  deviceType: string;
  networkType: string;
}

// Không trả chi tiết lỗi của thư viện ra ngoài: cả TÊN TRƯỜNG lạ trong một
// body cũng có thể mang dữ liệu riêng (ví dụ ai đó gửi nhầm `{"email":"..."}`
// — thông điệp mặc định của Joi lặp lại giá trị đó). `.strict()` tắt mọi ép
// kiểu ngầm (chuỗi "123" không tự thành số 123): `value` quyết định p75 hiển
// thị cho cả lớp, nên nó không được đi qua một phép đoán kiểu nào.
const schema = Joi.object<CreateWebVitalDto>({
  metric: Joi.string().valid('LCP', 'INP', 'CLS', 'TTFB').required(),
  value: Joi.number().min(0).required(),
  pagePath: Joi.string().max(2048).required(),
  deviceType: Joi.string().valid('mobile', 'desktop').required(),
  networkType: Joi.string()
    .valid('slow-2g', '2g', '3g', '4g', 'unknown')
    .required(),
})
  .unknown(false)
  .strict()
  .required();

/**
 * Danh sách trang CỐ ĐỊNH, PHẢI khớp CHECK `page_path` trong migration
 * `20261219000000_web_vitals`. Hai danh sách lệch nhau thì DB từ chối một giá
 * trị mà lớp này đã cho qua — `create-web-vital.dto.spec.ts` có một ca đọc
 * thẳng file migration để đối chiếu, tránh lệch âm thầm.
 *
 * Trang đứng rời (không tham số) lấy từ `frontend/src/app/**\/page.tsx` —
 * những route KHÔNG có đoạn động trong URL.
 */
export const DUONG_DAN_CO_DINH = [
  '/',
  '/ide',
  '/login',
  '/register',
  '/reset-password',
  '/goc-hoc',
  '/may-tinh',
  '/bookshelf',
  '/lo-trinh',
  '/lo-trinh/backend',
  '/dai-thien-van',
  '/interface',
  '/auth/callback',
] as const;

/**
 * Mẫu cho đoạn ĐỘNG trong URL, gộp mọi giá trị cụ thể về MỘT khoá — không gửi
 * nguyên đường dẫn thô vì nó có thể mang id một dự án/bài/thẻ cụ thể của MỘT
 * người học, tức nội dung gắn với một cá nhân mà issue #9 nói rõ không được
 * lưu ("KHÔNG... nội dung bài"). `[\w-]+` khớp chữ/số/gạch dưới/gạch ngang —
 * đủ cho slug và id dùng trong app, từ chối mọi ký tự khác (kể cả `/`, nên
 * không khớp qua nhiều tầng thư mục).
 */
const MAU_DONG: [RegExp, string][] = [
  [/^\/lesson\/[\w-]+$/, '/lesson/:courseId'],
  [/^\/bookshelf\/[\w-]+$/, '/bookshelf/:courseSlug'],
  [/^\/card\/[\w-]+$/, '/card/:cardId'],
  [/^\/du-an\/[\w-]+$/, '/du-an/:id'],
];

const CO_DINH = new Set<string>(DUONG_DAN_CO_DINH);

/**
 * Chuẩn hoá một `pathname` thô về một trong các khoá cố định ở trên, hoặc
 * `undefined` nếu không khớp trang nào (client cũ, trang đã xoá, hoặc dữ liệu
 * giả mạo) — gọi nơi nào nhận được `undefined` TỪ CHỐI cả request, không ghi
 * "trang lạ" vào DB (một cột không giới hạn giá trị sẽ dần thành nơi chứa bất
 * cứ chuỗi nào ai đó gửi lên).
 *
 * Bỏ query (`?...`) và fragment (`#...`) TRƯỚC khi so khớp — issue #9 nói rõ
 * "đường dẫn trang (không query)", và `#private` ở ví dụ test cũng không được
 * lọt qua bằng đường fragment.
 */
export function route(path: string): string | undefined {
  const clean = path.split(/[?#]/, 1)[0];
  if (CO_DINH.has(clean)) return clean;
  for (const [mau, khoa] of MAU_DONG) {
    if (mau.test(clean)) return khoa;
  }
  return undefined;
}

/**
 * Validate + chuẩn hoá body thô. Ném `BadRequestException` với một thông điệp
 * CỐ ĐỊNH, không lặp lại bất kỳ phần nào của body — kể cả khi lỗi là do một
 * trường thừa mang dữ liệu riêng (xem chú thích `.strict()` ở trên).
 */
export function parseVital(body: unknown): CreateWebVitalDto {
  const result = schema.validate(body);
  if (result.error) {
    throw new BadRequestException('Số đo hiệu năng không hợp lệ');
  }
  const value = result.value;
  const pagePath = route(value.pagePath);
  if (!pagePath) {
    throw new BadRequestException('Số đo hiệu năng không hợp lệ');
  }
  return { ...value, pagePath };
}
