import { BadRequestException } from '@nestjs/common';
import Joi from 'joi';

export interface CreateWebVitalDto {
  metric: string;
  value: number;
  pagePath: string;
  deviceType: string;
  networkType: string;
}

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
  '/thu-90-giay',
  '/khao-sat',
  '/cup',
  '/bat-loi-ai',
  '/bat-loi-ai/tong-hop',
  '/dai-thien-van/vu-tru',
] as const;

const MAU_DONG: [RegExp, string][] = [
  [/^\/lesson\/[\w-]+$/, '/lesson/:courseId'],
  [/^\/bookshelf\/[\w-]+$/, '/bookshelf/:courseSlug'],
  [/^\/card\/[\w-]+$/, '/card/:cardId'],
  [/^\/du-an\/[\w-]+$/, '/du-an/:id'],
  [/^\/dai-thien-van\/vu-tru(?:\/[\w-]+)+$/, '/dai-thien-van/vu-tru'],
];

const CO_DINH = new Set<string>(DUONG_DAN_CO_DINH);

export function route(path: string): string | undefined {
  const clean = path.split(/[?#]/, 1)[0];
  if (CO_DINH.has(clean)) return clean;
  for (const [mau, khoa] of MAU_DONG) {
    if (mau.test(clean)) return khoa;
  }
  return undefined;
}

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
