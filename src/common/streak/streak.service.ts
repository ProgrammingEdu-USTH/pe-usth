import { Injectable } from '@nestjs/common';

const MS_PER_DAY = 86_400_000;

const BUSINESS_TIMEZONE = process.env.BUSINESS_TIMEZONE ?? 'Asia/Ho_Chi_Minh';

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function toStudyDate(d: Date = new Date()): Date {
  const [y, m, day] = dayFormatter.format(d).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}

function dayIndex(d: Date): number {
  return Math.floor(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / MS_PER_DAY,
  );
}

export const NGAY_AN_HAN = 1;

@Injectable()
export class StreakService {
  computeNewStreak(
    lastStudyDate: Date | null | undefined,
    currentStreak: number,
    today: Date = new Date(),
  ): number {
    if (!lastStudyDate) return 1;

    const gap = dayIndex(toStudyDate(today)) - dayIndex(lastStudyDate);

    if (gap <= 0) return currentStreak > 0 ? currentStreak : 1;

    if (gap <= 1 + NGAY_AN_HAN) return currentStreak + 1;

    return 1;
  }

  isStreakActive(
    lastStudyDate: Date | null | undefined,
    today: Date = new Date(),
  ): boolean {
    if (!lastStudyDate) return false;
    return (
      dayIndex(toStudyDate(today)) - dayIndex(lastStudyDate) <= 1 + NGAY_AN_HAN
    );
  }
}
