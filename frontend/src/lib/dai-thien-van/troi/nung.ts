/**
 * Nung bầu trời: ảnh trụ (rộng × rộng/2) vẽ MỘT lần, mỗi khung một dải, để không khung nào bị giữ quá vài mili giây.
 */
import { NGAN_C, NGAN_E, NGAN_N, THIEN_HA, VUNG, hat } from './khong-gian.ts';

export const HANG_MOI_KHUNG = 64;

/** Nhiễu 3D 64³ mà shader nung đọc (256 KB). */
function duLieuNhieu(): Uint8Array {
  const a = new Uint8Array(64 * 64 * 64);
  const r = hat(4242);
  for (let i = 0; i < a.length; i += 1) a[i] = Math.floor(r() * 256);
  return a;
}

/** Kết cấu chi tiết 256², lặp liền mép (nhiễu giá trị bốn bậc có chu kỳ). Vòng lặp phẳng: 43 ms xuống ~20 ms. */
export function duLieuChiTiet(): Uint8Array {
  const N = 256;
  const r = hat(77);
  const cong = new Float32Array(N * N);
  let w = 0.5;
  let tong = 0;
  for (const P of [8, 16, 32, 64]) {
    const g = new Float32Array(P * P);
    for (let i = 0; i < g.length; i += 1) g[i] = r();
    for (let y = 0; y < N; y += 1) {
      const fy = (y * P) / N;
      const iy = fy | 0;
      const ty = fy - iy;
      const sy = ty * ty * (3 - 2 * ty);
      const j0 = (iy % P) * P;
      const j1 = ((iy + 1) % P) * P;
      for (let x = 0; x < N; x += 1) {
        const fx = (x * P) / N;
        const ix = fx | 0;
        const tx = fx - ix;
        const sx = tx * tx * (3 - 2 * tx);
        const i0 = ix % P;
        const i1 = (ix + 1) % P;
        cong[y * N + x] += w * ((g[j0 + i0] * (1 - sx) + g[j0 + i1] * sx) * (1 - sy) + (g[j1 + i0] * (1 - sx) + g[j1 + i1] * sx) * sy);
      }
    }
    tong += w;
    w *= 0.5;
  }
  const a = new Uint8Array(N * N);
  for (let i = 0; i < a.length; i += 1) a[i] = Math.round(Math.min(1, Math.max(0, (cong[i] / tong - 0.5) * 1.8 + 0.5)) * 255);
  return a;
}

export function taoChiTiet(gl: WebGL2RenderingContext): WebGLTexture {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, duLieuChiTiet());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return t;
}

/** Bộ nung: cầm ảnh đích, nhiễu và chỗ đang nung dở. `vao` là mảng đỉnh rỗng dùng chung. */
export function boNung(gl: WebGL2RenderingContext, chuongTrinh: WebGLProgram, vao: WebGLVertexArrayObject, rong: number) {
  const cao = rong / 2;
  const nhieu = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_3D, nhieu);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, 64, 64, 64, 0, gl.RED, gl.UNSIGNED_BYTE, duLieuNhieu());
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, p, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  const anh = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, anh);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, rong, cao);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const khung = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, khung);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, anh, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  const u = (ten: string) => gl.getUniformLocation(chuongTrinh, ten);
  const bien = { uKich: u('uKich'), uN: u('uN'), uC: u('uC'), uE: u('uE'), uThienHa: u('uThienHa'), uVung: u('uVung'), uNhieu: u('uNhieu') };
  let dong = 0;
  return {
    anh,
    /** Nung dải kế; trả true khi cả ảnh đã đủ. */
    buoc(): boolean {
      if (dong >= cao) return true;
      gl.bindFramebuffer(gl.FRAMEBUFFER, khung);
      gl.viewport(0, 0, rong, cao);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, dong, rong, Math.min(HANG_MOI_KHUNG, cao - dong));
      gl.disable(gl.BLEND);
      gl.useProgram(chuongTrinh);
      gl.uniform2f(bien.uKich, rong, cao);
      gl.uniform3fv(bien.uN, NGAN_N);
      gl.uniform3fv(bien.uC, NGAN_C);
      gl.uniform3fv(bien.uE, NGAN_E);
      gl.uniform3fv(bien.uThienHa, THIEN_HA);
      gl.uniform3fv(bien.uVung, new Float32Array(VUNG.flatMap((v) => v.tam)));
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_3D, nhieu);
      gl.uniform1i(bien.uNhieu, 2);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      dong += HANG_MOI_KHUNG;
      return dong >= cao;
    },
    huy() {
      gl.deleteTexture(nhieu);
      gl.deleteTexture(anh);
      gl.deleteFramebuffer(khung);
    },
  };
}
