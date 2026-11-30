/**
 * BẦU TRỜI 3D của Vũ trụ khoá học (three.js). Nạp LƯỜI: chỉ màn rộng có WebGL mới tải tệp này.
 *
 * Một thế giới duy nhất cho cả bốn tầng — đổi tầng là MÁY QUAY BAY, không phải đổi tranh: Vũ trụ (bốn hệ) → Hệ (mặt
 * trời và các hành tinh là chặng) → Chòm (hành tinh ấy cùng chòm sao bài học) → Sao (một bài). Phản hồi 30/11: bản
 * 2D "nhìn như giấy"; yêu cầu là cảm giác đang ngắm một vũ trụ thật, nên mọi thứ ở đây có chiều sâu, tự phát sáng và
 * trôi. Tinh vân, mặt hành tinh, thiên hà đều SINH BẰNG MÃ (không tải thêm ảnh, sắc ở mọi cỡ màn).
 *
 * Chữ KHÔNG vẽ trong WebGL: nhãn là liên kết HTML do React dựng, hỏi toạ độ qua `chieu()` mỗi khung.
 * Dừng vẽ khi tab ẩn; "Tạm dừng chuyển động" hoặc giảm chuyển động thì chỉ vẽ khi có thay đổi và máy quay tới đích ngay.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { duongSao, khoaLop, type HeVT, type ViTri } from './vu-tru';

export type Chieu = { x: number; y: number; hien: boolean };

export type Canh3D = {
  /** Bay tới một tầng; `ms` = 0 là tới ngay. */
  toi(v: ViTri, ms: number): void;
  ketThucBay(): void;
  tienDo(ds: (ReadonlySet<number> | null)[]): void;
  re(khoa: string | null): void;
  tinh(dung: boolean): void;
  /** Toạ độ màn hình (px trong khung) của một vật: `h:<hệ>`, `c:<hệ>:<chặng>`, `s:<mã bài>`, `trong`. */
  chieu(khoa: string): Chieu;
  huy(): void;
};

export type TuyChon = {
  dung: boolean;
  onKhung(): void;
  onToi(): void;
  onChon(v: ViTri): void;
  onRe(khoa: string | null): void;
  /** Card đồ hoạ bỏ cuộc giữa chừng (mất ngữ cảnh WebGL): trang quay về bản đồ phẳng. */
  onHong(): void;
};

/** Bảng màu của bốn hệ: [lõi sao, sắc chính, sắc phụ]. */
const MAU: [string, string, string][] = [
  ['#fff1c4', '#ffb020', '#ff5a1f'],
  ['#d6fff4', '#23d9b0', '#1478d4'],
  ['#e2e6ff', '#6f8bff', '#a44bff'],
  ['#ffe0f2', '#ff5fae', '#8a3cf0'],
];
const CHO_HE: [number, number, number][] = [
  [-330, 25, 30],
  [40, 175, -300],
  [400, 15, -60],
  [10, -165, 170],
];
const CHO_TRONG: [number, number, number] = [470, -245, -110];
const FOV = 50;
/** Cột mục lục phủ bên trái: dời tâm ngắm sang giữa vùng trời còn lại. */
const LECH_NGANG = 0.132;

