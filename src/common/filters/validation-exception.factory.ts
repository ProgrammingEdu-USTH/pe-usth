import { BadRequestException, ValidationError } from '@nestjs/common';

const CROSS_FIELD_TARGET: Record<string, string> = {
  requireAtLeastOne: 'email',
};

const RULE_VI: Record<string, string> = {
  isString: 'phải là văn bản',
  isInt: 'phải là số nguyên',
  isNumber: 'phải là số',
  isPositive: 'phải là số dương',
  isBoolean: 'phải là true hoặc false',
  isArray: 'phải là danh sách',
  isEmail: 'phải là email hợp lệ',
  isDateString: 'phải là ngày hợp lệ',
  isNotEmpty: 'không được để trống',
  isEnum: 'có giá trị không hợp lệ',
  isIn: 'có giá trị không hợp lệ',
  min: 'nhỏ hơn giá trị cho phép',
  max: 'lớn hơn giá trị cho phép',
  minLength: 'quá ngắn',
  maxLength: 'quá dài',
  matches: 'sai định dạng',
};

function toVietnamese(rule: string, rawMsg: string, property: string): string {
  if (rule === 'whitelistValidation') {
    return `Trường "${property}" không được hệ thống chấp nhận`;
  }
  const isDefaultEnglish = rawMsg.startsWith(property);
  if (!isDefaultEnglish) return rawMsg;

  const viTail = RULE_VI[rule];
  return viTail
    ? `Trường "${property}" ${viTail}`
    : `Trường "${property}" không hợp lệ`;
}

export function validationExceptionFactory(errors: ValidationError[]) {
  const fields: Record<string, string> = {};
  const messages: string[] = [];

  const walk = (errs: ValidationError[], prefix = '') => {
    for (const err of errs) {
      const path = prefix ? `${prefix}.${err.property}` : err.property;
      const entries = err.constraints ? Object.entries(err.constraints) : [];

      for (const [rule, rawMsg] of entries) {
        const msg = toVietnamese(rule, rawMsg, err.property);
        messages.push(msg);
        const target = CROSS_FIELD_TARGET[rule] ?? path;
        if (!fields[target]) fields[target] = msg;
      }
      if (err.children?.length) walk(err.children, path);
    }
  };
  walk(errors);

  return new BadRequestException({
    message: messages,
    fields,
  });
}
