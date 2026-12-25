(() => {
  const T = L.THREE,
    V3 = (x, y, z) => new T.Vector3(x, y, z),
    kep = (x) => Math.max(0, Math.min(1, x));
  const LOC = {
    sang: { n: '#fff3df', d: ['#fff0cf', 3.1], b: ['#f2dcd6', '#a87862', 1.35], am: 'rgba(255,220,160,.42)', v: 0.34, p: null },
    chieu: { n: '#ffd9b8', d: ['#ffbe7a', 2.9], b: ['#e3b3b4', '#8d5a50', 1.1], am: 'rgba(255,164,92,.42)', v: 0.42 },
    toi: { n: '#ffffff', d: ['#ffdcae', 2.7], b: ['#d9b6d8', '#8d5a50', 1.15], am: 'rgba(255,196,120,.34)', v: 0.5 },
    mua: { n: '#8d93c4', d: ['#cfd3ff', 2.0], b: ['#a9b0e0', '#5a4a68', 1.05], am: 'rgba(150,170,255,.16)', v: 0.62 },
  };
  window.dungLam = async ({ w, h, ss = 2 }) => {
    const S = await dungPhim({ w: w * ss, h: h * ss });
    const o = document.createElement('canvas');
    o.width = w;
    o.height = h;
    const g = o.getContext('2d');
    g.imageSmoothingQuality = 'high';
    const n = document.createElement('canvas');
    n.width = w >> 2;
    n.height = h >> 2;
    const ng = n.getContext('2d');
    const lop = {};
    for (const k in LOC) {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d');
      const am = x.createRadialGradient(w * 0.36, -h * 0.1, 0, w * 0.36, -h * 0.1, h);
      am.addColorStop(0, LOC[k].am);
      am.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = am;
      x.fillRect(0, 0, w, h);
      const c2 = document.createElement('canvas');
      c2.width = w;
      c2.height = h;
      const y = c2.getContext('2d');
      const vg = y.createRadialGradient(w * 0.5, h * 0.42, h * 0.4, w * 0.5, h * 0.5, w * 0.7);
      vg.addColorStop(0, 'rgba(30,14,34,0)');
      vg.addColorStop(1, `rgba(30,14,34,${LOC[k].v})`);
      y.fillStyle = vg;
      y.fillRect(0, 0, w, h);
      lop[k] = [c, c2];
    }
    let loc = '';
    const chieu = (p) => {
      const e = p.clone().project(S.cam);
      return [((e.x + 1) / 2) * w, ((1 - e.y) / 2) * h];
    };
    const datLoc = (k) => {
      if (k === loc) return;
      loc = k;
      const q = LOC[k],
        A = S.API;
      A.mTuong.color.set(q.n);
      A.den.color.set(q.d[0]);
      A.den.intensity = q.d[1];
      A.bau.color.set(q.b[0]);
      A.bau.groundColor.set(q.b[1]);
      A.bau.intensity = q.b[2];
      A.mua.visible = k === 'mua';
    };
    const giot = Array.from({ length: 90 }, (_, i) => [(i * 197) % 440, (i * 83) % 400, 0.7 + (i % 5) * 0.13, 9 + ((i * 7) % 13)]);
    function mua(t) {
      const A = S.API,
        c = A.cMua.getContext('2d');
      c.clearRect(0, 0, 440, 400);
      c.fillStyle = 'rgba(38,44,92,.55)';
      for (const [x, y, a, b] of [
        [0, 0, 196, 160],
        [218, 0, 196, 160],
        [0, 180, 196, 190],
        [218, 180, 196, 190],
      ])
        c.fillRect(x, y, a, b);
      c.save();
      c.beginPath();
      for (const [x, y, a, b] of [
        [0, 0, 196, 160],
        [218, 0, 196, 160],
        [0, 180, 196, 190],
        [218, 180, 196, 190],
      ])
        c.rect(x, y, a, b);
      c.clip();
      c.strokeStyle = 'rgba(205,222,255,.62)';
      c.lineWidth = 2.2;
      for (const [x, y, v, d] of giot) {
        const Yy = ((y + t * v * 620) % 440) - 20,
          X = x - Yy * 0.12 + 20;
        c.beginPath();
        c.moveTo(X, Yy);
        c.lineTo(X - d * 0.35, Yy + d * 2.4);
        c.stroke();
      }
      c.restore();
      A.tMua.needsUpdate = true;
    }
    const goc4 = {
      the: [
        [-0.046, 0.09],
        [0.046, 0.09],
        [-0.046, -0.09],
      ],
      man: [
        [-0.187, 0.10625],
        [0.187, 0.10625],
        [-0.187, -0.10625],
      ],
      keo: [
        [-0.185, 0.03145],
        [0.185, 0.03145],
        [-0.185, -0.03145],
      ],
    };
    return {
      S,
      mo(ten) {
        loc = '';
        S.datCanh(KICH.PHIM[ten]);
        for (let i = 0; i < 45; i++) S.dat(0, 1 / 30);
        S.C0 = ten;
      },
      khung(i, ve) {
        const t = i / 30;
        const th = S.dat(t, 1 / 30);
        if (!ve) return { th };
        const C = S.C,
          A = S.API;
        datLoc(C.loc(t));
        if (loc === 'mua') mua(t);
        const c = S.ve();
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        g.drawImage(c, 0, 0, w, h);
        for (const [k, q] of C.hoi().entries()) {
          if (k % 2) continue;
          const p0 = q.getWorldPosition(V3(0, 0, 0)).add(V3(0, 0.05, 0));
          for (let m = 0; m < 3; m++) {
            const a = (t * 0.55 + m / 3 + k * 0.21) % 1;
            const [x, y] = chieu(p0.clone().add(V3(Math.sin(a * 5 + k * 1.7 + t) * 0.008, a * 0.075, 0)));
            const r = h * (0.012 + a * 0.018);
            const z = g.createRadialGradient(x, y, 0, x, y, r);
            z.addColorStop(0, `rgba(255,246,236,${0.12 * Math.sin(a * Math.PI)})`);
            z.addColorStop(1, 'rgba(255,246,236,0)');
            g.fillStyle = z;
            g.fillRect(x - r, y - r, r * 2, r * 2);
          }
        }
        for (const l of C.lua || []) {
          const v = t - l.t;
          if (v < 0 || v > 0.55) continue;
          const [x, y] = chieu(l.p()),
            e = 1 - Math.pow(1 - v / 0.55, 3),
            R = h * (l.nho ? 0.1 : 0.16);
          g.strokeStyle = '#ffe9b0';
          g.lineCap = 'round';
          g.globalAlpha = 1 - kep((v - 0.25) / 0.3);
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2 + 0.2,
              r0 = R * (0.55 + e * 0.45),
              r1 = r0 + R * 0.3 * (1 - e);
            g.lineWidth = h * 0.007;
            g.beginPath();
            g.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
            g.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
            g.stroke();
          }
          g.globalAlpha = 1;
        }
        ng.filter = 'blur(5px) brightness(.95) contrast(1.35)';
        ng.drawImage(o, 0, 0, n.width, n.height);
        g.globalCompositeOperation = 'screen';
        g.globalAlpha = 0.15;
        g.drawImage(n, 0, 0, w, h);
        g.globalAlpha = 1;
        g.drawImage(lop[loc][0], 0, 0);
        g.globalCompositeOperation = 'source-over';
        g.drawImage(lop[loc][1], 0, 0);
        let theo;
        if (C.theo) {
          theo = {};
          for (const k in C.theo) {
            const { o: ob, k: kieu } = C.theo[k];
            theo[k] = ob.visible
              ? goc4[kieu].flatMap(([a, b]) =>
                  chieu(ob.localToWorld(V3(a, b, kieu === 'the' ? 0.0008 : 0))).map((v) => +(v / w).toFixed(4)),
                )
              : null;
          }
        }
        return { th, theo, anh: o.toDataURL('image/jpeg', 0.95) };
      },
    };
  };
})();
