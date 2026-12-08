/**
 * Bầu trời chung trên MỘT canvas WebGL2, không thư viện 3D. Nơi gọi giữ vòng vẽ; ở đây chỉ có dựng, một bước khởi động
 * mỗi khung, vẽ một khung và trả tài nguyên. Đã chọn bậc `anh` thì đừng gọi tệp này.
 */
import { CAU_HINH, type BacVe } from './bac.ts';
import { chuyenVi, phoi, type ChoNgam, type M3 } from './khong-gian.ts';
import { boNung, taoChiTiet } from './nung.ts';
import { FS_NEN, FS_NUNG, VS_TAM } from './shader-nen.ts';

/** Ma trận xếp theo hàng → theo cột cho `uniformMatrix3fv`. */
const cot = (m: M3) => new Float32Array(chuyenVi(m));
const khungKe = () => new Promise<number>((xong) => requestAnimationFrame(xong));

function chuongTrinh(gl: WebGL2RenderingContext, dinh: string, manh: string): WebGLProgram {
  const p = gl.createProgram();
  for (const [loai, nguon] of [[gl.VERTEX_SHADER, dinh], [gl.FRAGMENT_SHADER, manh]] as const) {
    const s = gl.createShader(loai) as WebGLShader;
    gl.shaderSource(s, nguon);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  return p;
}

/** Dịch song song: không hỏi trạng thái liên kết (câu hỏi bắt trang đứng chờ) tới khi trình điều khiển báo xong. */
async function choDich(gl: WebGL2RenderingContext, ds: WebGLProgram[]) {
  const mo = gl.getExtension('KHR_parallel_shader_compile');
  if (mo) while (!gl.isContextLost() && !ds.every((p) => gl.getProgramParameter(p, mo.COMPLETION_STATUS_KHR))) await khungKe();
  for (const p of ds) {
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) continue;
    const loi = (gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join('\n');
    throw new Error(`Bầu trời: shader không liên kết được. ${gl.getProgramInfoLog(p)} ${loi}`);
  }
}

/**
 * ANGLE/D3D11 chỉ dựng shader thật ở lần VẼ đầu, theo định dạng đích: khung đầu từng giữ 170–275 ms (đo 08/12). Vẽ thử
 * vào đúng đích sẽ dùng (nền: khung của canvas) rồi chờ hàng rào BẤT ĐỒNG BỘ qua từng khung, luồng chính không đứng.
 */
async function hamMay(gl: WebGL2RenderingContext, vao: WebGLVertexArrayObject, ve: { chuongTrinh: WebGLProgram; vaoKhung: boolean }[]) {
  const tam = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tam);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1);
  const khung = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, khung);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tam, 0);
  gl.viewport(0, 0, 1, 1);
  gl.bindVertexArray(vao);
  for (const v of ve) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.vaoKhung ? null : khung);
    gl.useProgram(v.chuongTrinh);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const rao = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) as WebGLSync;
  gl.flush();
  const tu = performance.now();
  while (gl.getSyncParameter(rao, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - tu < 4000) await khungKe();
  gl.deleteSync(rao);
  gl.deleteFramebuffer(khung);
  gl.deleteTexture(tam);
}

export type Troi = NonNullable<Awaited<ReturnType<typeof khoiTaoTroi>>>;

/** Trả `null` khi không xin được WebGL2. `onMat`: card bị lấy mất (ngủ máy, đổi trình điều khiển). */
export async function khoiTaoTroi(canvas: HTMLCanvasElement, bac: BacVe, onMat?: () => void) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const cfg = CAU_HINH[bac];
  const mat = (e: Event) => {
    e.preventDefault();
    onMat?.();
  };
  canvas.addEventListener('webglcontextlost', mat);

  const pNung = chuongTrinh(gl, VS_TAM, FS_NUNG);
  const pNen = chuongTrinh(gl, VS_TAM, FS_NEN);
  await choDich(gl, [pNung, pNen]);
  const vao = gl.createVertexArray();
  const chiTiet = taoChiTiet(gl);
  const nung = boNung(gl, pNung, vao, cfg.anh);
  await hamMay(gl, vao, [{ chuongTrinh: pNung, vaoKhung: false }, { chuongTrinh: pNen, vaoKhung: true }]);

  const u = (ten: string) => gl.getUniformLocation(pNen, ten);
  const nen = { uCam: u('uCam'), uTroi: u('uTroi'), uTan: u('uTan'), uLech: u('uLech'), uAnh: u('uAnh'), uChiTiet: u('uChiTiet'), uHien: u('uHien'), uT: u('uT'), uLop: u('uLop') };
  const tenCard = gl.getExtension('WEBGL_debug_renderer_info');

  return {
    bac,
    /** Chuỗi renderer, cho công cụ đo: số của card thật khác hẳn số của bộ vẽ bằng CPU. */
    ten: String(gl.getParameter(tenCard ? tenCard.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
    /** Một bước khởi động mỗi khung (một dải ảnh nung); true khi trời đã đủ. */
    buoc: () => nung.buoc(),
    /** Vẽ một khung: chỗ ngắm, giây của trời, độ hiện của Ngân Hà (0..1). */
    ve(ngam: ChoNgam, t: number, hien: number) {
      const dpr = Math.min(devicePixelRatio || 1, cfg.dpr);
      const rong = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const cao = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== rong || canvas.height !== cao) {
        canvas.width = rong;
        canvas.height = cao;
      }
      const ph = phoi(ngam, t, rong / cao);
      gl.viewport(0, 0, rong, cao);
      gl.disable(gl.BLEND);
      gl.useProgram(pNen);
      gl.uniformMatrix3fv(nen.uCam, false, cot(ph.camSangTheGioi));
      gl.uniformMatrix3fv(nen.uTroi, false, cot(ph.theGioiSangTroi));
      gl.uniform2f(nen.uTan, ph.tanX, ph.tanY);
      gl.uniform2f(nen.uLech, ngam.lech[0], ngam.lech[1]);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, nung.anh);
      gl.uniform1i(nen.uAnh, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, chiTiet);
      gl.uniform1i(nen.uChiTiet, 1);
      gl.uniform1f(nen.uHien, hien);
      gl.uniform1f(nen.uT, t);
      gl.uniform1f(nen.uLop, cfg.lop);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    },
    /** Trả hết tài nguyên card. Canvas này không dùng lại được: nơi gọi dựng canvas mới nếu cần vẽ tiếp. */
    huy() {
      canvas.removeEventListener('webglcontextlost', mat);
      nung.huy();
      gl.deleteTexture(chiTiet);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(pNung);
      gl.deleteProgram(pNen);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
