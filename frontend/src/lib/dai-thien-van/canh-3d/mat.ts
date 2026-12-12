/** Vật liệu của mặt trời, khí quyển và vành đai. */
import * as THREE from 'three';

import { anhTex, hat, tamVe } from './chung';
import { NHIEU_GLSL } from './lo-ve';

/** Vành đai: nhiều dải mảnh đậm nhạt, giữa có khe. */
export function vanhTex(hatGiong: number) {
  const [c, g] = tamVe(256);
  const r = hat(hatGiong);
  for (let R = 82; R < 128; R += 1.5) {
    const khe = R > 103 && R < 108;
    g.strokeStyle = `rgba(255,255,255,${khe ? 0.04 : 0.12 + r() * 0.62})`;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(128, 128, R, 0, Math.PI * 2);
    g.stroke();
  }
  return anhTex(c);
}

/** Mặt trời sôi: nhiễu trôi theo thời gian, mép rực. */
export function matTroiMat(mau: [string, string, string], thoi: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { t: thoi, a: { value: new THREE.Color(mau[0]) }, b: { value: new THREE.Color(mau[1]) }, c: { value: new THREE.Color(mau[2]) } },
    vertexShader: `varying vec3 p; varying vec3 n; varying vec3 v;
      void main(){ p=normalize(position); vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-m.xyz; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform float t; uniform vec3 a,b,c; varying vec3 p; varying vec3 n; varying vec3 v; ${NHIEU_GLSL}
      void main(){ float q=fbm(p*3.2+vec3(t*.12,t*.07,-t*.09)); float k=fbm(p*7.+q*2.4-t*.16);
        vec3 col=mix(c,b,smoothstep(.28,.62,k)); col=mix(col,a,smoothstep(.55,.82,k+q*.25));
        float ria=pow(1.-max(dot(normalize(n),normalize(v)),0.),2.2); col+=b*ria*1.5;
        gl_FragColor=vec4(col*1.35,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Vành khí quyển: sáng dần ra mép, cộng màu. */
export function khiQuyenMat(mau: THREE.Color, manh: number) {
  return new THREE.ShaderMaterial({
    uniforms: { m: { value: mau }, k: { value: manh } },
    vertexShader: `varying vec3 n; varying vec3 v;
      void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-p.xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `uniform vec3 m; uniform float k; varying vec3 n; varying vec3 v;
      void main(){ float d=abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(m, pow(d,3.2)*k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
}
