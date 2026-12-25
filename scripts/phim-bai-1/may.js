(() => {
  const { THREE: T, V } = L;
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const kep = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
    mj = (x) => {
      x = kep(x);
      return x * x * x * (10 - 15 * x + 6 * x * x);
    },
    doan = (t, a, b) => mj((t - a) / (b - a)),
    tron = (a, b, u) => a + (b - a) * u,
    giu = (t, a, b, c, d) => doan(t, a, b) * (1 - doan(t, c, d));
  const moc = (ks) => (t) => {
    let i = 0;
    while (i < ks.length - 1 && t >= ks[i + 1][0]) i++;
    if (i === ks.length - 1 || t <= ks[i][0]) return ks[i][1];
    return tron(ks[i][1], ks[i + 1][1], mj((t - ks[i][0]) / (ks[i + 1][0] - ks[i][0])));
  };
  const Y = 0.9,
    MUC = '#2a1620',
    PH = 'BVP';
  const vai = (w, h, f) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    f(c.getContext('2d'));
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const bac = new T.DataTexture(new Uint8Array([120, 120, 120, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1);
  bac.needsUpdate = true;
  const mau = (c, map) => new T.MeshToonMaterial({ color: c, map: map || null, gradientMap: bac });
  const vien = (m, day = 0.0022) => {
    const mt = new T.MeshBasicMaterial({ color: MUC, side: T.BackSide });
    mt.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normalize(normal)*${day.toFixed(5)};`);
    };
    m.add(new T.Mesh(m.geometry, mt));
    return m;
  };
  const hop = (w, h, d, r, mt, day) => {
    const m = new T.Mesh(new L.RoundedBoxGeometry(w, h, d, 4, r), mt);
    m.castShadow = m.receiveShadow = true;
    return vien(m, day);
  };
  const dat = (o, x, y, z) => {
    o.position.set(x, y, z);
    return o;
  };
  const thanCoc = vai(8, 256, (c) => {
    c.fillStyle = '#fff6ea';
    c.fillRect(0, 0, 8, 256);
    c.fillStyle = '#d8794c';
    c.fillRect(0, 92, 8, 44);
  });
  const gCoc = new T.LatheGeometry(
      [
        [0, 0],
        [0.021, 0],
        [0.024, 0.003],
        [0.029, 0.03],
        [0.031, 0.056],
        [0.0305, 0.0585],
        [0.0285, 0.0575],
        [0.0275, 0.05],
        [0, 0.05],
      ].map((a) => new T.Vector2(...a)),
      30,
    ),
    gQuai = new T.TorusGeometry(0.0135, 0.0038, 10, 18, Math.PI * 1.25),
    gCa = new T.CircleGeometry(0.0282, 28),
    gBot = new T.RingGeometry(0.012, 0.022, 24);
  function coc() {
    const g = new T.Group();
    const than = new T.Mesh(gCoc, mau('#fff', thanCoc));
    than.castShadow = than.receiveShadow = true;
    g.add(vien(than, 0.0018));
    const quai = vien(new T.Mesh(gQuai, mau('#fff6ea')), 0.0018);
    quai.rotation.z = -Math.PI * 0.62;
    quai.position.set(0.032, 0.031, 0);
    quai.castShadow = true;
    g.add(quai);
    const ca = new T.Mesh(gCa, mau('#5a3020'));
    ca.rotation.x = -Math.PI / 2;
    ca.position.y = 0.0515;
    g.add(ca);
    const bot = new T.Mesh(gBot, new T.MeshBasicMaterial({ color: '#a8754f', transparent: true, opacity: 0.55 }));
    bot.rotation.x = -Math.PI / 2;
    bot.position.y = 0.0519;
    g.add(bot);
    return g;
  }
  const vanGo = vai(512, 256, (c) => {
    c.fillStyle = '#8a5638';
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 70; i++) {
      c.strokeStyle = `rgba(${i % 2 ? '60,30,20' : '190,130,90'},.16)`;
      c.lineWidth = 1 + ((i * 7) % 5) * 0.4;
      c.beginPath();
      const y = (i * 97) % 256;
      c.moveTo(0, y);
      c.bezierCurveTo(170, y + 8, 340, y - 8, 512, y + 4);
      c.stroke();
    }
  });
  const CR = 0.092,
    CC = 0.18;
  const OX = 0.073,
    OZ = 0.066,
    TC = 0.82;
  function khay(cot, hang) {
    const g = new T.Group(),
      go = mau('#fff', vanGo),
      w = cot * OX + 0.03,
      d = hang * OZ + 0.03;
    g.add(dat(hop(w, 0.01, d, 0.004, go), 0, 0.028, 0));
    for (const [x, z, a, b] of [
      [0, d / 2 - 0.005, w, 0.012],
      [0, -d / 2 + 0.005, w, 0.012],
      [w / 2 - 0.004, 0, 0.012, d],
      [-w / 2 + 0.004, 0, 0.012, d],
    ])
      g.add(dat(hop(a, 0.026, b, 0.004, go), x, 0.038, z));
    for (const x of [-w * 0.3, w * 0.3]) g.add(dat(hop(0.03, 0.024, d * 0.88, 0.004, go), x, 0.012, 0));
    g.add(dat(hop(0.12, 0.03, 0.016, 0.004, mau('#6d402b')), 0, 0.045, -d / 2 - 0.012));
    const cac = [];
    for (let i = 0; i < cot * hang; i++) {
      const c = coc();
      c.scale.setScalar(TC);
      c.position.set(((i % cot) - (cot - 1) / 2) * OX, 0.033, (Math.floor(i / cot) - (hang - 1) / 2) * OZ);
      c.rotation.y = -0.35 + 0.13 * (i % 3);
      c.userData.g = c.position.clone();
      g.add(c);
      cac.push(c);
    }
    g.userData = { w, d, cac, the: V3(0, 0.04 + CC / 2, -d / 2 - 0.012) };
    return g;
  }
  function hopTen(ten, m0) {
    const g = new T.Group(),
      m = mau(m0),
      w = 0.2,
      h = 0.08,
      d = 0.13,
      e = 0.008;
    for (const [a, b, c, x, y, z] of [
      [w, e, d, 0, e / 2, 0],
      [w, h, e, 0, h / 2, d / 2],
      [w, h, e, 0, h / 2, -d / 2],
      [e, h, d, w / 2, h / 2, 0],
      [e, h, d, -w / 2, h / 2, 0],
    ])
      g.add(dat(hop(a, b, c, 0.003, m), x, y, z));
    const nh = new T.Mesh(
      new T.PlaneGeometry(0.172, 0.058),
      new T.MeshBasicMaterial({
        map: vai(688, 232, (c) => {
          c.fillStyle = '#fdf3dd';
          c.strokeStyle = MUC;
          c.lineWidth = 12;
          c.beginPath();
          c.roundRect(8, 8, 672, 216, 20);
          c.fill();
          c.stroke();
          c.fillStyle = '#33202a';
          const cs = ten.length > 8 ? 116 : ten.length > 6 ? 134 : 150;
          c.font = `600 ${cs}px ui-monospace,monospace`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(ten, 344, 118);
        }),
        transparent: true,
      }),
    );
    g.add(dat(nh, 0, 0.041, d / 2 + e / 2 + 0.0032));
    return g;
  }
  const kho = {};
  const vaiSo = (so) =>
    (kho[so] ??= vai(368, 720, (c) => {
      c.fillStyle = '#fff3d6';
      c.fillRect(0, 0, 368, 720);
      c.strokeStyle = '#e6cfa4';
      c.lineWidth = 9;
      c.strokeRect(18, 18, 332, 684);
      c.fillStyle = '#e6cfa4';
      c.beginPath();
      c.arc(184, 56, 13, 0, 7);
      c.fill();
      c.fillStyle = '#33202a';
      const cs = so.length > 3 ? 150 : so.length > 2 ? 190 : 270;
      c.font = `600 ${cs}px ${PH}`;
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillText(so, 184, 262 + cs * 0.36);
    }));

  function the() {
    const mt = new T.MeshToonMaterial({ map: vaiSo(''), gradientMap: bac });
    const m = vien(
      new T.Mesh(
        new T.BoxGeometry(CR, CC, 0.0016),
        [0, 1, 2, 3, 4, 5].map((i) => (i === 4 ? mt : mau('#e6cfa4'))),
      ),
      0.0017,
    );
    m.castShadow = true;
    m.userData.so = (s) => {
      if (mt.map !== vaiSo(s)) {
        mt.map = vaiSo(s);
        mt.needsUpdate = true;
      }
    };
    return m;
  }
  function mayTinh() {
    const g = new T.Group(),
      lac = new T.Group();
    g.add(
      dat(hop(0.22, 0.012, 0.17, 0.005, mau('#6b5872')), 0, 0.006, -0.01),
      dat(hop(0.06, 0.24, 0.02, 0.005, mau('#6b5872')), 0, 0.13, -0.079),
      lac,
    );
    lac.position.y = 0.185;
    lac.add(dat(hop(0.42, 0.27, 0.06, 0.018, mau('#cfbfba')), 0, 0.135, 0));
    lac.add(
      dat(hop(0.13, 0.01, 0.036, 0.004, mau('#3a2838')), 0, 0.27, 0),
      dat(hop(0.13, 0.012, 0.02, 0.004, mau('#3a2838')), 0, 0.004, 0.024),
    );
    const c = document.createElement('canvas');
    c.width = 880;
    c.height = 500;
    const tx = new T.CanvasTexture(c);
    tx.colorSpace = T.SRGBColorSpace;
    tx.anisotropy = 8;
    const vienMan = new T.Mesh(new T.PlaneGeometry(0.386, 0.226), new T.MeshBasicMaterial({ color: '#241420' }));
    lac.add(dat(vienMan, 0, 0.142, 0.0322));
    const man = new T.Mesh(new T.PlaneGeometry(0.374, 0.2125), new T.MeshBasicMaterial({ map: tx }));
    lac.add(dat(man, 0, 0.142, 0.0332));
    g.userData = {
      lac,
      man,
      ve(f) {
        const x = c.getContext('2d');
        f(x, 880, 500);
        tx.needsUpdate = true;
      },
    };
    return g;
  }
  const vaiTien = vai(256, 150, (c) => {
    c.fillStyle = '#7fc08d';
    c.fillRect(0, 0, 256, 150);
    c.strokeStyle = '#2f6b48';
    c.lineWidth = 10;
    c.strokeRect(12, 12, 232, 126);
    c.fillStyle = '#e9f7df';
    c.beginPath();
    c.arc(128, 75, 48, 0, 7);
    c.fill();
    c.fillStyle = '#1f5136';
    c.font = `600 62px ${PH}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('15', 128, 80);
  });
  const DAY = 0.0062;
  function toTien() {
    const x = mau('#5fa574'),
      m = new T.Mesh(new T.BoxGeometry(0.105, 0.0045, 0.062), [x, x, mau('#fff', vaiTien), x, x, x]);
    m.castShadow = m.receiveShadow = true;
    return vien(m, 0.0011);
  }
  function nganKeo() {
    const g = new T.Group(),
      m = mau('#54476a'),
      t = mau('#3a3049');
    g.add(dat(hop(0.4, 0.008, 0.2, 0.003, t), 0, 0.004, 0));
    for (const [a, b, c, x, y, z] of [
      [0.4, 0.075, 0.01, 0, 0.0375, 0.1],
      [0.4, 0.09, 0.01, 0, 0.045, -0.1],
      [0.01, 0.08, 0.2, 0.2, 0.04, 0],
      [0.01, 0.08, 0.2, -0.2, 0.04, 0],
      [0.006, 0.05, 0.19, 0.066, 0.03, 0],
      [0.006, 0.05, 0.19, -0.066, 0.03, 0],
    ])
      g.add(dat(hop(a, b, c, 0.003, m), x, y, z));
    const c = document.createElement('canvas');
    c.width = 1000;
    c.height = 170;
    const tx = new T.CanvasTexture(c);
    tx.colorSpace = T.SRGBColorSpace;
    tx.anisotropy = 8;
    const bien = new T.Mesh(new T.PlaneGeometry(0.37, 0.0629), new T.MeshBasicMaterial({ map: tx, transparent: true }));
    g.add(dat(bien, 0, 0.038, 0.1062));
    let cu = null;
    g.userData = {
      bien,
      so(s) {
        if (s === cu) return;
        cu = s;
        const x = c.getContext('2d');
        x.clearRect(0, 0, 1000, 170);
        x.fillStyle = '#fdf3dd';
        x.strokeStyle = MUC;
        x.lineWidth = 8;
        x.beginPath();
        x.roundRect(6, 18, 430, 134, 18);
        x.fill();
        x.stroke();
        x.fillStyle = '#33202a';
        x.font = `600 84px ${PH}`;
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.fillText('ngăn kéo', 221, 88);
        x.fillStyle = '#1b2a2c';
        x.beginPath();
        x.roundRect(470, 8, 520, 154, 18);
        x.fill();
        x.stroke();
        x.fillStyle = '#9ff0c8';
        x.font = `600 118px ${PH}`;
        x.textAlign = 'right';
        if (s) x.fillText(s, 955, 90);
        tx.needsUpdate = true;
      },
      cho: (i) => V3(((i % 3) - 1) * 0.131, 0.011 + Math.floor(i / 3) * DAY, (Math.floor(i / 3) % 2) * 0.006),
      tien: [],
    };
    return g;
  }

  window.dungPhim = async ({ w, h }) => {
    await document.fonts.load(`600 40px ${PH}`, 'cốc ấy ữ');
    const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.setSize(w, h);
    r.shadowMap.enabled = true;
    r.shadowMap.type = T.PCFSoftShadowMap;
    const s = new T.Scene();
    s.background = new T.Color('#3b2a3f');
    const D = await NV.dong();
    const N = await NV.nhanVat('/m/Sendagaya_Shino.vrm', {
      anh: { Tops: '/anh/ao.webp', AccessoryNeck: '/anh/no.webp', Bottoms: '/anh/vay.webp' },
      mau: (m) => {
        if (/HAIR/.test(m.name) && m.color) {
          m.color.set('#70483b');
          m.shadeColorFactor?.set('#3a2230');
        } else if (/SKIN/.test(m.name) && m.shadeColorFactor) m.shadeColorFactor.set('#e9a798');
        else if (/CLOTH/.test(m.name) && m.shadeColorFactor) m.shadeColorFactor.set('#a98a9c');
        if (m.matcapFactor) m.matcapFactor.set(/HAIR/.test(m.name) ? '#3a2a26' : '#000');
        if (m.parametricRimColorFactor) {
          m.parametricRimColorFactor.set('#6b4326');
          m.parametricRimFresnelPowerFactor = 4.5;
        }
      },
    });
    const goc = new T.Group(),
      tam = new T.Object3D();
    s.add(tam);
    for (const j of N.v.springBoneManager.joints) j.center = tam;
    goc.add(N.v.scene);
    s.add(goc);
    const anh = await new T.ImageLoader().loadAsync('/anh/nen.webp');
    const nen = vai(2400, 1160, (c) => {
      c.drawImage(anh, 0, 0);
      c.filter = 'blur(1.6px)';
      c.fillStyle = '#2b4847';
      c.fillRect(772, 274, 226, 154);
      c.textAlign = 'center';
      c.fillStyle = '#e9dcc0';
      c.font = `600 32px ${PH}`;
      c.fillText('hôm nay', 885, 316);
      c.fillStyle = '#ffdca6';
      c.font = `600 38px ${PH}`;
      c.fillText('mỗi cốc', 885, 364);
      c.fillText('15 nghìn', 885, 410);
    });
    const px = 430,
      cx = 1290,
      cy = 330,
      wx = (X) => (X - cx) / px,
      wy = (Yy) => 1.5 - (Yy - cy) / px;
    const mTuong = new T.MeshBasicMaterial({ map: nen });
    const tuong = new T.Mesh(new T.PlaneGeometry(2400 / px, 1160 / px), mTuong);
    tuong.position.set(wx(1200), wy(580), -1.6);
    s.add(tuong);
    const cMua = document.createElement('canvas');
    cMua.width = 440;
    cMua.height = 400;
    const tMua = new T.CanvasTexture(cMua);
    tMua.colorSpace = T.SRGBColorSpace;
    const mua = new T.Mesh(new T.PlaneGeometry(438 / px, 398 / px), new T.MeshBasicMaterial({ map: tMua, transparent: true }));
    mua.position.set(wx(1878 + 219), wy(178 + 199), -1.59);
    mua.visible = false;
    s.add(mua);
    const matQuay = vai(2048, 1024, (c) => {
      c.fillStyle = '#a8653f';
      c.fillRect(0, 0, 2048, 1024);
      let q = 7;
      const rd = () => (q = (q * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 6; k++) {
        const y = k * 171;
        c.fillStyle = ['#ad6a42', '#a4613b', '#b06d45', '#a7643e', '#ab683f', '#a05d39'][k];
        c.fillRect(0, y, 2048, 171);
        for (let i = 0; i < 34; i++) {
          c.strokeStyle = `rgba(${i % 3 ? '92,44,30' : '214,146,98'},${0.08 + rd() * 0.1})`;
          c.lineWidth = 1 + rd() * 3;
          c.beginPath();
          const z = y + rd() * 171;
          c.moveTo(-10, z);
          c.bezierCurveTo(600, z + 14 * rd(), 1300, z - 14 * rd(), 2060, z + 6);
          c.stroke();
        }
        c.fillStyle = 'rgba(58,26,24,.55)';
        c.fillRect(0, y, 2048, 4);
      }
    });
    const quay = new T.Mesh(
      new T.BoxGeometry(4, 0.05, 0.62),
      [0, 1, 2, 3, 4, 5].map((i) => (i === 2 ? new T.MeshLambertMaterial({ map: matQuay }) : mau('#7a4530'))),
    );
    quay.position.set(0, Y - 0.025, 0.13 + 0.31);
    quay.receiveShadow = true;
    s.add(quay);
    const chan = new T.Mesh(new T.PlaneGeometry(6, 1.2), mau('#5d3426'));
    chan.position.set(0, Y - 0.65, 0.72);
    s.add(chan);
    const den = new T.DirectionalLight('#ffdcae', 2.7);
    den.position.set(-1.1, 3, 1.9);
    den.target.position.set(0, 1, 0.2);
    den.castShadow = true;
    den.shadow.mapSize.set(2048, 2048);
    Object.assign(den.shadow.camera, { left: -1.6, right: 1.6, top: 1.2, bottom: -1.2, near: 0.5, far: 6 });
    den.shadow.radius = 5;
    den.shadow.bias = -0.0006;
    den.shadow.normalBias = 0.012;
    const bau = new T.HemisphereLight('#d9b6d8', '#8d5a50', 1.15);
    s.add(den, den.target, bau);
    const cam = new T.PerspectiveCamera(20, w / h, 0.1, 20),
      mat = new T.Object3D();
    s.add(mat);
    if (N.v.lookAt) N.v.lookAt.target = mat;
    const mat3 = [];
    N.v.scene.traverse((o) => {
      if (o.morphTargetInfluences?.length > 30) mat3.push(o);
    });
    const coBan = (F, P) => {
      const f = F.clone().normalize(),
        n = V3(0, 0, 0).crossVectors(f, P).normalize(),
        q = V3(0, 0, 0).crossVectors(n, f);
      return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(f, q, n));
    };
    const nganTay = (S, c, cai) => {
      const g = cai >= 0.8 && !Array.isArray(c) ? (cai - 0.8) / 0.2 : 0;
      const a = Array.isArray(c) ? c : [1, 1.02, 1.05, 1.1].map((k, i) => c * tron(k, [0.95, 1.05, 1.5, 1.7][i], g));
      N.ngon(S, a, cai, 0.06 * (1 - g));
    };
    const XN = V3(-0.12, -0.74, 0.66),
      XP = V3(-0.2, -0.64, -0.74),
      NN = V3(-0.52, -0.42, 0.74),
      NP = V3(-0.3, -0.78, -0.55);
    const lech = {};
    {
      N.dat(D.tuThe('Idle_Loop', 0));
      for (const [S, d] of [
        ['left', 1],
        ['right', -1],
      ]) {
        const p = V3(d * 0.2, 1.15, 0.28),
          F = V3(XN.x * d, XN.y, XN.z).normalize(),
          P = V3(XP.x * d, XP.y, XP.z);
        N.tay(S, p, F, P, V3(d * 0.75, -0.75, -0.35));
        nganTay(S, 0.52, 1);
        N.v.scene.updateMatrixWorld(true);
        const k = N.dauNgon(S + 'IndexDistal', 0.016).lerp(N.dauNgon(S + 'ThumbDistal', 0.016), 0.5);
        const w0 = N.n(S + 'Hand').getWorldPosition(V3(0, 0, 0));
        lech[S] = k.sub(w0).applyQuaternion(coBan(F, P).invert());
      }
    }
    const TU = {
      nghi: (d, x, k) => ({
        p: V3(x + d * (k.r ?? 0.27), Y + 0.03, k.z ?? 0.17),
        F: V3(-d * 0.32, -0.08, 0.94),
        P: V3(0, -1, -0.08),
        c: 0.15,
        cai: 0.1,
      }),
      kep: (d, x, k) => {
        const n = k.n ?? 0,
          F = XN.clone().lerp(NN, n),
          P = XP.clone().lerp(NP, n);
        F.x *= d;
        P.x *= d;
        const q = typeof k.p === 'function' ? k.p() : k.p;
        const m = k.mo ?? 0;
        const W = q.clone().sub(lech[d > 0 ? 'left' : 'right'].clone().applyQuaternion(coBan(F, P)));
        W.y += m * 0.03;
        return { p: W, F, P, c: tron(0.52, 0.26, m), cai: tron(1, 0.4, m) };
      },
      khay: (d, x, k) => {
        const K = k.K,
          u = K.userData;
        const F = V3(-d * 0.5, -0.2, 0.84).normalize(),
          P = V3(-d * 0.12, 0.98, 0.1).normalize();
        const g = V3(d * (u.w / 2 - 0.042), 0.012, 0.03).addScaledVector(F, -0.152);
        return { p: K.localToWorld(g), F: F.applyQuaternion(K.quaternion), P: P.applyQuaternion(K.quaternion), c: 0.05, cai: 0.55 };
      },
      day: (d, x, k) => {
        const q = typeof k.p === 'function' ? k.p() : k.p;
        return {
          p: q.clone().add(V3(d * 0.018, 0.045, -0.1)),
          F: V3(-d * 0.16, -0.3, 0.93),
          P: V3(-d * 0.96, -0.12, -0.2),
          c: 0.14,
          cai: 0.1,
        };
      },
      chi: (d, x, k) => {
        const q = typeof k.p === 'function' ? k.p() : k.p;
        const F = V3(-d * 0.25, -0.62, 0.74).normalize();
        return {
          p: q
            .clone()
            .addScaledVector(F, -0.185)
            .add(V3(0, 0.02, 0)),
          F,
          P: V3(-d * 0.25, -0.72, -0.62),
          c: [0.06, 1.15, 1.3, 1.4],
          cai: 0.75,
        };
      },
      ngua: (d, x, k) => ({
        p: V3(x + d * (k.r ?? 0.29), k.y ?? 1.1, k.z ?? 0.2),
        F: V3(d * 0.45, 0.12, 0.88),
        P: V3(-d * 0.2, 0.97, -0.2),
        c: 0.2,
        cai: 0.12,
      }),
      cam: (d, x, k) => ({
        p: V3(x + d * (k.r ?? 0.062), k.y ?? 1.205, k.z ?? 0.2),
        F: V3(-d * 0.3, 0.94, -0.02),
        P: V3(-d * 0.42, -0.1, -0.9),
        c: [0.42, 1.15, 1.35, 1.4],
        cai: 0.45,
      }),
      nguc: (d, x, k) => ({ p: V3(x + d * 0.06, 1.165, 0.2), F: V3(-d * 0.78, 0.55, 0.12), P: V3(-d * 0.1, -0.2, -1), c: 0.7, cai: 0.4 }),
      namTay: (d, x, k) => ({
        p: V3(x + d * (k.r ?? 0.17), k.y ?? 1.23, 0.2),
        F: V3(-d * 0.12, 0.93, 0.3),
        P: V3(-d * 0.9, -0.05, -0.4),
        c: 1.45,
        cai: 1.1,
      }),
      vo: (d, x, k) => ({
        p: V3(x + d * (0.036 + (k.r ?? 0)), (k.y ?? 1.135) - (k.r ?? 0) * 0.25, 0.215),
        F: V3(-d * 0.2, 0.9, 0.38),
        P: V3(-d * 0.97, -0.12, 0.02),
        c: 0.16,
        cai: 0.12,
      }),
      buong: (d, x) => ({ p: V3(x + d * 0.2, 0.92, -0.02), F: V3(0, -1, 0.1), P: V3(-d, 0, 0), c: 0.3, cai: 0.2 }),
    };
    const tuTay = (d, x, k) => {
      const o = TU[k.the](d, x, k);
      if (k.c !== undefined) o.c = k.c;
      if (k.cai !== undefined) o.cai = k.cai;
      if (k.them) o.p.add(k.them);
      return o;
    };
    const mang = (c) => (Array.isArray(c) ? c : null);
    function tayTai(d, ks, t, xT) {
      let i = 0;
      while (i < ks.length - 1 && t >= ks[i + 1].t) i++;
      const a = ks[i],
        b = ks[Math.min(i + 1, ks.length - 1)];
      const x = xT(t);
      const A = tuTay(d, x, a);
      if (a === b || t <= a.t) return A;
      const B = tuTay(d, x, b);
      const u0 = b.tu ?? a.t,
        u = mj((t - u0) / (b.t - u0));
      const o = { p: A.p.clone().lerp(B.p, u) };
      o.p.y += (b.cong || 0) * Math.sin(Math.PI * u);
      o.p.z += (b.ra || 0) * Math.sin(Math.PI * u);
      const q = coBan(A.F, A.P).slerp(coBan(B.F, B.P), u);
      o.F = V3(1, 0, 0).applyQuaternion(q);
      o.P = V3(0, 1, 0).applyQuaternion(q);
      const cA = mang(A.c) || [A.c, A.c, A.c, A.c],
        cB = mang(B.c) || [B.c, B.c, B.c, B.c];
      o.c = mang(A.c) || mang(B.c) ? cA.map((v, j) => tron(v, cB[j], u)) : tron(A.c, B.c, u);
      o.cai = tron(A.cai, B.cai, u);
      return o;
    }
    const chuyen = (ds, t) => {
      let i = 0;
      while (i < ds.length - 1 && t >= ds[i + 1].t) i++;
      return [i, ds[i]];
    };

    const nhom = new T.Group();
    s.add(nhom);
    const API = {
      T,
      V3,
      Y,
      s,
      nhom,
      cam,
      N,
      kep,
      mj,
      doan,
      tron,
      giu,
      moc,
      khay,
      hopTen,
      the,
      mayTinh,
      nganKeo,
      toTien,
      coc,
      mua,
      cMua,
      tMua,
      mTuong,
      den,
      bau,
      dat,
      CC,
    };
    let C = null,
      st = null;
    const kepO = {};
    function thaLong(so) {
      const w0 = st.nho;
      w0[so] ??= {};
      return w0[so];
    }
    function xepThe(o, ds, t) {
      const f = (j) => {
        const e = ds[j];
        if (e.tay) {
          const k = kepO[e.tay];
          const q = new T.Quaternion().setFromEuler(new T.Euler(e.rx ?? -0.07, e.ry ?? 0, e.rz ?? 0));
          return { p: k.clone().add(V3(e.dx ?? 0, -(CC / 2 - 0.017), 0).applyQuaternion(q)), q };
        }
        const p = typeof e.o === 'function' ? e.o(t) : e.o;
        return { p: p.clone(), q: new T.Quaternion().setFromEuler(new T.Euler(e.rx ?? 0, e.ry ?? 0, e.rz ?? 0)) };
      };
      const [i, e] = chuyen(ds, t);
      const n = st.nho,
        id = o.uuid;
      n[id] ??= { i: -1 };
      const z = n[id];
      if (z.i !== i) {
        if (z.i >= 0) z.tu = { p: o.position.clone(), q: o.quaternion.clone() };
        z.i = i;
      }
      const b = f(i);
      o.visible = !e.an;
      const dai = e.trong ?? 0.12;
      if (z.tu && i > 0) {
        const u0 = kep((t - e.t) / dai),
          u = e.roi ? u0 * u0 : mj(u0);
        o.position.copy(z.tu.p).lerp(b.p, u);
        if (e.cong) o.position.y += Math.sin(Math.PI * u0) * e.cong;
        o.quaternion.copy(z.tu.q).slerp(b.q, u);
        if (e.roi && u0 >= 1) {
          const v = t - e.t - dai;
          o.position.y += 0.006 * Math.exp(-v * 14) * Math.abs(Math.sin(v * 28));
        }
      } else {
        o.position.copy(b.p);
        o.quaternion.copy(b.q);
      }
      if (e.so !== undefined) o.userData.so(e.so);
    }
    function datCanh(c) {
      while (nhom.children.length) nhom.remove(nhom.children[0]);
      C = c(API);
      st = { nho: {}, dau: { x: 0, y: 0, vx: 0, vy: 0 }, matP: V3(0, 1.4, 2), t: -1 };
      const n = Math.round((C.dai + 0.4) * 30) + 1,
        raw = [],
        ngang = [];
      kepO.left = V3(0, 1, 0);
      kepO.right = V3(0, 1, 0);
      for (let i = 0; i < n; i++) {
        const t = i / 30;
        C.truoc?.(t);
        const x = C.x(t),
          yaw = C.yaw?.(t) || 0;
        let m = 0,
          sb = 0;
        if (Math.abs(yaw) < 0.35)
          for (const [S, d, ks] of [
            ['left', 1, C.trai],
            ['right', -1, C.phai],
          ]) {
            const o = tayTai(d, ks, t, C.x);
            const v = o.p.clone().sub(V3(x + d * 0.108, 1.3, 0));
            const ex = Math.max(0, v.length() - 0.4);
            m = Math.max(m, ex * Math.max(0.35, v.z / v.length() + 0.15) * 3.1);
            sb += ex * (v.x / v.length()) * 5;
          }
        raw.push(kep(m, 0, 0.95));
        ngang.push(kep(sb, -1, 1));
      }
      const no = raw.map((_, i) => Math.max(...raw.slice(Math.max(0, i - 3), i + 4)));
      const min = (a, g = 5) =>
        a.map((_, i) => {
          let q = 0,
            z = 0;
          for (let j = -12; j <= 12; j++) {
            const k = Math.exp((-j * j) / (2 * g * g)),
              v = a[kep(i + j, 0, a.length - 1)];
            q += v * k;
            z += k;
          }
          return q / z;
        });
      C._c = min(no);
      C._sb = min(ngang);
    }
    const lay = (a, t) => a[kep(Math.round(t * 30), 0, a.length - 1)];
    function dat0(t, dt) {
      C.truoc?.(t);
      const x = C.x(t),
        di = C.di?.(t) || 0,
        yaw = C.yaw?.(t) || 0;
      const A = D.tuThe('Walk_Formal_Loop', t * 0.92 + 0.2),
        I = D.tuThe('Idle_Loop', t * 0.9 + (C.pha || 0)),
        NOI = D.tuThe('Idle_Talking_Loop', t + 0.2);
      const P = {};
      let nl = 0;
      for (const [a, b] of C.noi || []) nl = Math.max(nl, giu(t, a - 0.15, a + 0.35, b, b + 0.4));
      for (const k of NV.THU) {
        P[k] = I[k].clone().slerp(A[k], di);
        if (nl && /spine|chest|Chest|neck|head/.test(k)) P[k].slerp(NOI[k], nl * 0.7);
      }
      P._p = I._p.clone().lerp(A._p, di);
      N.dat(P, 1);
      goc.position.set(x, 0, 0);
      tam.position.set(x * 0.82, 0, 0);
      tam.updateMatrixWorld(true);
      goc.rotation.y = yaw;
      const c = lay(C._c, t) + 0.02 + (C.cui?.(t) || 0),
        sb = lay(C._sb, t) + (C.ngang?.(t) || 0);
      N.quay('spine', -c * 0.42, sb * 0.05, -sb * 0.09);
      N.quay('chest', -c * 0.36, sb * 0.13, -sb * 0.08);
      N.quay('upperChest', -c * 0.22, sb * 0.08, 0);
      N.quay('hips', -c * 0.12, 0, 0);
      N.n('hips').position.z += c * 0.05;
      N.n('hips').position.x += sb * 0.03;
      goc.updateMatrixWorld(true);
      const thieu = [];
      for (const [S, d, ks] of [
        ['left', 1, C.trai],
        ['right', -1, C.phai],
      ]) {
        const o = tayTai(d, ks, t, C.x);
        thieu.push(N.tay(S, o.p, o.F, o.P, V3(d * 0.75, -0.75, -0.35).applyQuaternion(goc.quaternion)));
        nganTay(S, o.c, o.cai);
      }
      goc.updateMatrixWorld(true);
      for (const S of ['left', 'right']) kepO[S] = N.dauNgon(S + 'IndexDistal', 0.016).lerp(N.dauNgon(S + 'ThumbDistal', 0.016), 0.5);
      C.vat(t, xepThe, kepO);
      nhom.updateMatrixWorld(true);
      const cs = chuyen(C.may, t)[1],
        u = mj(kep((t - cs.t) / ((cs.den ?? cs.t + 3) - cs.t)));
      const moi = st.may !== cs;
      st.may = cs;
      cam.fov = cs.f ?? 20;
      cam.updateProjectionMatrix();
      cam.position.set(...cs.p);
      const nh = V3(...cs.n);
      if (cs.p2) cam.position.lerp(V3(...cs.p2), u);
      if (cs.n2) nh.lerp(V3(...cs.n2), u);
      cam.lookAt(nh);
      cam.updateMatrixWorld(true);
      const g = chuyen(C.nhin, t)[1].v;
      const Vn = g === 'M' ? cam.position.clone().add(V3(0, 0.02, 0)) : typeof g === 'function' ? g(t) : g;
      if (moi && st.t >= 0 && false) st.matP.copy(Vn);
      st.matP.lerp(Vn, 1 - Math.exp(-dt * 22));
      mat.position.copy(st.matP);
      goc.updateMatrixWorld(true);
      const hd = N.n('head')
          .getWorldPosition(V3(0, 0, 0))
          .add(V3(0, 0.06, 0)),
        dv = Vn.clone().sub(hd);
      const ty = Math.atan2(dv.x, dv.z) - goc.rotation.y,
        tx = Math.atan2(dv.y, Math.hypot(dv.x, dv.z));
      const my = kep(ty, -1.15, 1.15) * 0.72,
        mx = kep(tx, -0.6, 0.3) * 0.45,
        q = st.dau;
      for (const [p, vv, m] of [
        ['x', 'vx', mx],
        ['y', 'vy', my],
      ]) {
        const a = (m - q[p]) * 62 - q[vv] * 14.2;
        q[vv] += a * dt;
        q[p] += q[vv] * dt;
      }
      const nx = q.x + c * 0.9,
        ng = C.nghieng?.(t) || 0;
      let gg = 0;
      for (const a of C.gat || [])
        if (t > a && t < a + 0.62) gg += Math.sin(((t - a) / 0.62) * Math.PI * 2) * -0.06 * Math.sin(((t - a) / 0.62) * Math.PI);
      N.quay('neck', (nx + gg) * 0.4, q.y * 0.4 - sb * 0.1, ng * 0.4 + sb * 0.07);
      N.quay('head', (nx + gg) * 0.6, q.y * 0.6 - sb * 0.16, ng * 0.6 + sb * 0.1);
      const E = N.v.expressionManager;
      const chop = (C.chop || []).reduce(
        (m, a) => Math.max(m, t > a - 0.03 && t < a + 0.17 ? Math.sin(kep((t - a + 0.03) / 0.2) * Math.PI) : 0),
        0,
      );
      E.setValue('blink', kep(chop * 1.25));
      const vui = C.vui(t),
        lo = C.lo?.(t) || 0;
      const am = ['aa', 'ih', 'ou', 'ee', 'oh'],
        mieng = {};
      for (const [a, b] of C.noi || [])
        for (let k = 0, z = a; z < b; k++, z += 0.165) {
          const v = am[(k * 7 + k * k * 3) % 5],
            g0 = 0.24 + 0.26 * (((k * 37) % 11) / 11);
          if (k % 7 === 6) continue;
          mieng[v] = Math.max(mieng[v] || 0, g0 * Math.max(0, 1 - Math.abs(t - z - 0.08) / 0.13));
        }
      for (const a of am) E.setValue(a, mieng[a] || 0);
      E.setValue('sad', lo * 0.55);
      N.v.update(dt);
      for (const f of mat3) {
        const a = f.morphTargetInfluences;
        a[7] = vui * 0.55;
        a[6] = vui * 0.5;
        a[25] = vui * 0.9;
        a[15] = vui * 0.16 * (1 - chop);
        a[21] = vui * 0.35;
      }
      C.sau?.(t);
      st.t = t;
      return thieu;
    }
    return {
      r,
      s,
      cam,
      API,
      datCanh,
      dat: dat0,
      get C() {
        return C;
      },
      kepO,
      ve() {
        r.render(s, cam);
        return r.domElement;
      },
    };
  };
})();
