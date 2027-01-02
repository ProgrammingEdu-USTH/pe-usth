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
