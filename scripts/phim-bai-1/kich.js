(() => {
  const buocVao = (u) => {
    u = Math.max(0, Math.min(1, u));
    return u < 0.62 ? u * 1.245 : 0.772 + 0.228 * (1 - Math.pow(1 - (u - 0.62) / 0.38, 2.1));
  };
  const XT = 0.655,
    ZT = 0.3;
  const GIAY = { 'mo-man': 10.6, cong: 8, cat: 15, nhanh: 13.4, 'dem-hai': 7, 'lo-ra': 9.6, dem: 3.5, 'dem-khop': 1.6, 'dem-lech': 1.6 };
  const RIENG = (m) => `600 ${m}px ui-monospace,monospace`;
  function manHinh(x, w, h, t, { to = '', nho = '', loi = false, mo = 1, go = 1, con = true, rung = 0, mat = 0, ai = '' } = {}) {
    const nen = loi ? ['#51283a', '#3b1c2b'] : ['#265050', '#173235'];
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, nen[0]);
    g.addColorStop(1, nen[1]);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.05)';
    x.beginPath();
    x.moveTo(60, 0);
    x.lineTo(330, 0);
    x.lineTo(150, h);
    x.lineTo(-120, h);
    x.fill();
    const c = loi ? '#ffb09a' : '#a8f5d2';
    x.strokeStyle = x.fillStyle = c;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.globalAlpha = mo;
    if (ai) {
      x.textAlign = 'left';
      x.textBaseline = 'middle';
      x.font = RIENG(58);
      x.globalAlpha = 0.8 * mo;
      x.fillText(ai, 46, 66);
      x.globalAlpha = mo;
    }
    if (mat) {
      const nh = Math.max(0.12, 1 - Math.max(0, 1 - Math.abs(((t * 0.9) % 1) - 0.5) * 16)),
        m = Math.abs(Math.sin(t * 13)) * mat;
      for (const u of [-1, 1]) {
        x.beginPath();
        x.roundRect(w / 2 + u * 150 - 32, h * 0.45 - 62 * nh, 64, 124 * nh, 32);
        x.fill();
      }
      x.lineWidth = 20;
      x.beginPath();
      x.ellipse(w / 2, h * 0.7, 58, 14 + 26 * m, 0, 0, Math.PI * (m > 0.25 ? 2 : 1));
      m > 0.25 ? x.fill() : x.stroke();
    } else if (to) {
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = RIENG(nho ? 210 : 250);
      x.fillText(to, w / 2, h * (nho ? 0.6 : 0.53));
      if (nho) {
        x.textAlign = 'left';
        x.font = RIENG(58);
        x.globalAlpha = 0.75 * mo;
        x.fillText(nho, 46, 70);
      }
    } else if (nho) {
      x.textAlign = 'left';
      x.textBaseline = 'middle';
      x.font = RIENG(98);
      const s = nho.slice(0, Math.ceil(nho.length * go));
      x.fillText(s, 48, h * 0.42);
      if (con && (t * 1.7) % 1 < 0.6) {
        const k = x.measureText(s).width;
        x.fillRect(58 + k, h * 0.42 - 46, 16, 88);
      }
      x.lineWidth = 16;
      x.globalAlpha = 0.35 * mo;
      x.beginPath();
      x.moveTo(60, h * 0.72);
      x.lineTo(330, h * 0.72);
      x.moveTo(380, h * 0.72);
      x.lineTo(540, h * 0.72);
      x.stroke();
    } else {
      x.lineWidth = 34;
      x.beginPath();
      x.moveTo(110, 130 + rung);
      x.lineTo(210, 225 + rung);
      x.lineTo(110, 320 + rung);
      x.stroke();
      if (!con || (t * 1.3) % 1 < 0.62) {
        x.fillRect(270, 290 - rung * 2, 170, 34);
      }
    }
    x.globalAlpha = 1;
  }
  function chung(A) {
    const { T, V3, Y, nhom, the, hopTen, mayTinh, nganKeo, khay, doan } = A;
    const them = (...o) => {
      nhom.add(...o);
      return o[0];
    };
    return {
      them,
      hop: (ten, mau, x, z = 0.38) => {
        const h = them(hopTen(ten, mau));
        h.position.set(x, Y, z);
        h.userData.khe = V3(x, Y + 0.008 + A.CC / 2, z);
        h.userData.mieng = V3(x, Y + 0.008 + A.CC + 0.05, z);
        return h;
      },
      the: () => them(the()),
      may: (x = XT, z = ZT) => {
        const m = them(mayTinh());
        m.position.set(x, Y, z);
        m.rotation.y = -0.12;
        m.updateMatrixWorld(true);
        m.userData.khe = V3(x, Y + 0.185 + 0.27 + 0.012 + A.CC * 0.5 - 0.02, z);
        return m;
      },
      keo: (x, z = 0.36) => {
        const k = them(nganKeo());
        k.position.set(x, Y, z);
        k.userData.so('');
        return k;
      },
      khay: (c, h) => them(khay(c, h)),
      nay: (o, t, t0, b = 0.05) => {
        const v = t - t0,
          k = v > 0 ? Math.exp(-v * 11) * Math.sin(v * 34) : 0;
        o.scale.set(1 + k * b * 0.6, 1 - k * b, 1 + k * b * 0.6);
      },
    };
  }
  const lacMay = (m, t, ds) => {
    let a = 0,
      b = 0;
    for (const [t0, bx, by, tat = 5] of ds) {
      const v = t - t0;
      if (v > 0) {
        a += bx * Math.exp(-tat * v) * Math.sin(15 * v);
        b += by * Math.abs(Math.exp(-tat * v) * Math.sin(11 * v));
      }
    }
    m.userData.lac.rotation.z = a;
    m.userData.lac.position.y = 0.185 + b;
  };
  const KEO = 0.13,
    TX = -0.05;
  const PHIM = {
    'mo-man': (A) => {
      const { V3, Y, doan, tron, mj, giu, kep } = A,
        B = chung(A),
        K1 = B.khay(4, 3),
        K2 = B.khay(3, 3),
        c1 = B.the(),
        c2 = B.the();
      c1.userData.so('12');
      c2.userData.so('9');
      const S = 3.95,
        D1 = -0.19,
        D2 = 0.17;
      const T2 = S + 0.0;
      const x = (t) =>
        t < S
          ? tron(-1.0, -0.15, buocVao(t / 1.6))
          : tron(1.5, 0.13, buocVao((t - S) / 1.95)) + (t > 7.7 ? -0.12 * mj((t - 7.7) / 0.9) : 0);
      const di = (t) => (t < S ? 1 - doan(t, 1.5, 2.1) : 1 - doan(t, S + 1.4, S + 2));
      const yaw = (t) => (t < S ? (1 - doan(t, 1.2, 2.3)) * 1.2 : -(1 - doan(t, S + 1.1, S + 2.2)) * 1.2);
      const dat = (K, t, t0, dich) => {
        const y = yaw(t),
          X = x(t),
          mang = V3(0, 1.0, 0.265)
            .applyAxisAngle(V3(0, 1, 0), y)
            .add(V3(X, 0, 0));
        mang.y += Math.sin(t * 11.5) * 0.004 * di(t);
        const u = doan(t, t0, t0 + 0.85);
        K.position.copy(mang).lerp(dich, u);
        K.position.y = tron(mang.y, dich.y, mj(kep((t - t0 - 0.05) / 0.8))) + 0.012 * Math.sin(Math.PI * u);
        K.rotation.y = y * (1 - u);
        K.rotation.z = Math.sin(t * 5.6) * 0.006 * di(t);
        K.updateMatrixWorld(true);
      };
      const P1 = V3(D1, Y + 0.002, 0.33),
        P2 = V3(D2, Y + 0.002, 0.33);
      const roiTay = (K, t0) => [
        { t: t0 + 0.95, the: 'khay', K },
        { t: t0 + 1.2, the: 'khay', K, them: V3(0, 0.02, -0.03), c: 0.14, cai: 0.3 },
        { t: t0 + 1.85, the: 'nghi' },
      ];
      const vun = [K1, K2];
      return {
        dai: GIAY['mo-man'],
        x,
        di,
        yaw,
        truoc: (t) => {
          if (t < S) dat(K1, t, 2.15, P1);
          else {
            K1.position.copy(P1);
            K1.rotation.set(0, 0, 0);
            K1.updateMatrixWorld(true);
            dat(K2, t, S + 2.05, P2);
          }
          K2.visible = c2.visible = t >= S;
        },
        trai: [
          { t: 0, the: 'khay', K: K1 },
          ...roiTay(K1, 2.15).slice(0, 3),
          { t: S - 0.001, the: 'nghi' },
          { t: S, the: 'khay', K: K2 },
          ...roiTay(K2, S + 2.05),
          { t: 8.1, the: 'nghi' },
          { t: 8.75, the: 'nghi', r: 0.2, cong: 0.02 },
        ],
        phai: [
          { t: 0, the: 'khay', K: K1 },
          ...roiTay(K1, 2.15).slice(0, 3),
          { t: S - 0.001, the: 'nghi' },
          { t: S, the: 'khay', K: K2 },
          ...roiTay(K2, S + 2.05),
          { t: 7.95, the: 'nghi' },
          { t: 8.75, the: 'cam', ra: 0.05 },
        ],
        vat: (t) => {
          for (const [K, c] of [
            [K1, c1],
            [K2, c2],
          ]) {
            c.position.copy(K.localToWorld(K.userData.the.clone()));
            c.quaternion.copy(K.quaternion);
            const v = t - (K === K1 ? 3 : S + 2.9),
              k = v > 0 ? Math.exp(-v * 12) * Math.sin(v * 40) * 0.0025 : 0;
            K.userData.cac.forEach((o, i) => {
              o.position.y = 0.033 + Math.max(0, k * (1 + (i % 3) * 0.4));
            });
          }
        },
        may: [
          { t: 0, p: [-0.1, 1.42, 2.75], n: [-0.1, 1.16, 0.1], p2: [-0.08, 1.42, 2.5], n2: [-0.08, 1.17, 0.1], den: 3.9, f: 21 },
          { t: S, p: [0.14, 1.42, 2.72], n: [0.1, 1.16, 0.1], p2: [0.0, 1.42, 2.5], n2: [0.0, 1.17, 0.1], den: 7.6, f: 21 },
          { t: 7.75, p: [0.02, 1.36, 2.1], n: [0.0, 1.2, 0.1], p2: [0.01, 1.36, 2.0], n2: [-0.005, 1.205, 0.1], den: 10.6, f: 21 },
        ],
        nhin: [
          { t: 0, v: V3(1.6, 1.4, 2.6) },
          { t: 1, v: 'M' },
          { t: 1.9, v: () => K1.position },
          { t: 3.05, v: 'M' },
          { t: S, v: V3(-1.6, 1.35, 2.4) },
          { t: S + 1.1, v: 'M' },
          { t: S + 1.9, v: () => K2.position },
          { t: S + 3.0, v: () => V3(D1, 1, 0.3) },
          { t: 7.75, v: () => V3(-0.2, 1.0, 0.4) },
          { t: 8.35, v: () => V3(0.2, 1.0, 0.4) },
          { t: 8.95, v: V3(-0.5, 1.75, 1.6) },
          { t: 9.6, v: 'M' },
        ],
        vui: (t) => 0.4 + giu(t, 2.9, 3.3, 3.8, 3.95) * 0.25 - giu(t, 8.2, 8.8, 9.5, 9.9) * 0.25 + doan(t, 9.6, 10) * 0.25,
        nghieng: (t) => giu(t, 8.4, 9.1, 10.4, 11) * -0.13,
        noi: [[8.0, 10.1]],
        chop: [0.7, 1.9, 3.1, S + 1.1, S + 1.9, 7.0, 8.35, 8.95, 9.6],
        gat: [],
        hoi: () => [...K1.userData.cac, ...(K2.visible ? K2.userData.cac : [])],
        loc: (t) => (t < S ? 'sang' : t < 7.75 ? 'chieu' : 'toi'),
      };
    },

    cong: (A) => {
      const { V3, Y, doan, tron, mj, giu, kep } = A,
        B = chung(A),
        K1 = B.khay(4, 3),
        K2 = B.khay(3, 3),
        c1 = B.the(),
        c2 = B.the(),
        M = B.may();
      c1.userData.so('12');
      c2.userData.so('9');
      const a1 = -0.19,
        a2 = 0.17,
        b1 = -0.15,
        b2 = b1 + (K1.userData.w + K2.userData.w) / 2 + 0.002;
      const X1 = (t) => tron(a1, b1, doan(t, 0.55, 1.4)),
        X2 = (t) => tron(a2, b2, doan(t, 0.55, 1.4));
      const dinh = (K, X) => () => V3(X, Y + 0.04 + A.CC - 0.017, 0.33 + K.userData.the.z);
      const G = V3(0.02, 1.225, 0.27),
        GT = 0.026;
      const TM = 3.3;
      const x = (t) => tron(0, 0.42, doan(t, 4.4, 5.15)) - 0.02 * doan(t, 6.6, 7.2);
      const khe = M.userData.khe;
      const tren = (y) => V3(khe.x - GT * 0 + 0.0, khe.y + A.CC / 2 - 0.017 + y, khe.z);
      return {
        dai: GIAY.cong,
        x,
        truoc: (t) => {
          K1.position.set(X1(t), Y + 0.002, 0.33);
          K2.position.set(X2(t), Y + 0.002, 0.33);
          K1.updateMatrixWorld(true);
          K2.updateMatrixWorld(true);
        },
        phai: [
          { t: 0, the: 'nghi' },
          { t: 0.5, the: 'day', p: () => V3(K1.position.x - K1.userData.w / 2 + 0.02, Y, 0.27) },
          { t: 1.5, the: 'day', p: () => V3(K1.position.x - K1.userData.w / 2 + 0.02, Y, 0.27) },
          { t: 1.95, the: 'kep', mo: 1, p: dinh(K1, b1) },
          { t: 2.15, the: 'kep', p: dinh(K1, b1) },
          { t: 2.3, the: 'kep', p: dinh(K1, b1) },
          { t: TM - 0.05, the: 'kep', n: 0.9, p: G.clone().add(V3(-GT, 0, 0.003)), cong: 0.03 },
          { t: TM + 0.25, the: 'kep', n: 0.9, p: G.clone().add(V3(-GT, 0, 0.003)) },
          { t: TM + 0.45, the: 'kep', n: 0.9, mo: 1, p: G.clone().add(V3(-GT - 0.05, 0.0, -0.01)) },
          { t: 4.3, the: 'nghi' },
          { t: 9, the: 'nghi' },
        ],
        trai: [
          { t: 0, the: 'nghi' },
          { t: 0.5, the: 'day', p: () => V3(K2.position.x + K2.userData.w / 2 - 0.02, Y, 0.27) },
          { t: 1.5, the: 'day', p: () => V3(K2.position.x + K2.userData.w / 2 - 0.02, Y, 0.27) },
          { t: 1.95, the: 'kep', mo: 1, p: dinh(K2, b2) },
          { t: 2.15, the: 'kep', p: dinh(K2, b2) },
          { t: 2.3, the: 'kep', p: dinh(K2, b2) },
          { t: TM - 0.05, the: 'kep', n: 0.9, p: G.clone().add(V3(GT, 0, 0)), cong: 0.03 },
          { t: 4.1, the: 'kep', n: 0.9, p: G.clone().add(V3(GT, 0, 0)) },
          { t: 4.95, the: 'kep', n: 0.35, p: () => tren(0.1), cong: 0.03, ra: 0.04 },
          { t: 5.4, the: 'kep', n: 0.35, p: () => tren(0.0) },
          { t: 5.6, the: 'kep', n: 0.35, mo: 1, p: () => tren(0.03) },
          { t: 6.4, the: 'nghi', r: 0.13, z: 0.04 },
          { t: 9, the: 'nghi', r: 0.13, z: 0.04 },
        ],
        vat: (t, xep) => {
          const th = (K) => () => K.localToWorld(K.userData.the.clone());
          xep(
            c1,
            [
              { t: 0, o: th(K1) },
              { t: 2.15, tay: 'right', dx: 0 },
              { t: 2.4, tay: 'right', dx: 0, ry: 0.0 },
              { t: TM, an: 1, tay: 'right' },
            ],
            t,
          );
          const lech = GT * doan(t, 2.6, TM);
          if (c1.visible) c1.position.x += lech;
          xep(
            c2,
            [
              { t: 0, o: th(K2) },
              { t: 2.15, tay: 'left' },
              { t: 5.42, o: khe, trong: 0.1 },
              { t: 5.55, o: khe.clone().add(V3(0, -A.CC * 0.95, 0)), trong: 0.35 },
              { t: 5.95, an: 1, o: khe },
            ],
            t,
          );
          if (t >= 2.15 && t < 5.42) c2.position.x -= lech * (1 - doan(t, 4.3, 4.9));
          if (t < TM) c2.position.z -= 0.003;
          c2.userData.so(t < TM ? '9' : '21');
          c2.scale.setScalar(1 + (t > TM ? 0.16 * Math.exp(-(t - TM) * 7) * Math.cos((t - TM) * 13) : 0));
          lacMay(M, t, [
            [5.5, -0.02, 0.004],
            [5.95, 0.025, 0.012],
          ]);
          M.userData.ve((x, w, h) => manHinh(x, w, h, t, t > 5.95 ? { to: '21', mo: doan(t, 5.95, 6.12) } : {}));
        },
        lua: [{ t: TM, p: () => c2.position }],
        may: [
          { t: 0, p: [0.0, 1.42, 2.45], n: [0.0, 1.12, 0.15], p2: [0.01, 1.4, 2.2], n2: [0.01, 1.16, 0.15], den: 3.6, f: 21 },
          { t: 3.75, p: [0.01, 1.4, 2.2], n: [0.01, 1.16, 0.15], p2: [0.47, 1.42, 2.35], n2: [0.47, 1.19, 0.2], den: 4.9, f: 21 },
        ],
        nhin: [
          { t: 0, v: () => V3(-0.15, 1, 0.33) },
          { t: 0.8, v: () => V3(0.15, 1, 0.33) },
          { t: 1.6, v: () => c1.position },
          { t: 2.2, v: () => c2.position },
          { t: 2.8, v: () => G },
          { t: 3.75, v: 'M' },
          { t: 4.25, v: () => khe },
          { t: 5.9, v: () => V3(XT, 1.23, 0.4) },
          { t: 7.1, v: 'M' },
        ],
        vui: (t) => 0.35 + giu(t, 3.3, 3.6, 4.3, 4.8) * 0.35 + doan(t, 6, 6.5) * 0.35,
        chop: [0.4, 1.6, 2.8, 4.2, 5.75, 7.1],
        gat: [7.2],
        hoi: () => [...K1.userData.cac, ...K2.userData.cac],
        loc: () => 'toi',
      };
    },

    cat: (A) => {
      const { V3, Y, doan, tron, mj, giu, kep } = A,
        B = chung(A),
        H1 = B.hop('morning', '#c9743c', -0.33),
        H2 = B.hop('afternoon', '#4a78a8', -0.07),
        H3 = B.hop('cups', '#3f8f7c', 0.25),
        c1 = B.the(),
        c2 = B.the(),
        d1 = B.the(),
        d2 = B.the(),
        M = B.may(0.68);
      c1.userData.so('12');
      c2.userData.so('9');
      d1.userData.so('12');
      d2.userData.so('9');
      const nam = (H, y = 0, dx = 0) => V3(H.position.x + dx, Y + 0.008 + A.CC - 0.017 + y, H.position.z);
      const TM = 10.15,
        GT = 0.026,
        G = V3(-0.1, 1.23, 0.28);
      const x = (t) =>
        tron(-0.17, 0.13, doan(t, 10.7, 11.5)) +
        0.03 * doan(t, 4.7, 5.3) * (1 - doan(t, 7.8, 8.4)) -
        0.03 * doan(t, 1.4, 2) * (1 - doan(t, 3, 3.6));
      const P0 = V3(-0.3, 1.17, 0.26),
        Q0 = V3(-0.03, 1.17, 0.26);
      return {
        dai: GIAY.cat,
        x,
        phai: [
          { t: 0, the: 'kep', n: 0.8, p: P0 },
          { t: 1.6, the: 'kep', n: 0.8, p: P0 },
          { t: 2.4, the: 'kep', p: () => nam(H1, 0.085), cong: 0.02 },
          { t: 2.66, the: 'kep', p: () => nam(H1, 0.05) },
          { t: 2.82, the: 'kep', mo: 1, p: () => nam(H1, 0.075) },
          { t: 3.7, the: 'nghi', r: 0.24 },
          { t: 7.9, the: 'nghi', r: 0.24 },
          { t: 8.6, the: 'kep', mo: 1, p: () => nam(H1) },
          { t: 8.8, the: 'kep', p: () => nam(H1) },
          { t: 8.95, the: 'kep', p: () => nam(H1) },
          { t: 9.5, the: 'kep', p: () => nam(H1, 0.13) },
          { t: TM - 0.05, the: 'kep', n: 0.9, p: G.clone().add(V3(-GT, 0, 0.003)) },
          { t: TM + 0.25, the: 'kep', n: 0.9, p: G.clone().add(V3(-GT, 0, 0.003)) },
          { t: TM + 0.45, the: 'kep', n: 0.9, mo: 1, p: G.clone().add(V3(-GT - 0.05, 0, -0.01)) },
          { t: 11.3, the: 'nghi', r: 0.22 },
          { t: 16, the: 'nghi', r: 0.22 },
        ],
        trai: [
          { t: 0, the: 'kep', n: 0.8, p: Q0 },
          { t: 4.7, the: 'kep', n: 0.8, p: Q0 },
          { t: 5.5, the: 'kep', p: () => nam(H2, 0.085), cong: 0.02 },
          { t: 5.86, the: 'kep', p: () => nam(H2, 0.05) },
          { t: 6.02, the: 'kep', mo: 1, p: () => nam(H2, 0.075) },
          { t: 6.9, the: 'nghi', r: 0.3 },
          { t: 7.9, the: 'nghi', r: 0.3 },
          { t: 8.6, the: 'kep', mo: 1, p: () => nam(H2) },
          { t: 8.8, the: 'kep', p: () => nam(H2) },
          { t: 8.95, the: 'kep', p: () => nam(H2) },
          { t: 9.5, the: 'kep', p: () => nam(H2, 0.13) },
          { t: TM - 0.05, the: 'kep', n: 0.9, p: G.clone().add(V3(GT, 0, 0)) },
          { t: 10.75, the: 'kep', n: 0.9, p: G.clone().add(V3(GT, 0, 0)) },
          { t: 11.55, the: 'kep', p: () => nam(H3, 0.085), cong: 0.03 },
          { t: 11.85, the: 'kep', p: () => nam(H3, 0.05) },
          { t: 12.0, the: 'kep', mo: 1, p: () => nam(H3, 0.075) },
          { t: 12.9, the: 'nghi', r: 0.26, z: 0.15 },
          { t: 13.5, the: 'nghi', r: 0.26, z: 0.15 },
          { t: 14.1, the: 'ngua', r: 0.3, y: 1.08 },
          { t: 16, the: 'ngua', r: 0.3, y: 1.08 },
        ],
        vat: (t, xep) => {
          xep(
            c1,
            [
              { t: 0, tay: 'right' },
              { t: 2.68, o: H1.userData.khe, trong: 0.15, roi: 1 },
            ],
            t,
          );
          xep(
            c2,
            [
              { t: 0, tay: 'left' },
              { t: 5.88, o: H2.userData.khe, trong: 0.15, roi: 1 },
            ],
            t,
          );
          xep(
            d1,
            [
              { t: 0, an: 1, o: H1.userData.khe.clone().add(V3(0, 0, 0.004)) },
              { t: 8.8, o: H1.userData.khe.clone().add(V3(0, 0, 0.004)), trong: 0.01 },
              { t: 8.95, tay: 'right' },
              { t: TM, an: 1, tay: 'right' },
            ],
            t,
          );
          xep(
            d2,
            [
              { t: 0, an: 1, o: H2.userData.khe.clone().add(V3(0, 0, 0.004)) },
              { t: 8.8, o: H2.userData.khe.clone().add(V3(0, 0, 0.004)), trong: 0.01 },
              { t: 8.95, tay: 'left' },
              { t: 11.87, o: H3.userData.khe, trong: 0.15, roi: 1 },
            ],
            t,
          );
          const lech = GT * doan(t, 9.4, TM);
          if (t >= 8.95 && t < TM) d1.position.x += lech;
          if (t >= 8.95 && t < 11.87) d2.position.x -= lech * (1 - doan(t, 10.9, 11.5));
          d2.userData.so(t < TM ? '9' : '21');
          d2.scale.setScalar(1 + (t > TM ? 0.16 * Math.exp(-(t - TM) * 7) * Math.cos((t - TM) * 13) : 0));
          B.nay(H1, t, 2.83);
          B.nay(H2, t, 6.03);
          B.nay(H3, t, 12.02);
          M.userData.ve((x, w, h) => manHinh(x, w, h, t, {}));
        },
        lua: [
          { t: TM, p: () => d2.position },
          { t: 8.97, p: () => H1.userData.khe.clone().add(V3(0, 0.05, 0)), nho: 1 },
          { t: 8.97, p: () => H2.userData.khe.clone().add(V3(0, 0.05, 0)), nho: 1 },
        ],
        may: [
          { t: 0, p: [-0.14, 1.42, 2.35], n: [-0.14, 1.17, 0.15], p2: [-0.16, 1.42, 2.25], n2: [-0.16, 1.175, 0.15], den: 7.8, f: 21 },
          { t: 7.8, p: [-0.16, 1.42, 2.25], n: [-0.16, 1.175, 0.15], p2: [-0.1, 1.42, 2.25], n2: [-0.09, 1.18, 0.15], den: 10.4, f: 21 },
          { t: 10.55, p: [-0.1, 1.42, 2.25], n: [-0.09, 1.18, 0.15], p2: [0.1, 1.42, 2.35], n2: [0.1, 1.17, 0.15], den: 11.7, f: 21 },
          { t: 12.7, p: [0.1, 1.42, 2.35], n: [0.1, 1.17, 0.15], p2: [0.24, 1.42, 3.0], n2: [0.24, 1.15, 0.15], den: 13.9, f: 21 },
        ],
        nhin: [
          { t: 0, v: () => c1.position },
          { t: 0.55, v: 'M' },
          { t: 1.7, v: () => H1.position },
          { t: 3.2, v: 'M' },
          { t: 4.7, v: () => H2.position },
          { t: 6.5, v: 'M' },
          { t: 7.9, v: () => H1.position },
          { t: 8.7, v: () => H2.position },
          { t: 9.5, v: () => G },
          { t: 10.75, v: () => H3.position },
          { t: 12.7, v: 'M' },
          { t: 13.4, v: () => V3(0.68, 1.23, 0.4) },
          { t: 14.3, v: 'M' },
        ],
        vui: (t) => 0.45 + giu(t, TM, 10.4, 10.9, 11.3) * 0.3,
        noi: [[0.6, 3.0]],
        chop: [0.5, 1.65, 3.2, 4.7, 6.5, 7.9, 9.5, 10.8, 12.7, 13.4, 14.3],
        gat: [3.35, 12.85],
        nghieng: (t) => giu(t, 14.1, 14.5, 16, 17) * -0.07,
        hoi: () => [],
        loc: () => 'toi',
      };
    },

    nhanh: (A) => {
      const KN = 0.21;
      const { V3, Y, doan, tron, mj, giu, kep } = A,
        B = chung(A),
        K1 = B.khay(4, 3),
        K2 = B.khay(3, 3),
        Kx = B.keo(KN),
        M = B.may(),
        HC = B.hop('cups', '#3f8f7c', -0.68),
        H = B.hop('revenue', '#7a5aa6', XT, ZT),
        cc = B.the(),
        cr = B.the();
      cc.userData.so('21');
      cr.userData.so('315');
      H.rotation.y = -0.12;
      H.position.y = Y + 0.012;
      const k1 = -0.41;
      K1.position.set(k1, Y + 0.002, 0.33);
      K2.position.set(k1 + (K1.userData.w + K2.userData.w) / 2 + 0.002, Y + 0.002, 0.33);
      A.nhom.updateMatrixWorld(true);
      cc.position.copy(HC.userData.khe);
      const W = (c) => c.getWorldPosition(V3(0, 0, 0));
      const cac = [...K1.userData.cac, ...K2.userData.cac].sort((a, b) => Math.round((W(a).x - W(b).x) * 50) || W(b).z - W(a).z),
        cho = cac.map((c) => c.getWorldPosition(V3(0, 0, 0)));
      const tien = cac.map((c, i) => {
        const n = A.toTien();
        A.nhom.add(n);
        n.userData.dich = Kx.localToWorld(Kx.userData.cho(i));
        return n;
      });
      const T0 = 2.95,
        NH = 0.205,
        DAIB = 0.42;
      const xs = cho.map((c) => c.x),
        xa = Math.min(...xs),
        xb = Math.max(...xs);
      let tNay = 0;
      const quet = () => {
        const u = kep((tNay - T0) / (21 * NH));
        return V3(tron(xa - 0.015, xb + 0.01, u), Y + 0.085 + 0.008 * Math.sin(tNay * 15) * (u > 0 && u < 1 ? 1 : 0), 0.4);
      };
      const S3 = 8.05,
        kM = V3(XT, Y + 0.012 + 0.008 + A.CC / 2, ZT);
      const x = (t) => (t < S3 ? -0.2 + 0.1 * doan(t, 1.6, 2.4) : 0.16);
      return {
        dai: GIAY.nhanh,
        x,
        truoc: (t) => {
          tNay = t;
        },
        trai: [
          { t: 0, the: 'nghi', r: 0.2, z: 0.04 },
          { t: 0.5, the: 'nghi', r: 0.2, z: 0.04 },
          { t: 1.15, the: 'ngua', r: 0.28, y: 1.09 },
          { t: 1.9, the: 'ngua', r: 0.28, y: 1.09 },
          { t: 2.7, the: 'nghi', r: 0.22, z: 0.04, cong: 0.05 },
          { t: S3 - 0.01, the: 'nghi', r: 0.22, z: 0.04 },
          { t: S3, the: 'nghi', r: 0.17, z: 0.04 },
          { t: 11.4, the: 'nghi', r: 0.17, z: 0.04 },
          { t: 11.9, the: 'nguc', ra: 0.03 },
          { t: 15, the: 'nguc' },
        ],
        phai: [
          { t: 0, the: 'nghi', r: 0.22, z: 0.04 },
          { t: 2.3, the: 'nghi', r: 0.22, z: 0.04 },
          { t: 2.85, the: 'chi', p: quet, cong: 0.04 },
          { t: 7.3, the: 'chi', p: quet },
          { t: 7.75, the: 'nghi', r: 0.22, z: 0.04, cong: 0.03 },
          { t: S3 - 0.01, the: 'nghi', r: 0.22, z: 0.04 },
          { t: S3, the: 'nghi', r: 0.26, z: 0.04 },
          { t: 15, the: 'nghi', r: 0.26, z: 0.04 },
        ],
        vat: (t, xep) => {
          let n = 0;
          cac.forEach((c, i) => {
            const q = t - T0 - i * NH,
              m = tien[i];
            const u = kep(q / DAIB);
            c.visible = q < 0.1;
            c.scale.setScalar(0.82 * (q > 0 ? Math.max(0.01, 1 - q / 0.1) : 1));
            c.position.copy(c.userData.g);
            if (q > 0) c.position.y += (0.05 * q) / 0.1;
            m.visible = q > 0.05;
            const e = mj(u);
            m.position.copy(cho[i]).lerp(m.userData.dich, e);
            m.position.y += Math.sin(Math.PI * u) * 0.11 + 0.03 * (1 - u);
            m.rotation.set(Math.sin(Math.PI * u) * 0.5, 0, Math.sin(Math.PI * u) * -0.5);
            m.scale.setScalar(tron(0.7, 1, u));
            if (q >= DAIB) n++;
          });
          Kx.userData.so(n ? String(n * 15) : t > 2.2 ? '0' : '');
          const ra = doan(t, 10.35, 10.7);
          xep(
            cr,
            [
              { t: 0, an: 1, o: kM.clone().add(V3(0, 0.18, 0)) },
              { t: 10.3, o: kM.clone().add(V3(0, 0.165, 0)), trong: 0.01 },
              { t: 10.35, o: kM.clone().add(V3(0, 0.085, 0)), trong: 0.4 },
              { t: 10.95, o: kM, trong: 0.14, roi: 1 },
            ],
            t,
          );
          cr.rotation.y = -0.12;
          B.nay(H, t, 11.1);
          lacMay(M, t, [
            [S3 + 0.05, -0.03, 0.02, 3],
            [10.35, 0.012, 0.004],
            [11.65, 0.05, 0.03, 2.6],
          ]);
          const go = doan(t, 9.1, 10.1);
          const noi = t > S3 && t < 9.0 ? Math.sin(t * 22) * 12 : 0;
          M.userData.ve((x, w, h) =>
            manHinh(
              x,
              w,
              h,
              t,
              t < S3
                ? {}
                : t < 9.05
                  ? { mat: 1, ai: 'Nhanh' }
                  : { ai: 'Nhanh', nho: 'revenue = 315', go: Math.max(0.02, (t - 9.1) / 1.05), con: t < 11.5 },
            ),
          );
        },
        may: [
          { t: 0, p: [-0.185, 1.42, 2.82], n: [-0.185, 1.16, 0.15], p2: [-0.18, 1.42, 2.72], n2: [-0.18, 1.16, 0.15], den: 2.4, f: 21 },
          { t: 2.4, p: [-0.1, 1.72, 2.36], n: [-0.09, 1.16, 0.2], p2: [0.05, 1.7, 2.24], n2: [0.05, 1.16, 0.2], den: 7.6, f: 21 },
          { t: S3, p: [0.42, 1.42, 2.4], n: [0.41, 1.18, 0.15], p2: [0.44, 1.42, 2.2], n2: [0.43, 1.18, 0.15], den: 12.5, f: 21 },
        ],
        nhin: [
          { t: 0, v: () => V3(-0.3, 1, 0.33) },
          { t: 0.7, v: 'M' },
          { t: 1.9, v: () => Kx.position },
          {
            t: 2.7,
            v: (t) => {
              const i = Math.min(20, Math.max(0, Math.floor((t - T0) / NH)));
              return V3(tron(cho[i].x, KN, 0.5), 1, 0.33);
            },
          },
          { t: 7.4, v: () => V3(KN, 0.95, 0.45) },
          { t: S3, v: () => V3(XT, 1.24, 0.4) },
          { t: 10.5, v: () => V3(XT, 1.05, 0.35) },
          { t: 11.7, v: () => V3(XT, 1.24, 0.4) },
          { t: 12.5, v: 'M' },
        ],
        vui: (t) => 0.35 + doan(t, 7, 7.4) * 0.25 + doan(t, 11.5, 12) * 0.25,
        noi: [[0.6, 2.3]],
        chop: [0.7, 1.9, 3.4, 5.2, 6.6, 8.4, 10.5, 12.5],
        gat: [12.55],
        nghieng: (t) => giu(t, 1.2, 1.6, 1.9, 2.4) * -0.08,
        hoi: () => cac.filter((c) => c.visible && c.scale.x > 0.5),
        loc: () => 'toi',
      };
    },
    ...demMua(),
  };

  function demMua() {
    const CX = -0.24;
    function san(A, { khay8 = true, tien = 8 } = {}) {
      const { V3, Y } = A,
        B = chung(A),
        Kx = B.keo(KEO),
        M = B.may(),
        HC = B.hop('cups', '#3f8f7c', CX),
        H = B.hop('revenue', '#7a5aa6', XT, ZT);
      H.rotation.y = -0.12;
      H.position.y = Y + 0.012;
      const cc = B.the(),
        cr = B.the();
      let K = null;
      if (khay8) {
        K = B.khay(4, 2);
        K.position.set(-0.55, Y + 0.002, 0.34);
      }
      const ds = [];
      for (let i = 0; i < tien; i++) {
        const n = A.toTien();
        n.position.copy(Kx.userData.cho(i));
        Kx.add(n);
        ds.push(n);
      }
      A.nhom.updateMatrixWorld(true);
      const kM = V3(XT, Y + 0.012 + 0.008 + A.CC / 2, ZT);
      const roi = (t0, so) => [
        { t: 0, an: 1, so, o: kM.clone().add(V3(0, 0.18, 0)), ry: -0.12 },
        { t: t0, so, o: kM.clone().add(V3(0, 0.165, 0)), trong: 0.01, ry: -0.12 },
        { t: t0 + 0.04, so, o: kM.clone().add(V3(0, 0.085, 0)), trong: 0.34, ry: -0.12 },
        { t: t0 + 0.55, so, o: kM, trong: 0.14, roi: 1, ry: -0.12 },
      ];
      return { B, Kx, M, HC, H, cc, cr, K, ds, kM, roi, nam: (y = 0) => V3(CX, Y + 0.008 + A.CC - 0.017 + y, 0.38) };
    }
    return {
      'dem-hai': (A) => {
        const { V3, Y, doan, tron, mj, giu, kep } = A,
          S = san(A),
          { B, Kx, M, HC, H, cc, cr, K, nam } = S;
        cc.userData.so('8');
        cr.visible = false;
        const S2 = 2.5;
        const th = K.localToWorld(K.userData.the.clone()),
          dinh = th.clone().add(V3(0, A.CC / 2 - 0.017, 0));
        const x = (t) => (t < S2 ? 0.62 : tron(-0.36, -0.13, doan(t, 3.7, 4.3)));
        return {
          dai: GIAY['dem-hai'],
          x,
          yaw: (t) => (t < S2 ? tron(0.75, 0.3, doan(t, 1.3, 2.3)) : 0),
          phai: [
            { t: 0, the: 'nghi', r: 0.16 },
            { t: S2 - 0.01, the: 'nghi', r: 0.16 },
            { t: S2, the: 'nghi', r: 0.12, z: 0.03 },
            { t: 2.6, the: 'nghi', r: 0.12, z: 0.03 },
            { t: 3.2, the: 'kep', mo: 1, p: dinh, cong: 0.1 },
            { t: 3.4, the: 'kep', p: dinh },
            { t: 3.5, the: 'kep', p: dinh },
            { t: 4.35, the: 'kep', p: () => nam(0.085), cong: 0.06 },
            { t: 4.62, the: 'kep', p: () => nam(0.05) },
            { t: 4.78, the: 'kep', mo: 1, p: () => nam(0.075) },
            { t: 5.6, the: 'nghi' },
            { t: 5.75, the: 'nghi' },
            { t: 6.4, the: 'cam', ra: 0.05 },
            { t: 9, the: 'cam' },
          ],
          trai: [
            { t: 0, the: 'nghi', r: 0.2 },
            { t: S2 - 0.01, the: 'nghi', r: 0.2 },
            { t: S2, the: 'nghi', r: 0.25, z: 0.04 },
            { t: 9, the: 'nghi', r: 0.22, z: 0.04 },
          ],
          truoc: (t) => {
            M.visible = Kx.visible = H.visible = t >= S2;
          },
          vat: (t, xep) => {
            xep(
              cc,
              [
                { t: 0, o: th },
                { t: 3.4, tay: 'right' },
                { t: 4.64, o: HC.userData.khe, trong: 0.15, roi: 1 },
              ],
              t,
            );
            B.nay(HC, t, 4.8);
            M.userData.ve((x, w, h) => manHinh(x, w, h, t, {}));
          },
          may: [
            { t: 0, p: [0.95, 1.42, 2.6], n: [0.98, 1.27, 0], p2: [0.92, 1.42, 2.45], n2: [0.93, 1.27, 0], den: 2.5, f: 21 },
            { t: S2, p: [-0.3, 1.42, 2.35], n: [-0.3, 1.17, 0.15], p2: [-0.24, 1.42, 2.35], n2: [-0.24, 1.17, 0.15], den: 4.9, f: 21 },
            { t: 5.0, p: [-0.24, 1.42, 2.35], n: [-0.24, 1.17, 0.15], p2: [0.24, 1.42, 2.65], n2: [0.24, 1.16, 0.15], den: 6.2, f: 21 },
          ],
          nhin: [
            { t: 0, v: V3(1.9, 1.5, -1.5) },
            { t: 1.6, v: 'M' },
            { t: S2, v: () => K.position },
            { t: 3.6, v: () => HC.position },
            { t: 5.1, v: () => V3(XT, 1.24, 0.4) },
          ],
          vui: (t) => (t < 1.5 ? 0.05 : 0.25),
          lo: (t) => giu(t, 0, 0.01, 1.4, 2) * 0.35,
          chop: [0.9, 1.6, 3.55, 5.1, 6.5],
          gat: [],
          nghieng: (t) => doan(t, 5.7, 6.4) * 0.13,
          hoi: () => K.userData.cac,
          loc: () => 'mua',
        };
      },
      'lo-ra': (A) => {
        const { V3, Y, doan, tron, mj, giu, kep } = A,
          S = san(A),
          { B, Kx, M, HC, H, cc, cr, K, ds, roi } = S;
        cc.userData.so('8');
        const S2 = 3.75,
          S3 = 7.7,
          D0 = 4.5,
          DN = 0.29;
        cc.position.copy(HC.userData.khe);
        const x = (t) => (t < S2 ? 0.17 : t < S3 ? 0 : 0.02);
        const dich = (i) => Kx.localToWorld(Kx.userData.cho(Math.min(7, Math.max(0, i)))).add(V3(0, 0.02, 0));
        const nhip = (t) => {
          const v = (t - D0) / DN;
          if (v < 0 || v > 8) return 0.03;
          return 0.034 * Math.pow(Math.sin(Math.PI * (v % 1)), 0.8);
        };
        let tNay = 0;
        const ngonTay = () => {
          const v = Math.max(0, Math.min(7.999, (tNay - D0) / DN)),
            i = Math.floor(v),
            f = v - i;
          const a = dich(i),
            b = dich(i + 1);
          return a.lerp(b, mj(kep((f - 0.45) / 0.55))).add(V3(0, nhip(tNay), 0));
        };
        return {
          dai: GIAY['lo-ra'],
          x,
          truoc: (t) => {
            tNay = t;
          },
          trai: [
            { t: 0, the: 'nghi', r: 0.17, z: 0.04 },
            { t: S2 - 0.01, the: 'nghi', r: 0.17, z: 0.04 },
            { t: S2, the: 'nghi', r: 0.25, z: 0.04 },
            { t: S3 - 0.01, the: 'nghi', r: 0.25, z: 0.04 },
            { t: S3, the: 'nghi', r: 0.24, z: 0.04 },
            { t: 7.9, the: 'nghi', r: 0.24, z: 0.04 },
            { t: 8.6, the: 'ngua', r: 0.27, y: 1.12, cong: 0.02 },
            { t: 12, the: 'ngua', r: 0.27, y: 1.12 },
          ],
          phai: [
            { t: 0, the: 'nghi', r: 0.27, z: 0.04 },
            { t: S2 - 0.01, the: 'nghi', r: 0.27, z: 0.04 },
            { t: S2, the: 'nghi', r: 0.16, z: 0.04 },
            { t: 3.8, the: 'nghi', r: 0.16, z: 0.04 },
            { t: 4.4, the: 'chi', p: ngonTay },
            { t: 6.95, the: 'chi', p: ngonTay },
            { t: 7.35, the: 'nghi', r: 0.2, z: 0.04, cong: 0.05 },
            { t: S3 - 0.01, the: 'nghi', r: 0.2, z: 0.04 },
            { t: S3, the: 'nghi', r: 0.22, z: 0.04 },
            { t: 7.95, the: 'nghi', r: 0.22, z: 0.04 },
            { t: 8.65, the: 'ngua', r: 0.27, y: 1.12, cong: 0.02 },
            { t: 12, the: 'ngua', r: 0.27, y: 1.12 },
          ],
          vat: (t, xep) => {
            xep(cr, roi(1.15, '315'), t);
            B.nay(H, t, 1.85);
            const n = Math.max(0, Math.min(8, Math.floor((t - D0 - 0.02) / DN)));
            Kx.userData.so(t < D0 ? '' : String(n * 15));
            ds.forEach((m, i) => {
              const v = t - D0 - 0.02 - (i + 1) * DN;
              m.position.y = Kx.userData.cho(i).y + (v > 0 ? 0.006 * Math.exp(-v * 12) * Math.abs(Math.sin(v * 24)) : 0);
            });
            lacMay(M, t, [
              [0.35, 0.0, 0.006],
              [1.15, 0.012, 0.004],
              [2.0, -0.02, 0.012],
            ]);
            M.userData.ve((x, w, h) =>
              manHinh(
                x,
                w,
                h,
                t,
                t < 0.35 ? {} : t < 2.0 ? { nho: 'revenue = 315', con: false } : { to: '315', nho: 'revenue', mo: doan(t, 2, 2.15) },
              ),
            );
          },
          may: [
            { t: 0, p: [0.42, 1.42, 2.3], n: [0.42, 1.18, 0.15], p2: [0.43, 1.42, 2.15], n2: [0.43, 1.18, 0.15], den: 3.7, f: 21 },
            { t: S2, p: [0.02, 1.6, 2.24], n: [0.0, 1.18, 0.2], p2: [0.04, 1.58, 2.12], n2: [0.03, 1.175, 0.2], den: 7.6, f: 21 },
            { t: S3, p: [0.25, 1.42, 2.82], n: [0.25, 1.16, 0.15], p2: [0.25, 1.42, 2.74], n2: [0.25, 1.165, 0.15], den: 9.6, f: 21 },
          ],
          nhin: [
            { t: 0, v: () => V3(XT, 1.24, 0.4) },
            { t: 1.4, v: () => V3(XT, 1.0, 0.4) },
            { t: 2.1, v: () => V3(XT, 1.24, 0.4) },
            { t: 3.1, v: 'M' },
            { t: S2, v: () => ngonTay() },
            { t: 7.0, v: 'M' },
            { t: S3, v: () => V3(XT, 1.24, 0.4) },
            { t: 8.45, v: 'M' },
          ],
          vui: (t) => 0.22 + doan(t, 8.6, 9) * 0.2,
          lo: (t) => giu(t, 2.3, 2.7, 8.4, 9) * 0.55,
          noi: [
            [6.6, 7.6],
            [8.4, 9.5],
          ],
          chop: [0.6, 2.1, 3.1, 4.2, 5.6, 7.0, 8.45],
          gat: [],
          nghieng: (t) => giu(t, 2.4, 3, 3.6, 3.7) * 0.1 + doan(t, 8.5, 9) * -0.09,
          hoi: () => K.userData.cac,
          loc: () => 'mua',
        };
      },
      ...Object.fromEntries(
        ['dem-khop', 'dem-lech'].map((ten) => [
          ten,
          (A) => {
            const { V3, Y, doan, tron, mj, giu, kep } = A,
              S = san(A, { khay8: false, tien: 9 }),
              { B, Kx, M, HC, H, cc, cr, roi, nam } = S;
            const E = GIAY.dem,
              khop = ten === 'dem-khop';
            const x = () => -0.07;
            const nhan = V3(KEO - 0.13, Y + 0.115, 0.44);
            return {
              dai: E + GIAY[ten],
              x,
              phai: [
                { t: 0, the: 'kep', p: () => nam(0.1) },
                { t: 0.45, the: 'kep', p: () => nam(0.05) },
                { t: 0.62, the: 'kep', mo: 1, p: () => nam(0.075) },
                { t: 1.35, the: 'nghi', r: 0.24 },
                { t: E, the: 'nghi', r: 0.24 },
                ...(khop
                  ? [
                      { t: E + 0.36, the: 'vo', r: 0.075 },
                      { t: E + 0.48, the: 'vo', r: 0 },
                      { t: E + 0.62, the: 'vo', r: 0.06 },
                      { t: E + 0.74, the: 'vo', r: 0 },
                      { t: E + 0.88, the: 'vo', r: 0.05 },
                      { t: E + 1.0, the: 'vo', r: 0 },
                      { t: E + 3, the: 'vo', r: 0 },
                    ]
                  : [
                      { t: E + 0.5, the: 'cam', ra: 0.05 },
                      { t: E + 3, the: 'cam' },
                    ]),
              ],
              trai: [
                { t: 0, the: 'nghi', r: 0.28, z: 0.04 },
                { t: 1.8, the: 'nghi', r: 0.28, z: 0.04 },
                { t: 2.35, the: 'chi', p: nhan.clone().add(V3(0.21, 0.01, 0)), cong: 0.05 },
                { t: 2.8, the: 'chi', p: nhan.clone().add(V3(0.21, 0.015, 0)) },
                { t: 3.4, the: 'nghi', r: 0.28, z: 0.04, cong: 0.07 },
                { t: E, the: 'nghi', r: 0.28, z: 0.04 },
                ...(khop
                  ? [
                      { t: E + 0.36, the: 'vo', r: 0.075 },
                      { t: E + 0.48, the: 'vo', r: 0 },
                      { t: E + 0.62, the: 'vo', r: 0.06 },
                      { t: E + 0.74, the: 'vo', r: 0 },
                      { t: E + 0.88, the: 'vo', r: 0.05 },
                      { t: E + 1.0, the: 'vo', r: 0 },
                      { t: E + 3, the: 'vo', r: 0 },
                    ]
                  : [{ t: E + 3, the: 'nghi', r: 0.28, z: 0.04 }]),
              ],
              vat: (t, xep) => {
                xep(
                  cc,
                  [
                    { t: 0, so: '', tay: 'right' },
                    { t: 0.47, so: '', o: HC.userData.khe, trong: 0.15, roi: 1 },
                  ],
                  t,
                );
                xep(cr, roi(1.45, ''), t);
                B.nay(HC, t, 0.62);
                B.nay(H, t, 2.15);
                lacMay(M, t, [
                  [0.75, -0.015, 0.01],
                  [1.45, 0.012, 0.004],
                  ...(khop ? [[E + 0.1, 0.05, 0.03, 3]] : [[E + 0.1, -0.06, 0.0, 3]]),
                ]);
                M.userData.ve((x, w, h) => manHinh(x, w, h, t, { to: ' ', loi: !khop && t > E }));
              },
              may: [{ t: 0, p: [0.25, 1.42, 2.6], n: [0.25, 1.16, 0.15], f: 21.5 }],
              nhin: [
                { t: 0, v: () => HC.position },
                { t: 0.95, v: () => V3(XT, 1.24, 0.4) },
                { t: 1.95, v: () => V3(KEO, 0.95, 0.45) },
                { t: 2.95, v: () => V3(XT, 1.24, 0.4) },
                { t: E + (khop ? 0.3 : 0.75), v: 'M' },
              ],
              vui: (t) => 0.35 + (khop ? doan(t, E, E + 0.4) * 0.4 : -doan(t, E, E + 0.4) * 0.3),
              lo: (t) => (khop ? 0 : doan(t, E, E + 0.4) * 0.55),
              chop: [0.9, 1.95, 2.95, E + 0.3],
              gat: khop ? [E + 0.75] : [],
              nghieng: (t) => (khop ? 0 : doan(t, E + 0.05, E + 0.5) * 0.14),
              hoi: () => [],
              loc: () => 'toi',
              theo: {
                so0: { o: cc, k: 'the' },
                so7: { o: cr, k: 'the' },
                man: { o: M.userData.man, k: 'man' },
                keo: { o: Kx.userData.bien, k: 'keo' },
              },
            };
          },
        ]),
      ),
    };
  }
  window.KICH = { PHIM, GIAY };
})();
