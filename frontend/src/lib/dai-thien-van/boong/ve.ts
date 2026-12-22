/**
 * BỘ VẼ của Boong quan sát: một canvas WebGL2, không thư viện 3D. Dùng lại sao, bộ nung và bước hâm máy của bầu trời chung
 * (`troi/`). Ở đây chỉ có dựng, một bước khởi động mỗi khung, vẽ MỘT khung từ một máy quay cho trước, và trả tài nguyên;
 * vòng vẽ và thao tác nằm ở `canh.ts`, công cụ chụp ảnh nền gọi thẳng tệp này.
 */
import { chuongTrinh, choDich, hamMay } from '../troi/khoi-tao.ts';
import { RAD, chuyenVi, cham, chuan, hat, phoi, type M3, type V3 } from '../troi/khong-gian.ts';
import { boNung, taoChiTiet } from '../troi/nung.ts';
import { FLOAT_MOI_SAO, boSinhSao } from '../troi/sao.ts';
import { FS_NEN } from '../troi/shader-nen.ts';
import { FS_SAO, VS_SAO } from '../troi/shader-sao.ts';
import {
  HANH_TINH,
  MAT_TROI,
  MOC,
  ROI,
  heTruc,
  hinhMoc,
  type HinhMoc,
  type MayQuay,
} from './dia-ly.ts';
import {
  FLOAT_MOI_DA,
  FLOAT_MOI_DAY,
  FLOAT_MOI_VAT,
  FS_BUI,
  FS_DA,
  FS_DAY,
  FS_HANH_TINH,
  FS_NUNG_KHI,
  FS_NUNG_TROI,
  FS_VAT,
  VS_BUI,
  VS_DA,
  VS_DAY,
  VS_TAM,
  VS_VAT,
} from './shader-boong.ts';

export type MucVe = { dpr: number; sao: number; magMax: number; troi: number; khi: number; da: number; bui: number };
export const MUC: Record<'day' | 'nhe', MucVe> = {
  day: { dpr: 1.5, sao: 16000, magMax: 7.6, troi: 2048, khi: 2048, da: 230, bui: 520 },
  nhe: { dpr: 1, sao: 7000, magMax: 6.9, troi: 1024, khi: 1024, da: 120, bui: 260 },
};

/** Thứ thay đổi theo người học và theo con trỏ. */
export type TrangThai = {
  /** Từng khoá, từng chặng: đã xong cả chặng chưa. null = chưa biết tiến độ. */
  xong: readonly (readonly boolean[] | null)[];
  /** Vật đang trỏ, dạng `khoá:chặng`. */
  tro: string | null;
  /** 0..1 từng khoá: con trỏ càng gần thì dây và đèn của mốc càng rõ. */
  gan: readonly number[];
};

const cot = (m: M3) => new Float32Array(chuyenVi(m));
/** Đèn rọi bốn mốc đứng chếch phía trước: rọi đúng từ mặt trời thì cả bốn chỉ còn lưỡi liềm. */
const DEN: V3 = [-26, 24, -2];

/** Bảng vành: mật độ và màu theo bán kính, có khe hở như vành thật. */
function duLieuVanh(): Uint8Array {
  const N = 1024;
  const r = hat(808);
  const bac = (so: number) => Float32Array.from({ length: so + 2 }, () => r());
  const tang = [9, 31, 97, 260].map(bac);
  const lay = (a: Float32Array, x: number) => {
    const p = x * (a.length - 2);
    const i = Math.floor(p);
    const f = p - i;
    return a[i] + (a[i + 1] - a[i]) * f * f * (3 - 2 * f);
  };
  const ra = new Uint8Array(N * 4);
  for (let i = 0; i < N; i += 1) {
    const x = i / (N - 1);
    let d = 0.42 * lay(tang[0], x) + 0.3 * lay(tang[1], x) + 0.18 * lay(tang[2], x) + 0.16 * lay(tang[3], x);
    d = Math.min(1, Math.max(0, (d - 0.24) * 1.9));
    d *= Math.min(1, x / 0.05) * Math.min(1, (1 - x) / 0.09);
    for (const [tam, rong, sau] of [[0.6, 0.02, 0.96], [0.28, 0.008, 0.8], [0.83, 0.006, 0.85]]) d *= 1 - sau * Math.exp(-(((x - tam) / rong) ** 2));
    const am = lay(tang[1], (x * 0.7 + 0.13) % 1);
    // Trong ngà ấm, ngoài ngả lam tím. Màu đã khai căn: shader bình phương lại.
    const m = [0.86 - 0.3 * x + 0.12 * am, 0.68 - 0.14 * x + 0.12 * am, 0.52 + 0.16 * x + 0.12 * am];
    ra.set([...m.map(Math.sqrt), d].map((v) => Math.round(Math.min(1, v) * 255)), i * 4);
  }
  return ra;
}

