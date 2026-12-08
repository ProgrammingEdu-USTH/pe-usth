/**
 * quan-trac.ts — LÕI KHÔNG-REACT của phòng quan trắc (`/dai-thien-van`), để node test được (không alias '@/…', không
 * chạm `window`). Cùng luật với Góc học: số của người học là THẬT hoặc TRỐNG; giáo trình là tĩnh, đọc ở máy chủ.
 */

/** Một bài của khoá đang mở, đủ cho thẻ "Bài kế tiếp". `ca`/`man` null = chưa có số (đừng bịa). */
export type BaiTrongKhoa = { code: string; title: string; ca: number | null; man: number | null };

export type BaiKe =
  | { loai: 'dau' | 'ke'; no: number; bai: BaiTrongKhoa }
  | { loai: 'xong' };

/**
 * Bài gợi ý: bài đầu tiên CHƯA xong theo đúng thứ tự khoá (sản phẩm không khoá bài nào, đây chỉ là gợi ý).
 * `daXong` null = chưa có phiên hoặc chưa đọc được → bài đầu, và gọi nó là "Bài đầu tiên", không giả vờ biết tiến độ.
 */
export function baiKeTiep(ds: BaiTrongKhoa[], daXong: ReadonlySet<number> | null): BaiKe {
  if (!ds.length) return { loai: 'xong' };
  const i = ds.findIndex((_, k) => !daXong?.has(k + 1));
  if (i < 0) return { loai: 'xong' };
  return { loai: daXong && daXong.size > 0 ? 'ke' : 'dau', no: i + 1, bai: ds[i] };
}

/** "4 ca chấm · 11 màn". Bài không có ca chấm nói đúng như thế; thiếu số thì bỏ phần đó. */
export function moTaBai(bai: BaiTrongKhoa): string {
  const phan: string[] = [];
  if (bai.ca !== null) phan.push(bai.ca > 0 ? `${bai.ca} ca chấm` : 'không có bài chấm');
  if (bai.man !== null && bai.man > 0) phan.push(`${bai.man} màn`);
  return phan.join(' · ');
}

/** Đề ôn rút từ bài đã xong và chỉ mở khi đã xong từ 2 bài (cùng luật với backend: xem quizzes.service). */
export const SO_BAI_MO_ON = 2;

export function trangThaiOn(daXong: ReadonlySet<number> | null): string {
  if (!daXong || daXong.size < SO_BAI_MO_ON) return `Mở khi xong ${SO_BAI_MO_ON} bài`;
  return `Rút từ ${daXong.size} bài đã xong`;
}

/**
 * Đường tới phòng cũ (Góc học) cho những màn CHƯA dựng ở đài (ôn tập, thành tựu). `/` trên main; nhánh nào thay `/`
 * bằng đài thì truyền đường mới của phòng cũ (xem app/page.tsx).
 */
export function neoPhongCu(phongCu: string, man: 'practice' | 'achievements' | 'roadmap'): string {
  return `${phongCu}#${man}`;
}

/** Neo kiểu cũ trên đài (`/#practice`…) thuộc về phòng cũ: trả về đường phải chuyển tới, hoặc null. */
export function chuyenNeoCu(hash: string, phongCu: string, duongDai: string): string | null {
  if (phongCu === duongDai) return null;
  return /^#(learn|roadmap|practice|achievements|phone|courses)$/.test(hash) ? `${phongCu}${hash}` : null;
}

/** Thời gian cú đẩy xuyên cửa sổ (ms): lần đầu trong phiên theo concept (1000), các lần sau ngắn hơn (600). */
export function thoiGianDay(daDay: boolean): number {
  return daDay ? 600 : 1000;
}
