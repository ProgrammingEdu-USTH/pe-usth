/**
 * SHA bản dựng mà tiến trình này đang chạy, để `/health` trả ra ngoài (T-06).
 *
 * Vì sao cần: tới 20/12/2026 `/health` chỉ trả `{status, message, db}`, nên
 * smoke test sau phát hành (`scripts/smoke-prod.mjs`, T-04) đo được SHA của
 * frontend mà KHÔNG đo được backend: merge xong, CI xanh, nhưng không ai biết
 * Render đã chạy bản mới hay còn bản cũ (xem bẫy "LỖI THỐNG TRỊ Ở LỚP NGOÀI
 * CÙNG" trong BAY-DA-GAP.md).
 *
 * Nguồn, theo thứ tự:
 *  1. `RENDER_GIT_COMMIT` — Render tự đặt cho dịch vụ dựng từ Git, ở cả lúc
 *     build lẫn lúc chạy (https://render.com/docs/environment-variables).
 *  2. `GIT_COMMIT_SHA` — khai tay khi chạy ở nơi khác (Docker, máy riêng).
 * Không có thì `null`: KHÔNG đoán (không gọi `git`, không đọc `.git`), vì một
 * SHA đoán sai còn tệ hơn không có SHA — smoke test sẽ báo "đạt" oan.
 *
 * Chỉ nhận 7–40 ký tự hex. Giá trị lạ trong biến môi trường (dán nhầm một chuỗi
 * khác, kể cả một bí mật) KHÔNG được phản chiếu ra endpoint công khai.
 */
const SHA_RE = /^[0-9a-f]{7,40}$/i;

export function docBuildSha(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  for (const ten of ['RENDER_GIT_COMMIT', 'GIT_COMMIT_SHA']) {
    const v = env[ten]?.trim();
    if (v && SHA_RE.test(v)) return v.toLowerCase();
  }
  return null;
}
