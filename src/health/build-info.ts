/**
 * SHA bản dựng backend cho `/health` (T-06, #142).
 *
 * Vì sao: tới 20/12/2026 frontend báo được nó là bản nào (`<meta name="pe-build">`), còn
 * backend thì không, nên sau mỗi lần phát hành không ai trả lời được "Render đã chạy commit
 * mới chưa" — `scripts/smoke-prod.mjs` phải in "chờ T-06".
 *
 * Nguồn: `BUILD_SHA` (đặt tay, cho máy không phải Render) rồi `RENDER_GIT_COMMIT` (Render tự
 * đặt cho mọi dịch vụ, có cả lúc build lẫn lúc chạy — https://render.com/docs/environment-variables).
 * Chỉ trả 7 ký tự đầu, chữ thường: đủ để so với `pe-build` của frontend (cũng 7 ký tự) và
 * `smoke-prod.mjs` so theo tiền tố. Giá trị không phải chuỗi hex 7–40 ký tự thì trả
 * `unknown` chứ không lặp lại nguyên văn: biến môi trường đặt sai không được thành chỗ
 * phản chiếu chữ tuỳ ý ra một endpoint công khai.
 */
export function buildSha(env: NodeJS.ProcessEnv = process.env): string {
  for (const raw of [env.BUILD_SHA, env.RENDER_GIT_COMMIT]) {
    const v = raw?.trim();
    if (v && /^[0-9a-f]{7,40}$/i.test(v)) return v.slice(0, 7).toLowerCase();
  }
  return 'unknown';
}
