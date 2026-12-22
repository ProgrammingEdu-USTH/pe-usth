/**
 * Bầu trời chung trên MỘT canvas WebGL2, không thư viện 3D. Nơi gọi giữ vòng vẽ; ở đây chỉ có dựng, một bước khởi động
 * mỗi khung, vẽ một khung và trả tài nguyên. Đã chọn bậc `anh` thì đừng gọi tệp này.
 */
import { CAU_HINH, type BacVe } from './bac.ts';
import { chuyenVi, phoi, type ChoNgam, type M3 } from './khong-gian.ts';
import { boNung, taoChiTiet } from './nung.ts';
import { FLOAT_MOI_SAO, boSinhSao, type SoBai } from './sao.ts';
import { FS_NEN, FS_NUNG, VS_TAM } from './shader-nen.ts';
import { FS_SAO, VS_SAO } from './shader-sao.ts';

/** Sao nền sinh mỗi khung lúc khởi động (một mẻ ~12 ms, đo 08/12). */
export const SAO_MOI_KHUNG = 6000;

/** Ma trận xếp theo hàng → theo cột cho `uniformMatrix3fv`. */
const cot = (m: M3) => new Float32Array(chuyenVi(m));
const khungKe = () => new Promise<number>((xong) => requestAnimationFrame(xong));

export function chuongTrinh(gl: WebGL2RenderingContext, dinh: string, manh: string): WebGLProgram {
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
export async function choDich(gl: WebGL2RenderingContext, ds: WebGLProgram[]) {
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
 * vào đúng đích sẽ dùng (nền và sao: khung của canvas) rồi chờ hàng rào BẤT ĐỒNG BỘ, luồng chính không đứng.
 */
export async function hamMay(gl: WebGL2RenderingContext, ve: { chuongTrinh: WebGLProgram; vaoKhung: boolean; goi: () => void }[]) {
  const tam = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tam);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 1, 1);
  const khung = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, khung);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tam, 0);
  gl.viewport(0, 0, 1, 1);
  for (const v of ve) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.vaoKhung ? null : khung);
    gl.useProgram(v.chuongTrinh);
    v.goi();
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

/**
 * Trả `null` khi không xin được WebGL2. `soBai`: số bài từng học phần cho sao của khoá. `onMat`: card bị lấy mất (ngủ
 * máy, đổi trình điều khiển).
 */
export async function khoiTaoTroi(canvas: HTMLCanvasElement, bac: BacVe, { soBai = {}, onMat }: { soBai?: SoBai; onMat?: () => void } = {}) {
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
  const pSao = chuongTrinh(gl, VS_SAO, FS_SAO);
  await choDich(gl, [pNung, pNen, pSao]);
  const vao = gl.createVertexArray();
  const chiTiet = taoChiTiet(gl);
  const nung = boNung(gl, pNung, vao, cfg.anh);

  const sinh = boSinhSao(cfg.sao, cfg.magMax, soBai);
  const vaoSao = gl.createVertexArray();
  gl.bindVertexArray(vaoSao);
  const dem = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dem);
  gl.bufferData(gl.ARRAY_BUFFER, sinh.du.byteLength, gl.STATIC_DRAW);
  for (const [cho, so, tu] of [[0, 3, 0], [1, 4, 3], [2, 1, 7]]) {
    gl.enableVertexAttribArray(cho);
    gl.vertexAttribPointer(cho, so, gl.FLOAT, false, FLOAT_MOI_SAO * 4, tu * 4);
    gl.vertexAttribDivisor(cho, 1);
  }
  gl.bindVertexArray(null);
  /** Đẩy phần sao MỚI sinh lên card. */
  let daNap = 0;
  const napSao = () => {
    if (sinh.viet === daNap) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, dem);
    gl.bufferSubData(gl.ARRAY_BUFFER, daNap * FLOAT_MOI_SAO * 4, sinh.du, daNap * FLOAT_MOI_SAO, (sinh.viet - daNap) * FLOAT_MOI_SAO);
    daNap = sinh.viet;
  };
  napSao();

  const veTam = () => {
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const veSao = (so: number) => {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(vaoSao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, so);
    gl.disable(gl.BLEND);
  };
  await hamMay(gl, [
    { chuongTrinh: pNung, vaoKhung: false, goi: veTam },
    { chuongTrinh: pNen, vaoKhung: true, goi: veTam },
    { chuongTrinh: pSao, vaoKhung: true, goi: () => veSao(1) },
  ]);

  const u = (ten: string) => gl.getUniformLocation(pNen, ten);
  const nen = { uCam: u('uCam'), uTroi: u('uTroi'), uTan: u('uTan'), uLech: u('uLech'), uAnh: u('uAnh'), uChiTiet: u('uChiTiet'), uHien: u('uHien'), uT: u('uT'), uLop: u('uLop') };
  const s = (ten: string) => gl.getUniformLocation(pSao, ten);
  const sao = { uV: s('uV'), uT2W: s('uT2W'), uP: s('uP'), uMan: s('uMan'), uDpr: s('uDpr'), uT: s('uT'), uLim: s('uLim'), uKhi: s('uKhi'), uLap: s('uLap') };
  const tenCard = gl.getExtension('WEBGL_debug_renderer_info');

  return {
    bac,
    /** Chuỗi renderer, cho công cụ đo: số của card thật khác hẳn số của bộ vẽ bằng CPU. */
    ten: String(gl.getParameter(tenCard ? tenCard.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
    /** Một bước khởi động mỗi khung (một mẻ sao, một dải ảnh nung); true khi trời đã đủ. */
    buoc() {
      const duSao = sinh.buoc(SAO_MOI_KHUNG);
      napSao();
      return nung.buoc() && duSao;
    },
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
      veTam();

      gl.useProgram(pSao);
      gl.uniformMatrix3fv(sao.uV, false, cot(ph.troiSangCam));
      gl.uniformMatrix3fv(sao.uT2W, false, cot(ph.troiSangTheGioi));
      gl.uniformMatrix4fv(sao.uP, false, ph.P);
      gl.uniform2f(sao.uMan, rong, cao);
      gl.uniform1f(sao.uDpr, dpr);
      gl.uniform1f(sao.uT, t);
      gl.uniform1f(sao.uLim, ngam.lim);
      gl.uniform1f(sao.uKhi, ngam.khi);
      gl.uniform1f(sao.uLap, cfg.lap);
      veSao(daNap);
      gl.bindVertexArray(null);
    },
    /** Trả hết tài nguyên card. Canvas này không dùng lại được: nơi gọi dựng canvas mới nếu cần vẽ tiếp. */
    huy() {
      canvas.removeEventListener('webglcontextlost', mat);
      nung.huy();
      gl.deleteTexture(chiTiet);
      gl.deleteBuffer(dem);
      gl.deleteVertexArray(vaoSao);
      gl.deleteVertexArray(vao);
      for (const p of [pNung, pNen, pSao]) gl.deleteProgram(p);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
