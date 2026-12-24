import type { PrismaService } from 'src/prisma/prisma.service';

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
