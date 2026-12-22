/**
 * Bút vẽ chung: nét mực, bóng tay, và những đồ vật của Tủ sách, vẽ theo căn phòng Góc học (nét mực nâu đen, mảng màu chuyển
 * nhẹ, đèn vàng bên trái, trời tím ngoài cửa sổ). Mọi thứ là hàm trả về chuỗi SVG; không tệp mô hình, không ảnh của ai.
 */
export const MUC = '#1b0f16';
export const r1 = (v) => Math.round(v * 10) / 10;
const f = (...v) => v.map(r1).join(' ');

/** Số ngẫu nhiên có hạt giống: vẽ lại lúc nào cũng ra đúng tấm hình cũ. */
export function xucXac(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const muc = (d, w = 2.4, them = '') => `<path d="${d}" fill="none" stroke="${MUC}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${them}/>`;
export const mang = (d, mau, w = 2.4, them = '') =>
  `<path d="${d}" fill="${mau}" ${w ? `stroke="${MUC}" stroke-width="${w}" stroke-linejoin="round"` : ''} ${them}/>`;
export const nhom = (bien, ...trong) => `<g transform="${bien}">${trong.flat(9).join('')}</g>`;
/** Lật ngang một món đồ quanh trục x = `x`. */
export const nhomLat = (x, trong) => nhom(`translate(${x} 0) scale(-1 1)`, trong);
export const dai = (id, moc, huong = 'x1="0" y1="0" x2="0" y2="1"') =>
  `<linearGradient id="${id}" ${huong}>${moc.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
export const toa = (id, moc, them = '') =>
  `<radialGradient id="${id}" ${them}>${moc.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const NGANG = 'x1="0" y1="0" x2="1" y2="0"';
const CHEO = 'x1="0" y1="0" x2="1" y2="1"';

export const DEFS = [
  dai('dong', [[0, '#e6a071'], [0.45, '#b56c4a'], [1, '#6d3a34']], NGANG),
  dai('dongDung', [[0, '#dd9465'], [0.5, '#a96245'], [1, '#6b3932']]),
  toa('longDen', [[0, '#fffbe6'], [0.45, '#ffe6a6'], [1, '#f2b161']]),
  toa('quang', [[0, '#ffe2a8', 0.95], [0.18, '#ffc879', 0.55], [0.5, '#ff9f56', 0.2], [1, '#ff8a4a', 0]]),
  toa('quangNho', [[0, '#fff3c9', 1], [0.25, '#ffd07a', 0.6], [1, '#ffb050', 0]]),
  dai('chau', [[0, '#d98a62'], [0.4, '#bd6c4c'], [1, '#7c3f39']], NGANG),
  dai('go', [[0, '#c98a58'], [0.4, '#a56a45'], [1, '#6e4139']], NGANG),
  dai('goKhung', [[0, '#a8653f'], [1, '#7c4636']]),
  dai('troi', [[0, '#8673c9'], [0.42, '#a98bd6'], [0.72, '#dba3c4'], [1, '#f7bfa0']]),
  dai('giay', [[0, '#fff2d2'], [1, '#e2c79c']], NGANG),
  dai('giayBen', [[0, '#e9d0a4'], [1, '#b98f6d']], NGANG),
  dai('laSang', [[0, '#b9c56c'], [1, '#76924f']], CHEO),
  dai('laVua', [[0, '#a2b35f'], [1, '#5f7d49']], CHEO),
  dai('laToi', [[0, '#7f9655'], [1, '#456345']], CHEO),
  `<filter id="nhoe2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2"/></filter>`,
  `<filter id="nhoe6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>`,
  `<filter id="nhoe20" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="20"/></filter>`,
  `<filter id="nhoe50" x="-90%" y="-90%" width="280%" height="280%"><feGaussianBlur stdDeviation="50"/></filter>`,
  // Tay người không kẻ thẳng như thước: lệch vài phần mười đơn vị.
  `<filter id="tay" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4.2" xChannelSelector="R" yChannelSelector="G"/></filter>`,
  // Hạt giấy vẽ.
  `<filter id="hat" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 1.1 -0.36"/></filter>`,
  // Vệt cọ rộng, chạy ngang.
  `<filter id="co" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.0022 0.011" numOctaves="3" seed="11"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 0.86  0 0 0 0 0.8  1.5 0 0 0 -0.62"/></filter>`,
].join('');

// ── đèn bàn bằng đồng, chụp nghiêng về phía sách ───────────────────────────────
export function den(x, y, s = 1) {
  const ong = (d) => `${muc(d, 12.5)}<path d="${d}" fill="none" stroke="url(#dongDung)" stroke-width="8" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#f0b98c" stroke-width="1.8" stroke-linecap="round" transform="translate(-1.8 -1)" opacity=".8"/>`;
  return nhom(`translate(${x} ${y}) scale(${s})`,
    `<ellipse cx="10" cy="2" rx="62" ry="9" fill="${MUC}" opacity=".38" filter="url(#nhoe2)"/>`,
    ong('M0 -10L-44 -128'),
    ong('M-44 -128L20 -226'),
    mang('M-46 -6C-46 -18 -22 -24 0 -24C22 -24 46 -18 46 -6C46 4 22 8 0 8C-22 8 -46 4 -46 -6z', 'url(#dong)', 2.8),
    `<path d="M-38 -8C-30 -15 -14 -18 2 -18" fill="none" stroke="#ffd2a4" stroke-width="2.4" stroke-linecap="round" opacity=".75"/>`,
    `<circle cx="-44" cy="-128" r="10.5" fill="url(#dong)" stroke="${MUC}" stroke-width="2.8"/><circle cx="-44" cy="-128" r="3.6" fill="${MUC}"/>`,
    nhom('translate(20 -226) rotate(-36)',
      mang('M-15 -14C-15 -20 -9 -23 0 -23C9 -23 15 -20 15 -14L17 20L-17 20z', 'url(#dong)', 2.8),
      muc('M-15 -4H15', 1.6),
      mang('M-18 16C-34 26 -56 58 -60 92C-60 104 60 104 60 92C56 58 34 26 18 16C8 12 -8 12 -18 16z', 'url(#dong)', 3),
      `<path d="M-24 28C-38 42 -49 64 -52 84" fill="none" stroke="#ffcf9f" stroke-width="5" stroke-linecap="round" opacity=".55"/>`,
      `<ellipse cx="0" cy="93" rx="60" ry="17" fill="url(#longDen)" stroke="${MUC}" stroke-width="3"/>`,
      `<ellipse cx="1" cy="92" rx="20" ry="13" fill="#fffef4"/>`,
    ),
  );
}
/** Tâm của miệng đèn, để đặt quầng sáng. */
export const miengDen = (x, y, s = 1) => [x + s * (20 + 93 * Math.sin((36 * Math.PI) / 180)), y + s * (-226 + 93 * Math.cos((36 * Math.PI) / 180))];

// ── thường xuân trong chậu đất ─────────────────────────────────────────────────
const LA = 'M0 0C-3 -3 -11 -2 -19 3C-19 -5 -23 -12 -30 -17C-23 -19 -17 -22 -14 -28C-9 -36 -4 -42 0 -50C4 -42 9 -36 14 -28C17 -22 23 -19 30 -17C23 -12 19 -5 19 3C11 -2 3 -3 0 0z';
const NUA = 'M0 0C3 -3 11 -2 19 3C19 -5 23 -12 30 -17C23 -19 17 -22 14 -28C9 -36 4 -42 0 -50z';
export function la(x, y, goc, s, sac = 'laVua') {
  return nhom(`translate(${f(x, y)}) rotate(${r1(goc)}) scale(${r1(s * 100) / 100})`,
    mang(LA, `url(#${sac})`, 2.7 / s),
    `<path d="${NUA}" fill="#1f3a36" opacity=".2"/>`,
    `<path d="M0 -3V-39M0 -14L-15 -17M0 -14L15 -17M0 -24L-6 -30M0 -24L6 -30" fill="none" stroke="#24402f" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>`);
}
export function cay(x, y, s = 1, { roi = [], seed = 5, tuyet = false } = {}) {
  const x3 = xucXac(seed);
  const ra = [];
  const day = (diem, soLa, co = 0.72) => {
    const d = `M${f(...diem[0])}C${diem.slice(1).map((p) => f(...p)).join(' ')}`;
    ra.push(`<path d="${d}" fill="none" stroke="${MUC}" stroke-width="6.4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#5f7446" stroke-width="3" stroke-linecap="round"/>`);
    const [a, b, c, e] = diem;
    for (let i = 1; i <= soLa; i += 1) {
      const t = i / soLa;
      const v = 1 - t;
      const p = [0, 1].map((k) => v * v * v * a[k] + 3 * v * v * t * b[k] + 3 * v * t * t * c[k] + t * t * t * e[k]);
      const q = [0, 1].map((k) => 3 * v * v * (b[k] - a[k]) + 6 * v * t * (c[k] - b[k]) + 3 * t * t * (e[k] - c[k]));
      const huong = (Math.atan2(q[1], q[0]) * 180) / Math.PI + 90;
      const ben = i === soLa ? 0 : i % 2 ? 62 : -62;
      ra.push(la(p[0], p[1], huong + ben + (x3() - 0.5) * 26, co * (0.78 + x3() * 0.4) * (i === soLa ? 0.8 : 1), t > 0.55 ? 'laToi' : 'laVua'));
    }
  };
  // dây sau chậu
  day([[-20, -112], [-70, -132], [-96, -92], [-106, -40]], 5, 0.66);
  // tán: từ sau ra trước
  const tan = [
    [-34, -120, -34, 1.02, 'laToi'], [34, -122, 32, 1.02, 'laToi'], [0, -126, 2, 1.12, 'laToi'], [-54, -108, -62, 0.92, 'laToi'], [56, -108, 66, 0.92, 'laToi'],
    [-22, -114, -18, 1.02, 'laVua'], [24, -112, 20, 1.0, 'laVua'], [-46, -100, -54, 0.9, 'laVua'], [46, -98, 58, 0.9, 'laVua'], [4, -106, -6, 1.0, 'laSang'],
    [-30, -96, -40, 0.86, 'laSang'], [28, -94, 44, 0.82, 'laVua'], [-8, -92, -12, 0.84, 'laSang'], [12, -88, 26, 0.72, 'laVua'], [-46, -84, -96, 0.74, 'laVua'], [48, -84, 100, 0.72, 'laToi'],
  ];
  ra.push(`<path d="M0 -84L2 -128" stroke="${MUC}" stroke-width="5"/>`);
  const chau = [
    mang('M-45 -66L-35 -4C-34 4 34 4 35 -4L45 -66z', 'url(#chau)', 3),
    `<path d="M20 -64L15 0C28 -1 34 -3 35 -5L45 -64z" fill="#4b2230" opacity=".3"/>`,
    `<path d="M-34 -54L-27 -10" stroke="#ffc49a" stroke-width="4" stroke-linecap="round" opacity=".45"/>`,
    mang('M-51 -88C-51 -94 51 -94 51 -88L48 -66C48 -60 -48 -60 -48 -66z', 'url(#chau)', 3),
    `<path d="M-44 -84C-20 -80 10 -79 36 -82" fill="none" stroke="#ffc49a" stroke-width="2.6" stroke-linecap="round" opacity=".5"/>`,
    `<path d="M-46 -63C-20 -57 20 -57 46 -63L45 -54C20 -49 -20 -49 -44 -54z" fill="${MUC}" opacity=".25"/>`,
  ];
  const sau = ra.splice(0);
  for (const [lx, ly, g, k, c] of tan) ra.push(la(lx * 1.04, ly + 14, g, k * 0.92, c));
  for (const d of roi) day(...d);
  if (tuyet) ra.push('');
  return nhom(`translate(${x} ${y}) scale(${s})`,
    `<ellipse cx="14" cy="0" rx="54" ry="8" fill="${MUC}" opacity=".36" filter="url(#nhoe2)"/>`, sau, chau, ra);
}

// ── chồng sách nằm: ba cuốn sắp ra mắt ─────────────────────────────────────────
export function chongSach(x, y, s = 1) {
  const D = [34, -20];
  const cuon = (cx, cy, w, h, mau, dam, ten) => {
    const p = (a, b) => f(cx + a, cy + b);
    return [
      // bìa trên lộ ra phía sau
      mang(`M${p(0, -h)}L${p(D[0], -h + D[1])}L${p(w + D[0], -h + D[1])}L${p(w, -h)}z`, dam, 2.6),
      // ruột giấy ở đầu phải
      mang(`M${p(w - 3, -h + 4)}L${p(w + D[0] - 5, -h + D[1] + 6)}L${p(w + D[0] - 5, D[1] - 2)}L${p(w - 3, -4)}z`, 'url(#giayBen)', 2.2),
      [0.28, 0.5, 0.72].map((t) => muc(`M${p(w, -h + 4 + (h - 8) * t)}L${p(w + D[0] - 7, -h + D[1] + 6 + (h - 8) * t)}`, 0.9, 'opacity=".5"')).join(''),
      muc(`M${p(w, 0)}L${p(w + D[0], D[1])}L${p(w + D[0], D[1] - 5)}`, 2.4),
      // gáy
      mang(`M${p(6, 0)}C${p(-3, -h * 0.2)} ${p(-3, -h * 0.8)} ${p(6, -h)}L${p(w, -h)}L${p(w, 0)}z`, mau, 2.8),
      `<path d="M${p(8, -h + 5)}L${p(w - 4, -h + 5)}" stroke="#ffe9c8" stroke-width="2.2" opacity=".3" stroke-linecap="round"/>`,
      `<path d="M${p(6, 0)}C${p(1, -h * 0.12)} ${p(0, -h * 0.2)} ${p(0, -h * 0.32)}L${p(w, -h * 0.32)}L${p(w, 0)}z" fill="${MUC}" opacity=".22"/>`,
      [15, 21, w - 25, w - 19].map((a) => `<path d="M${p(a, -h + 3)}V${r1(cy - 3)}" stroke="#f3d9a0" stroke-width="2.4" opacity=".85"/>`).join(''),
      `<text x="${r1(cx + w / 2)}" y="${r1(cy - h / 2 + 8.4)}" text-anchor="middle" font-family="YesevaOne" font-size="24" fill="#ffeecb">${ten}</text>`,
    ].flat().join('');
  };
  return nhom(`translate(${x} ${y}) scale(${s})`,
    `<path d="M-2 2L232 2L276 -14L240 -20z" fill="${MUC}" opacity=".34" filter="url(#nhoe2)"/>`,
    cuon(4, 0, 206, 40, '#7d4a3a', '#5b332f', 'Git'),
    cuon(-4, -40, 216, 44, '#3f6d74', '#2c4b57', 'Thuật toán'),
    cuon(12, -84, 186, 36, '#80684a', '#5b4738', 'Web'),
  );
}

// ── dây đèn ───────────────────────────────────────────────────────────────────
/** `diem` là các đinh treo; giữa hai đinh dây võng xuống `vong`. */
export function dayDen(diem, vong = 26, buoc = 46, r = 4.6) {
  let d = '';
  const bong = [];
  for (let i = 0; i < diem.length - 1; i += 1) {
    const [a, b] = [diem[i], diem[i + 1]];
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + vong * 2];
    d += `${i ? 'L' : 'M'}${f(...a)}Q${f(...c, ...b)}`;
    const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / buoc));
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n;
      const v = 1 - t;
      bong.push([v * v * a[0] + 2 * v * t * c[0] + t * t * b[0], v * v * a[1] + 2 * v * t * c[1] + t * t * b[1]]);
    }
  }
  return [
    muc(d, 1.9),
    bong.map(([x, y]) => `<circle cx="${r1(x)}" cy="${r1(y + 6)}" r="${r * 5}" fill="url(#quangNho)" opacity=".55"/>`).join(''),
    bong.map(([x, y]) => `<path d="M${f(x, y)}v3" stroke="${MUC}" stroke-width="3.4"/><circle cx="${r1(x)}" cy="${r1(y + 7)}" r="${r}" fill="#fff4cf" stroke="#c98a4a" stroke-width="1.2"/>`).join(''),
  ].join('');
}

