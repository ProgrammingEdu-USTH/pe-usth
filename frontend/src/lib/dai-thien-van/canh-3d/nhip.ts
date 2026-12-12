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
