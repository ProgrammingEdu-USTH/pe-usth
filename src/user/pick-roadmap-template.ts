/**
 * Task 72 — chọn roadmap template theo thứ tự ưu tiên:
 *   career_target > language > domain
 * Dùng ở RoadmapModule (getRoadmaps).
 *
 * Đọc cả hàng surveys của mẫu cũ (có `language`, `domain`) lẫn mẫu #108 (chỉ `career_target`), nên nhận
 * bản ghi lỏng và tự kiểm kiểu.
 */
export function pickRoadmapTemplate(
  data: Record<string, unknown> | null | undefined,
): string | null {
  const norm = (v: unknown) =>
    typeof v === 'string' ? v.trim().toLowerCase() || null : null;
  if (!data) return null;

  return norm(data.career_target) ?? norm(data.language) ?? norm(data.domain);
}