/* Số "ngẫu nhiên" tất định: mỗi lần ghé, bầu trời vẫn là bầu trời ấy. */
function hat(s: number) {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NHIEU_GLSL = `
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
function loVe(ve: THREE.WebGLRenderer) {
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
type Lo = ReturnType<typeof loVe>;

/** Ba số 0..1 theo đúng mã màu gõ vào (sRGB), không đổi sang không gian tuyến tính. */
function soMau(m: string) {
  return new THREE.Vector3(...([1, 3, 5].map((i) => parseInt(m.slice(i, i + 2), 16) / 255) as [number, number, number]));
}

function tamVe(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function anhTex(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Quầng tròn mềm: lõi trắng, tan ra sắc `mau`. */
function quangTex(mau: string, loi = 0.12) {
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

/** Một đám tinh vân: ba sắc trộn theo nhiễu, vặn xoắn cho ra sợi, mép tan hẳn. */
function tinhVanTex(lo: Lo, hatGiong: number, mau1: string, mau2: string, mau3: string) {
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

/** Mặt hành tinh: vân dải bị nhiễu xô, ba sắc. Nhiễu lấy trên mặt cầu nên không lộ đường nối kinh tuyến. */
function hanhTinhTex(lo: Lo, hatGiong: number, mau: THREE.Color) {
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

/** Vành đai: nhiều dải mảnh đậm nhạt, giữa có khe. */
function vanhTex(hatGiong: number) {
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

function matTroiMat(mau: [string, string, string], thoi: { value: number }) {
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
function khiQuyenMat(mau: THREE.Color, manh: number) {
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

/** Sao điểm lấp lánh: cỡ, màu, pha riêng từng hạt. */
function truongSao(n: number, hatGiong: number, dat: (r: () => number, v: THREE.Vector3) => void, coMin: number, coMax: number, thoi: { value: number }, ty: { value: number }) {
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

type Hanh = { tam: THREE.Group; thit: THREE.Mesh; r: number };
type He = { nhom: THREE.Group; quay: THREE.Group; hanh: Hanh[]; quang: THREE.Sprite; cho: THREE.Vector3; troi: THREE.Object3D[]; duong: THREE.Object3D[] };
type Chom = { khoa: string; nhom: THREE.Group; sao: { sprite: THREE.Sprite; no: number; ma: string }[] };
type May = { dich: THREE.Vector3; xa: number; ngang: number; doc: number };

export function taoCanh(khung: HTMLElement, ds: HeVT[], op: TuyChon): Canh3D | null {
  let ve: THREE.WebGLRenderer;
  try {
    ve = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  let tiLe = Math.min(window.devicePixelRatio || 1, 1.6);
  ve.setPixelRatio(tiLe);
  // Hỏi lỗi shader bắt trình duyệt đứng chờ dịch xong; chỉ cần khi đang phát triển.
  ve.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
  ve.toneMapping = THREE.ACESFilmicToneMapping;
  ve.toneMappingExposure = 1.12;
  ve.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab;opacity:0;transition:opacity 700ms ease-out';
  khung.prepend(ve.domElement);

  const canh = new THREE.Scene();
  canh.background = new THREE.Color('#03030c');
  const may = new THREE.PerspectiveCamera(FOV, 2, 1, 9000);
  const thoi = { value: 0 };
  const lo = loVe(ve);
  const coSao = { value: tiLe };

  /* ── nền sâu: trời sao, dải ngân hà, tinh vân, thiên hà ── */
  const trenCau = (r: () => number, v: THREE.Vector3, R: number) => {
    const z = r() * 2 - 1;
    const a = r() * Math.PI * 2;
    const s = Math.sqrt(1 - z * z);
    v.set(Math.cos(a) * s * R, z * R, Math.sin(a) * s * R);
  };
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

  const sprite = (map: THREE.Texture, mo: number, co: number, cao = co) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: mo, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.set(co, cao, 1);
    return s;
  };
  const may_: [number, string, string, string, number, number, number, number, number, number][] = [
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
  const mayTroi = may_.map(([g, m1, m2, m3, x, y, z, co, mo, xoay]) => {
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

  /* ── bốn hệ ── */
  canh.add(new THREE.AmbientLight('#3b4470', 0.75));
  const cauHinh = new THREE.SphereGeometry(1, 48, 32);
  const vatBam: THREE.Mesh[] = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const he: He[] = ds.map((h, i) => {
    const mau = MAU[i % MAU.length];
    const cho = new THREE.Vector3(...CHO_HE[i]);
    const nhom = new THREE.Group();
    nhom.position.copy(cho);
    const r = hat(101 + i * 17);
    const loi = new THREE.Mesh(cauHinh, matTroiMat(mau, thoi));
    loi.scale.setScalar(17);
    const quang = sprite(quangTex(mau[1], 0.16), 0.95, 150);
    const vanh = sprite(quangTex(mau[2], 0.02), 0.55, 330);
    nhom.add(loi, quang, vanh, new THREE.PointLight(new THREE.Color(mau[0]), 5.5, 620, 0.35));

    const quay = new THREE.Group();
    quay.rotation.set(0.2 + r() * 0.24, 0, (r() - 0.5) * 0.5);
    nhom.add(quay);
    const n = h.chom.length;
    const hanh: Hanh[] = h.chom.map((c, k) => {
      const R = n > 7 ? (k % 2 === 0 ? 86 : 138) : 108;
      const g = (k / n) * Math.PI * 2 + i * 0.9;
      const bk = 5.2 + Math.sqrt(c.sao.length) * 1.15;
      const m = new THREE.Color(mau[1]).lerp(new THREE.Color(mau[2]), r());
      m.offsetHSL((((k * 0.381) % 1) - 0.5) * 0.32, 0.08, (r() - 0.4) * 0.16);
      const tam = new THREE.Group();
      tam.position.set(Math.cos(g) * R, 0, Math.sin(g) * R);
      const thit = new THREE.Mesh(cauHinh, new THREE.MeshStandardMaterial({ map: hanhTinhTex(lo, i * 100 + k, m), roughness: 0.82, metalness: 0.04, emissive: m.clone().multiplyScalar(0.07) }));
      thit.scale.setScalar(bk);
      thit.rotation.z = (r() - 0.5) * 0.7;
      const khi = new THREE.Mesh(cauHinh, khiQuyenMat(m.clone().lerp(new THREE.Color('#bfe0ff'), 0.35), 1.5));
      khi.scale.setScalar(1.22);
      thit.add(khi);
      if (k % 4 === 2) {
        const dai = new THREE.Mesh(
          new THREE.RingGeometry(1.45, 2.35, 96),
          new THREE.MeshBasicMaterial({ map: vanhTex(k + i * 40), color: m.clone().lerp(new THREE.Color('#fff2d8'), 0.55), transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }),
        );
        dai.rotation.x = Math.PI / 2 - 0.34;
        thit.add(dai);
      }
      const hit = new THREE.Mesh(cauHinh, hitMat);
      hit.scale.setScalar(bk * 1.9);
      hit.userData = { v: { tang: 2, he: i, chom: k + 1 } satisfies ViTri, khoa: `c:${i}:${k}` };
      vatBam.push(hit);
      tam.add(thit, hit);
      quay.add(tam);
      return { tam, thit, r: bk };
    });
    const duong: THREE.Object3D[] = [];
    for (const R of n > 7 ? [86, 138] : [108]) {
      const diem = Array.from({ length: 160 }, (_, k) => new THREE.Vector3(Math.cos((k / 160) * Math.PI * 2) * R, 0, Math.sin((k / 160) * Math.PI * 2) * R));
      const quyDao = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(diem), new THREE.LineBasicMaterial({ color: new THREE.Color(mau[1]), transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false }));
      duong.push(quyDao);
      quay.add(quyDao);
    }
    // vành bụi sáng của hệ
    const bui = truongSao(
      700,
      500 + i,
      (rr, v) => {
        const a = rr() * Math.PI * 2;
        const R = 52 + Math.pow(rr(), 0.6) * 140;
        v.set(Math.cos(a) * R, (rr() - 0.5) * 7, Math.sin(a) * R);
      },
      0.35,
      1.5,
      thoi,
      coSao,
    );
    quay.add(bui);
    const hitHe = new THREE.Mesh(cauHinh, hitMat);
    hitHe.scale.setScalar(120);
    hitHe.userData = { v: { tang: 1, he: i } satisfies ViTri, khoa: `h:${i}` };
    vatBam.push(hitHe);
    nhom.add(hitHe);
    canh.add(nhom);
    duong.push(bui);
    return { nhom, quay, hanh, quang, cho, troi: [loi, quang, vanh], duong };
  });

  /* ── chòm sao bài học: dựng khi tới, đặt trước hành tinh, quay mặt về máy ── */
  const saoTex = { chua: quangTex('#6fa8ff', 0.2), xong: quangTex('#ffb52e', 0.24), ke: quangTex('#ff7ac8', 0.3) };
  const vong = (() => {
    const [c, g] = tamVe(128);
    g.strokeStyle = '#ffe08a';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(64, 64, 52, 0, Math.PI * 2);
    g.stroke();
    return sprite(anhTex(c), 0.95, 1);
  })();
  vong.visible = false;
  canh.add(vong);
  let chom: Chom | null = null;
  let tienDo: (ReadonlySet<number> | null)[] = ds.map(() => null);

  const toMau = () => {
    if (chom) {
      const iHe = Number(chom.khoa.split(':')[1]);
      const xong = tienDo[iHe];
      const keTiep = xong && xong.size > 0 ? ds[iHe].chom.flatMap((c) => c.sao).find((s) => !xong.has(s.no))?.no : undefined;
      for (const s of chom.sao) {
        s.sprite.material.map = xong?.has(s.no) ? saoTex.xong : s.no === keTiep ? saoTex.ke : saoTex.chua;
        s.sprite.material.needsUpdate = true;
      }
    }
  };
  const boChom = () => {
    if (!chom) return;
    canh.remove(chom.nhom);
    chom.nhom.traverse((o) => {
      if (o instanceof THREE.Line) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      } else if (o instanceof THREE.Sprite) o.material.dispose();
    });
    chom = null;
  };

  /* ── máy quay ── */
  let rong = 1;
  let cao = 1;
  const dang: May = { dich: new THREE.Vector3(10, 0, -40), xa: 1500, ngang: 0.5, doc: 0.34 };
  const keoThem = { ngang: 0, doc: 0, xa: 1 };
  let tang: ViTri = { tang: 0 };
  let bay: { tu: May; t0: number; ms: number } | null = null;

  /** Vị trí máy quay mà một tầng muốn tới (tính mỗi khung vì hành tinh đang trôi). */
  const muon = (v: ViTri): May => {
    if (v.tang === 0) return { dich: new THREE.Vector3(30, -5, -50), xa: Math.max(900, 1750 / Math.max(1.2, rong / cao)), ngang: 0, doc: 0.13 };
    const H = he[v.he];
    if (v.tang === 1) return { dich: H.cho.clone(), xa: Math.max(390, 760 / Math.max(1.2, rong / cao)), ngang: 0.12, doc: 0.6 };
    const tam = H.hanh[v.chom - 1].tam.getWorldPosition(new THREE.Vector3());
    const vao = H.cho.clone().sub(tam);
    const gocNgang = Math.atan2(vao.x, vao.z);
    const gocDoc = 0.16;
    // tâm chòm: nhích về phía máy, sang trái và lên trên hành tinh — hành tinh phóng lớn làm phông, lệch phải phía dưới
    tam.addScaledVector(vao.setY(0).normalize(), 62);
    tam.x -= Math.cos(gocNgang) * 62;
    tam.z += Math.sin(gocNgang) * 62;
    tam.y += 34;
    if (v.tang === 2) return { dich: tam, xa: 150, ngang: gocNgang, doc: gocDoc };
    const s = chom?.sao[v.sao];
    return { dich: s ? s.sprite.getWorldPosition(new THREE.Vector3()) : tam, xa: 86, ngang: gocNgang, doc: gocDoc };
  };

  const dungChom = (v: Extract<ViTri, { tang: 2 | 3 }>) => {
    const khoa = khoaLop(v);
    if (chom?.khoa === khoa) return;
    boChom();
    const H = he[v.he];
    const m = muon({ tang: 2, he: v.he, chom: v.chom });
    const nhom = new THREE.Group();
    H.nhom.updateWorldMatrix(true, true);
    nhom.position.copy(m.dich);
    nhom.rotation.set(-m.doc, m.ngang, 0, 'YXZ');
    // 1 đơn vị sân khấu 740 = chiều cao khung ở đúng khoảng cách ngắm: chòm rải y như bản đồ phẳng, không chồng nhãn
    const dv = (2 * Math.tan((FOV * Math.PI) / 360) * 150) / 740;
    const bai = ds[v.he].chom[v.chom - 1].sao;
    const diem = duongSao(bai.length).map((p, i) => new THREE.Vector3((p.x - 930) * dv, -(p.y - 380) * dv, Math.sin(i * 2.3) * 3));
    nhom.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(diem),
        new THREE.LineBasicMaterial({ color: '#9fd0ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      ),
    );
    const sao = bai.map((s, i) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: saoTex.chua, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.position.copy(diem[i]);
      sp.scale.setScalar(8);
      sp.userData = { v: { tang: 3, he: v.he, chom: v.chom, sao: i } satisfies ViTri, khoa: `s:${s.ma}` };
      nhom.add(sp);
      return { sprite: sp, no: s.no, ma: s.ma };
    });
    canh.add(nhom);
    nhom.updateWorldMatrix(true, true);
    chom = { khoa, nhom, sao };
    toMau();
  };

  /* ── dựng khung hình ── */
  let hau: EffectComposer | null = new EffectComposer(ve);
  hau.addPass(new RenderPass(canh, may));
  const quangHau = new UnrealBloomPass(new THREE.Vector2(256, 128), 0.85, 0.72, 0.58);
  hau.addPass(quangHau);
  hau.addPass(new OutputPass());

  let reKhoa: string | null = null;
  let dungYen = op.dung;
  let raf = 0;
  let truoc = performance.now();
  let song = true;
  let sanSang = false;
  const cham: number[] = [];
  const v3 = new THREE.Vector3();

  const doCo = () => {
    rong = Math.max(1, khung.clientWidth);
    cao = Math.max(1, khung.clientHeight);
    ve.setPixelRatio(tiLe);
    ve.setSize(rong, cao, false);
    hau?.setPixelRatio(tiLe);
    hau?.setSize(rong, cao);
    may.aspect = rong / cao;
    may.setViewOffset(rong, cao, -rong * LECH_NGANG, 0, rong, cao);
    may.updateProjectionMatrix();
    coSao.value = tiLe * (cao / 820);
  };

  const mot = (bayGio: number) => {
    const dt = Math.min(0.05, (bayGio - truoc) / 1000);
    truoc = bayGio;
    if (!dungYen) {
      thoi.value += dt;
      // Hành tinh trôi ở tầng Vũ trụ và Hệ; vào chòm thì đứng lại để chòm sao không trượt khỏi tay.
      he.forEach((h, i) => {
        if (!(tang.tang >= 2 && (tang as { he: number }).he === i)) h.quay.rotation.y += dt * (0.028 + i * 0.004);
        h.hanh.forEach((p, k) => (p.thit.rotation.y += dt * (0.16 + (k % 3) * 0.07)));
        h.quang.scale.setScalar(150 * (1 + 0.05 * Math.sin(thoi.value * 1.3 + i * 2)) * (reKhoa === `h:${i}` ? 1.35 : 1));
      });
      saoXa.rotation.y += dt * 0.0025;
      saoGan.rotation.y -= dt * 0.006;
      mayTroi.forEach((m, i) => (m.material.rotation += dt * 0.0035 * (i % 2 ? 1 : -1)));
      thienHa.forEach((g, i) => (g.material.rotation += dt * (0.012 + i * 0.005)));
    }
    he.forEach((h, i) =>
      h.hanh.forEach((p, k) => {
        const lamPhong = tang.tang >= 2 && (tang as { he: number; chom: number }).he === i && (tang as { chom: number }).chom === k + 1;
        const dich = p.r * (lamPhong ? 2.2 : reKhoa === `c:${i}:${k}` ? 1.35 : 1);
        p.thit.scale.setScalar(p.thit.scale.x + (dich - p.thit.scale.x) * (dungYen ? 1 : 0.15));
      }),
    );

    const quaNua = !bay || bay.ms <= 0 || (bayGio - bay.t0) / bay.ms > 0.55;
    const trongChom = tang.tang >= 2 && quaNua ? (tang as { he: number; chom: number }) : null;
    he.forEach((h, i) => {
      const o = trongChom?.he === i;
      h.nhom.visible = !trongChom || o;
      h.troi.forEach((x) => (x.visible = !o));
      h.duong.forEach((x) => (x.visible = !o));
      h.hanh.forEach((p, k) => (p.tam.visible = !o || k === trongChom.chom - 1));
    });
    quangHau.strength = trongChom ? 0.6 : 0.85;

    const m = muon(tang);
    let fov = FOV;
    if (bay) {
      const u = bay.ms <= 0 ? 1 : Math.min(1, (bayGio - bay.t0) / bay.ms);
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      dang.dich.lerpVectors(bay.tu.dich, m.dich, e);
      dang.xa = Math.exp(Math.log(bay.tu.xa) * (1 - e) + Math.log(m.xa) * e);
      let dn = m.ngang - bay.tu.ngang;
      dn = Math.atan2(Math.sin(dn), Math.cos(dn));
      dang.ngang = bay.tu.ngang + dn * e;
      dang.doc = bay.tu.doc + (m.doc - bay.tu.doc) * e;
      fov = FOV + Math.sin(Math.PI * u) * 17;
      if (u >= 1) {
        bay = null;
        if (tang.tang < 2) boChom();
        op.onToi();
      }
    } else {
      dang.dich.copy(m.dich);
      dang.xa = m.xa;
      dang.ngang = m.ngang;
      dang.doc = m.doc;
    }
    // khung hẹp hơn tỉ lệ thiết kế thì chòm sao co lại cho vừa phần trời bên phải mục lục
    chom?.nhom.scale.setScalar(Math.min(1, may.aspect / 1.95));
    const lac = dungYen || tang.tang >= 2 ? 0 : 1;
    const ngang = dang.ngang + keoThem.ngang + lac * Math.sin(thoi.value * 0.07) * 0.045;
    const doc = Math.max(-1.35, Math.min(1.35, dang.doc + keoThem.doc + lac * Math.sin(thoi.value * 0.05) * 0.02));
    const xa = dang.xa * keoThem.xa;
    may.position.set(Math.sin(ngang) * Math.cos(doc) * xa, Math.sin(doc) * xa, Math.cos(ngang) * Math.cos(doc) * xa).add(dang.dich);
    may.lookAt(dang.dich);
    if (Math.abs(may.fov - fov) > 0.02) {
      may.fov = fov;
      may.updateProjectionMatrix();
    }
    may.updateMatrixWorld();

    if (chom && tang.tang === 3) {
      const s = chom.sao[tang.sao];
      vong.visible = !!s;
      if (s) {
        s.sprite.getWorldPosition(vong.position);
        vong.scale.setScalar(11 * (dungYen ? 1 : 1 + 0.08 * Math.sin(thoi.value * 3)));
      }
    } else vong.visible = false;
    chom?.sao.forEach((s) => {
      const dich = reKhoa === `s:${s.ma}` ? 14 : 8;
      s.sprite.scale.setScalar(s.sprite.scale.x + (dich - s.sprite.scale.x) * (dungYen ? 1 : 0.2));
    });

    if (hau) hau.render(dt);
    else ve.render(canh, may);
    op.onKhung();

    // Máy yếu: sau 90 khung đầu mà trung bình dưới ~38 khung/giây thì bỏ quầng sáng hậu kỳ và hạ độ nét.
    if (!dungYen && cham.length < 90 && !bay) {
      cham.push(dt);
      if (cham.length === 90 && cham.reduce((a, b) => a + b, 0) / 90 > 0.026) {
        hau?.dispose();
        hau = null;
        tiLe = 1;
        doCo();
      }
    }
  };

  const lap = (t: number) => {
    raf = 0;
    if (!song || document.hidden) return;
    mot(t);
    if (!dungYen || bay) raf = requestAnimationFrame(lap);
  };
  const veLai = () => {
    if (sanSang && song && !raf && !document.hidden) {
      truoc = performance.now();
      raf = requestAnimationFrame(lap);
    }
  };

  /* ── chuột: kéo để quay quanh, cuộn để lại gần, bấm để bay ── */
  const tia = new THREE.Raycaster();
  const trung = (e: PointerEvent) => {
    const o = ve.domElement.getBoundingClientRect();
    tia.setFromCamera(new THREE.Vector2(((e.clientX - o.left) / o.width) * 2 - 1, -((e.clientY - o.top) / o.height) * 2 + 1), may);
    if (tang.tang >= 2) {
      const t = tia.intersectObjects(chom?.sao.map((s) => s.sprite) ?? [], false)[0];
      if (t) return t.object.userData as { v: ViTri; khoa: string };
    }
    const hop = vatBam.filter((o2) => {
      const v = o2.userData.v as ViTri;
      if (tang.tang === 0) return v.tang === 1;
      return v.tang === 2 && v.he === (tang as { he: number }).he;
    });
    return (tia.intersectObjects(hop, false)[0]?.object.userData as { v: ViTri; khoa: string } | undefined) ?? null;
  };
  let keo: { x: number; y: number; di: number } | null = null;
  const xuong = (e: PointerEvent) => {
    keo = { x: e.clientX, y: e.clientY, di: 0 };
    ve.domElement.setPointerCapture(e.pointerId);
  };
  const re = (e: PointerEvent) => {
    if (!keo) {
      const t = trung(e);
      ve.domElement.style.cursor = t ? 'pointer' : 'grab';
      const k = t?.khoa ?? null;
      if (k !== reKhoa) op.onRe(k);
      return;
    }
    const dx = e.clientX - keo.x;
    const dy = e.clientY - keo.y;
    keo = { x: e.clientX, y: e.clientY, di: keo.di + Math.abs(dx) + Math.abs(dy) };
    keoThem.ngang -= dx * 0.0042;
    keoThem.doc = Math.max(-1.5, Math.min(1.5, keoThem.doc + dy * 0.0032));
    ve.domElement.style.cursor = 'grabbing';
    veLai();
  };
  const len = (e: PointerEvent) => {
    const bam = keo && keo.di < 6;
    keo = null;
    ve.domElement.style.cursor = 'grab';
    if (!bam) return;
    const t = trung(e);
    if (t) op.onChon(t.v);
  };
  const cuon = (e: WheelEvent) => {
    e.preventDefault();
    keoThem.xa = Math.max(0.42, Math.min(2.1, keoThem.xa * Math.exp(e.deltaY * 0.0011)));
    veLai();
  };
  const el = ve.domElement;
  el.addEventListener('pointerdown', xuong);
  el.addEventListener('pointermove', re);
  el.addEventListener('pointerup', len);
  el.addEventListener('wheel', cuon, { passive: false });
  const hienLai = () => veLai();
  document.addEventListener('visibilitychange', hienLai);
  const hong = (e: Event) => {
    e.preventDefault();
    if (song) op.onHong();
  };
  el.addEventListener('webglcontextlost', hong);
  const theoCo = new ResizeObserver(() => {
    doCo();
    veLai();
  });
  theoCo.observe(khung);
  doCo();
  // hàm đặt tên (không gọi tại chỗ): TypeScript coi hàm gọi tại chỗ là mã thẳng hàng và tưởng `bay` luôn null
  const khoiDong = async () => {
    try {
      await lo.nung();
      if (!song) return;
      // dịch đúng biến thể sẽ dùng: cảnh vẽ vào bộ đệm của hậu kỳ, không vẽ thẳng ra màn
      ve.setRenderTarget(hau ? hau.readBuffer : null);
      const xong = ve.compileAsync(canh, may);
      ve.setRenderTarget(null);
      await xong;
    } catch {
      /* dịch trước hỏng thì khung đầu tự dịch, chỉ chậm hơn */
    }
    if (!song) return;
    sanSang = true;
    if (bay) bay.t0 = performance.now();
    veLai();
    ve.domElement.style.opacity = '1';
  };
  const daDich = khoiDong();

  return {
    toi(v, ms) {
      if (v.tang >= 2) dungChom(v as Extract<ViTri, { tang: 2 | 3 }>);
      const tu: May = { dich: dang.dich.clone(), xa: dang.xa * keoThem.xa, ngang: dang.ngang + keoThem.ngang, doc: dang.doc + keoThem.doc };
      keoThem.ngang = 0;
      keoThem.doc = 0;
      keoThem.xa = 1;
      tang = v;
      bay = { tu, t0: performance.now(), ms: dungYen ? 0 : ms };
      veLai();
    },
    ketThucBay() {
      if (bay) bay.ms = 0;
      veLai();
    },
    tienDo(moi) {
      tienDo = moi;
      he.forEach((h, i) => {
        const xong = moi[i];
        h.hanh.forEach((p, k) => {
          const du = !!xong && ds[i].chom[k].sao.every((s) => xong.has(s.no));
          let dai = p.tam.getObjectByName('xong');
          if (du && !dai) {
            dai = sprite(quangTex('#ffc53d', 0.04), 0.7, p.r * 6);
            dai.name = 'xong';
            p.tam.add(dai);
          } else if (!du && dai) p.tam.remove(dai);
        });
      });
      toMau();
      veLai();
    },
    re(k) {
      reKhoa = k;
      veLai();
    },
    tinh(b) {
      dungYen = b || op.dung;
      veLai();
    },
    chieu(khoa) {
      const [loai, a, b] = khoa.split(':');
      let co = true;
      if (loai === 'h') he[Number(a)].nhom.localToWorld(v3.set(0, -72, 0));
      else if (loai === 'c') {
        const p = he[Number(a)].hanh[Number(b)];
        p.tam.getWorldPosition(v3);
        v3.y -= p.r * 1.5;
      } else if (loai === 's') {
        const s = chom?.sao.find((x) => x.ma === a);
        if (s) {
          s.sprite.getWorldPosition(v3);
          v3.y -= 3.4;
        } else co = false;
      } else v3.set(...CHO_TRONG);
      v3.project(may);
      const x = (v3.x * 0.5 + 0.5) * rong;
      const y = (-v3.y * 0.5 + 0.5) * cao;
      return { x, y, hien: co && v3.z < 1 && x > 0 && x < rong && y > 0 && y < cao };
    },
    huy() {
      song = false;
      cancelAnimationFrame(raf);
      theoCo.disconnect();
      document.removeEventListener('visibilitychange', hienLai);
      el.removeEventListener('webglcontextlost', hong);
      el.remove();
      // Trang đi rồi nhưng shader có thể còn đang dịch: trả tài nguyên card SAU đó, không thì bộ thăm dò của three
      // hỏi vào vật liệu đã huỷ và ném lỗi.
      void daDich.finally(() => {
        boChom();
        lo.huy();
        canh.traverse((o) => {
          const g = o as THREE.Mesh;
          g.geometry?.dispose();
          const m = g.material as (THREE.Material & { map?: THREE.Texture }) | undefined;
          m?.map?.dispose();
          m?.dispose();
        });
        Object.values(saoTex).forEach((t) => t.dispose());
        hau?.dispose();
        ve.dispose();
        ve.forceContextLoss();
      });
    },
  };
}
