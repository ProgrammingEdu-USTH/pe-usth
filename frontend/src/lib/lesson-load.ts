export function la403ChuaGhiDanh(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (/\b403\b/.test(error.message)) return true;
  return /chưa đăng ký khóa học/i.test(error.message);
}
