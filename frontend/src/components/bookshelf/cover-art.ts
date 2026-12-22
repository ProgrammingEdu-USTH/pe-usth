/**
 * Hình học của tranh bìa: mỗi khoá một hình, và số mảnh của hình LUÔN bằng số chặng của khoá.
 *
 * VÌ SAO VẼ BẰNG HÀM chứ không dùng ảnh: bìa phải nói được "bạn đang ở đâu". Mảnh thứ i dát vàng khi chặng i xong, và
 * giáo trình thêm chặng thì hình tự có thêm mảnh, không ai phải vẽ lại. Bốn ảnh webp cũ là một khối màu, không nói gì.
 *
 * Hàm thuần, không React, để `bia-sach.test.mjs` đo được. Khung toạ độ 651×900 trùng khung bìa cũ, nên lớp "Đài thiên
 * văn" (bookshelf-thien-van.css) và đường bay của cuốn sách giữ nguyên tỉ lệ.
 */
export const COVER_W = 651;
export const COVER_H = 900;

/** Vùng tranh trên bìa: chừa gáy bên trái, tên khoá phía trên và dòng số bài phía dưới. */
export const ART = { left: 112, right: 588, top: 392, bottom: 752 } as const;

export type SnakeArt = {
  kind: 'snake';
  /** Bề dày thân rắn và khoảng cách hai khúc, theo số khúc. */
  body: number;
  pitch: number;
  pieces: string[];
  head: { x: number; y: number; dir: 1 | -1 };
};
export type StackArt = {
  kind: 'stack';
  rx: number;
  ry: number;
  thick: number;
  /** Từ ĐÁY lên: chặng 1 là nền của cả chồng. */
  pieces: { cx: number; y: number }[];
};
export type TreeNode = { x: number; y: number; w: number; h: number; keys: number; parent: number | null };
export type TreeArt = { kind: 'tree'; pieces: TreeNode[] };
export type ContourArt = { kind: 'contour'; pieces: string[]; descent: { x: number; y: number }[] };
export type CoverArt = SnakeArt | StackArt | TreeArt | ContourArt;

const round = (v: number) => Math.round(v * 10) / 10;

/** Độ dài từng cặp dòng, như một khối mã thụt lề. */
const LINE_END = [0.78, 1, 0.62, 0.92, 0.74, 1];
const LINE_START = [0.09, 0, 0.18, 0.05, 0.14];

/** Python: con rắn bò theo các dòng của một khối mã có thụt lề. Một dòng là một chặng. */
export function snakeArt(n: number): SnakeArt {
  const width = ART.right - ART.left;
  const pitch = (ART.bottom - ART.top) / Math.max(1, n - 1);
  const r = round(pitch / 2);
  const endX = (turn: number) => round(ART.left + width * LINE_END[turn % LINE_END.length] - r);
  const startX = (turn: number) => round(ART.left + width * LINE_START[turn % LINE_START.length] + r);

  const pieces: string[] = [];
  let x = ART.left + width * 0.3;
  for (let i = 0; i < n; i += 1) {
    const y = round(ART.top + pitch * i);
    const goingRight = i % 2 === 0;
    const turn = Math.floor(i / 2);
    const last = i === n - 1;
    const to = last ? round(ART.left + width * (goingRight ? 0.8 : 0.2)) : goingRight ? endX(turn) : startX(turn);
    const bend = last ? '' : `A${r} ${r} 0 0 ${goingRight ? 1 : 0} ${to} ${round(y + pitch)}`;
    pieces.push(`M${round(x)} ${y}H${to}${bend}`);
    x = to;
  }
  return {
    kind: 'snake',
    body: round(Math.min(30, pitch * 0.66)),
    pitch: round(pitch),
    pieces,
    head: { x: round(x), y: round(ART.top + pitch * (n - 1)), dir: (n - 1) % 2 === 0 ? 1 : -1 },
  };
}

/** Vài đĩa kéo lệch ra như ngăn hồ sơ. */
const SHIFT = [0, 0, 34, 0, -26, 0, 0, 44, 0, -18, 0, 26, 0];