/** Khối hai mươi mặt chia một lần rồi bóp méo: 80 tam giác, đủ gồ ghề cho một tảng đá nhỏ. */
function luoiDa(): Float32Array {
  const g = (1 + Math.sqrt(5)) / 2;
  const d: V3[] = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]];
  const mat = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const meo = (p: V3): V3 => {
    const u = chuan(p);
    const k = 1 + 0.2 * Math.sin(u[0] * 5.1 + 1.3) * Math.cos(u[1] * 4.3) + 0.13 * Math.sin(u[2] * 8.7 + u[0] * 6.1);
    return [u[0] * k, u[1] * k, u[2] * k];
  };
  const giua = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const ra: number[] = [];
  for (const [i, j, k] of mat) {
    const [a, b, c] = [chuan(d[i]), chuan(d[j]), chuan(d[k])];
    const [ab, bc, ca] = [giua(a, b), giua(b, c), giua(c, a)];
    for (const tam of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) for (const p of tam) ra.push(...meo(p), ...chuan(p));
  }
  return new Float32Array(ra);
}

/** Đai đá vắt chéo qua khung, vài tảng gần ở hai mép; không tảng nào nằm trước bốn mốc. */
function rai(so: number): Float32Array {
  const r = hat(515);
  const ra = new Float32Array(so * FLOAT_MOI_DA);
  const ds: number[][] = [];
  for (let i = 0; i < so; i += 1) {
    const g = (-62 + 124 * r()) * RAD;
    const xa = 40 + 95 * r();
    // Đai nằm ở khe giữa hai hàng mốc (độ cao 8–11 độ) và loe ra hai mép.
    const cao = (9.5 + (r() + r() + r() - 1.5) * (3 + 9 * Math.abs(g))) * RAD;
    const p: V3 = [Math.sin(g) * xa, Math.tan(cao) * xa, -Math.cos(g) * xa];
    const k = chuan([r() - 0.5, r() - 0.5, r() - 0.5]);
    ds.push([...p, 0.09 + 1.1 * r() ** 6, ...k, r() * 6.28, r()]);
  }
  ds.sort((a, b) => Math.hypot(b[0], b[1], b[2]) - Math.hypot(a[0], a[1], a[2]));
  ds.forEach((d, i) => ra.set(d, i * FLOAT_MOI_DA));
  return ra;
}

type VatTg = { p: V3; r: number; kieu: number; a: readonly number[]; b: readonly number[]; khoa: number; chang: number; hat: number };

export type BoVe = NonNullable<Awaited<ReturnType<typeof taoBoVe>>>;