// ── cành thông Giáng Sinh ─────────────────────────────────────────────────────
/** Một nhánh kim: vẽ nét mực to trước, nét xanh nhỏ hơn đè lên, viền mực tự có. */
function kim(pts, x3, dai0 = 19) {
  const g = [];
  pts.forEach(([x, y, huong], i) => {
    for (const ben of [-1, 1]) {
      for (let k = 0; k < 2; k += 1) {
        const a = huong + ben * (0.55 + x3() * 0.75);
        const L = dai0 * (0.72 + x3() * 0.5);
        g.push([x, y, x + Math.cos(a) * L, y + Math.sin(a) * L + 3, (i + k) % 3]);
      }
    }
  });
  const net = (o) => g.map(([a, b, c, d]) => `M${f(a, b)}L${f(c, d)}`).filter((_, i) => o === undefined || g[i][4] === o).join('');
  return `<path d="${net()}" stroke="${MUC}" stroke-width="7" stroke-linecap="round" fill="none"/><path d="${net(0)}" stroke="#3c5f45" stroke-width="3.8" stroke-linecap="round" fill="none"/><path d="${net(1)}" stroke="#55794f" stroke-width="3.8" stroke-linecap="round" fill="none"/><path d="${net(2)}" stroke="#7f9a5c" stroke-width="3.4" stroke-linecap="round" fill="none"/>`;
}
export function quaChau(x, y, r, mau, day = 14) {
  const [a, b] = { do: ['#e0604f', '#8c2737'], vang: ['#f3c06a', '#a8652f'], kem: ['#fbeed6', '#b9a0a8'] }[mau];
  const id = `qc${mau}`;
  return [
    `<defs>${toa(id, [[0, a], [0.55, a], [1, b]], 'cx="0.36" cy="0.32" r="0.8"')}</defs>`,
    muc(`M${f(x, y - r - day)}V${r1(y - r)}`, 1.8),
    mang(`M${f(x - 4, y - r - 5)}h8v7h-8z`, '#d79b52', 1.8),
    `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r}" fill="url(#${id})" stroke="${MUC}" stroke-width="2.6"/>`,
    `<path d="M${f(x - r * 0.55, y - r * 0.1)}A${r * 0.6} ${r * 0.6} 0 0 1 ${f(x - r * 0.05, y - r * 0.6)}" fill="none" stroke="#fff" stroke-width="${r1(r * 0.17)}" stroke-linecap="round" opacity=".75"/>`,
  ].join('');
}
/** Nơ đỏ ở hai đầu vòng thông, che chỗ đóng đinh. */
const no = (x, y, s) => nhom(`translate(${r1(x)} ${r1(y)}) scale(${r1(s * 100) / 100})`,
  mang('M-3 4C-10 18 -12 30 -20 40L-8 38L-2 46C0 32 2 18 3 4z', '#a5333d', 2.6), mang('M3 4C8 18 12 26 22 34L12 36L10 46C2 34 -2 18 -3 4z', '#b8404a', 2.6),
  mang('M0 0C-10 -16 -30 -20 -32 -6C-33 8 -14 12 0 0z', '#d4545a', 2.6), mang('M0 0C10 -16 30 -20 32 -6C33 8 14 12 0 0z', '#c4474f', 2.6),
  `<path d="M-24 -7C-18 -10 -12 -8 -7 -3M24 -7C18 -10 12 -8 7 -3" fill="none" stroke="#7c2433" stroke-width="2" stroke-linecap="round"/>`,
  mang('M-7 -7H7V7H-7z', '#e06a66', 2.6));
