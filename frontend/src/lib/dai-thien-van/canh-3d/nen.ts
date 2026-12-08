/** Nền sâu của bầu trời: trời sao, dải ngân hà, tinh vân, thiên hà — tất cả trôi rất chậm. */
import * as THREE from 'three';

import { anhTex, hat, sprite, tamVe } from './chung';
import { tinhVanTex, type Lo } from './lo-ve';
import { truongSao } from './sao';

/** [hạt giống, ba sắc, x, y, z, cỡ, độ mờ, góc xoay] */
const TINH_VAN: [number, string, string, string, number, number, number, number, number, number][] = [
  [3, '#7a1fa8', '#ff4f9a', '#ffd9a8', -780, 260, -1100, 1500, 0.62, 0.3],
  [5, '#0d4fa8', '#18c7c0', '#d8fff4', 720, 330, -1250, 1700, 0.55, -0.5],
  [9, '#a8321f', '#ff9f2e', '#fff0c0', 560, -420, -900, 1250, 0.5, 0.9],
  [13, '#1f2f9a', '#7b5cff', '#e0d8ff', -420, -380, -800, 1300, 0.5, -1.2],
  [17, '#5b1470', '#2a7bff', '#bfe4ff', 120, 80, -1700, 2900, 0.42, 0.1],
  [23, '#0b6a5a', '#7a3ce0', '#ffd0f0', -1350, -120, 200, 1500, 0.42, 1.4],
  [29, '#8a2058', '#ff7a3c', '#ffe6c8', 1400, -60, 350, 1500, 0.4, -2],
  [37, '#123a8c', '#c13cc4', '#ffffff', 200, 600, 900, 1900, 0.34, 0.6],
  [53, '#0a5f78', '#5a2fd0', '#c8f4ff', -820, -330, -650, 1150, 0.5, 2.3],
];

/** Một điểm ngẫu nhiên trên mặt cầu bán kính R. */
const trenCau = (r: () => number, v: THREE.Vector3, R: number) => {
  const z = r() * 2 - 1;
  const a = r() * Math.PI * 2;
  const s = Math.sqrt(1 - z * z);
  v.set(Math.cos(a) * s * R, z * R, Math.sin(a) * s * R);
};

/** Một thiên hà xoắn nhìn nghiêng, chấm bằng canvas. */
function thienHaTex(hatGiong: number, trong: string, ngoai: string) {
  const [c, g] = tamVe(256);
  const r = hat(hatGiong);
  for (let i = 0; i < 7600; i += 1) {
    const t = Math.pow(r(), 0.85);
    const nhanh = i % 5 !== 0; // 1/5 hạt là đĩa bụi, không theo nhánh
    const a = nhanh ? t * 6.2 + (i % 2) * Math.PI + (r() + r() - 1) * (0.55 + t * 0.9) : r() * Math.PI * 2;
    const R = 4 + t * 108 + (r() - 0.5) * 16;
    g.globalAlpha = Math.max(0, 1 - t) * (nhanh ? 0.62 : 0.3) * (0.4 + r() * 0.6);
    g.fillStyle = t < 0.4 ? trong : ngoai;
    const co = 0.5 + Math.pow(r(), 3) * 2.1;
    g.fillRect(128 + Math.cos(a) * R, 128 + Math.sin(a) * R * 0.5, co, co);
  }
  g.globalAlpha = 1;
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 40);
  gr.addColorStop(0, 'rgba(255,255,255,.95)');
  gr.addColorStop(0.45, `${trong}88`);
  gr.addColorStop(1, `${trong}00`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  return anhTex(c);
}

export function dungNen(canh: THREE.Scene, lo: Lo, thoi: { value: number }, coSao: { value: number }) {
  const saoXa = truongSao(7000, 7, (r, v) => trenCau(r, v, 1500 + r() * 2200), 1.1, 7.5, thoi, coSao);
  const nghieng = new THREE.Euler(0.42, 0.2, 0.33);
  const nganHa = truongSao(
    11000,
    19,
    (r, v) => {
      const a = r() * Math.PI * 2;
      const lech = (r() + r() + r() - 1.5) * (r() < 0.75 ? 150 : 420);
      const R = 2100 + r() * 700;
      v.set(Math.cos(a) * R, lech, Math.sin(a) * R).applyEuler(nghieng);
    },
    0.9,
    4.2,
    thoi,
    coSao,
  );
  const saoGan = truongSao(900, 31, (r, v) => v.set((r() - 0.5) * 1700, (r() - 0.5) * 900, (r() - 0.5) * 1500), 0.9, 4, thoi, coSao);
  canh.add(saoXa, nganHa, saoGan);
  const mayTroi = TINH_VAN.map(([g, m1, m2, m3, x, y, z, co, mo, xoay]) => {
    const s = sprite(tinhVanTex(lo, g, m1, m2, m3), mo, co, co * 0.72);
    s.position.set(x, y, z);
    s.material.rotation = xoay;
    canh.add(s);
    return s;
  });
  const thienHa = (
    [
      [41, '#ffe2b0', '#7fa8ff', 900, 520, -1900, 520, 0.5],
      [43, '#f0ccff', '#5fe0c4', -1500, 560, -1500, 430, -0.8],
      [47, '#cfe4ff', '#ff9a6a', -620, -640, -1750, 380, 1.9],
    ] as const
  ).map(([g, a, b, x, y, z, co, xoay]) => {
    const s = sprite(thienHaTex(g, a, b), 0.95, co);
    s.position.set(x, y, z);
    s.material.rotation = xoay;
    canh.add(s);
    return s;
  });
  return {
    /** Một khung trôi; `dt` tính bằng giây. */
    troi(dt: number) {
      saoXa.rotation.y += dt * 0.0025;
      saoGan.rotation.y -= dt * 0.006;
      mayTroi.forEach((m, i) => (m.material.rotation += dt * 0.0035 * (i % 2 ? 1 : -1)));
      thienHa.forEach((g, i) => (g.material.rotation += dt * (0.012 + i * 0.005)));
    },
  };
}