/** `bai[k]`: số bài từng chặng của khoá thứ k, theo thứ tự `MOC`. Trả null khi không xin được WebGL2. */
export async function taoBoVe(canvas: HTMLCanvasElement, bai: readonly (readonly number[])[], muc: MucVe, onMat?: () => void) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const mat = (e: Event) => {
    e.preventDefault();
    onMat?.();
  };
  canvas.addEventListener('webglcontextlost', mat);

  const pNungTroi = chuongTrinh(gl, VS_TAM, FS_NUNG_TROI);
  const pNungKhi = chuongTrinh(gl, VS_TAM, FS_NUNG_KHI);
  const pNen = chuongTrinh(gl, VS_TAM, FS_NEN);
  const pSao = chuongTrinh(gl, VS_SAO, FS_SAO);
  const pHt = chuongTrinh(gl, VS_TAM, FS_HANH_TINH);
  const pVat = chuongTrinh(gl, VS_VAT, FS_VAT);
  const pDay = chuongTrinh(gl, VS_DAY, FS_DAY);
  const pDa = chuongTrinh(gl, VS_DA, FS_DA);
  const pBui = chuongTrinh(gl, VS_BUI, FS_BUI);
  const tatCa = [pNungTroi, pNungKhi, pNen, pSao, pHt, pVat, pDay, pDa, pBui];
  await choDich(gl, tatCa);

  const vao = gl.createVertexArray();
  const chiTiet = taoChiTiet(gl);
  gl.useProgram(pNungTroi);
  gl.uniform3fv(gl.getUniformLocation(pNungTroi, 'uNangHuong'), chuan(MAT_TROI));
  const nungTroi = boNung(gl, pNungTroi, vao, muc.troi);
  const nungKhi = boNung(gl, pNungKhi, vao, muc.khi);
  const vanh = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, vanh);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1024, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, duLieuVanh());
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const bang = (du: Float32Array | number, cach: number, ds: readonly (readonly [number, number, number])[], lap: boolean, vaoCu?: WebGLVertexArrayObject) => {
    const v = vaoCu ?? gl.createVertexArray();
    gl.bindVertexArray(v);
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    if (typeof du === 'number') gl.bufferData(gl.ARRAY_BUFFER, du, gl.DYNAMIC_DRAW);
    else gl.bufferData(gl.ARRAY_BUFFER, du, gl.STATIC_DRAW);
    for (const [cho, so, tu] of ds) {
      gl.enableVertexAttribArray(cho);
      gl.vertexAttribPointer(cho, so, gl.FLOAT, false, cach * 4, tu * 4);
      if (lap) gl.vertexAttribDivisor(cho, 1);
    }
    gl.bindVertexArray(null);
    return { v, b };
  };

  /* Sao. */
  const sinh = boSinhSao(muc.sao, muc.magMax, {});
  while (!sinh.buoc(6000)) await new Promise((x) => requestAnimationFrame(x));
  const sao = bang(sinh.du, FLOAT_MOI_SAO, [[0, 3, 0], [1, 4, 3], [2, 1, 7]], true);

  /* Bốn mốc, đổi sẵn sang toạ độ thế giới. */
  const hinh: HinhMoc[] = MOC.map((m, i) => hinhMoc(m.ma, bai[i] ?? []));
  const vatTg: VatTg[] = [];
  const dayTg: { a: V3; b: V3; mau: readonly number[]; day: number; khoa: number }[] = [];
  hinh.forEach((h, k) => {
    const { doi } = heTruc(MOC[k]);
    h.vat.forEach((v, i) => vatTg.push({ p: doi(v.p), r: v.r, kieu: v.kieu, a: v.a, b: v.b, khoa: k, chang: v.chang ?? -1, hat: (i * 0.377 + k * 0.21) % 1 }));
    h.noi.forEach((d) => dayTg.push({ a: doi(d.a), b: doi(d.b), mau: d.mau, day: d.day, khoa: k }));
  });
  const duVat = new Float32Array(vatTg.length * FLOAT_MOI_VAT);
  const duDay = new Float32Array(dayTg.length * FLOAT_MOI_DAY);
  const vat = bang(duVat.byteLength, FLOAT_MOI_VAT, [[0, 4, 0], [1, 4, 4], [2, 4, 8], [3, 3, 12]], true);
  const day = bang(duDay.byteLength, FLOAT_MOI_DAY, [[0, 3, 0], [1, 3, 3], [2, 4, 6], [3, 1, 10]], true);

  const luoi = luoiDa();
  const duDa = rai(muc.da);
  const da = bang(luoi, 6, [[0, 3, 0], [1, 3, 3]], false);
  const daLap = bang(duDa, FLOAT_MOI_DA, [[2, 4, 0], [3, 4, 4], [4, 1, 8]], true, da.v);
  const rBui = hat(31);
  const bui = bang(Float32Array.from({ length: muc.bui * 4 }, () => rBui()), 4, [[0, 4, 0]], false);

  const tam = () => {
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const lap = (v: WebGLVertexArrayObject, so: number) => {
    gl.bindVertexArray(v);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, so);
  };
  await hamMay(gl, [
    { chuongTrinh: pNungTroi, vaoKhung: false, goi: tam },
    { chuongTrinh: pNungKhi, vaoKhung: false, goi: tam },
    { chuongTrinh: pNen, vaoKhung: true, goi: tam },
    { chuongTrinh: pHt, vaoKhung: true, goi: tam },
    { chuongTrinh: pSao, vaoKhung: true, goi: () => lap(sao.v, 1) },
    { chuongTrinh: pVat, vaoKhung: true, goi: () => lap(vat.v, 1) },
    { chuongTrinh: pDay, vaoKhung: true, goi: () => lap(day.v, 1) },
  ]);

  const kho = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  const u = (p: WebGLProgram, ten: string) => {
    let m = kho.get(p);
    if (!m) kho.set(p, (m = new Map()));
    if (!m.has(ten)) m.set(ten, gl.getUniformLocation(p, ten));
    return m.get(ten) ?? null;
  };
  const anhVao = (o: number, t: WebGLTexture, p: WebGLProgram, ten: string) => {
    gl.activeTexture(gl.TEXTURE0 + o);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.uniform1i(u(p, ten), o);
  };
  const tenCard = gl.getExtension('WEBGL_debug_renderer_info');
  const thuTu = vatTg.map((_, i) => i);
  const xaVat = new Float32Array(vatTg.length);
  // Đá được rọi từ trên trái, chếch về phía người xem: rọi đúng từ mặt trời thì chỉ thấy mặt tối.
  const nangH = chuan([-0.55, 0.75, 0.25]);

  return {
    gl,
    ten: String(gl.getParameter(tenCard ? tenCard.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
    hinh,
    /** Một bước nung mỗi khung; true khi trời và hành tinh đã đủ. */
    buoc() {
      const a = nungTroi.buoc();
      return nungKhi.buoc() && a;
    },
    ve(may: MayQuay, t: number, dpr: number, lech: readonly [number, number], tt: TrangThai) {
      const rong = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const cao = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== rong || canvas.height !== cao) {
        canvas.width = rong;
        canvas.height = cao;
      }
      const ph = phoi({ f: may.f, tren: [0, 1, 0], goc: may.goc, lech: [lech[0], lech[1]], khi: 0, lim: muc.magMax - 0.4 }, 0, rong / cao);
      const cam = cot(ph.camSangTheGioi);
      const nhin = cot(ph.troiSangCam);
      gl.viewport(0, 0, rong, cao);
      gl.disable(gl.BLEND);

      gl.useProgram(pNen);
      gl.uniformMatrix3fv(u(pNen, 'uCam'), false, cam);
      gl.uniformMatrix3fv(u(pNen, 'uTroi'), false, cot(ph.theGioiSangTroi));
      gl.uniform2f(u(pNen, 'uTan'), ph.tanX, ph.tanY);
      gl.uniform2f(u(pNen, 'uLech'), lech[0], lech[1]);
      anhVao(0, nungTroi.anh, pNen, 'uAnh');
      anhVao(1, chiTiet, pNen, 'uChiTiet');
      gl.uniform1f(u(pNen, 'uHien'), 1);
      gl.uniform1f(u(pNen, 'uT'), t);
      gl.uniform1f(u(pNen, 'uLop'), 1);
      tam();

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(pSao);
      gl.uniformMatrix3fv(u(pSao, 'uV'), false, nhin);
      gl.uniformMatrix3fv(u(pSao, 'uT2W'), false, cot(ph.troiSangTheGioi));
      gl.uniformMatrix4fv(u(pSao, 'uP'), false, ph.P);
      gl.uniform2f(u(pSao, 'uMan'), rong, cao);
      gl.uniform1f(u(pSao, 'uDpr'), dpr);
      gl.uniform1f(u(pSao, 'uT'), t);
      gl.uniform1f(u(pSao, 'uLim'), muc.magMax - 0.4);
      gl.uniform1f(u(pSao, 'uKhi'), 0);
      gl.uniform1f(u(pSao, 'uLap'), 0);
      lap(sao.v, sinh.viet);

      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pHt);
      gl.uniformMatrix3fv(u(pHt, 'uCam'), false, cam);
      gl.uniform2f(u(pHt, 'uTan'), ph.tanX, ph.tanY);
      gl.uniform2f(u(pHt, 'uLech'), lech[0], lech[1]);
      gl.uniform3fv(u(pHt, 'uO'), may.o);
      gl.uniform3fv(u(pHt, 'uTam'), HANH_TINH.tam);
      gl.uniform3fv(u(pHt, 'uTruc'), HANH_TINH.truc);
      gl.uniform3fv(u(pHt, 'uNang'), MAT_TROI);
      gl.uniform3fv(u(pHt, 'uRoi'), ROI);
      gl.uniform1f(u(pHt, 'uBk'), HANH_TINH.banKinh);
      gl.uniform2f(u(pHt, 'uVanhR'), HANH_TINH.vanhTrong, HANH_TINH.vanhNgoai);
      gl.uniform1f(u(pHt, 'uT'), t);
      gl.uniform1f(u(pHt, 'uPx'), (2 * ph.tanY) / cao);
      anhVao(0, nungKhi.anh, pHt, 'uKhi');
      anhVao(1, chiTiet, pHt, 'uChiTiet');
      anhVao(2, vanh, pHt, 'uVanh');
      tam();

      gl.useProgram(pDa);
      gl.enable(gl.CULL_FACE);
      gl.uniformMatrix3fv(u(pDa, 'uV'), false, nhin);
      gl.uniform3fv(u(pDa, 'uO'), may.o);
      gl.uniformMatrix4fv(u(pDa, 'uP'), false, ph.P);
      gl.uniform1f(u(pDa, 'uT'), t);
      gl.uniform3fv(u(pDa, 'uNangH'), nangH);
      gl.uniform1f(u(pDa, 'uMo'), 1);
      anhVao(1, chiTiet, pDa, 'uChiTiet');
      gl.bindVertexArray(da.v);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, luoi.length / 6, duDa.length / FLOAT_MOI_DA);
      gl.disable(gl.CULL_FACE);

      // Dây trước, vật sau; vật xếp từ xa tới gần vì không có bộ đệm sâu.
      dayTg.forEach((d, i) => duDay.set([...d.a, ...d.b, d.mau[0], d.mau[1], d.mau[2], d.day, 0.45 + 0.75 * (tt.gan[d.khoa] ?? 0)], i * FLOAT_MOI_DAY));
      gl.bindBuffer(gl.ARRAY_BUFFER, day.b);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, duDay);
      gl.useProgram(pDay);
      gl.uniformMatrix3fv(u(pDay, 'uV'), false, nhin);
      gl.uniform3fv(u(pDay, 'uO'), may.o);
      gl.uniformMatrix4fv(u(pDay, 'uP'), false, ph.P);
      gl.uniform2f(u(pDay, 'uMan'), rong, cao);
      gl.uniform1f(u(pDay, 'uDpr'), dpr);
      gl.uniform1f(u(pDay, 'uT'), t);
      lap(day.v, dayTg.length);

      vatTg.forEach((v, i) => {
        xaVat[i] = cham([v.p[0] - may.o[0], v.p[1] - may.o[1], v.p[2] - may.o[2]], may.f);
      });
      thuTu.sort((a, b) => xaVat[b] - xaVat[a]);
      thuTu.forEach((i, cho) => {
        const v = vatTg[i];
        const xong = v.chang >= 0 && tt.xong[v.khoa]?.[v.chang] ? 1 : 0;
        const tro = v.chang >= 0 && tt.tro === `${v.khoa}:${v.chang}` ? 1 : 0;
        duVat.set([...v.p, v.r, v.a[0], v.a[1], v.a[2], v.kieu, v.b[0], v.b[1], v.b[2], v.hat, 0.85 + 0.35 * (tt.gan[v.khoa] ?? 0), xong, tro], cho * FLOAT_MOI_VAT);
      });
      gl.bindBuffer(gl.ARRAY_BUFFER, vat.b);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, duVat);
      gl.useProgram(pVat);
      gl.uniformMatrix3fv(u(pVat, 'uV'), false, nhin);
      gl.uniformMatrix3fv(u(pVat, 'uCam'), false, cam);
      gl.uniform3fv(u(pVat, 'uO'), may.o);
      gl.uniform3fv(u(pVat, 'uDen'), DEN);
      gl.uniformMatrix4fv(u(pVat, 'uP'), false, ph.P);
      gl.uniform1f(u(pVat, 'uGoc1'), (2 * ph.tanY) / cao);
      gl.uniform1f(u(pVat, 'uT'), t);
      anhVao(1, chiTiet, pVat, 'uChiTiet');
      lap(vat.v, vatTg.length);

      gl.useProgram(pBui);
      gl.uniformMatrix3fv(u(pBui, 'uV'), false, nhin);
      gl.uniform3fv(u(pBui, 'uO'), may.o);
      gl.uniformMatrix4fv(u(pBui, 'uP'), false, ph.P);
      gl.uniform1f(u(pBui, 'uDpr'), dpr);
      gl.uniform1f(u(pBui, 'uCao'), cao);
      gl.uniform1f(u(pBui, 'uT'), t);
      gl.bindVertexArray(bui.v);
      gl.drawArrays(gl.POINTS, 0, muc.bui);
      gl.bindVertexArray(null);
    },
    /** Trả hết tài nguyên card. Canvas này không dùng lại được. */
    huy() {
      canvas.removeEventListener('webglcontextlost', mat);
      nungTroi.huy();
      nungKhi.huy();
      gl.deleteTexture(chiTiet);
      gl.deleteTexture(vanh);
      for (const { v, b } of [sao, vat, day, da, daLap, bui]) {
        gl.deleteVertexArray(v);
        gl.deleteBuffer(b);
      }
      gl.deleteVertexArray(vao);
      for (const p of tatCa) gl.deleteProgram(p);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
