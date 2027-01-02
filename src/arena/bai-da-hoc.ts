import { randomInt } from 'crypto';
import type { Prisma } from 'src/generated/prisma';
import CAN_BAI from './problems/can-bai.json';
import { PROBLEMS, type ArenaProblem } from './problems';

export const KHOA_HOC = 'python_advanced';

const HET_PHAN_NEN = 'PY18';

export function canBaiCua(p: Pick<ArenaProblem, 'id' | 'difficulty'>) {
  const can = (CAN_BAI as Record<string, string[]>)[p.id] ?? [HET_PHAN_NEN];
  return p.difficulty === 'medium' ? [...new Set([...can, HET_PHAN_NEN])] : can;
}

export const BAI_CUA_KHO = [...new Set(PROBLEMS.flatMap(canBaiCua))].sort();

export type BaiCuaNguoi = Map<number, Set<string>>;

type Db = Pick<Prisma.TransactionClient, 'lessonProgress'>;

export async function docBaiDaHoc(
  db: Db,
  userIds: number[],
): Promise<BaiCuaNguoi> {
  const ra: BaiCuaNguoi = new Map(userIds.map((id) => [id, new Set()]));
  const rows = await db.lessonProgress.findMany({
    where: {
      userId: { in: userIds },
      courseId: KHOA_HOC,
      status: 'completed',
    },
    select: { userId: true, lesson: { select: { lessonCode: true } } },
  });
  for (const r of rows) {
    if (r.lesson.lessonCode) ra.get(r.userId)?.add(r.lesson.lessonCode);
  }
  return ra;
}

export const conThieu = (can: readonly string[], da: ReadonlySet<string>) =>
  can.filter((ma) => !da.has(ma));

export function deChung(nguoi: ReadonlySet<string>[]): ArenaProblem[] {
  return PROBLEMS.filter((p) => {
    const can = canBaiCua(p);
    return nguoi.every((da) => conThieu(can, da).length === 0);
  });
}

const IT_NHAT = 5;

export function chonDeChung(
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
  rnd: (n: number) => number = randomInt,
): ArenaProblem {
  const chung = deChung([a, b]);
  if (chung.length) return chung[rnd(chung.length)];
  const thieu = PROBLEMS.map((p) => {
    const can = canBaiCua(p);
    return conThieu(can, a).length + conThieu(can, b).length;
  });
  const tran = [...thieu].sort((x, y) => x - y)[IT_NHAT - 1];
  const gan = PROBLEMS.filter((_, i) => thieu[i] <= tran);
  return gan[rnd(gan.length)];
}
