/** Mùa tuyết của cả web: từ 1/12 tới hết 6/1 theo giờ Việt Nam, cùng ngày với giao diện "Đài thiên văn". Hết mùa thì tự tắt. */
export function isChristmasSeason(now: Date): boolean {
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const month = vn.getUTCMonth() + 1;
  return month === 12 || (month === 1 && vn.getUTCDate() <= 6);
}
