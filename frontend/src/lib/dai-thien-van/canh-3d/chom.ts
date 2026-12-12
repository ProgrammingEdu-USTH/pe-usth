/** Chòm sao bài học: mỗi bài một ngôi sao. Dựng khi máy sắp bay tới chặng, đặt trước hành tinh, quay mặt về máy. */
import * as THREE from 'three';

import { duongSao, khoaLop, type HeVT, type ViTri } from '../vu-tru';
import { FOV, anhTex, quangTex, sprite, tamVe } from './chung';

type Chom = { khoa: string; nhom: THREE.Group; sao: { sprite: THREE.Sprite; no: number; ma: string }[] };
/** Chỗ đứng và hướng nhìn mà máy quay sẽ có ở tầng Chòm. */
type Ngam = { dich: THREE.Vector3; ngang: number; doc: number };

export function boChomSao(canh: THREE.Scene, ds: HeVT[]) {
  const saoTex = { chua: quangTex('#6fa8ff', 0.2), xong: quangTex('#ffb52e', 0.24), ke: quangTex('#ff7ac8', 0.3) };
  const [c, g] = tamVe(128);
  g.strokeStyle = '#ffe08a';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.stroke();
  const vong = sprite(anhTex(c), 0.95, 1);
  vong.visible = false;
  canh.add(vong);
  let chom: Chom | null = null;
  let tienDo: (ReadonlySet<number> | null)[] = ds.map(() => null);

  const toMau = () => {
    if (!chom) return;
    const iHe = Number(chom.khoa.split(':')[1]);
    const xong = tienDo[iHe];
    const keTiep = xong && xong.size > 0 ? ds[iHe].chom.flatMap((x) => x.sao).find((s) => !xong.has(s.no))?.no : undefined;
    for (const s of chom.sao) {
      s.sprite.material.map = xong?.has(s.no) ? saoTex.xong : s.no === keTiep ? saoTex.ke : saoTex.chua;
      s.sprite.material.needsUpdate = true;
    }
  };
  const bo = () => {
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

  return {
    /** Gọi lại với cùng một chặng thì giữ nguyên chòm đang có. */
    dung(v: Extract<ViTri, { tang: 2 | 3 }>, ngam: Ngam) {
      const khoa = khoaLop(v);
      if (chom?.khoa === khoa) return;
      bo();
      const nhom = new THREE.Group();
      nhom.position.copy(ngam.dich);
      nhom.rotation.set(-ngam.doc, ngam.ngang, 0, 'YXZ');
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
    },
    bo,
    datTienDo(moi: (ReadonlySet<number> | null)[]) {
      tienDo = moi;
      toMau();
    },
    /** Các ngôi sao đang có, để dò chuột. */
    vatBam: () => chom?.sao.map((s) => s.sprite) ?? [],
    /** Ngôi thứ `i`, hoặc ngôi mang mã `ma`; không có thì `null`. */
    viTri(i: number | string, vao: THREE.Vector3): THREE.Vector3 | null {
      const s = typeof i === 'number' ? chom?.sao[i] : chom?.sao.find((x) => x.ma === i);
      return s ? s.sprite.getWorldPosition(vao) : null;
    },
    /** Mỗi khung: co chòm theo khung hẹp, vòng đánh dấu bài đang chọn, sao đang rê phình ra. */
    khung(tang: ViTri, reKhoa: string | null, dungYen: boolean, thoi: number, tiLeKhung: number) {
      // khung hẹp hơn tỉ lệ thiết kế thì chòm sao co lại cho vừa phần trời bên phải mục lục
      chom?.nhom.scale.setScalar(Math.min(1, tiLeKhung / 1.95));
      const s = tang.tang === 3 ? chom?.sao[tang.sao] : undefined;
      vong.visible = !!s;
      if (s) {
        s.sprite.getWorldPosition(vong.position);
        vong.scale.setScalar(11 * (dungYen ? 1 : 1 + 0.08 * Math.sin(thoi * 3)));
      }
      chom?.sao.forEach((x) => {
        const dich = reKhoa === `s:${x.ma}` ? 14 : 8;
        x.sprite.scale.setScalar(x.sprite.scale.x + (dich - x.sprite.scale.x) * (dungYen ? 1 : 0.2));
      });
    },
    huy() {
      bo();
      Object.values(saoTex).forEach((t) => t.dispose());
    },
  };
}
