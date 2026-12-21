import type { PrismaService } from 'src/prisma/prisma.service';

/**
 * "Đã khảo sát" = có ít nhất một hàng surveys KHÔNG mang cờ skipped.
 * Không dựa vào users.questionnaire_completed: khách được đặt sẵn true lúc tạo
 * và giữ nguyên khi nâng cấp, nên không bao giờ được mời khảo sát.
 * Lọc ở JS, không lọc JSONB trong DB: hàng cũ không có khoá `skipped` sẽ so ra
 * NULL và bị loại nhầm. Mỗi người chỉ có vài hàng.
 */
export async function hasSurveyed(
  prisma: PrismaService,
  userId: number,
): Promise<boolean> {
  const rows = await prisma.survey.findMany({
    where: { userId },
    select: { dataJson: true },
  });
  return rows.some(
    (r) => (r.dataJson as { skipped?: unknown } | null)?.skipped !== true,
  );
}
