/**
 * Đổi mã bài trong lộ trình thành bài thật (số thứ tự, tên, đường dẫn). Chạy ở máy chủ khi
 * dựng trang, nên trình duyệt không phải tải cả hai tệp giáo trình.
 */
import type { KhoaCoBai, Muc } from './backend.ts';

export type BaiHoc = { khoa: KhoaCoBai; tenKhoa: string; no: number; ten: string; href: string };
export type GiaoTrinh = Record<KhoaCoBai, { ten: string; bai: Array<{ code: string; no: number; ten: string }> }>;

/** Khoá Python ghi mỗi bài dạng "PY01 · Tên bài", số bài là thứ tự trong cả khoá. */
export function baiPython(modules: Array<{ lessons: string[] }>) {
  return modules
    .flatMap((m) => m.lessons)
    .map((dong, i) => {
      const at = dong.indexOf(' · ');
      return { code: dong.slice(0, at).trim(), no: i + 1, ten: dong.slice(at + 3).trim() };
    });
}

/** Mã không còn trong giáo trình thì ném lỗi: thà hỏng lúc dựng còn hơn đưa người học tới bài sai. */
export function baiTheoMuc(muc: Record<string, Muc>, giaoTrinh: GiaoTrinh): Record<string, BaiHoc[]> {
  return Object.fromEntries(
    Object.entries(muc).map(([id, m]) => [
      id,
      (Object.entries(m.bai ?? {}) as Array<[KhoaCoBai, string[]]>).flatMap(([khoa, cacMa]) =>
        cacMa.map((ma) => {
          const bai = giaoTrinh[khoa].bai.find((b) => b.code === ma);
          if (!bai) throw new Error(`lộ trình: mục "${id}" trỏ bài ${ma} không có trong ${khoa}`);
          return { khoa, tenKhoa: giaoTrinh[khoa].ten, no: bai.no, ten: bai.ten, href: `/lesson/${khoa}?lesson=${bai.no - 1}` };
        }),
      ),
    ]),
  );
}
