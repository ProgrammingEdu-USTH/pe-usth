import { randomInt } from 'crypto';
import type { Prisma } from 'src/generated/prisma';
import CAN_BAI from './problems/can-bai.json';
import { PROBLEMS, type ArenaProblem } from './problems';

/**
 * ĐẤU CÔNG BẰNG: đề và câu hỏi của trận online chỉ lấy trong những bài mà CẢ HAI người đã hoàn thành.
 *
 * Trước 23/12/2026 đề rút ngẫu nhiên từ cả kho, nên người mới học bài 5 có thể gặp đề quy hoạch động. "Đã học" đọc từ
 * `lesson_progress` (status = completed), nơi máy chủ tự ghi; trình duyệt không gửi lên và không sửa được.
 *
 * Không có đề nào chung thì vẫn cho đấu (kho người chơi còn mỏng, và có người biết Python từ trước mà chưa học bài nào ở
 * đây), nhưng chọn đề đòi ít bài chưa học nhất và báo cho cả hai biết. Không kể cho người này nghe người kia còn thiếu bài nào.
 */
export const KHOA_HOC = 'python_advanced';

/** Bài cuối của phần Python nền. Đề trung bình cần thêm cách giải riêng, nên chỉ ra khi cả hai đã qua hết phần này. */
const HET_PHAN_NEN = 'PY18';

/** Các bài cần học trước khi làm đề này (`can-bai.json` sinh từ lời giải bằng scripts/arena/dung.mjs). */
export function canBaiCua(p: Pick<ArenaProblem, 'id' | 'difficulty'>) {
  const can = (CAN_BAI as Record<string, string[]>)[p.id] ?? [HET_PHAN_NEN];
  return p.difficulty === 'medium' ? [...new Set([...can, HET_PHAN_NEN])] : can;
}

/** Mọi bài mà ít nhất một đề trong kho cần, xếp theo thứ tự trong khoá. */
export const BAI_CUA_KHO = [...new Set(PROBLEMS.flatMap(canBaiCua))].sort();

export type BaiCuaNguoi = Map<number, Set<string>>;

type Db = Pick<Prisma.TransactionClient, 'lessonProgress'>;

/** Mã các bài đã hoàn thành của từng người. Người chưa học bài nào vẫn có một tập rỗng. */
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

/** Những đề mà mọi người trong danh sách đã học đủ bài. */
export function deChung(nguoi: ReadonlySet<string>[]): ArenaProblem[] {
  return PROBLEMS.filter((p) => {
    const can = canBaiCua(p);
    return nguoi.every((da) => conThieu(can, da).length === 0);
  });
}

/** Không có đề chung thì vẫn chọn trong ít nhất ngần này đề, để hai người chưa học bài nào không gặp mãi một đề. */
const IT_NHAT = 5;

/** Đề cho một trận: ngẫu nhiên trong các đề chung; không có đề chung thì trong các đề đòi ít bài chưa học nhất. */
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
