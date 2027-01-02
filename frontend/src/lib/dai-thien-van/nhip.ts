export function boDieuToc(haBac: (bac: 1 | 2) => void) {
  let bac: 0 | 1 = 0;
  let tong = 0;
  let n = 0;
  let xong = false;
  return (dt: number) => {
    if (xong) return;
    tong += dt;
    n += 1;
    if (n < 90) return;
    const tb = tong / n;
    tong = 0;
    n = 0;
    if (tb <= (bac === 0 ? 0.026 : 0.033)) {
      xong = true;
    } else if (bac === 0) {
      bac = 1;
      haBac(1);
    } else {
      xong = true;
      haBac(2);
    }
  };
}

const NGHI = 10.5;

export function boNhipVe(gl: WebGL2RenderingContext) {
  let rao: WebGLSync | null = null;
  let luc = -Infinity;
  let goi = -Infinity;
  let ngat = false;
  let khungMoi = false;
  return {
    ban(now: number) {
      if (khungMoi) ngat = khungMoi = false;
      if (now - goi > 250) ngat = true;
      goi = now;
      return now - luc < NGHI || (rao !== null && gl.getSyncParameter(rao, gl.SYNC_STATUS) === gl.UNSIGNALED);
    },
    deu: () => !ngat,
    daVe(now: number) {
      if (rao) gl.deleteSync(rao);
      rao = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      luc = now;
      khungMoi = true;
    },
  };
}