/** Database: chồng đĩa của biểu tượng cơ sở dữ liệu. Một đĩa là một chặng, chặng 1 nằm dưới cùng. */
export function stackArt(n: number): StackArt {
  const ry = 44;
  const step = (ART.bottom - ART.top - ry) / n;
  const cx = (ART.left + ART.right) / 2;
  return {
    kind: 'stack',
    rx: 176,
    ry,
    thick: round(step * 0.72),
    pieces: Array.from({ length: n }, (_, i) => ({
      cx: cx + SHIFT[i % SHIFT.length],
      y: round(ART.bottom - ry / 2 - step * (i + 1)),
    })),
  };
}

/** Database Advanced: cây chỉ mục. Gốc, một tầng giữa, còn lại là lá. */
export function treeArt(n: number): TreeArt {
  const mid = n <= 1 ? 0 : n <= 4 ? n - 1 : Math.max(2, Math.round((n - 1) / 4));
  const leaves = Math.max(0, n - 1 - mid);
  const width = ART.right - ART.left;
  const row = (count: number, y: number, w: number, h: number, keys: number, parentOf: (i: number) => number | null): TreeNode[] =>
    Array.from({ length: count }, (_, i) => ({
      x: round(ART.left + (width / count) * (i + 0.5) - w / 2),
      y,
      w,
      h,
      keys,
      parent: parentOf(i),
    }));
  return {
    kind: 'tree',
    pieces: [
      ...row(Math.min(1, n), ART.top - 4, 168, 60, 3, () => null),
      ...row(mid, ART.top + 122, Math.min(126, width / Math.max(1, mid) - 22), 56, 2, () => 0),
      ...row(leaves, ART.top + 246, round(width / Math.max(1, leaves) - 12), 118, 1, (i) => 1 + Math.floor((i * mid) / leaves)),
    ],
  };
}

/** Machine Learning: đường đồng mức và một đường đi xuống đáy. Chặng 1 là vòng ngoài. */
export function contourArt(n: number): ContourArt {
  const cx = (ART.left + ART.right) / 2;
  const cy = (ART.top + ART.bottom) / 2;
  // Tâm trôi dần về đáy "thung lũng" để các vòng không đồng tâm: đường đi xuống nhìn ra là đang đi xuống.
  const sink = { x: 58, y: 34 };
  const wobble = (a: number, k: number) => 1 + 0.09 * Math.sin(2 * a + 0.6 + k * 0.35) + 0.05 * Math.cos(3 * a - k * 0.5);
  const pieces = Array.from({ length: n }, (_, i) => {
    const t = i / n;
    const rx = 236 * (1 - t);
    const ry = 178 * (1 - t);
    const ox = cx + sink.x * t;
    const oy = cy + sink.y * t;
    const pts = Array.from({ length: 24 }, (_, k) => {
      const a = (k / 24) * Math.PI * 2;
      return [ox + rx * Math.cos(a) * wobble(a, i), oy + ry * Math.sin(a) * wobble(a, i)] as const;
    });
    // Catmull-Rom khép kín đổi sang Bézier: trơn mà không cần thư viện.
    const at = (k: number) => pts[(k + 24) % 24];
    let d = `M${round(at(0)[0])} ${round(at(0)[1])}`;
    for (let k = 0; k < 24; k += 1) {
      const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
      d += `C${round(p1[0] + (p2[0] - p0[0]) / 6)} ${round(p1[1] + (p2[1] - p0[1]) / 6)} ${round(p2[0] - (p3[0] - p1[0]) / 6)} ${round(p2[1] - (p3[1] - p1[1]) / 6)} ${round(p2[0])} ${round(p2[1])}`;
    }
    return `${d}Z`;
  });
  const descent = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const swing = (1 - t) * (i % 2 === 0 ? 1 : -1) * 26;
    return { x: round(cx - 196 * (1 - t) + (sink.x + 6) * t + swing * 0.4), y: round(cy - 118 * (1 - t) + sink.y * t + swing) };
  });
  return { kind: 'contour', pieces, descent };
}

export function coverArt(slug: string, stageCount: number): CoverArt {
  const n = Math.max(1, stageCount);
  if (slug === 'python') return snakeArt(n);
  if (slug === 'sql') return stackArt(n);
  if (slug === 'database-advanced') return treeArt(n);
  return contourArt(n);
}
