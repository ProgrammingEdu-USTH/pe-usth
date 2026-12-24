export function feedbackHref(raw: string | undefined | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  return url.href;
}

export const FEEDBACK_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSf_wcVJLeKO9DnNE8UipvRZlhCvJLpmuKihnpX49DVsSv6KJA/viewform';

export function feedbackFormHref(): string | null {
  return feedbackHref(process.env.NEXT_PUBLIC_FEEDBACK_URL ?? FEEDBACK_FORM_URL);
}

export function lessonFeedbackHref(
  bai: string,
  mau: string | undefined = process.env.NEXT_PUBLIC_LESSON_FEEDBACK_URL,
): string | null {
  if (mau === undefined) return feedbackFormHref();
  return feedbackHref(mau.replaceAll('{bai}', encodeURIComponent(bai)));
}
