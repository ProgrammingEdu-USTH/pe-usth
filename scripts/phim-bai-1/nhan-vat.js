(() => {
  const { THREE: T, GLTFLoader, V } = L;
  const BO = {
    hips: 'DEF-hips',
    spine: 'DEF-spine001',
    chest: 'DEF-spine002',
    upperChest: 'DEF-spine003',
    neck: 'DEF-neck',
    head: 'DEF-head',
  };
  for (const [S, s] of [
    ['left', 'L'],
    ['right', 'R'],
  ]) {
    Object.assign(BO, {
      [S + 'Shoulder']: 'DEF-shoulder' + s,
      [S + 'UpperArm']: 'DEF-upper_arm' + s,
      [S + 'LowerArm']: 'DEF-forearm' + s,
      [S + 'Hand']: 'DEF-hand' + s,
      [S + 'UpperLeg']: 'DEF-thigh' + s,
      [S + 'LowerLeg']: 'DEF-shin' + s,
      [S + 'Foot']: 'DEF-foot' + s,
      [S + 'Toes']: 'DEF-toe' + s,
    });
  }
  const CHA = { spine: 'hips', chest: 'spine', upperChest: 'chest', neck: 'upperChest', head: 'neck' };
  for (const S of ['left', 'right'])
    Object.assign(CHA, {
      [S + 'Shoulder']: 'upperChest',
      [S + 'UpperArm']: S + 'Shoulder',
      [S + 'LowerArm']: S + 'UpperArm',
      [S + 'Hand']: S + 'LowerArm',
      [S + 'UpperLeg']: 'hips',
      [S + 'LowerLeg']: S + 'UpperLeg',
      [S + 'Foot']: S + 'LowerLeg',
      [S + 'Toes']: S + 'Foot',
    });
  const THU = [
    'hips',
    'spine',
    'chest',
    'upperChest',
    'neck',
    'head',
    ...['left', 'right'].flatMap((S) =>
      ['Shoulder', 'UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'Toes'].map((x) => S + x),
    ),
  ];
  const Y180 = new T.Quaternion(0, 1, 0, 0);
  async function dong() {
    const g = await new GLTFLoader().loadAsync('/a/AnimationLibrary_Godot_Standard.gltf');
    const r = g.scene,
      mx = new T.AnimationMixer(r),
      cl = {};
    for (const c of g.animations) cl[c.name] = c;
    const xg = {};
    for (const k in BO) {
      xg[k] = r.getObjectByName(BO[k]);
      if (!xg[k]) throw Error('thieu ' + BO[k]);
    }
    let act = null;
    const dat = (n, t) => {
      if (!act || act.getClip() !== cl[n]) {
        mx.stopAllAction();
        act = mx.clipAction(cl[n]);
        act.play();
      }
      act.time = ((t % cl[n].duration) + cl[n].duration) % cl[n].duration;
      mx.update(0);
      r.updateMatrixWorld(true);
    };
    dat('A_TPose', 0);
    const nghi = {},
      q = new T.Quaternion();
    for (const k in xg) nghi[k] = xg[k].getWorldQuaternion(new T.Quaternion()).invert();
    const hong = xg.hips.getWorldPosition(new T.Vector3());
    return {
      cl,
      tuThe(n, t) {
        dat(n, t);
        const w = {},
          o = {};
        for (const k of THU) {
          w[k] = xg[k].getWorldQuaternion(new T.Quaternion()).multiply(nghi[k]);
          w[k].premultiply(Y180).multiply(Y180);
        }
        for (const k of THU) o[k] = CHA[k] ? w[CHA[k]].clone().invert().multiply(w[k]) : w[k].clone();
        const p = xg.hips.getWorldPosition(new T.Vector3()).sub(hong).divideScalar(hong.y);
        o._p = new T.Vector3(-p.x, p.y, -p.z);
        return o;
      },
    };
  }
  async function nhanVat(file, doi) {
    const l = new GLTFLoader();
    l.register((x) => new V.VRMLoaderPlugin(x));
    const g = await l.loadAsync(file);
    const v = g.userData.vrm;
    V.VRMUtils.rotateVRM0(v);
    const tl = new T.TextureLoader();
    for (const [ten, f] of Object.entries(doi.anh || {})) {
      const t = await tl.loadAsync(f);
      t.colorSpace = T.SRGBColorSpace;
      t.flipY = false;
      v.scene.traverse((o) => {
        for (const m of [].concat(o.material || []))
          if (m.name.includes(ten)) {
            const cu = m.map;
            t.wrapS = cu.wrapS;
            t.wrapT = cu.wrapT;
            m.map = t;
            if (m.shadeMultiplyTexture) m.shadeMultiplyTexture = t;
            m.needsUpdate = true;
          }
      });
    }
    v.scene.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false;
        o.castShadow = true;
      }
      for (const m of [].concat(o.material || [])) doi.mau?.(m);
    });
    for (const j of v.springBoneManager.joints) {
      const o = j.settings;
      if (/Bust/.test(j.bone.name)) {
        o.stiffness = 4;
        o.dragForce = 1;
      } else if (/Skirt/.test(j.bone.name)) {
        o.dragForce = 0.4;
      } else {
        o.stiffness *= 1.5;
        o.dragForce = 0.62;
        o.gravityPower = 0.12;
      }
    }
    v.scene.traverse((o) => {
      if (!o.isMesh || ![].concat(o.material).some((m) => /Bottoms/.test(m.name))) return;
      const p = o.geometry.attributes.position,
        nn = o.geometry.attributes.normal,
        ix = o.geometry.index,
        da = new Set();
      const nh = o.geometry.groups.length
        ? o.geometry.groups.filter((g) => /Bottoms/.test(o.material[g.materialIndex].name))
        : [{ start: 0, count: ix.count }];
      for (const g of nh) for (let i = g.start; i < g.start + g.count; i++) da.add(ix.getX(i));
      for (const i of da) if (p.getY(i) > 0.9) p.setXYZ(i, p.getX(i) - nn.getX(i) * 0.02, p.getY(i), p.getZ(i) - nn.getZ(i) * 0.02);
      p.needsUpdate = true;
    });
    const n = (k) => v.humanoid.getNormalizedBoneNode(k);
    v.scene.updateMatrixWorld(true);
    const vao = v.scene.matrixWorld.clone().invert(),
      nghi = {};
    for (const k of Object.keys(v.humanoid.humanBones)) {
      const b = n(k);
      if (b) nghi[k] = b.getWorldPosition(new T.Vector3()).applyMatrix4(vao);
    }
    const hong = n('hips').position.clone();
    const co = (x, y) => {
      const a = x.clone().normalize(),
        c = new T.Vector3().crossVectors(a, y).normalize(),
        b = new T.Vector3().crossVectors(c, a);
      return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a, b, c));
    };
    const TR = new T.Vector3(0, 0, -1),
      XU = new T.Vector3(0, -1, 0);
    const tg = (k) => {
      v.scene.updateMatrixWorld(true);
      return n(k).getWorldQuaternion(new T.Quaternion()).premultiply(v.scene.getWorldQuaternion(new T.Quaternion()).invert());
    };
    return {
      v,
      n,
      nghi,
      dat(p, tl = 1) {
        for (const k of THU) n(k)?.quaternion.copy(p[k]);
        n('hips')
          .position.copy(hong)
          .addScaledVector(p._p, hong.y * tl);
      },
      quay(k, x, y, z) {
        n(k).quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(x, y, z)));
      },
      tay(S, dich, ngon, long, khuyu, w = 1) {
        v.scene.updateMatrixWorld(true);
        const inv = v.scene.matrixWorld.clone().invert(),
          qi = v.scene.getWorldQuaternion(new T.Quaternion()).invert();
        const D = dich.clone().applyMatrix4(inv),
          F = ngon.clone().applyQuaternion(qi),
          P = long.clone().applyQuaternion(qi),
          K = khuyu.clone().applyQuaternion(qi);
        const A = n(S + 'UpperArm')
          .getWorldPosition(new T.Vector3())
          .applyMatrix4(inv);
        const l1 = nghi[S + 'UpperArm'].distanceTo(nghi[S + 'LowerArm']),
          l2 = nghi[S + 'LowerArm'].distanceTo(nghi[S + 'Hand']);
        const u = D.clone().sub(A);
        let d = Math.min(u.length(), (l1 + l2) * 0.995);
        const thieu = u.length() - d;
        u.normalize();
        const x = (l1 * l1 + d * d - l2 * l2) / (2 * d),
          h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
        const kk = K.clone().addScaledVector(u, -K.dot(u)).normalize();
        const E = A.clone().addScaledVector(u, x).addScaledVector(kk, h),
          H = A.clone().addScaledVector(u, d);
        const dU = E.clone().sub(A).normalize(),
          dL = H.clone().sub(E).normalize();
        const nn = new T.Vector3().crossVectors(dU, dL).normalize();
        const r0 = nghi[S + 'LowerArm']
            .clone()
            .sub(nghi[S + 'UpperArm'])
            .normalize(),
          n0 = new T.Vector3().crossVectors(r0, TR).normalize();
        const B0 = co(r0, n0).invert();
        const qU = co(dU, nn).multiply(B0),
          qL = co(dL, nn).multiply(B0);
        const qH = co(F, P).multiply(co(r0, XU).invert());
        const rel = qL.clone().invert().multiply(qH);
        const proj = new T.Vector3(rel.x, rel.y, rel.z).dot(r0);
        const tw = new T.Quaternion(r0.x * proj, r0.y * proj, r0.z * proj, rel.w).normalize();
        if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w);
        const nua = new T.Quaternion().slerp(tw, 0.55);
        qL.multiply(nua);
        const qs = tg(S + 'Shoulder');
        const lU = qs.invert().multiply(qU),
          lL = qU.clone().invert().multiply(qL),
          lH = qL.clone().invert().multiply(qH);
        n(S + 'UpperArm').quaternion.slerp(lU, w);
        n(S + 'LowerArm').quaternion.slerp(lL, w);
        n(S + 'Hand').quaternion.slerp(lH, w);
        return thieu;
      },
      ngon(S, c, cai = 0.3, xoe = 0) {
        const s = S === 'left' ? 1 : -1;
        const r0 = nghi[S + 'LowerArm']
          .clone()
          .sub(nghi[S + 'UpperArm'])
          .normalize();
        const ax = new T.Vector3().crossVectors(r0, XU).normalize();
        ['Index', 'Middle', 'Ring', 'Little'].forEach((f, i) => {
          const g = Array.isArray(c) ? c[i] : c;
          ['Proximal', 'Intermediate', 'Distal'].forEach((j, m) => {
            const b = n(S + f + j);
            if (b) b.quaternion.setFromAxisAngle(ax, g * [1, 1.15, 0.75][m] * (1 + i * 0.06));
            if (b && m === 0) b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(XU, s * xoe * (i - 1.3) * -1));
          });
        });
        const xuoi = new T.Vector3(-1, 0, 0),
          kh = new T.Vector3().crossVectors(TR, r0).normalize();
        ['Metacarpal', 'Proximal', 'Distal'].forEach((j, m) => {
          const b = n(S + 'Thumb' + j);
          if (b)
            b.quaternion
              .setFromAxisAngle(xuoi, cai * [0.85, 0.25, 0.1][m])
              .multiply(new T.Quaternion().setFromAxisAngle(kh, cai * [0.05, 0.22, 0.35][m]));
        });
      },
      dauNgon(k, dai) {
        const b = n(k),
          p = b.parent,
          w = b.getWorldPosition(new T.Vector3()),
          q = p.getWorldPosition(new T.Vector3());
        return w.clone().addScaledVector(w.clone().sub(q).normalize(), dai);
      },
      tg,
    };
  }
  window.NV = { dong, nhanVat, THU };
})();
