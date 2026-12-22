/**
 * Máy không theo nổi thì hạ dần, không leo ngược trong phiên: trung bình 90 khung > 26 ms → bậc 1 (bớt nét, bỏ hậu
 * kỳ); sau đó vẫn > 33 ms trong 90 khung nữa → bậc 2 (thôi 3D, về bản đồ phẳng). Đạt một lần thì thôi đo.
 */
export function boDieuToc(haBac: (bac: 1 | 2) => void) {
  let bac: 0 | 1 = 0;
  let tong = 0;
  let n = 0;
  let xong = false;
  /** `dt` tính bằng giây; chỉ đưa vào khung đang chạy bình thường (không tính lúc bay hay đứng yên). */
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

/** Khoảng nghỉ tối thiểu giữa hai khung (ms): màn 60 và 90 Hz vẽ mọi lượt, 120 Hz còn 60, 144 Hz còn 72. */
const NGHI = 10.5;

/**
 * Đưa khung mới cho card chỉ khi card đã vẽ xong khung trước, và không dày hơn `NGHI`.
 * Vì sao: màn 144 Hz gọi mỗi 6,9 ms mà card tích hợp cần khoảng 10 ms một khung, nên hàng chờ đầy dần rồi cả trang đứng
 * 150–320 ms, lặp lại mỗi 0,8 giây (đo ngày 22/12/2026 trên Intel UHD 630). Nhịp trung bình vẫn đẹp nên
 * `boDieuToc` không thấy. Vẽ thưa hơn mà đều thì không khựng lần nào.
 */
export function boNhipVe(gl: WebGL2RenderingContext) {
  let rao: WebGLSync | null = null;
  let luc = -Infinity;
  let goi = -Infinity;
  let ngat = false;
  let khungMoi = false;
  return {
    /** Lượt này nên bỏ qua: quá sát khung trước, hoặc card còn bận với nó. */
    ban(now: number) {
      if (khungMoi) ngat = khungMoi = false;
      if (now - goi > 250) ngat = true;
      goi = now;
      return now - luc < NGHI || (rao !== null && gl.getSyncParameter(rao, gl.SYNC_STATUS) === gl.UNSIGNALED);
    },
    /**
     * Khung vừa vẽ có đo được sức máy không. Cửa sổ bị che thì trình duyệt chỉ gọi mỗi giây một lượt: đó là trang bị
     * bóp, không phải card yếu. Tính cả nó thì mở cửa sổ khác một lúc là cảnh bị hạ nét tới hết phiên.
     */
    deu: () => !ngat,
    /** Gọi ngay sau khi vẽ một khung. */
    daVe(now: number) {
      if (rao) gl.deleteSync(rao);
      rao = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      luc = now;
      khungMoi = true;
    },
  };
}
