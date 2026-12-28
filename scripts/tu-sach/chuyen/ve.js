const TL = 1.3;
const moi = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

function lopSang(gio) {
  const W = RONG / 4,
    H = CAO / 4,
    A = ANH_SANG[gio];
  const ve = (nen, chiDen) => {
    const c = moi(W, H),
      x = c.getContext('2d');
    x.fillStyle = nen;
    x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'lighter';
    for (const [X, Y, rx, ry, mau, dam, den] of sang) {
      const d = dam * (den ? A.den : 1);
      if (!d || (chiDen && !den)) continue;
      x.save();
      x.scale(0.25, 0.25);
      x.translate(X, Y - LEN);
      x.scale(rx, ry);
      const G = x.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (let i = 0; i <= 8; i++)
        G.addColorStop(
          i / 8,
          mau +
            Math.round(255 * d * (1 - i / 8) ** 1.6 * (chiDen ? 0.55 : 0.8))
              .toString(16)
              .padStart(2, '0'),
        );
      x.fillStyle = G;
      x.fillRect(-1, -1, 2, 2);
      x.restore();
    }
    return c;
  };
  return [ve(A.nen, false), ve('#000', true)];
}

const giay = (() => {
  const c = moi(RONG, CAO),
    x = c.getContext('2d'),
    im = x.createImageData(RONG, CAO);
  let s = 5;
  for (let i = 0; i < im.data.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const v = 247 + (s % 9);
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
    im.data[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return c;
})();

function veCanh(ma, slip, sau) {
  const c = CANH[ma],
    W = RONG * TL,
    H = CAO * TL;
  sang.length = 0;
  const A1 = moi(W, H),
    a = A1.getContext('2d');
  a.scale(TL, TL);
  a.translate(0, -LEN);
  dung(a);
  tuong(c.mau);
  c.nen(sau, slip);
  const ds = c.nguoi(sau, slip);
  ds.forEach(([p, v]) => {
    bong(C(p.x + 14, p.y - 120, 110, 150), 0.2, 16);
    nguoi(p, v);
  });
  matQuay();
  const tayVe = () => ds.forEach(([p, v]) => ['T', 'P'].forEach((b) => tay(p, v, b)));
  if (!c.tay.length) tayVe();
  c.truoc(sau, slip);
  if (c.tay.length) tayVe();
  const B = moi(W, H),
    b = B.getContext('2d');
  b.filter = 'url(#net)';
  b.drawImage(A1, 0, 0);
  b.filter = 'none';
  const [L1, L2] = lopSang(c.gio);
  const nhan1 = (L) => {
    const D = moi(W, H),
      d = D.getContext('2d');
    d.drawImage(B, 0, 0);
    d.globalCompositeOperation = 'multiply';
    d.imageSmoothingQuality = 'high';
    d.drawImage(L, 0, 0, W, H);
    return D;
  };
  const R1 = nhan1(L1),
    r = R1.getContext('2d');
  r.globalCompositeOperation = 'lighter';
  r.drawImage(nhan1(L2), 0, 0);
  r.globalCompositeOperation = 'multiply';
  r.drawImage(giay, 0, 0, W, H);
  return R1.toDataURL('image/png');
}
