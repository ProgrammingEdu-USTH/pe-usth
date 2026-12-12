/** Ảnh nung bằng shader trên card đồ hoạ: tinh vân và mặt hành tinh. Vẽ một lần lúc khởi động, sau đó chỉ là ảnh. */
import * as THREE from 'three';

import { hat } from './chung';

export const NHIEU_GLSL = `
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbmN(vec3 p,int tang){float s=0.,a=.5;for(int i=0;i<6;i++){if(i>=tang)break;s+=a*n3(p);p*=2.03;a*=.5;}return s;}
float fbm(vec3 p){return fbmN(p,4);}`;

/**
 * Lò vẽ ảnh bằng shader. Tinh vân và mặt hành tinh làm trên card đồ hoạ: bản đầu vẽ bằng CPU làm trang đứng khoảng
 * 2,3 giây lúc mới vào (đo 30/11).
 */
export function loVe(ve: THREE.WebGLRenderer) {
  const may = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const san = new THREE.Scene();
  const tam = new THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>(new THREE.PlaneGeometry(2, 2));
  tam.frustumCulled = false;
  san.add(tam);
  const viec: { dich: THREE.WebGLRenderTarget; chat: THREE.ShaderMaterial; bien: Record<string, THREE.IUniform> }[] = [];
  // Một chương trình cho mỗi loại ảnh, dùng lại cho mọi tấm: huỷ rồi tạo lại là dịch shader lại mỗi tấm.
  const chat = new Map<string, THREE.ShaderMaterial>();
  return {
    /** Trả ảnh ngay (còn trống); ảnh được vẽ ở `nung()`. */
    anh(rong: number, cao: number, manh: string, bien: Record<string, THREE.IUniform>, quanh = false) {
      const dich = new THREE.WebGLRenderTarget(rong, cao, {
        type: THREE.HalfFloatType,
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        wrapS: quanh ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping,
      });
      let m = chat.get(manh);
      if (!m) {
        m = new THREE.ShaderMaterial({
          uniforms: Object.fromEntries(Object.entries(bien).map(([ten, o]) => [ten, { value: o.value }])),
          vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
          fragmentShader: `varying vec2 u; ${NHIEU_GLSL} ${manh}`,
          depthTest: false,
          depthWrite: false,
        });
        chat.set(manh, m);
      }
      viec.push({ dich, chat: m, bien });
      return dich.texture;
    },
    async nung() {
      for (const m of chat.values()) {
        tam.material = m;
        ve.setRenderTarget(viec[0].dich);
        const xong = ve.compileAsync(san, may);
        ve.setRenderTarget(null);
        await xong;
      }
      for (const v of viec) {
        for (const [ten, o] of Object.entries(v.bien)) v.chat.uniforms[ten].value = o.value;
        tam.material = v.chat;
        ve.setRenderTarget(v.dich);
        ve.render(san, may);
      }
      ve.setRenderTarget(null);
    },
    huy() {
      tam.geometry.dispose();
      chat.forEach((m) => m.dispose());
      viec.forEach((v) => v.dich.dispose());
    },
  };
}
export type Lo = ReturnType<typeof loVe>;

/** Ba số 0..1 theo đúng mã màu gõ vào (sRGB), không đổi sang không gian tuyến tính. */
function soMau(m: string) {
  return new THREE.Vector3(...([1, 3, 5].map((i) => parseInt(m.slice(i, i + 2), 16) / 255) as [number, number, number]));
}

/** Một đám tinh vân: ba sắc trộn theo nhiễu, vặn xoắn cho ra sợi, mép tan hẳn. */
export function tinhVanTex(lo: Lo, hatGiong: number, mau1: string, mau2: string, mau3: string) {
  return lo.anh(
    512,
    512,
    `uniform float g; uniform vec3 m1,m2,m3;
    void main(){ vec3 s=vec3(g*1.37,g*.73,g*.19);
      float vx=fbmN(vec3(u*4.+vec2(11.,0.),0.)+s,5)-.5;
      float vy=fbmN(vec3(u*4.+vec2(0.,23.),0.)+s,5)-.5;
      float d=fbmN(vec3(u*5.+vec2(vx,vy)*3.4,.5)+s,6);
      float e=fbmN(vec3(u*3.+vec2(40.,7.)+vec2(vy,vx)*2.,1.5)+s,5);
      float r=length(u-.5+vec2(vx,vy)*.28)*2.;
      float mep=clamp((.5-max(abs(u.x-.5),abs(u.y-.5)))*4.5,0.,1.);
      float che=max(0.,1.-r*r)*mep*mep;
      float dam=max(0.,(d-.36)*2.4);
      vec3 col=mix(mix(m1,m2,clamp((e-.3)*2.2,0.,1.)),m3,clamp((d-.62)*3.,0.,1.));
      gl_FragColor=vec4(pow(col,vec3(2.2)),clamp(che*dam*dam*1.25,0.,1.)); }`,
    { g: { value: hatGiong }, m1: { value: soMau(mau1) }, m2: { value: soMau(mau2) }, m3: { value: soMau(mau3) } },
  );
}

/** Mặt hành tinh: vân dải bị nhiễu xô, ba sắc. Nhiễu lấy trên mặt cầu nên không lộ đường nối kinh tuyến. */
export function hanhTinhTex(lo: Lo, hatGiong: number, mau: THREE.Color) {
  const r = hat(hatGiong);
  const hsl = { h: 0, s: 0, l: 0 };
  mau.getHSL(hsl, THREE.SRGBColorSpace);
  const bac = [-0.22, 0, 0.2].map((dl, i) => {
    const m = new THREE.Color().setHSL(
      (hsl.h + (i - 1) * 0.06 + 1) % 1,
      Math.min(1, hsl.s * 0.9),
      Math.min(0.88, Math.max(0.14, hsl.l * 0.9 + 0.04 + dl)),
      THREE.SRGBColorSpace,
    );
    return soMau(`#${m.getHexString(THREE.SRGBColorSpace)}`);
  });
  return lo.anh(
    512,
    256,
    `uniform float g,dai,xo; uniform vec3 b0,b1,b2;
    void main(){ float kinh=u.x*6.2831853, vi=(u.y-.5)*3.14159265;
      vec3 p=vec3(cos(vi)*cos(kinh),sin(vi),cos(vi)*sin(kinh));
      float n=fbmN(p*2.4+vec3(g,g*.37,g*.71)+vec3(0.,p.y*2.5,0.),5);
      float s=.5+.5*sin(u.y*dai*3.14159+(n-.5)*xo*4.);
      float k=clamp(s*1.6+(n-.5)*1.4,0.,1.999);
      vec3 col= k<1. ? mix(b0,b1,k) : mix(b1,b2,k-1.);
      gl_FragColor=vec4(pow(col,vec3(2.2)),1.); }`,
    { g: { value: (hatGiong % 97) * 0.83 }, dai: { value: 3 + r() * 7 }, xo: { value: 1.2 + r() * 2.6 }, b0: { value: bac[0] }, b1: { value: bac[1] }, b2: { value: bac[2] } },
    true,
  );
}
