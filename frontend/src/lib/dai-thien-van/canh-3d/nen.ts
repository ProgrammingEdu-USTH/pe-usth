/** Nền sâu của bầu trời: những đám tinh vân trôi rất chậm. */
import type * as THREE from 'three';

import { sprite } from './chung';
import { tinhVanTex, type Lo } from './lo-ve';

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

export function dungNen(canh: THREE.Scene, lo: Lo) {
  const mayTroi = TINH_VAN.map(([g, m1, m2, m3, x, y, z, co, mo, xoay]) => {
    const s = sprite(tinhVanTex(lo, g, m1, m2, m3), mo, co, co * 0.72);
    s.position.set(x, y, z);
    s.material.rotation = xoay;
    canh.add(s);
    return s;
  });
  return {
    /** Một khung trôi; `dt` tính bằng giây. */
    troi(dt: number) {
      mayTroi.forEach((m, i) => (m.material.rotation += dt * 0.0035 * (i % 2 ? 1 : -1)));
    },
  };
}
