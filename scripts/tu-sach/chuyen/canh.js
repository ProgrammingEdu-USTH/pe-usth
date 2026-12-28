const RUM = { tuong: '#d3a077', op: '#8a5643', nep: '#a86c4c' };
const LUC = { tuong: '#b9bd97', op: '#6f6a52', nep: '#8b8262' };
const SEN = { tuong: '#d9a48c', op: '#7f4c48', nep: '#a3655a' };
const LAM = { tuong: '#9fb3b4', op: '#5f5a63', nep: '#7f7478' };

const VUI = { vui: 0, mieng: { w: 17, cong: 9, mo: 0.75 }, may: 0.5 };
const CUOI = { mieng: { w: 16, cong: 10, mo: 0 } };
const NGHI = { mieng: { w: 9, cong: -2, mo: 0 }, may: 0.7, mayc: 0.2, nx: 0.6, ny: -0.8 };
const LO = { mieng: { w: 12, cong: -7, mo: 0 }, mayc: -0.8, may: 0.3, lua: 1 };
const ME = { vui: 1, mieng: { w: 15, cong: 9, mo: 0 } };
const dang = (x, o = {}) => ({ ...NEN, x, ...o });

function phieu(x, y, q, dong, o = {}) {
  const w = o.w || 132,
    h = o.h || 44 + dong.length * 27;
  at(x, y, q, o.s || 1, o.s || 1, () => {
    bong(R(-w / 2 + 4, 5, w, h), 0.3, 5);
    let d = `M${-w / 2} 0H${w / 2}V${h}`;
    for (let i = 0; i < 8; i++) d += `l${-w / 16} ${i % 1 ? 0 : -7}l${-w / 16} 7`;
    P(d + 'Z', o.nen || '#fff8e6', { w: 3 });
    dong.forEach((s, i) => (typeof s === 'function' ? s(-w / 2, 16 + i * 27, w) : chu(s, 0, 32 + i * 28, o.co || 21, o.m || '#33202a', { max: w - 18, dam: 700 })));
    if (o.ghim) P(C(0, 5, 7), '#c9503f', { w: 2.4 });
  });
}
const nguechNgoac = (x, y, w) => N(`M${x + 16} ${y + 6}q8 -16 14 0t14 -2t12 4t16 -8t12 8t${w - 100} -4`, 3.2, '#5a4660');
function hoiCham(x, y, s, m = '#fff6e0') {
  chu('?', x, y, 74 * s, INK, { dam: 800 });
  chu('?', x - 3, y - 3, 74 * s, m, { dam: 800 });
}
function bongNghi(x, y, rx, ry, ve, duoi = 1) {
  P(C(x - duoi * rx * 0.72, y + ry * 1.35, 7), '#fffaf0', { w: 3 });
  P(C(x - duoi * rx * 0.58, y + ry * 1.08, 11), '#fffaf0', { w: 3 });
  let d = '';
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * 6.283,
      X = x + Math.cos(a) * rx,
      Y = y + Math.sin(a) * ry;
    d += i ? `A${rx * 0.3} ${ry * 0.36} 0 0 1 ${X} ${Y}` : `M${X} ${Y}`;
  }
  P(d + 'Z', '#fffaf0', { w: 3.4 });
  ve(x, y);
}
function traDao(x, y, s) {
  at(x, y, 0, s, s, () => {
    bong(C(0, 2, 34, 7), 0.3, 4);
    N('M12 -92l16 -46', 8);
    N('M12 -92l16 -46', 4, '#c9503f');
    P('M-30 -96h60l-8 96h-44z', '#f7e6c6', { w: 3 });
    F('M-27 -76h54l-6 73h-42z', '#e8923f');
    F('M-27 -76h54l-1 14h-52z', '#f3b45f');
    P(C(-8, -70, 12, 9), '#f7c65a', { w: 2.2 });
    P(R(2, -58, 16, 15, 3), '#fff', { w: 1.8, op: 0.75 });
    F('M-24 -88h8l5 82h-7z', '#fff', { op: 0.4 });
  });
}
function banhChuoi(x, y, s) {
  at(x, y, 0, s, s, () => {
    P(C(0, 0, 50, 11), '#fbf1e0', { w: 3 });
    P('M-34 -6L-22 -50L36 -36L34 -4Z', '#c98a4a', { w: 3, sh: 'M20 -60h30v60h-26z' });
    P('M-22 -50L36 -36L34 -26L-25 -40Z', '#8c5236', { w: 2.4 });
    for (const [a, b] of [
      [-12, -22],
      [8, -16],
      [22, -20],
    ])
      P(C(a, b, 7, 6), '#f5dc8c', { w: 2 });
  });
}
function lyLon(x, y, s, mau, o = {}) {
  at(x, y, 0, s, s, () => {
    bong(C(0, 2, 42, 9), 0.34, 5);
    P('M-38 -112h76l-10 112h-56z', '#fbf1e0', { w: 3.4, sh: 'M14 -116h34v120h-40z' });
    P('M-35 -78h70l-5 50h-60z', mau, { w: 2.6 });
    P(R(-44, -126, 88, 16, 6), '#fffaf0', { w: 3.2 });
    if (o.chu) chu(o.chu, 0, -45, 17, '#fffaf0', { dam: 800, max: 60 });
  });
}
function chongCoc(x, y, n, mau, mo1) {
  const h = n * 3.3;
  bong(C(x, y + 2, 40, 9), 0.34, 5);
  for (let k = Math.round(n / 4) - 1; k >= 0; k--) {
    const Y = y - 40 - k * ((h - 40) / Math.max(1, Math.round(n / 4) - 1));
    P(`M${x - 34} ${Y}h68l-3 14h-62z`, mau, { w: 2.6, op: mo1 });
  }
  P(`M${x - 33} ${y - 40}h66l-8 40h-50z`, mau, { w: 3, op: mo1, sh: `M${x + 10} ${y - 44}h40v50h-44z` });
  P(R(x - 37, y - h - 4, 74, 11, 5), '#fffaf0', { w: 2.6, op: mo1 });
}
function nhan(x, y, s, o = {}) {
  const w = o.w || 86;
  P(R(x - w / 2, y - 17, w, 34, 5), o.c || '#fff6e0', { w: 2.8 });
  chu(s, x, y + 8, o.co || 22, o.m || '#33202a', { dam: 800, max: w - 12 });
}
function so1(x, y, q, s, o = {}) {
  const w = o.w || 170,
    h = o.h || 118;
  at(x, y, q, s, s, () => {
    bong(R(-w / 2 + 6, -h + 10, w, h), 0.34, 6);
    P(R(-w / 2, -h, w, h, 5), o.c || '#b3493f', { w: 3.4 });
    P(R(-w / 2 + 7, -h + 6, w - 14, h - 12, 3), '#fff8e6', { w: 2.4 });
    N(`M0 ${-h + 6}V-6`, 2.2);
    (o.dong || []).forEach((d, i) => chu(d, -w / 4, -h + 38 + i * 26, 21, '#5a4660', { dam: 600 }));
    if (o.tong) {
      N(`M${w * 0.1} ${-h + 40}h${w * 0.3}`, 2.4, '#c9a37e');
      chu(o.tong, w / 4, -h + 80, 40, '#1f6b4f', { dam: 800, max: w * 0.42 });
    }
  });
}
function soDong(x, y, w, c, ten) {
  bong(R(x - w / 2, y - 4, w, 12), 0.34, 5);
  P(R(x - w / 2, y - 30, w, 30, 4), c, { w: 3.2 });
  F(R(x - w / 2 + 10, y - 23, w - 14, 16), '#fff3dc');
  N(`M${x - w / 2 + 12} ${y - 18}h${w - 18}M${x - w / 2 + 12} ${y - 12}h${w - 18}`, 1.6, '#c9a37e');
  nhan(x, y - 15, ten, { w: 74, co: 17 });
}
function lungKhach(x, y, s, v) {
  at(x, y, 0, s, s, () => {
    P('M-112 160C-116 40 -92 -6 -44 -16H44C92 -6 116 40 112 160Z', v.ao, { w: 4, sh: 'M50 -30h90v200h-70z' });
    P(R(-22, -44, 44, 44, 10), v.da, { w: 3.4 });
    if (v.kieu === 'dai')
      P('M-78 -110C-92 -190 -44 -212 0 -212C44 -212 92 -190 78 -110C92 -40 80 24 60 34H-60C-80 24 -92 -40 -78 -110Z', v.toc, { w: 4, sh: 'M36 -220h70v260h-50z' });
    else {
      for (const k of [-1, 1]) P(C(k * 74, -104, 12, 15), v.da, { w: 3.2 });
      P('M-76 -108C-88 -186 -44 -206 0 -206C44 -206 88 -186 76 -108C74 -60 52 -30 0 -30C-52 -30 -74 -60 -76 -108Z', v.toc, { w: 4, sh: 'M34 -212h60v190h-40z' });
      if (v.mu) P('M-79 -118C-82 -186 -44 -210 0 -210C44 -210 82 -186 79 -118Q0 -96 -79 -118Z', v.mu, { w: 4, sh: 'M34 -214h60v110h-40z' });
    }
    N('M-46 -178Q-24 -196 6 -196', 5, v.mu ? '#e58a78' : v.sang);
  });
}
function can(x, y, so2, xong) {
  bong(C(x, y + 2, 120, 12), 0.36, 6);
  P(`M${x - 92} ${y}L${x - 70} ${y - 74}H${x + 70}L${x + 92} ${y}Z`, '#5c8d80', { w: 3.6, sh: `M${x + 40} ${y - 80}h70v90h-50z` });
  P(R(x - 52, y - 58, 104, 42, 6), '#22333a', { w: 3 });
  chu(so2, x, y - 27, 32, xong ? MINT : '#6f8a8c', { p: 'JBM', dam: 700 });
  P(R(x - 10, y - 90, 20, 18, 2), '#a8957d', { w: 3 });
  P(`M${x - 96} ${y - 104}h192l-16 16h-160z`, '#cfd3de', { w: 3.4 });
}
function hat(x, y, rx, n) {
  so = 41;
  for (let i = 0; i < n; i++) {
    const a = rnd(-1, 1),
      h = (1 - a * a) * rx * 0.42;
    at(x + a * rx, y - rnd(h), rnd(3), 1, 1, () => {
      P(C(0, 0, 9, 6.4), '#6b3f2c', { w: 2 });
      N('M-6 0q6 -3 12 0', 1.6, '#3a2018');
    });
  }
}
function baoCaPhe(x, y) {
  bong(C(x, y + 2, 78, 12), 0.36, 6);
  P(`M${x - 66} ${y}C${x - 84} ${y - 60} ${x - 74} ${y - 130} ${x - 54} ${y - 150}H${x + 54}C${x + 74} ${y - 130} ${x + 84} ${y - 60} ${x + 66} ${y}Z`, '#c9a878', {
    w: 3.6,
    sh: `M${x + 30} ${y - 160}h70v170h-60z`,
  });
  P(C(x, y - 150, 56, 15), '#a88858', { w: 3.4 });
  hat(x, y - 146, 44, 40);
  chu('CÀ PHÊ', x, y - 62, 24, '#6b3f2c', { dam: 800 });
}

