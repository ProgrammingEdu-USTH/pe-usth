/** Trường sao: một lần vẽ cho hàng nghìn điểm, lấp lánh bằng shader. */
import * as THREE from 'three';

import { hat } from './chung';

/** Sao điểm lấp lánh: cỡ, màu, pha riêng từng hạt. */
export function truongSao(n: number, hatGiong: number, dat: (r: () => number, v: THREE.Vector3) => void, coMin: number, coMax: number, thoi: { value: number }, ty: { value: number }) {
  const r = hat(hatGiong);
  const p = new Float32Array(n * 3);
  const m = new Float32Array(n * 3);
  const co = new Float32Array(n);
  const pha = new Float32Array(n);
  const bang = ['#9fc4ff', '#cfe0ff', '#ffffff', '#fff2d2', '#ffd29a', '#ff9f7a', '#c9a8ff'].map((x) => new THREE.Color(x));
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i += 1) {
    dat(r, v);
    p.set([v.x, v.y, v.z], i * 3);
    const c = bang[Math.floor(Math.pow(r(), 1.15) * bang.length)];
    const sang = 0.55 + r() * 0.45;
    m.set([c.r * sang, c.g * sang, c.b * sang], i * 3);
    co[i] = coMin + Math.pow(r(), 5) * (coMax - coMin);
    pha[i] = r() * 6.28;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('mau', new THREE.BufferAttribute(m, 3));
  g.setAttribute('co', new THREE.BufferAttribute(co, 1));
  g.setAttribute('pha', new THREE.BufferAttribute(pha, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { t: thoi, ty },
    vertexShader: `attribute vec3 mau; attribute float co; attribute float pha; uniform float t; uniform float ty; varying vec3 c; varying float s;
      void main(){ vec4 q=modelViewMatrix*vec4(position,1.); s=.78+.22*sin(t*(.7+fract(pha*1.7)*2.2)+pha); c=mau;
        gl_PointSize=max(1.2, co*ty*(900./max(260.,-q.z))); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `varying vec3 c; varying float s;
      void main(){ vec2 d=gl_PointCoord-.5; float r=length(d)*2.; float a=smoothstep(1.,0.,r); a=a*a;
        float tia=max(0.,1.-abs(d.x)*18.)*max(0.,1.-abs(d.y)*2.2)+max(0.,1.-abs(d.y)*18.)*max(0.,1.-abs(d.x)*2.2);
        gl_FragColor=vec4(c*s*(1.+a), a+tia*.22);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const diem = new THREE.Points(g, mat);
  diem.frustumCulled = false;
  return diem;
}
