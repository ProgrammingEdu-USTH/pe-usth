/**
 * Tranh bìa của bốn khoá, vẽ bằng hàm. Bìa thật là ẢNH dựng 3D (scripts/tu-sach dùng chính các hàm này làm khuôn in),
 * còn ở đây hàm lo phần ảnh không làm được: khoanh đúng mảnh của chặng đã xong để dát vàng, và in tranh lên trang giấy.
 * Số mảnh bằng số chặng của khoá.
 */
export const COVER_W = 651;
export const COVER_H = 900;
/** Khung in: mọi nét nằm trong đây. Gáy sách ở bên trái. */
export const FRAME = { left: 74, top: 44, right: 611, bottom: 856 } as const;
/** Nhãn tên ở phía trên; tranh nằm trong phần còn lại. */
export const ART = { left: 100, right: 585, top: 232, bottom: 826 } as const;

/** Một nét in: mảng đặc, hoặc đường có bề dày `w`. `cut` là chỗ khoét về màu nền. */
export type Mark = { d: string; w?: number; cut?: boolean };
export type CoverArt = { pieces: Mark[][] };
type P = readonly [number, number];

const r1 = (v: number) => Math.round(v * 10) / 10;
const line = (pts: readonly P[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${r1(p[0])} ${r1(p[1])}`).join('');
const dot = (x: number, y: number, r: number) => `M${r1(x - r)} ${r1(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const rhomb = (x: number, y: number, a: number, b: number) => `M${r1(x)} ${r1(y - b)}L${r1(x + a)} ${r1(y)}L${r1(x)} ${r1(y + b)}L${r1(x - a)} ${r1(y)}z`;
const smoothClosed = (pts: readonly P[]) => {
  const n = pts.length;
  const at = (k: number) => pts[(k + n) % n];
  let d = `M${r1(at(0)[0])} ${r1(at(0)[1])}`;
  for (let k = 0; k < n; k += 1) {
    const [a, b, c, e] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    d += `C${r1(b[0] + (c[0] - a[0]) / 6)} ${r1(b[1] + (c[1] - a[1]) / 6)} ${r1(c[0] - (e[0] - b[0]) / 6)} ${r1(c[1] - (e[1] - b[1]) / 6)} ${r1(c[0])} ${r1(c[1])}`;
  }
  return `${d}z`;
};
/** Lá: hai cung gặp nhau ở ngọn. */
const leaf = (x: number, y: number, ang: number, len: number, fat = 0.34) => {
  const [c, s] = [Math.cos(ang), Math.sin(ang)];
  const p = (u: number, v: number) => `${r1(x + u * c - v * s)} ${r1(y + u * s + v * c)}`;
  return `M${p(0, 0)}C${p(len * 0.3, -len * fat)} ${p(len * 0.75, -len * fat * 0.8)} ${p(len, 0)}C${p(len * 0.75, len * fat * 0.8)} ${p(len * 0.3, len * fat)} ${p(0, 0)}z`;
};

// ── Python: một con rắn, một sợi, tự bện thành nút ─────────────────────────────
const GX = 4;
const GY = 5;
/**
 * Đường bi-a trong khung GX×GY: hai số nguyên tố cùng nhau thì MỘT sợi đi hết khung rồi về chỗ cũ, tự cắt mình ở
 * 2·GX·GY − GX − GY điểm, và đi dọc sợi thì trên dưới luân phiên. Đó là cách bện nút Celtic.
 */
export function snakeArt(n: number): CoverArt {
  const { left, right, top, bottom } = ART;
  const body = 31;
  const pad = body / 2 + 3;
  const [x0, y0] = [left + pad, top + pad];
  const [cw, ch] = [(right - left - 2 * pad) / GX, (bottom - top - 2 * pad) / GY];
  const L = 2 * GX * GY;
  const S = 48;
  // Bo góc ở chỗ đập tường: |u| gần 0 thay bằng cung parabol.
  const R = 0.36;
  const soft = (v: number) => (Math.abs(v) < R ? (v * v) / (2 * R) + R / 2 : Math.abs(v));
  const fold = (t: number, m: number) => {
    const u = ((t % (2 * m)) + 2 * m) % (2 * m); // 0..2m
    const v = u <= m ? u : 2 * m - u; // khoảng cách tới tường 0
    const w = v > m / 2 ? m - soft(m - v) : soft(v);
    return ((w - R / 2) * m) / (m - R); // giãn lại cho chạm đúng hai tường
  };
  const at = (t: number): P => [x0 + fold(t, GX) * cw, y0 + fold(t + 4.5, GY) * ch];
  const T0 = 18.62;
  const pts: P[] = Array.from({ length: L * S + 1 }, (_, k) => at(T0 + k / S));
  const len: number[] = [0];
  for (let i = 1; i < pts.length; i += 1) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  // Giao cắt: cặp mẫu gần nhau nhất trong từng vùng lân cận.
  const hits: { a: number; b: number; d: number }[] = [];
  for (let i = 0; i < pts.length; i += 1) {
    for (let j = i + S; j < pts.length; j += 1) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
      if (d > 5) continue;
      const near = hits.find((h) => Math.abs(h.a - i) < 14 && Math.abs(h.b - j) < 14);
      if (!near) hits.push({ a: i, b: j, d });
      else if (d < near.d) Object.assign(near, { a: i, b: j, d });
    }
  }
  const cross = hits.filter((h) => h.a > 6 && h.b < pts.length - 6);
  const under = cross.flatMap((h) => [h.a, h.b]).sort((p, q) => p - q).filter((_, k) => k % 2 === 1).map((i) => len[i]);
  const gap = body / 2 + 6.5;
  const [tailAt, headAt] = [0, total - 118];
  const hidden = (s: number, more = 0) => under.some((u) => Math.abs(u - s) < gap + more);
  const norm = (i: number) => {
    const [a, b] = [pts[Math.max(0, i - 2)], pts[Math.min(pts.length - 1, i + 2)]];
    const h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / h, (b[1] - a[1]) / h] as const;
  };
  // Ranh giới hai chặng trượt về chỗ sợi chui xuống gần nhất: không khúc nào bị cắt giữa lưng.
  const edge = (k: number) => {
    if (k === 0 || k === n) return k ? headAt : tailAt;
    const s = tailAt + ((headAt - tailAt) * k) / n;
    return under.reduce((best, u) => (Math.abs(u - s) < Math.abs(best - s) ? u : best), under[0] ?? s);
  };
  const pieces: Mark[][] = [];
  for (let k = 0; k < n; k += 1) {
    const from = edge(k);
    const to = edge(k + 1);
    const marks: Mark[] = [];
    let run: number[] = [];
    // Thân vẽ thành MẢNG (hai mép), để đuôi thon được.
    const half = (s: number) => (body / 2) * Math.min(1, 0.16 + s / 190);
    const flush = () => {
      if (run.length > 3) {
        const side = (sg: number) => run.map((i): P => { const [c, sn] = norm(i); const h = half(len[i]) * sg; return [pts[i][0] - sn * h, pts[i][1] + c * h]; });
        marks.push({ d: `${line([...side(1), ...side(-1).reverse()])}z` });
      }
      run = [];
    };
    for (let i = 0; i < pts.length; i += 2) {
      if (len[i] < from || len[i] > to) continue;
      if (hidden(len[i])) flush();
      else run.push(i);
    }
    flush();
    const step = 15.5;
    for (let s = Math.max(130, Math.ceil(from / step) * step); s < to - 7; s += step) {
      if (s < from + 7 || hidden(s, 15)) continue;
      const i = len.findIndex((v) => v >= s);
      const [c, sn] = norm(i);
      const q = (u: number, v: number): P => [pts[i][0] + u * c - v * sn, pts[i][1] + u * sn + v * c];
      marks.push({ d: `${line([q(-5.5, 0), q(0, -6.5), q(5.5, 0), q(0, 6.5)])}z`, cut: true });
    }
    if (k === n - 1) {
      const i = len.findIndex((v) => v >= headAt);
      const [c, sn] = norm(i);
      const q = (u: number, v: number) => `${r1(pts[i][0] + u * c - v * sn)} ${r1(pts[i][1] + u * sn + v * c)}`;
      marks.push({ d: `M${q(-2, -15)}C${q(10, -27)} ${q(44, -25)} ${q(60, -7)}C${q(63, -3)} ${q(63, 3)} ${q(60, 7)}C${q(44, 25)} ${q(10, 27)} ${q(-2, 15)}z` });
      for (const v of [-12, 12]) { const [ex, ey] = q(34, v).split(' ').map(Number); marks.push({ d: dot(ex, ey, 4.2), cut: true }); }
      marks.push({ d: `M${q(62, 0)}L${q(76, 0)}L${q(86, -8)}M${q(76, 0)}L${q(86, 8)}`, w: 3 });
    }
    pieces.push(marks);
  }
  return { pieces };
}

// ── Database: chìa khoá. Khoá chính, khoá ngoại; mỗi chặng một chìa ────────────
export function keysArt(n: number): CoverArt {
  const rows: number[] = [];
  for (let left = n, k = 0; left > 0; k += 1) { const c = Math.min(left, k % 2 ? 2 : 3); rows.push(c); left -= c; }
  const W = ART.right - ART.left;
  const H = ART.bottom - ART.top;
  const h = Math.min(196, H / (1 + (rows.length - 1) * 0.58));
  const pitch = rows.length > 1 ? (H - h) / (rows.length - 1) : 0;
  const pieces: Mark[][] = [];
  rows.forEach((c, row) => {
    for (let k = 0; k < c; k += 1) {
      const x = ART.left + (W / 3) * (k + (3 - c) / 2 + 0.5);
      const y = ART.top + (rows.length > 1 ? row * pitch : (H - h) / 2);
      const marks = key(x, y, h, (row + k) % 3);
      // Hoa thoi nhỏ lấp khoảng trống dưới mỗi chìa.
      if (y + h + 34 < ART.bottom) marks.push({ d: rhomb(x, y + h + 17, 5, 9) });
      if (y - 34 > ART.top) marks.push({ d: rhomb(x, y - 17, 5, 9) });
      pieces.push(marks);
    }
  });
  return { pieces };
}
function key(x: number, y: number, h: number, kind: number): Mark[] {
  const u = h / 176;
  const m: Mark[] = [];
  const by = y + 30 * u;
  if (kind === 0) {
    for (const [dx, dy] of [[0, -14], [-15, 10], [15, 10]]) m.push({ d: dot(x + dx * u, by + dy * u, r1(17 * u)) });
    for (const [dx, dy] of [[0, -14], [-15, 10], [15, 10]]) m.push({ d: dot(x + dx * u, by + dy * u, r1(8 * u)), cut: true });
  } else if (kind === 1) {
    m.push({ d: dot(x, by, r1(30 * u)) }, { d: dot(x, by, r1(20 * u)), cut: true });
    m.push({ d: rhomb(x, by, 9 * u, 17 * u) });
    for (const a of [0, 1, 2, 3]) m.push({ d: dot(x + Math.cos((a * Math.PI) / 2) * 31 * u, by + Math.sin((a * Math.PI) / 2) * 31 * u, r1(5.5 * u)) });
  } else {
    m.push({ d: `M${r1(x)} ${r1(by + 30 * u)}C${r1(x - 52 * u)} ${r1(by - 2 * u)} ${r1(x - 28 * u)} ${r1(by - 46 * u)} ${r1(x)} ${r1(by - 18 * u)}C${r1(x + 28 * u)} ${r1(by - 46 * u)} ${r1(x + 52 * u)} ${r1(by - 2 * u)} ${r1(x)} ${r1(by + 30 * u)}z` });
    m.push({ d: `M${r1(x)} ${r1(by + 14 * u)}C${r1(x - 30 * u)} ${r1(by - 4 * u)} ${r1(x - 17 * u)} ${r1(by - 28 * u)} ${r1(x)} ${r1(by - 6 * u)}C${r1(x + 17 * u)} ${r1(by - 28 * u)} ${r1(x + 30 * u)} ${r1(by - 4 * u)} ${r1(x)} ${r1(by + 14 * u)}z`, cut: true });
  }
  const s = by + 26 * u;
  const e = y + h;
  m.push({ d: `M${r1(x - 13 * u)} ${r1(s + 5 * u)}h${r1(26 * u)}v${r1(7 * u)}h${r1(-26 * u)}z` });
  m.push({ d: `M${r1(x - 9 * u)} ${r1(s + 15 * u)}h${r1(18 * u)}v${r1(5 * u)}h${r1(-18 * u)}z` });
  m.push({ d: line([[x, s], [x, e - 4 * u]]), w: r1(8.5 * u) });
  m.push({ d: dot(x, e - 5 * u, r1(6 * u)) });
  // răng chìa, mỗi kiểu một nhịp
  const T = [[[0, 24, 9], [15, 16, 9], [30, 24, 9]], [[0, 24, 12], [18, 24, 12]], [[0, 18, 8], [12, 26, 8], [24, 18, 8]]][kind];
  const dir = kind === 1 ? -1 : 1;
  for (const [dy, w, th] of T) m.push({ d: `M${r1(x)} ${r1(e - (46 - dy) * u)}h${r1(dir * w * u)}v${r1(th * u)}h${r1(-dir * w * u)}z` });
  return m;
}

// ── Database Advanced: cây chỉ mục, mỗi chặng một cành ─────────────────────────
export function treeArt(n: number): CoverArt {
  const cx = (ART.left + ART.right) / 2;
  const base = ART.bottom - 40;
  const half = (ART.right - ART.left) / 2 - 10;
  const pairs = Math.ceil(n / 2);
  const pieces: Mark[][] = [];
  const crown = ART.top + 30;
  for (let i = 0; i < n; i += 1) {
    const p = Math.floor(i / 2);
    const side = i % 2 ? 1 : -1;
    const lone = n % 2 === 1 && i === n - 1;
    const t = pairs <= 1 ? 0 : p / (pairs - 1);
    const y = base - 70 - (base - 70 - crown - 60) * t;
    const seg = (base - 70 - crown - 60) / Math.max(1, pairs - 1);
    const m: Mark[] = [];
    // đoạn thân của tầng này
    const trunkW = 20 - 12 * t;
    if (side < 0) m.push({ d: line([[cx, y + (p ? seg : 70)], [cx, y + 3]]), w: r1(trunkW) });
    if (lone) {
      m.push({ d: line([[cx, y], [cx, crown + 26]]), w: 6 });
      m.push({ d: leaf(cx, crown + 40, -Math.PI / 2, 58, 0.36) });
      pieces.push(m);
      continue;
    }
    const reach = half * (1 - 0.3 * t * t);
    const rise = Math.min(seg * 1.0, 92);
    // cành: đi ngang rồi uốn lên, như cây uốn giàn
    const q = (u: number): P => {
      const [a, b, c, d]: P[] = [[cx, y + 16], [cx + side * reach * 0.42, y + 20], [cx + side * reach * 0.92, y + 6], [cx + side * reach * 0.94, y - rise * 0.72]];
      const v = 1 - u;
      return [v * v * v * a[0] + 3 * v * v * u * b[0] + 3 * v * u * u * c[0] + u * u * u * d[0], v * v * v * a[1] + 3 * v * v * u * b[1] + 3 * v * u * u * c[1] + u * u * u * d[1]];
    };
    m.push({ d: line(Array.from({ length: 31 }, (_, k) => q(k / 30))), w: 6 });
    const leaves = 6;
    for (let k = 1; k <= leaves; k += 1) {
      const u = 0.12 + (0.8 * k) / leaves;
      const [x1, y1] = q(u);
      const [x2, y2] = q(u + 0.02);
      const a = Math.atan2(y2 - y1, x2 - x1);
      const L = 34 - 8 * t;
      m.push({ d: leaf(x1 + Math.cos(a - side * 0.95) * 5, y1 + Math.sin(a - side * 0.95) * 5, a - side * 0.95, L) });
      if (k % 2) m.push({ d: leaf(x1 + Math.cos(a + side * 0.95) * 5, y1 + Math.sin(a + side * 0.95) * 5, a + side * 0.95, L * 0.86) });
      else { const [fx, fy] = [x1 + Math.cos(a + side * 1.2) * 19, y1 + Math.sin(a + side * 1.2) * 19]; m.push({ d: line([[x1, y1], [fx, fy]]), w: 3 }, { d: dot(fx, fy, 8.5) }); }
    }
    const end = q(1);
    m.push({ d: leaf(end[0], end[1] + 4, -Math.PI / 2 + side * 0.1, 40, 0.36) });
    pieces.push(m);
  }
  // rễ thuộc chặng 1
  for (const [dx, bend] of [[-120, 22], [-66, 34], [66, 34], [120, 22]] as const) {
    pieces[0].push({ d: `M${cx} ${base - 14}C${cx + dx * 0.2} ${base + 4} ${cx + dx * 0.6} ${base - 4} ${cx + dx} ${base + bend}`, w: 6 });
  }
  // Ngọn cây thuộc hai cành trên cùng.
  if (n % 2 === 0) {
    const y = crown + 76;
    pieces[n - 1].push({ d: line([[cx, y + 62], [cx, y - 8]]), w: 7 }, { d: leaf(cx, y + 2, -Math.PI / 2, 66, 0.34) });
    for (const sg of [-1, 1]) for (const [dy, L] of [[14, 40], [40, 34]]) pieces[n - 1].push({ d: leaf(cx + sg * 4, y + dy, -Math.PI / 2 + sg * 0.8, L) });
  }
  pieces[0].push({ d: line([[cx, base - 40], [cx, base + 36]]), w: 12 });
  return { pieces };
}

// ── Machine Learning: bản đồ đồng mức, mỗi chặng một bậc xuống đáy ─────────────
export function contourArt(n: number): CoverArt {
  const sub = 6;
  const N = n * sub;
  const [cx, cy] = [(ART.left + ART.right) / 2, (ART.top + ART.bottom) / 2];
  const [hw, hh] = [(ART.right - ART.left) / 2, (ART.bottom - ART.top) / 2];
  const ring = (k: number) => {
    const t = k / N;
    const e = 1 - t * 0.955;
    const [ox, oy] = [cx + 70 * t, cy + 84 * t];
    // Vòng ngoài gần vuông theo khung, càng xuống đáy càng méo như địa hình thật.
    const p = 5.5 - 3.5 * Math.min(1, t * 2.4);
    const amp = Math.min(1, t * 3.2);
    return smoothClosed(Array.from({ length: 72 }, (_, j) => {
      const a = (j / 72) * Math.PI * 2;
      const [c, sn] = [Math.cos(a), Math.sin(a)];
      const se = (Math.abs(c) ** p + Math.abs(sn) ** p) ** (-1 / p);
      const w = 1 + amp * (0.1 * Math.sin(2 * a + 0.4 + t * 2.2) - 0.09 * Math.cos(3 * a - t * 2.4) + 0.04 * Math.sin(5 * a + t * 5) - 0.04);
      return [ox + hw * e * se * c * w, oy + hh * e * se * sn * w] as const;
    }));
  };
  const pieces: Mark[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: sub }, (__, k) => ({ d: ring(i * sub + k), w: k === 0 ? 5.5 : 2.4 })),
  );
  // Đường xuống dốc: một chấm mỗi chặng, tới đáy là ngôi sao tám cánh.
  const step = (i: number): P => {
    const t = i / n;
    return [cx - 150 * (1 - t) ** 1.2 + 74 * t + Math.sin(i * 2.1) * 20 * (1 - t), cy - 196 * (1 - t) ** 1.2 + 84 * t];
  };
  for (let i = 0; i < n; i += 1) {
    const [x, y] = step(i);
    pieces[i].push({ d: dot(x, y, 15), cut: true }, { d: dot(x, y, 9.5) });
  }
  const [sx, sy] = step(n);
  const star = Array.from({ length: 16 }, (_, j): P => { const r = j % 2 ? 7 : j % 4 ? 15 : 26; const a = (j / 16) * Math.PI * 2; return [sx + r * Math.sin(a), sy - r * Math.cos(a)]; });
  pieces[n - 1].push({ d: dot(sx, sy, 25), cut: true }, { d: `${line(star)}z` });
  return { pieces };
}
/**
 * Số chặng đã in chết trong ảnh bìa (public/tu-sach/sach-*.webp). Giáo trình thêm chặng thì phải dựng lại ảnh, nếu không
 * mảnh dát vàng lệch khỏi nét in; bia-sach.test.mjs đỏ khi hai số khác nhau, và bìa thôi dát vàng thay vì dát sai chỗ.
 */
export const PRINTED_STAGES: Record<string, number> = {
  python: 11,
  sql: 13,
  'database-advanced': 12,
  'machine-learning': 6,
};

// Nút rắn tự tìm giao cắt trong gần hai nghìn điểm: tính một lần cho mỗi khoá.
const cache = new Map<string, CoverArt>();

export function coverArt(slug: string, stageCount: number): CoverArt {
  const id = `${slug}:${stageCount}`;
  const art = cache.get(id) ?? draw(slug, stageCount);
  cache.set(id, art);
  return art;
}

function draw(slug: string, stageCount: number): CoverArt {
  const n = Math.max(1, stageCount);
  if (slug === 'python') return snakeArt(n);
  if (slug === 'sql') return keysArt(n);
  if (slug === 'database-advanced') return treeArt(n);
  return contourArt(n);
}
