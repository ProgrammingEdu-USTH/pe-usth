/**
 * Tên và đường dẫn của những bài học mà các dự án nhắc tới. Chỉ gọi ở máy chủ lúc dựng trang rồi đưa xuống làm prop, để trình
 * duyệt không phải tải cả tệp giáo trình.
 */
import CURRICULA_JSON from '../curricula.json' with { type: 'json' };
import { baiPython } from '../lo-trinh/bai-hoc.ts';
import { DU_AN_GOI_Y } from './goi-y-du-an.ts';

export type BaiDuAn = Record<string, { ten: string; href: string }>;

export function baiDuAn(): BaiDuAn {
  const { modules } = (CURRICULA_JSON as unknown as { CURRICULA: Record<string, { modules: { lessons: string[] }[] }> }).CURRICULA.python_advanced;
  const theoMa = new Map(baiPython(modules).map((b) => [b.code, b]));
  return Object.fromEntries(
    DU_AN_GOI_Y.flatMap((d) => [...d.can, ...d.luyen]).map((ma) => {
      const b = theoMa.get(ma);
      if (!b) throw new Error(`dự án trỏ bài ${ma} không có trong giáo trình`); // thà hỏng lúc dựng còn hơn đưa người học tới bài sai
      return [ma, { ten: b.ten, href: `/lesson/python_advanced?lesson=${b.no - 1}` }];
    }),
  );
}
