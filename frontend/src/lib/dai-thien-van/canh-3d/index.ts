/**
 * BẦU TRỜI 3D của Vũ trụ khoá học (three.js). Nạp LƯỜI: chỉ màn rộng, máy vẽ nổi (`may-ve-duoc.ts`) mới tải mô-đun này.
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

import type { HeVT, ViTri } from '../vu-tru';
import { boChomSao } from './chom';
import { CHO_TRONG, FOV, quangTex, sprite } from './chung';
import { dungHe } from './he';
import { loVe } from './lo-ve';
import { dungNen } from './nen';
import { boDieuToc, boNhipVe } from '../nhip';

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
  /** Thôi 3D giữa chừng (mất ngữ cảnh WebGL, hoặc máy không theo nổi): trang quay về bản đồ phẳng. */
  onHong(): void;
};

/** Cột mục lục phủ bên trái: dời tâm ngắm sang giữa vùng trời còn lại. */
const LECH_NGANG = 0.132;

type May = { dich: THREE.Vector3; xa: number; ngang: number; doc: number };

/**
 * Hậu kỳ có shader riêng mà `compileAsync(canh)` không thấy: để chúng tự dịch ở khung đầu thì trang đứng khoảng 0,4 s
 * đúng lúc bầu trời hiện (đo 09/12 trên card tích hợp). Dịch sẵn đúng biến thể: quầng sáng vẽ vào bộ đệm; xuất màu vẽ
 * ra màn, với đúng hai `define` mà OutputPass tự đặt ở lần vẽ đầu (khác đi thì nó dịch lại từ đầu).
 */
function dichHauKy(ve: THREE.WebGLRenderer, dem: THREE.WebGLRenderTarget, quang: UnrealBloomPass, xuat: OutputPass) {
  const may = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const hinh = new THREE.PlaneGeometry(2, 2);
  hinh.deleteAttribute('normal'); // tam giác phủ màn của hậu kỳ không có pháp tuyến; có là three dịch một biến thể khác
  const canhCua = (ds: THREE.Material[]) => new THREE.Scene().add(...ds.map((m) => new THREE.Mesh(hinh, m)));
  ve.setRenderTarget(dem);
  const a = ve.compileAsync(canhCua([quang.materialHighPassFilter, ...quang.separableBlurMaterials, quang.compositeMaterial, quang.blendMaterial]), may);
  ve.setRenderTarget(null);
  xuat.material.defines = { SRGB_TRANSFER: '', ACES_FILMIC_TONE_MAPPING: '' };
  const b = ve.compileAsync(canhCua([xuat.material]), may);
  return Promise.all([a, b]).finally(() => hinh.dispose());
}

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
  const nen = dungNen(canh, lo, thoi, coSao);
  const { he, vatBam } = dungHe(canh, ds, lo, thoi, coSao);
  const chom = boChomSao(canh, ds);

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
    // tâm chòm: nhích về phía máy, sang trái và lên trên hành tinh — hành tinh phóng lớn làm phông, lệch phải phía dưới
    tam.addScaledVector(vao.setY(0).normalize(), 62);
    tam.x -= Math.cos(gocNgang) * 62;
    tam.z += Math.sin(gocNgang) * 62;
    tam.y += 34;
    if (v.tang === 2) return { dich: tam, xa: 150, ngang: gocNgang, doc: 0.16 };
    return { dich: chom.viTri(v.sao, new THREE.Vector3()) ?? tam, xa: 86, ngang: gocNgang, doc: 0.16 };
  };

  let reKhoa: string | null = null;
  let dungYen = op.dung;
  let raf = 0;
  let truoc = performance.now();
  let song = true;
  let sanSang = false;
  const v3 = new THREE.Vector3();

  /* ── hậu kỳ: quầng sáng; máy không theo nổi thì bỏ ── */
  let hau: EffectComposer | null = new EffectComposer(ve);
  hau.addPass(new RenderPass(canh, may));
  const quangHau = new UnrealBloomPass(new THREE.Vector2(256, 128), 0.85, 0.72, 0.58);
  hau.addPass(quangHau);
  const xuat = new OutputPass();
  hau.addPass(xuat);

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

  const doNhip = boDieuToc((bac) => {
    if (bac === 2) {
      op.onHong();
      return;
    }
    quangHau.dispose();
    hau?.dispose();
    hau = null;
    tiLe = 1;
    doCo();
  });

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
      nen.troi(dt);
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
        if (tang.tang < 2) chom.bo();
        op.onToi();
      }
    } else {
      dang.dich.copy(m.dich);
      dang.xa = m.xa;
      dang.ngang = m.ngang;
      dang.doc = m.doc;
    }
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

    chom.khung(tang, reKhoa, dungYen, thoi.value, may.aspect);

    if (hau) hau.render(dt);
    else ve.render(canh, may);
    op.onKhung();

    if (!dungYen && !bay && nhipVe.deu()) doNhip(dt);
  };

  const nhipVe = boNhipVe(ve.getContext() as WebGL2RenderingContext);
  const lap = (t: number) => {
    raf = 0;
    if (!song || document.hidden) return;
    if (nhipVe.ban(t)) {
      raf = requestAnimationFrame(lap);
      return;
    }
    mot(t);
    nhipVe.daVe(t);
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
      const t = tia.intersectObjects(chom.vatBam(), false)[0];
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
      await Promise.all([xong, hau && dichHauKy(ve, hau.readBuffer, quangHau, xuat)]);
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
      // dựng chòm TRƯỚC khi bay, ở đúng chỗ máy sẽ ngắm (tầng Sao bay tới một ngôi của nó)
      if (v.tang >= 2) {
        const s = v as Extract<ViTri, { tang: 2 | 3 }>;
        he[s.he].nhom.updateWorldMatrix(true, true);
        chom.dung(s, muon({ tang: 2, he: s.he, chom: s.chom }));
      }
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
      chom.datTienDo(moi);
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
        if (chom.viTri(a, v3)) v3.y -= 3.4;
        else co = false;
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
        lo.huy();
        chom.huy();
        canh.traverse((o) => {
          const g = o as THREE.Mesh;
          g.geometry?.dispose();
          const m = g.material as (THREE.Material & { map?: THREE.Texture }) | undefined;
          m?.map?.dispose();
          m?.dispose();
        });
        quangHau.dispose();
        hau?.dispose();
        ve.dispose();
        ve.forceContextLoss();
      });
    },
  };
}
