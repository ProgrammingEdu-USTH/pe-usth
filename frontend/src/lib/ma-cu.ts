/**
 * Mã đang mở bị một nút thay chỗ (chọn ví dụ, "Xem lời giải mẫu", mở từ link) thì cất lại để còn lấy về.
 *
 * Giữ VÀI bản chứ không một: ô một chỗ từng bị chính cú bấm kế tiếp ghi đè, đúng lúc màn hình vừa báo "mã của bạn vẫn
 * còn" (soát 22/12/2026: chọn liền hai ví dụ, hay xem lời giải hai lần, là mất bài). Bản mới nhất đứng CUỐI danh sách.
 */
const SO_BAN_GIU = 10;

/**
 * Cất `ma` thành bản mới nhất. Bản trùng chữ thì chuyển lên chứ không nhân đôi. Quá số bản thì bỏ ở GIỮA: đầu danh sách là
 * bài tự viết trước khi mở lời giải, hoặc bản vừa rời ô khi bấm "Lấy lại"; các bản giữa thường chỉ là lời giải sửa vài chữ.
 */
export function catMa(ds: readonly string[], ma: string): string[] {
  const moi = [...ds.filter((m) => m !== ma), ma];
  return moi.length > SO_BAN_GIU ? [...moi.slice(0, SO_BAN_GIU / 2), ...moi.slice(-SO_BAN_GIU / 2)] : moi;
}

/**
 * Danh sách trong kho gộp với danh sách trang đang giữ: thẻ khác có thể vừa cất thêm, ghi đè là xoá mất bản của nó. Giữ thứ
 * tự trong kho, trừ bản mới nhất của trang này đứng cuối để "Lấy lại" trả đúng thứ người học vừa rời ở đây.
 */
export function gopMaCu(trongKho: readonly string[], dangGiu: readonly string[]): string[] {
  const ds = [...new Set([...trongKho, ...dangGiu])];
  const cuoi = dangGiu.at(-1);
  return cuoi === undefined ? ds : [...ds.filter((m) => m !== cuoi), cuoi];
}

/**
 * Lấy bản mới nhất ra. `dang` là mã đang có trong ô nếu đáng giữ: nó về ĐẦU hàng, nên bấm nhiều lần là đi vòng qua mọi
 * bản rồi trở lại, không cú bấm nào làm mất chữ.
 */
export function layMaCu(ds: readonly string[], dang: string | null): { ma: string; conLai: string[] } | null {
  const ma = ds.at(-1);
  if (ma === undefined) return null;
  const conLai = ds.slice(0, -1).filter((m) => m !== dang);
  return { ma, conLai: dang === null || dang === ma ? conLai : [dang, ...conLai] };
}
