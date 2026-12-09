/** Bốn hệ: mặt trời, các hành tinh (mỗi hành tinh là một chặng) trên quỹ đạo, và vùng bấm vô hình của từng thứ. */
import * as THREE from 'three';

import type { HeVT, ViTri } from '../vu-tru';
import { CHO_HE, MAU, hat, quangTex, sprite } from './chung';
import { hanhTinhTex, type Lo } from './lo-ve';
import { khiQuyenMat, matTroiMat, vanhTex } from './mat';
import { truongSao } from './sao';

export type Hanh = { tam: THREE.Group; thit: THREE.Mesh; r: number };
export type He = { nhom: THREE.Group; quay: THREE.Group; hanh: Hanh[]; quang: THREE.Sprite; cho: THREE.Vector3; troi: THREE.Object3D[]; duong: THREE.Object3D[] };

export function dungHe(canh: THREE.Scene, ds: HeVT[], lo: Lo, thoi: { value: number }, coSao: { value: number }): { he: He[]; vatBam: THREE.Mesh[] } {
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
  return { he, vatBam };
}
