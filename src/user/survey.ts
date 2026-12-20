/**
 * KHẢO SÁT ĐẦU VÀO (#108, epic #105): danh sách giá trị được nhận và luật "đã khảo sát".
 *
 * [ĐỀ XUẤT] Mã giá trị chờ nhóm nội dung chốt ở ProgrammingEdu-USTH/Giao_Trinh_PE#14. Bộ luật ghép lộ trình ở
 * frontend (`frontend/src/lib/lo-trinh/ghep.ts`) dùng CÙNG các mã này; `survey.spec.ts` so hai bên, nên đổi một
 * bên mà quên bên kia là đỏ.
 */
import { Prisma } from 'src/generated/prisma';

/** Câu 1: muốn làm được gì. */
export const MUC_TIEU = [
  'du-lieu',
  'ai',
  'database',
  'mon-hoc',
  'nhieu-mang',
] as const;
/** Câu 2: tò mò mảng nào, theo thứ tự thích; chỉ hỏi khi chọn "nhiều mảng". */
export const MANG = ['du-lieu', 'database', 'ai'] as const;
/** Câu 3: đã làm được việc nào (chọn nhiều). Mỗi việc ứng với một bài mốc ở bộ luật ghép lộ trình. */
export const VIEC_DA_LAM = [
  'ham-vong-lap',
  'numpy',
  'pandas',
  'sql-group-by',
] as const;
/** Câu 4: mỗi tuần học được bao lâu. Ước tính số tuần dùng `PHUT_MOI_TUAN`. */
export const THOI_GIAN = ['duoi-2h', '2-4h', '4-6h', 'tren-6h'] as const;
/** Câu 5: ngoài giờ học thích gì. Trùng mã gói sở thích của Quán Mây (`public/quan-may/themes.js`). */
export const SO_THICH = ['music', 'game', 'football', 'cafe'] as const;
/** Câu 6: học năm mấy. Trùng mã của Quán Mây; "4" là năm 4 trở lên. */
export const NAM_HOC = ['1', '2', '3', '4'] as const;

/**
 * Phút mỗi tuần dùng để ước tính, lấy cận DƯỚI của khoảng (trừ "dưới 2 giờ" lấy 1 giờ): ước tính dài hơn thực tế
 * thì người học thấy mình nhanh hơn dự kiến, ngắn hơn thì thấy mình chậm. [ĐỀ XUẤT]
 */
export const PHUT_MOI_TUAN: Record<(typeof THOI_GIAN)[number], number> = {
  'duoi-2h': 60,
  '2-4h': 120,
  '4-6h': 240,
  'tren-6h': 360,
};

type CoSurvey = {
  survey: {
    findMany(args: {
      where: { userId: number };
      select: { dataJson: true };
    }): Promise<Array<{ dataJson: Prisma.JsonValue }>>;
  };
};

/** Một hàng là "đã khảo sát" khi nó không mang cờ `skipped: true`. Hàng của mẫu cũ (trước #108) cũng tính. */
export function laKhaoSatThat(dataJson: Prisma.JsonValue): boolean {
  if (!dataJson || typeof dataJson !== 'object' || Array.isArray(dataJson))
    return false;
  return (dataJson as Record<string, unknown>).skipped !== true;
}

/**
 * "Đã khảo sát" tính theo hàng trong `surveys`, KHÔNG theo `users.questionnaire_completed`: cờ đó được đặt sẵn
 * `true` cho mọi tài khoản khách (`AuthService.guest()`) và đi theo khi khách nâng cấp, nên người đăng ký từ tài
 * khoản khách sẽ không bao giờ được mời khảo sát.
 *
 * Lọc trong JS chứ không bằng điều kiện JSON của Prisma: `NOT (data_json->'skipped' = true)` ra NULL với hàng không
 * có khoá `skipped`, và NULL bị loại — tức mọi hàng của mẫu cũ sẽ bị tính là chưa khảo sát. Mỗi người chỉ có vài hàng.
 */
export async function daKhaoSat(
  prisma: CoSurvey,
  userId: number,
): Promise<boolean> {
  const rows = await prisma.survey.findMany({
    where: { userId },
    select: { dataJson: true },
  });
  return rows.some((r) => laKhaoSatThat(r.dataJson));
}
