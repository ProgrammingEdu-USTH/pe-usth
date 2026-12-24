export type Mau = [number, number, number];

export function mauNhiet(kelvin: number): Mau {
  const t = kelvin / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const kenh = (x: number) => Math.min(255, Math.max(0, x)) / 255;
  return [kenh(r), kenh(g), kenh(b)];
}

export function mauSao(
  kelvin: number,
  capSao: number,
  baoHoa = 0.28 + 0.55 * Math.min(1, Math.max(0, (4 - capSao) / 4.5)),
): Mau {
  const c = mauNhiet(kelvin);
  const xam = (c[0] + c[1] + c[2]) / 3;
  return [xam + (c[0] - xam) * baoHoa, xam + (c[1] - xam) * baoHoa, xam + (c[2] - xam) * baoHoa];
}
