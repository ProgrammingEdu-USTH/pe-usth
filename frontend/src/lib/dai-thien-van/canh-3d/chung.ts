/** Phần dùng chung của bầu trời 3D: bảng màu, chỗ đứng của bốn hệ, số ngẫu nhiên tất định, ảnh quầng sáng. */
import * as THREE from 'three';

/** Bảng màu của bốn hệ: [lõi sao, sắc chính, sắc phụ]. */
export const MAU: [string, string, string][] = [
  ['#fff1c4', '#ffb020', '#ff5a1f'],
  ['#d6fff4', '#23d9b0', '#1478d4'],
  ['#e2e6ff', '#6f8bff', '#a44bff'],
  ['#ffe0f2', '#ff5fae', '#8a3cf0'],
];
export const CHO_HE: [number, number, number][] = [
  [-330, 25, 30],
  [40, 175, -300],
  [400, 15, -60],
  [10, -165, 170],
];
export const CHO_TRONG: [number, number, number] = [470, -245, -110];
export const FOV = 50;

/* Số "ngẫu nhiên" tất định: mỗi lần ghé, bầu trời vẫn là bầu trời ấy. */
export function hat(s: number) {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function tamVe(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

export function anhTex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Quầng tròn mềm: lõi trắng, tan ra sắc `mau`. */
export function quangTex(mau: string, loi = 0.12) {
  const [c, g] = tamVe(256);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(loi, `${mau}ee`);
  gr.addColorStop(0.42, `${mau}3c`);
  gr.addColorStop(1, `${mau}00`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 256, 256);
  return anhTex(c);
}

export function sprite(map: THREE.Texture, mo: number, co: number, cao = co) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: mo, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.set(co, cao, 1);
  return s;
}
