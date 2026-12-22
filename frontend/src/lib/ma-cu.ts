/**
 * Mã đang mở bị một nút thay chỗ (chọn ví dụ, "Xem lời giải mẫu", mở từ link) thì cất lại để còn lấy về.
 *
 * Giữ VÀI bản chứ không một: ô một chỗ từng bị chính cú bấm kế tiếp ghi đè, đúng lúc màn hình vừa báo "mã của bạn vẫn
 * còn" (soát 22/12/2026: chọn liền hai ví dụ, hay xem lời giải hai lần, là mất bài). Bản mới nhất đứng CUỐI danh sách.
 */
const SO_BAN_GIU = 3;

/** Cất `ma` thành bản mới nhất. Bản trùng chữ thì chuyển lên chứ không nhân đôi; quá số bản thì bỏ bản cũ nhất. */
export function catMa(ds: readonly string[], ma: string): string[] {
  return [...ds.filter((m) => m !== ma), ma].slice(-SO_BAN_GIU);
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