export function vongThong(diem, vong, qua = [], seed = 3, dai0 = 19) {
  const x3 = xucXac(seed);
  const pts = [];
  for (let i = 0; i < diem.length - 1; i += 1) {
    const [a, b] = [diem[i], diem[i + 1]];
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + vong * 2];
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9);
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      const v = 1 - t;
      const dx = 2 * v * (c[0] - a[0]) + 2 * t * (b[0] - c[0]);
      const dy = 2 * v * (c[1] - a[1]) + 2 * t * (b[1] - c[1]);
      pts.push([v * v * a[0] + 2 * v * t * c[0] + t * t * b[0], v * v * a[1] + 2 * v * t * c[1] + t * t * b[1], Math.atan2(dy, dx)]);
    }
  }
  const tai = (t) => pts[Math.min(pts.length - 1, Math.round(t * (pts.length - 1)))];
  return [
    kim(pts, x3, dai0),
    qua.map(([t, r, mau]) => { const [x, y] = tai(t); return quaChau(x, y + r + 24, r, mau, 18); }).join(''),
    Array.from({ length: Math.round(pts.length / 5.5) }, (_, i) => { const [x, y] = pts[Math.min(pts.length - 1, Math.round((i + 0.5) * 5.5))]; const yy = y + (i % 2 ? 7 : -3); return `<circle cx="${r1(x)}" cy="${r1(yy)}" r="20" fill="url(#quangNho)" opacity=".5"/><circle cx="${r1(x)}" cy="${r1(yy)}" r="4.4" fill="#fff4cf" stroke="#c98a4a" stroke-width="1.2"/>`; }).join(''),
    diem.length ? [diem[0], diem.at(-1)].map(([a, c]) => no(a, c, dai0 / 19)).join('') : '',
  ].join('');
}
/** Nhành thông nằm trên kệ, kèm hai quả châu. */
export function nhanhThong(x, y, s = 1, lat = 1, seed = 9) {
  const x3 = xucXac(seed);
  const pts = Array.from({ length: 13 }, (_, i) => [i * 9.5, -8 - Math.sin(i / 4) * 5, -0.05]);
  return nhom(`translate(${x} ${y}) scale(${s * lat} ${s})`,
    `<ellipse cx="62" cy="2" rx="78" ry="7" fill="${MUC}" opacity=".32" filter="url(#nhoe2)"/>`,
    kim(pts, x3, 21), quaChau(4, -15, 15, 'do', 0), quaChau(30, -9, 10, 'vang', 0));
}

