export function isChristmasSeason(now: Date): boolean {
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const month = vn.getUTCMonth() + 1;
  return month === 12 || (month === 1 && vn.getUTCDate() <= 6);
}
