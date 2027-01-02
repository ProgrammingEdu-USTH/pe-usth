import { CAU_HINH, type BacVe } from './bac.ts';
import { chuyenVi, phoi, type ChoNgam, type M3 } from './khong-gian.ts';
import { boNung, taoChiTiet } from './nung.ts';
import { FLOAT_MOI_SAO, boSinhSao, type SoBai } from './sao.ts';
import { FS_NEN, FS_NUNG, VS_TAM } from './shader-nen.ts';
import { FS_SAO, VS_SAO } from './shader-sao.ts';

export const SAO_MOI_KHUNG = 6000;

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

export async function choDich(gl: WebGL2RenderingContext, ds: WebGLProgram[]) {
  const mo = gl.getExtension('KHR_parallel_shader_compile');
  if (mo) while (!gl.isContextLost() && !ds.every((p) => gl.getProgramParameter(p, mo.COMPLETION_STATUS_KHR))) await khungKe();
  for (const p of ds) {
    if (gl.getProgramParameter(p, gl.LINK_STATUS)) continue;
    const loi = (gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join('\n');
    throw new Error(`Bầu trời: shader không liên kết được. ${gl.getProgramInfoLog(p)} ${loi}`);
  }
}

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
    ten: String(gl.getParameter(tenCard ? tenCard.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
    buoc() {
      const duSao = sinh.buoc(SAO_MOI_KHUNG);
      napSao();
      return nung.buoc() && duSao;
    },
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