const CANH = {
  PY12: {
    gio: 'dem',
    mau: RUM,
    nen() {
      ke(670, 320);
      cuaSo(130, 250, 250, 250, 'dem');
      denTreo(500, 230);
      ke(1330, 330);
      cuaSo(1010, 260, 250, 250, 'dem');
      denTreo(1300, 250);
      dayDen(196);
    },
    nguoi(sau) {
      const p = dang(395, sau ? { ...VUI, nghieng: 0.05, T: [-104, -14, 'dat'], P: [104, -120, 'nam'] } : { ...NGHI, nghieng: -0.06, T: [-104, -14, 'dat'], P: [92, -196, 'nam'] });
      return [[p, LINH]];
    },
    truoc(sau) {
      mayNhanh(780, Q + 40, { tat: 1, s: 0.8 });
      P(R(180, Q + 58, 420, 18, 8), '#94603f', { w: 3.4 });
      traDao(240, Q + 60, 0.95);
      lyLon(385, Q + 60, 0.78, '#a5714e');
      banhChuoi(520, Q + 56, 1);
      nhan(240, Q + 92, '35', { w: 70, co: 25 });
      nhan(385, Q + 92, '32', { w: 70, co: 25 });
      nhan(520, Q + 92, '25', { w: 70, co: 25 });
      if (sau) the(512, 668, 1.15, 0.1, 92, { co: 54 });
      else bongNghi(575, 440, 70, 46, (x, y) => chu('+  +  ?', x, y + 12, 32, INK, { dam: 800 }), 1);
    },
    tay: [0],
  },
  NP14: {
    gio: 'sang',
    mau: LUC,
    nen() {
      cuaSo(150, 250, 270, 270, 'sang');
      dongHo(530, 330, 66, 7, 0);
      ke(620, 330);
      bang(1100, 230, 300, 280);
      ke(1500, 330);
    },
    nguoi(sau) {
      return [[dang(655, sau ? { ...ME, T: [-96, -14, 'dat'], P: [128, -190, 'chi'] } : { ...NGHI, nx: -0.2, ny: 0.8, T: [-96, -14, 'dat'], P: [92, -196, 'nam'] }), TU]];
    },
    truoc(sau, slip) {
      slip.rows.forEach((r, i) => {
        const n = +r.cells[1],
          x = 190 + i * 155,
          an = sau && n <= 40;
        chongCoc(x, Q + 62, n, an ? '#b9aaa6' : ['#e0785c', '#efb84a', '#5fa38a', '#4f86b5', '#8c6bb1'][i], an ? 0.42 : 1);
        nhan(x, Q + 92, r.cells[0] + ' giờ', { w: 92, c: sau && !an ? '#ffd47a' : '#fff6e0' });
      });
      if (sau) {
        const y = Q + 62 - 40 * 3.3;
        g.save();
        g.setLineDash([16, 12]);
        N(`M112 ${y}H${190 + 4 * 155 + 78}`, 4.6, '#c9503f');
        g.restore();
        nhan(120, y - 26, '40 cốc', { w: 92, c: '#c9503f', m: '#fff6e0', co: 20 });
      }
    },
    tay: [],
  },
  PD14: {
    gio: 'dem',
    mau: SEN,
    nen() {
      ke(130, 320);
      cuaSo(620, 240, 250, 260, 'dem');
      denTreo(560, 230);
      ke(1040, 320);
      denTreo(1480, 230);
      dayDen(180);
    },
    nguoi(sau) {
      return [
        [dang(500, sau ? { ...VUI, quay: 0.25, T: [-112, -14, 'dat'], P: [150, -150, 'chi'] } : { ...LO, nghieng: 0.07, T: [-92, -200, 'nam'], P: [100, -14, 'dat'] }), LINH],
      ];
    },
    truoc(sau, slip) {
      if (!sau) {
        const cho = [
          [190, 742, -0.2],
          [330, 776, 0.14],
          [492, 768, -0.08],
          [662, 744, 0.22],
          [812, 772, -0.12],
        ];
        slip.rows.forEach((r, i) => phieu(cho[i][0], cho[i][1], cho[i][2], [r.cells[0], r.cells[1] + ' cốc'], { w: 146 }));
        return;
      }
      slip.results.forEach((r, i) => {
        const x = 215 + i * 285,
          n = +r.cells[1];
        khay(x, Q + 62, n, n > 2 ? 3 : 2, 1.12);
        nhan(x, Q + 98, `${r.cells[0]}: ${n}`, { w: 188, c: i === slip.hit ? '#ffd47a' : '#fff6e0' });
      });
    },
    tay: [],
  },
  VZ04: {
    gio: 'chieu',
    mau: RUM,
    nen(sau, slip) {
      bang(330, 215, 560, 350, (x, y, w, h) => {
        const L = 74,
          B = h - 34;
        chu('Số cốc mỗi ngày', x + w / 2 + 14, y + 40, 27, '#ffe2a6', { dam: 700 });
        N(`M${x + L} ${y + 60}V${y + B}H${x + w - 24}`, 4, '#f8efdc');
        slip.results.forEach((r, i) => {
          const Y = y + 68 + i * 44,
            it = sau && i === slip.hit;
          chu(r.cells[0], x + L - 12, Y + 25, 22, it ? '#ffc64f' : '#f8efdc', { a: 'right', dam: 700 });
          if (sau) {
            P(R(x + L + 2, Y + 3, 360 * r.bar, 32, 3), it ? '#ffc64f' : '#7fb7a8', { w: 2.6 });
            chu(r.cells[1], x + L + 14 + 360 * r.bar, Y + 28, 23, it ? '#ffc64f' : '#f8efdc', { a: 'left', dam: 700 });
          }
        });
        if (!sau) hoiCham(x + w / 2 + 40, y + 200, 1.5, '#8fb0a2');
      });
      cuaSo(1080, 250, 280, 270, 'chieu');
      ke(1460, 330);
      denTreo(250, 190);
    },
    nguoi(sau) {
      return [[dang(230, sau ? { ...VUI, quay: 0.35, T: [-92, -14, 'dat'], P: [136, -190, 'xoe'] } : { ...NGHI, quay: 0.3, T: [-92, -14, 'dat'], P: [92, -196, 'nam'] }), LINH]];
    },
    truoc(sau) {
      mayPha(560);
      lyLon(420, Q + 64, 0.72, '#5fa38a');
      if (sau) banhChuoi(320, Q + 64, 0.8);
    },
    tay: [0],
  },
  SY03: {
    gio: 'chieu',
    mau: LAM,
    nen() {
      cuaSo(130, 250, 240, 250, 'chieu');
      ke(560, 280);
      denTreo(470, 220);
      ke(1060, 320);
      bang(1500, 240, 300, 260);
    },
    nguoi(sau) {
      return [[dang(250, sau ? { ...VUI, quay: 0.3, T: [-88, -14, 'dat'], P: [128, -96, 'xoe'] } : { ...LO, quay: 0.35, T: [-88, -14, 'dat'], P: [92, -196, 'nam'] }), LINH]];
    },
    truoc(sau, slip) {
      mayNhanh(640, Q + 46, { s: 1.32, rung: sau ? 0 : 1 });
      manHinh(640, Q + 46, {
        s: 1.32,
        ve: (X, Y, W) => {
          slip.rows.forEach((r, i) => {
            const co = slip.results.some((k) => k.from.includes(r.id)),
              y = Y + 12 + i * 39,
              mo1 = sau && !co ? 0.3 : 1;
            P(R(X + 14, y, W - 28, 32, 12), sau && co ? '#ffd47a' : '#e9fbf2', { w: 0.01, s: '#0f3a3c', op: mo1 });
            chu(r.cells[0], X + 28, y + 23, 19, '#17302e', { a: 'left', dam: 700, max: W - 58, op: mo1 });
          });
        },
      });
      if (sau) {
        lyLon(330, Q + 70, 0.72, '#c9503f', { chu: 'HD07' });
        lyLon(410, Q + 82, 0.72, '#4f86b5', { chu: 'HD12' });
      }
    },
    tay: [0],
  },
  CT04: {
    gio: 'sang',
    mau: SEN,
    nen(sau, slip) {
      N('M170 262H830', 8);
      N('M170 262H830', 4, '#cfd3de');
      for (const x of [170, 830]) P(C(x, 262, 9), '#a8957d', { w: 3 });
      const ds = sau ? slip.results : slip.rows;
      ds.forEach((r, i) =>
        phieu(262 + i * 238, 258, 0, [r.cells[0], r.cells[1] + ' phút'], { w: 128, s: 1.42, nen: ['#fff8e6', '#ffe9b0', '#fde0d4'][+r.cells[0].slice(-1) - 1], ghim: 1 }),
      );
      chau(930, 548, 0.9, '#b9604a');
      ke(1080, 300);
      cuaSo(1560, 250, 260, 250, 'sang');
    },
    nguoi(sau) {
      return [[dang(500, sau ? { ...VUI, y: Q + 60, T: [-150, -26, 'xoe'], P: [104, -16, 'dat'] } : { ...LO, y: Q + 60, T: [-104, -16, 'dat'], P: [104, -16, 'dat'] }), LINH]];
    },
    truoc(sau) {
      const tt = sau ? ['mai', 'bach', 'an'] : ['an', 'mai', 'bach'];
      if (sau) lyLon(330, Q + 44, 0.72, '#5fa38a');
      else mayPha(716, Q + 26);
      tt.forEach((k, i) => lungKhach(262 + i * 238, 1006, 0.84, KHACH[k]));
    },
    tay: [],
  },
  CT14: {
    gio: 'dem',
    mau: RUM,
    nen(sau) {
      ke(110, 300);
      dongHo(560, 320, 62, sau ? 21 : 23, sau ? 5 : 40);
      cuaSo(660, 240, 230, 250, 'dem');
      denTreo(500, 190);
      ke(1060, 320);
      denTreo(1500, 200);
      dayDen(176);
    },
    nguoi(sau) {
      if (!sau) return [[dang(500, { ...LO, mat: 0.55, nghieng: 0.1, T: [-94, -196, 'nam'], P: [104, -14, 'dat'] }), LINH]];
      return [
        [dang(230, { ...ME, s: 0.92, T: [-84, -16, 'dat'], P: [84, -16, 'dat'] }), LINH],
        [dang(520, { ...CUOI, s: 0.92, T: [-84, -16, 'dat'], P: [84, -16, 'dat'] }), TU],
      ];
    },
    truoc(sau, slip) {
      const mau = ['#b3493f', '#3f7d74', '#8c6bb1'];
      if (!sau) {
        slip.rows.forEach((r, i) => soDong(500 + (i - 1) * 12, Q + 72 - (2 - i) * 32, 230 - i * 8, mau[i], r.cells[0]));
        coc(700, Q + 60, 1.5);
        coc(760, Q + 66, 1.5, '#e8c9a6');
        return;
      }
      mayNhanh(800, Q + 26, { s: 0.86 });
      manHinh(800, Q + 26, { s: 0.86, ve: (X, Y, W, H) => matNhanh(X + W / 2, Y + H / 2, 1.1, { vui: 1 }) });
      slip.rows.forEach((r, i) => {
        const x = [230, 520, 800][i];
        so1(x, Q + 104, 0, 1.12, { c: mau[i], dong: r.cells[1].split(', '), tong: slip.results[i].cells[1] });
        nhan(x, Q + 122, r.cells[0], { w: 92 });
      });
    },
    tay: [],
  },
  GU05: {
    gio: 'sang',
    mau: LAM,
    nen() {
      cuaSo(640, 240, 240, 250, 'sang');
      ke(110, 300);
      ke(1050, 320);
      cuaSo(1540, 250, 260, 250, 'sang');
    },
    nguoi(sau) {
      return [[dang(300, sau ? { ...VUI, quay: 0.2, T: [-134, -112, 'nam'], P: [96, -14, 'dat'] } : { ...LO, T: [-134, -112, 'nam'], P: [96, -14, 'dat'] }), LINH]];
    },
    truoc(sau, slip) {
      mayNhanh(650, Q + 52, { s: 1.24, tat: !sau });
      if (sau) {
        manHinh(650, Q + 52, {
          s: 1.24,
          ve: (X, Y, W) =>
            slip.rows.forEach((r, i) => {
              const y = Y + 14 + i * 50;
              chu(r.cells[0], X + 64, y + 28, 21, MINT, { p: 'JBM', a: 'right' });
              P(R(X + 78, y, W - 98, 40, 6), '#f4fff9', { w: 0.01 });
              chu(r.cells[1], X + 92, y + 28, 22, '#17302e', { a: 'left', dam: 700 });
            }),
        });
        phieu(132, 552, -0.08, [slip.results[0].cells[0].split(', ')[0], slip.results[0].cells[0].split(', ')[1]], { w: 150, co: 25 });
      } else {
        phieu(132, 552, -0.08, [nguechNgoac, nguechNgoac, nguechNgoac], { w: 146 });
        phieu(420, 800, 0.3, [nguechNgoac, nguechNgoac], { w: 126 });
        phieu(330, 822, -0.22, [nguechNgoac, nguechNgoac], { w: 126 });
      }
    },
    tay: [0],
  },
  EX02: {
    gio: 'chieu',
    mau: LUC,
    nen() {
      ke(120, 300);
      cuaSo(630, 250, 250, 250, 'chieu');
      denTreo(560, 200);
      ke(1060, 320);
      cuaSo(1540, 250, 260, 250, 'chieu');
    },
    nguoi(sau) {
      return [
        [dang(450, sau ? { ...VUI, quay: 0.2, T: [-104, -60, 'xoe'], P: [104, -20, 'dat'] } : { ...NGHI, quay: 0.2, ny: 0.8, T: [-104, -20, 'dat'], P: [92, -196, 'nam'] }), LINH],
      ];
    },
    truoc(sau, slip) {
      baoCaPhe(190, Q + 50);
      can(690, Q + 56, sau ? slip.results[0].cells[1] + ' g' : '?', sau);
      hat(690, Q - 50, 62, sau ? 34 : 12);
      slip.rows.forEach((r, i) => {
        const x = 330 + i * 76;
        coc(x, Q + 84, 1.5, ['#fbf1e0', '#e8c9a6', '#d9a7a0', '#cfe0d8'][i]);
        nhan(x, Q + 108, r.cells[1], { w: 62, co: 21 });
      });
    },
    tay: [],
  },
  RD03: {
    gio: 'sang',
    mau: SEN,
    nen(sau, slip) {
      bang(130, 215, 520, 350, (x, y, w) => {
        chu('THỰC ĐƠN', x + w / 2, y + 48, 32, '#ffe2a6', { dam: 800 });
        N(`M${x + 130} ${y + 62}q110 8 ${w - 260} 0`, 2.6, '#ffe2a6');
        const ds = sau ? slip.results : slip.rows;
        ds.forEach((r, i) => {
          const Y = y + 82 + i * 58,
            q = sau ? 0 : [-0.02, 0.03, -0.03, 0.02][i],
            mau = { 'Trà đào': '#ffd9a0', Latte: '#fff6e0', 'Bạc xỉu': '#f6cfc0', Mocha: '#cfe6da' }[r.cells[0]];
          at(x + 150, Y + 22, q, 1, 1, () => {
            P(R(-116, -22, 232, 46, 5), mau, { w: 3 });
            chu(r.cells[0], 0, 10, 26, '#33202a', { dam: 700 });
          });
          at(x + w - 88, Y + 22, -q, 1, 1, () => {
            P(R(-52, -22, 104, 46, 5), mau, { w: 3 });
            chu(r.cells[1], 0, 11, 28, '#33202a', { dam: 800 });
          });
        });
      });
      ke(1050, 320);
      cuaSo(1520, 250, 270, 260, 'sang');
    },
    nguoi(sau) {
      return [
        [
          dang(
            770,
            sau ? { ...ME, quay: -0.2, T: [-136, -176, 'xoe'], P: [96, -14, 'dat'] } : { ...NGHI, quay: -0.35, nx: -0.8, ny: -0.5, T: [-128, -190, 'chi'], P: [96, -14, 'dat'] },
          ),
          TU,
        ],
      ];
    },
    truoc() {
      chau(170, Q + 60, 1, '#4f86a5');
      soDong(400, Q + 66, 200, '#8c6bb1', 'Sổ');
      coc(560, Q + 66, 1.7);
    },
    tay: [0],
  },
  TH02: {
    gio: 'chieu',
    mau: RUM,
    nen() {
      cuaSo(130, 270, 230, 230, 'chieu');
      cuaSo(640, 270, 230, 230, 'chieu');
      ke(1050, 320);
      cuaSo(1540, 260, 260, 250, 'chieu');
      const day = (y) => {
        N(`M-20 ${y}q510 130 1040 0t1040 0`, 3);
        for (let i = 0; i < 13; i++) {
          const x = 10 + i * 80,
            u = (x + 20) / 1040,
            Y = y + 4 * 65 * u * (1 - u);
          P(`M${x - 22} ${Y}h44l-22 42z`, ['#c9503f', '#efb84a', '#3f7d74', '#8c6bb1'][i % 4], { w: 2.8 });
        }
      };
      day(200);
      P(R(376, 286, 250, 74, 8), '#3f7d74', { w: 3.6 });
      P(R(386, 296, 230, 54, 5), '#fff6e0', { w: 2.4 });
      chu('Quán Mây 2', 501, 333, 31, '#c9503f', { dam: 800 });
    },
    nguoi(sau) {
      return [
        [dang(395, { ...(sau ? VUI : NGHI), nx: 0, s: 0.95, T: [-92, -14, 'dat'], P: [66, -14, 'dat'], quay: 0.15 }), LINH],
        [dang(610, { ...(sau ? ME : CUOI), s: 0.95, T: [-66, -14, 'dat'], P: [92, -14, 'dat'], quay: -0.15 }), TU],
      ];
    },
    truoc(sau, slip) {
      const [am, la] = slip.results;
      lyLon(205, Q + 78, 1.35, '#a5714e', { chu: 'Latte' });
      lyLon(800, Q + 78, 1.35, '#4a3228', { chu: 'Americano' });
      nhan(205, Q + 104, sau ? la.cells[2] + ' cốc' : '? cốc', { w: 128, co: 24 });
      nhan(800, Q + 104, sau ? am.cells[2] + ' cốc' : '? cốc', { w: 128, co: 24, c: sau ? '#ffd47a' : '#fff6e0' });
      for (let i = 0; i < 7; i++) xu(330, Q + 74 - i * 9, 2.4);
      for (let i = 0; i < 6; i++) xu(690, Q + 74 - i * 9, 2.4);
      if (sau) {
        nhan(330, Q + 104, la.cells[1], { w: 96, co: 21 });
        nhan(690, Q + 104, am.cells[1], { w: 96, co: 21 });
      }
    },
    tay: [],
  },
};