// ── cửa sổ nhìn ra phố ─────────────────────────────────────────────────────────
function may(x, y, s, sang, toi) {
  const tron = [[0, 0, 30], [34, -14, 36], [76, -20, 42], [120, -8, 34], [154, 4, 24]];
  const d = tron.map(([a, b, r]) => `<circle cx="${a}" cy="${b}" r="${r}"/>`).join('');
  return nhom(`translate(${x} ${y}) scale(${s})`,
    `<g fill="${toi}">${d}<rect x="-30" y="0" width="208" height="28" rx="14"/></g>`,
    `<g fill="${sang}" transform="translate(-4 -6) scale(.97)">${d}</g>`,
    `<g fill="${toi}" opacity=".55" transform="translate(10 12) scale(.86)">${d}</g>`);
}
export function pho(x, y, w, h, { tuyet = true } = {}) {
  const x3 = xucXac(21);
  const id = `cs${Math.round(x)}${Math.round(y)}`;
  const dat = y + h;
  const cua = (cx, cy, a, b, sang) => `<rect x="${r1(cx)}" y="${r1(cy)}" width="${a}" height="${b}" fill="${sang ? '#ffe39a' : '#574a7c'}" stroke="#3a2c55" stroke-width="2"/>${sang ? `<path d="M${r1(cx + a / 2)} ${r1(cy)}v${b}M${r1(cx)} ${r1(cy + b / 2)}h${a}" stroke="#8a5a52" stroke-width="1.6"/><rect x="${r1(cx - 8)}" y="${r1(cy - 8)}" width="${a + 16}" height="${b + 16}" fill="#ffd68a" opacity=".16" filter="url(#nhoe6)"/>` : ''}`;
  const nha = (nx, nw, nh, mau, mai, mm) => {
    const t = dat - nh;
    const o = [];
    if (mai) o.push(`<path d="M${r1(nx - 12)} ${r1(t + 2)}L${r1(nx + 16)} ${r1(t - 42)}H${r1(nx + nw - 16)}L${r1(nx + nw + 12)} ${r1(t + 2)}z" fill="${mm}" stroke="#33264c" stroke-width="2.2"/>`);
    o.push(`<rect x="${r1(nx)}" y="${r1(t)}" width="${nw}" height="${nh + 4}" fill="${mau}" stroke="#33264c" stroke-width="2.2"/>`);
    if (tuyet) o.push(mai ? `<path d="M${r1(nx + 12)} ${r1(t - 37)}L${r1(nx + 17)} ${r1(t - 48)}H${r1(nx + nw - 17)}L${r1(nx + nw - 10)} ${r1(t - 34)}C${r1(nx + nw * 0.7)} ${r1(t - 28)} ${r1(nx + nw * 0.6)} ${r1(t - 38)} ${r1(nx + nw * 0.45)} ${r1(t - 32)}C${r1(nx + nw * 0.3)} ${r1(t - 28)} ${r1(nx + 24)} ${r1(t - 32)} ${r1(nx + 12)} ${r1(t - 37)}z" fill="#e9e2fb" stroke="#33264c" stroke-width="1.8"/>` : `<path d="M${r1(nx - 3)} ${r1(t + 4)}v-9h${nw + 6}v9c${r1(-nw * 0.2)} 5 ${r1(-nw * 0.4)} -2 ${r1(-nw * 0.55)} 2s${r1(-nw * 0.3)} 1 ${r1(-nw * 0.45 - 6)} -2z" fill="#ded5f4" stroke="#33264c" stroke-width="1.8"/>`);
    return o.join('');
  };
  const u = w / 470;
  const xa = [];
  for (let i = 0; i < 9; i += 1) {
    const nx = x - 10 + (i * w) / 8.2;
    const nh = (70 + x3() * 78) * u;
    xa.push(`<rect x="${r1(nx)}" y="${r1(dat - nh)}" width="${r1((34 + x3() * 34) * u)}" height="${r1(nh)}" fill="#8d74b4"/>`);
    if (x3() > 0.35) xa.push(`<rect x="${r1(nx + 9 * u)}" y="${r1(dat - nh + 16 * u)}" width="${r1(7 * u)}" height="${r1(9 * u)}" fill="#ffe3a4"/>`);
  }
  const roi = Array.from({ length: Math.round((w * h) / 2600) }, () => `<circle cx="${r1(x + x3() * w)}" cy="${r1(y + x3() * h)}" r="${r1(1 + x3() * 2.2)}" opacity="${r1(0.45 + x3() * 0.5)}"/>`).join('');
  return [
    `<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})">`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#troi)"/>`,
    `<circle cx="${r1(x + w * 0.74)}" cy="${r1(y + h * 0.27)}" r="${r1(54 * u)}" fill="#ffeecb" opacity=".35" filter="url(#nhoe20)"/><circle cx="${r1(x + w * 0.74)}" cy="${r1(y + h * 0.27)}" r="${r1(20 * u)}" fill="#fff3d6"/>`,
    may(x - 24 * u, y + h * 0.36, 1.05 * u, '#b9a0dd', '#8f78bf'), may(x + w * 0.52, y + h * 0.52, 1.1 * u, '#d9add0', '#a684bd'), may(x + w * 0.3, y + h * 0.2, 0.62 * u, '#b5a0e0', '#9a86cf'),
    `<g filter="url(#nhoe2)">${xa.join('')}</g>`,
    `<rect x="${x}" y="${r1(dat - 90 * u)}" width="${w}" height="${r1(90 * u)}" fill="#f3b3b0" opacity=".22"/>`,
    nhom(`translate(${r1(x + 6 * u)} ${dat}) scale(${u}) translate(${-r1(x)} ${-dat})`, nha(x + 8, 150, 92, '#6b5896', true, '#4d3e74'), cua(x + 34, dat - 66, 30, 34, true), cua(x + 92, dat - 66, 30, 34, false)),
    nhom(`translate(${r1(x + w - 6 * u)} ${dat}) scale(${u}) translate(${-r1(x + w)} ${-dat})`,
      nha(x + w - 190, 168, 118, '#7a639f', true, '#574579'),
      cua(x + w - 166, dat - 94, 34, 32, true), cua(x + w - 96, dat - 94, 34, 32, true),
      // mái hiên của Quán Mây
      Array.from({ length: 8 }, (_, i) => `<path d="M${r1(x + w - 182 + i * 19)} ${dat - 50}h19l3 22a11 9 0 0 1 -22 0z" fill="${i % 2 ? '#fbeadb' : '#dd7f8e'}" stroke="#33264c" stroke-width="1.6"/>`).join(''),
      `<rect x="${x + w - 176}" y="${dat - 22}" width="142" height="30" fill="#ffd98e" stroke="#33264c" stroke-width="1.8"/>`),
    `<g fill="#fff">${roi}</g>`,
    // kính phản chiếu
    `<path d="M${r1(x + w * 0.08)} ${y}L${r1(x + w * 0.26)} ${y}L${r1(x + w * 0.02)} ${dat}L${r1(x - w * 0.16)} ${dat}z" fill="#fff" opacity=".07"/><path d="M${r1(x + w * 0.66)} ${y}L${r1(x + w * 0.74)} ${y}L${r1(x + w * 0.5)} ${dat}L${r1(x + w * 0.42)} ${dat}z" fill="#fff" opacity=".06"/>`,
    '</g>',
  ].join('');
}
/** Khung gỗ quanh ô kính (x, y, w, h): hai cánh, một đố ngang, bậu cửa có tuyết ở ngoài. */
export function cuaSo(x, y, w, h, { tuyet = true, u = 1 } = {}) {
  const k = 26 * u;
  const g = 13 * u;
  const mid = x + w / 2;
  const ngang = y + h * 0.44;
  const thanh = (a, b, c, d) => mang(`M${f(a, b)}h${r1(c)}v${r1(d)}h${r1(-c)}z`, 'url(#goKhung)', 2.4);
  return [
    pho(x, y, w, h, { tuyet }),
    tuyet ? mang(`M${f(x, y + h)}v${r1(-13 * u)}c${f(w * 0.08, -12 * u, w * 0.18, -5 * u, w * 0.27, -9 * u)}s${f(w * 0.18, 3 * u, w * 0.26, -3 * u)}s${f(w * 0.2, -5 * u, w * 0.28, 1 * u)}s${f(w * 0.14, -7 * u, w * 0.19, -3 * u)}V${r1(y + h)}z`, '#ece6fb', 2) : '',
    `<rect x="${x}" y="${y}" width="${w}" height="${r1(16 * u)}" fill="${MUC}" opacity=".28"/><rect x="${x}" y="${y}" width="${r1(12 * u)}" height="${h}" fill="${MUC}" opacity=".22"/>`,
    thanh(x, ngang - g / 2, w, g),
    thanh(mid - g * 0.75, y, g * 1.5, h), muc(`M${f(mid, y)}V${r1(y + h)}`, 1.6),
    thanh(x - k, y - k, k, h + k), thanh(x + w, y - k, k, h + k), thanh(x - k, y - k, w + 2 * k, k),
    muc(`M${f(x - k * 0.45, y)}V${r1(y + h)}M${f(x + w + k * 0.45, y)}V${r1(y + h)}`, 1.3, 'opacity=".7"'),
    `<path d="M${f(x - k + 4, y - k + 5)}V${r1(y + h)}M${f(x - 3, y)}" stroke="#e8a873" stroke-width="2.6" opacity=".55"/>`,
    // bậu cửa
    mang(`M${f(x - k - 14 * u, y + h)}L${f(x + w + k + 14 * u, y + h)}l${f(12 * u, 14 * u)}H${r1(x - k - 26 * u)}z`, '#b87650', 2.4),
    mang(`M${f(x - k - 26 * u, y + h + 14 * u)}H${r1(x + w + k + 26 * u)}v${r1(15 * u)}H${r1(x - k - 26 * u)}z`, 'url(#goKhung)', 2.4),
    `<path d="M${f(x - k - 10 * u, y + h + 29 * u)}H${r1(x + w + k + 10 * u)}l${f(-10 * u, 16 * u)}H${r1(x - k)}z" fill="${MUC}" opacity=".3" filter="url(#nhoe2)"/>`,
  ].join('');
}
/** Rèm vải ở mép phải, buộc ngang lưng. */
export function rem(x, y, h, s = 1) {
  const q = h / s;
  return nhom(`translate(${x} ${y}) scale(${s})`,
    `<defs>${dai('vaiRem', [[0, '#8d6a80'], [0.35, '#6f5270'], [1, '#43324f']], NGANG)}</defs>`,
    mang(`M0 -20C10 ${r1(q * 0.3)} 26 ${r1(q * 0.5)} 60 ${r1(q * 0.62)}L62 ${r1(q * 0.67)}C40 ${r1(q * 0.78)} 34 ${r1(q * 0.9)} 30 ${r1(q)}H240V-20z`, 'url(#vaiRem)', 2.8),
    muc(`M34 -20C44 ${r1(q * 0.28)} 58 ${r1(q * 0.5)} 78 ${r1(q * 0.61)}M74 -20C80 ${r1(q * 0.3)} 88 ${r1(q * 0.48)} 98 ${r1(q * 0.6)}M118 -20C118 ${r1(q * 0.3)} 118 ${r1(q * 0.46)} 118 ${r1(q * 0.6)}`, 1.7, 'opacity=".75"'),
    muc(`M80 ${r1(q * 0.69)}C62 ${r1(q * 0.8)} 58 ${r1(q * 0.9)} 56 ${r1(q)}M104 ${r1(q * 0.69)}C92 ${r1(q * 0.82)} 90 ${r1(q * 0.92)} 90 ${r1(q)}`, 1.7, 'opacity=".75"'),
    `<path d="M14 0C24 ${r1(q * 0.3)} 40 ${r1(q * 0.5)} 66 ${r1(q * 0.6)}" fill="none" stroke="#c99aa4" stroke-width="7" opacity=".32"/>`,
    mang(`M56 ${r1(q * 0.605)}C90 ${r1(q * 0.63)} 130 ${r1(q * 0.62)} 170 ${r1(q * 0.6)}V${r1(q * 0.65)}C130 ${r1(q * 0.675)} 90 ${r1(q * 0.685)} 58 ${r1(q * 0.665)}z`, '#a77f86', 2.4));
}

