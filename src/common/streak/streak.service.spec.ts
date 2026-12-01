import { NGAY_AN_HAN, StreakService, toStudyDate } from './streak.service';

describe('StreakService.computeNewStreak (Task 118)', () => {
  const svc = new StreakService();
  // Giờ VIỆT NAM tường minh (+07:00), không theo múi giờ máy chạy test: `new Date(2026, 7, 5, 23, 59)` trên máy CI
  // (UTC) là ngày 6 ở Việt Nam, nên ca "bỏ qua giờ phút" từng đạt ở máy nhà mà trượt trên CI (đỏ từ 01/12/2026).
  const vn = (day: number, h = 12, m = 0) =>
    new Date(Date.UTC(2026, 7, day, h - 7, m));
  const today = vn(6); // 06/08/2026
  // Mô phỏng giá trị đọc từ cột @db.Date (Prisma trả về UTC midnight).
  const d = (day: number) => toStudyDate(vn(day));

  it('chưa học bao giờ -> bắt đầu chuỗi = 1', () => {
    expect(svc.computeNewStreak(null, 0, today)).toBe(1);
    expect(svc.computeNewStreak(undefined, 99, today)).toBe(1);
  });

  it('học liên tục từ hôm qua -> +1', () => {
    expect(svc.computeNewStreak(d(5), 4, today)).toBe(5);
  });

  it('ĐÃ học hôm nay -> GIỮ NGUYÊN, không cộng 2 lần trong ngày', () => {
    expect(svc.computeNewStreak(d(6), 7, today)).toBe(7);
  });

  it('học hôm nay nhưng streak đang 0 -> về 1 (không giữ 0)', () => {
    expect(svc.computeNewStreak(d(6), 0, today)).toBe(1);
  });

  it('nghỉ đúng 1 ngày (ân hạn) -> GIỮ chuỗi và +1', () => {
    expect(NGAY_AN_HAN).toBe(1);
    expect(svc.computeNewStreak(d(4), 10, today)).toBe(11);
  });

  it('nghỉ quá hạn ân hạn (từ 2 ngày) -> reset về 1', () => {
    expect(svc.computeNewStreak(d(3), 10, today)).toBe(1);
    expect(svc.computeNewStreak(d(1), 30, today)).toBe(1);
  });

  it('so sánh theo NGÀY, bỏ qua giờ phút', () => {
    const lateYesterday = toStudyDate(vn(5, 23, 59));
    const earlyToday = vn(6, 0, 1);
    // Chỉ cách nhau 2 phút nhưng khác ngày -> vẫn tính là +1.
    expect(svc.computeNewStreak(lateYesterday, 3, earlyToday)).toBe(4);
  });

  it('isStreakActive: hôm nay/hôm qua/trong hạn ân hạn = còn hiệu lực, xa hơn = mất', () => {
    expect(svc.isStreakActive(d(6), today)).toBe(true);
    expect(svc.isStreakActive(d(5), today)).toBe(true);
    expect(svc.isStreakActive(d(4), today)).toBe(true);
    expect(svc.isStreakActive(d(3), today)).toBe(false);
    expect(svc.isStreakActive(null, today)).toBe(false);
  });
});