// ── tường và kệ ────────────────────────────────────────────────────────────────
export function tuong(W, H, [lx, ly], { chan = H, sang = 1 } = {}) {
  const x3 = xucXac(77);
  const vet = Array.from({ length: 46 }, () => { const y = x3() * chan; const x = x3() * W; return `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(60 + x3() * 190)}" ry="${r1(8 + x3() * 26)}" fill="${x3() > 0.5 ? '#ffd9c0' : '#2d2140'}" opacity="${r1(0.03 + x3() * 0.05) || 0.04}"/>`; }).join('');
  return [
    `<defs>${dai('tuong', [[0, '#8d6672'], [0.32, '#725468'], [0.7, '#5a4663'], [1, '#463a58']], NGANG)}${dai('tuongXuong', [[0, '#2a1c36', 0.28], [0.35, '#2a1c36', 0], [1, '#2a1c36', 0.2]])}</defs>`,
    `<rect width="${W}" height="${H}" fill="url(#tuong)"/><rect width="${W}" height="${H}" fill="url(#tuongXuong)"/>`,
    `<g filter="url(#nhoe20)">${vet}</g>`,
    `<rect width="${W}" height="${H}" filter="url(#co)" opacity=".13"/>`,
    `<circle cx="${r1(lx)}" cy="${r1(ly)}" r="${r1(230 * sang)}" fill="url(#quang)" opacity=".75"/>`,
    `<ellipse cx="${r1(lx + 60)}" cy="${r1(ly + 60)}" rx="${r1(560 * sang)}" ry="${r1(380 * sang)}" fill="url(#quang)" opacity=".62"/>`,
  ].join('');
}
/** Tấm ván: mặt trên thấy được một dải, mặt trước dày `day`. `y` là chỗ sách đứng, ở giữa mặt trên. */
export function van(x0, x1, y, day, { sau = 20, truoc = 13, seed = 4, sang = 0.2 } = {}) {
  const x3 = xucXac(seed);
  const w = x1 - x0;
  const t = y - sau;
  const m = y + truoc;
  const d = y + day;
  const id = `van${Math.round(y)}`;
  const tho = (a, b, n, len, op) => Array.from({ length: n }, () => { const yy = a + x3() * (b - a); const xx = x0 + x3() * w; const L = len * (0.4 + x3()); return `M${f(xx, yy)}q${f(L / 2, (x3() - 0.5) * 3, L, (x3() - 0.5) * 1.6)}`; }).join('') && `<path d="${Array.from({ length: n }, () => { const yy = a + x3() * (b - a); const xx = x0 + x3() * w; const L = len * (0.4 + x3()); return `M${f(xx, yy)}q${f(L / 2, (x3() - 0.5) * 3, L, (x3() - 0.5) * 1.6)}`; }).join('')}" fill="none" stroke="#4c271f" stroke-width="1.4" stroke-linecap="round" opacity="${op}"/>`;
  return [
    `<defs>${dai(`${id}t`, [[0, '#e0a065'], [sang, '#d08f5b'], [0.6, '#9c6350'], [1, '#75495a']], NGANG)}${dai(`${id}m`, [[0, '#a9673f'], [sang, '#9a5c3c'], [0.6, '#71423a'], [1, '#4f3140']], NGANG)}${dai(`${id}b`, [[0, '#140a18', 0.62], [1, '#140a18', 0]])}</defs>`,
    `<rect x="${x0}" y="${r1(d)}" width="${w}" height="${r1(day * 1.9)}" fill="url(#${id}b)"/>`,
    mang(`M${x0} ${r1(t)}H${x1}V${r1(m)}H${x0}z`, `url(#${id}t)`, 2.6),
    `<path d="M${x0} ${r1(t + 3)}H${x1}V${r1(t + 9)}H${x0}z" fill="${MUC}" opacity=".22"/>`,
    tho(t + 8, m - 3, Math.round(w / 70), 90, 0.34),
    mang(`M${x0} ${r1(m)}H${x1}V${r1(d)}H${x0}z`, `url(#${id}m)`, 2.6),
    `<path d="M${x0} ${r1(m + 3)}H${x1}" stroke="#ffcd97" stroke-width="2.4" opacity=".5"/>`,
    tho(m + 9, d - 5, Math.round(w / 60), 120, 0.4),
    `<path d="M${x0} ${r1(d - 6)}H${x1}V${r1(d - 1)}H${x0}z" fill="${MUC}" opacity=".25"/>`,
  ].join('');
}
/** Ke đỡ dưới ván. */
export const keDo = (x, y, s = 1) => nhom(`translate(${x} ${y}) scale(${s})`, mang('M-11 0H11V64C11 72 4 78 0 78C-4 78 -11 72 -11 64z', '#5d3634', 2.4), mang('M-20 0H20V11H-20z', '#6f423a', 2.4), muc('M-4 16V60', 1.2, 'opacity=".5"'));

/** Lớp phủ cuối: hạt giấy và bốn góc tối. */
export const phu = (W, H, toi = 0.5) => `<defs>${toa('goc', [[0.45, '#170c1e', 0], [1, '#170c1e', toi]], 'cx="0.46" cy="0.4" r="0.78"')}</defs><rect width="${W}" height="${H}" fill="url(#goc)"/><rect width="${W}" height="${H}" filter="url(#hat)" opacity=".07"/>`;
