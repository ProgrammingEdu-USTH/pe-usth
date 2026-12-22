/**
 * Tuyết rơi trên một thẻ canvas, dùng chung cho mọi màn. Ba lớp xa gần: hạt xa nhỏ và chậm, hạt gần to, mờ và ít.
 * Không thư viện. Trang tĩnh dùng bản gỡ kiểu của chính tệp này (`scripts/tuyet/gop.mjs`), nên đừng viết cú pháp TypeScript
 * nào không gỡ được bằng cách xoá chữ (enum, tham số `private`…).
 *
 * Tuyết đi cùng máy quay: lúc rút sách, hạt càng gần càng dạt nhanh ra ngoài (`zoom`), và lớp tuyết trên cạnh cuốn sách bung
 * ra thành bụi (`burst`). Máy yếu thì tự bớt hạt rồi tự nghỉ, vì cú bấm mượt quan trọng hơn tuyết.
 */

type Flake = { x: number; y: number; z: number; r: number; v: number; sway: number; phase: number; spin: number; kind: number };
type Puff = { x: number; y: number; vx: number; vy: number; r: number; life: number; age: number };
type Rect = { left: number; top: number; right: number; bottom: number };

export type Snow = {
  /** Dạt tuyết theo cú phóng của máy quay: `scale` lần quanh (x, y) trong `ms`. */
  zoom: (x: number, y: number, scale: number, ms: number) => void;
  burst: (x: number, y: number, width: number, count: number) => void;
  /** Những ô che hạt xa (bìa sách), để tuyết rơi cả SAU sách chứ không chỉ trước. */
  hideBehind: (rects: Rect[]) => void;
  /** Những ô chữ: tuyết tan trước khi chạm tới, vì một hạt trắng cạnh chữ trông y như dấu phẩy. */
  keepOff: (rects: Rect[]) => void;
  /** Mặt kệ dưới cùng: tuyết tan ở đó, phần chữ bên dưới không có hạt nào đi qua. */
  settleAt: (y: number) => void;
  /** Nghỉ tạm (người học đang gõ, cửa sổ phòng bị che): giữ nguyên hạt, thôi tính và thôi vẽ. */
  rest: (on: boolean) => void;
  stop: () => void;
};

export type SnowOptions = {
  /** Khung tuyết rơi, và số điểm ảnh cho mỗi đơn vị của khung. Mặc định là cả cửa sổ. */
  measure?: () => { w: number; h: number; density: number };
  /** 'giay': nền sáng. Hạt trắng trên giấy kem thì không ai thấy, nên hạt có viền xanh nhạt và nhiều bông sáu cánh hơn. */
  tone?: 'toi' | 'giay';
  /** Nhân số hạt. */
  amount?: number;
  /** Nhân cỡ hạt và tốc độ, cho khung được phóng to thu nhỏ bằng transform. */
  size?: number;
  /** Gió ngang, đơn vị khung mỗi giây cho hạt gần nhất. */
  wind?: number;
};

const SIZE = 32;

function sprite(draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE * 2;
  const g = c.getContext('2d');
  if (g) {
    g.translate(SIZE, SIZE);
    draw(g);
  }
  return c;
}

/** Bông mềm: tâm đặc, rìa tan. `core` càng nhỏ càng giống hạt ngoài tiêu cự. */
const soft = (core: number, alpha: number) =>
  sprite((g) => {
    const f = g.createRadialGradient(0, 0, 0, 0, 0, SIZE);
    f.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    f.addColorStop(core, `rgba(250, 252, 255, ${alpha * 0.92})`);
    f.addColorStop(1, 'rgba(235, 243, 255, 0)');
    g.fillStyle = f;
    g.fillRect(-SIZE, -SIZE, SIZE * 2, SIZE * 2);
  });

/** Hạt cho nền sáng: lõi trắng, bóng xanh lệch xuống dưới. Viền đều quanh hạt thì trông như bong bóng xà phòng. */
const shaded = (alpha: number) =>
  sprite((g) => {
    const f = g.createRadialGradient(-9, -11, 2, 0, 0, SIZE);
    f.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    f.addColorStop(0.4, `rgba(241, 246, 255, ${alpha})`);
    f.addColorStop(0.76, `rgba(172, 193, 229, ${alpha * 0.8})`);
    f.addColorStop(1, 'rgba(172, 193, 229, 0)');
    g.fillStyle = f;
    g.fillRect(-SIZE, -SIZE, SIZE * 2, SIZE * 2);
  });

/** Hạt gần, ngoài tiêu cự, cho nền sáng: một đốm xanh nhạt không có lõi trắng. */
const haze = () =>
  sprite((g) => {
    const f = g.createRadialGradient(0, 0, 0, 0, 0, SIZE);
    f.addColorStop(0, 'rgba(186, 204, 236, 0.62)');
    f.addColorStop(0.5, 'rgba(190, 207, 237, 0.46)');
    f.addColorStop(1, 'rgba(196, 212, 240, 0)');
    g.fillStyle = f;
    g.fillRect(-SIZE, -SIZE, SIZE * 2, SIZE * 2);
  });

/** Bông sáu cánh, cho vài hạt gần đủ to để thấy hình. */
const crystal = (color: string) =>
  sprite((g) => {
    g.strokeStyle = color;
    g.lineWidth = 2.8;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i += 1) {
      g.rotate(Math.PI / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -27);
      g.moveTo(-8, -23);
      g.lineTo(0, -15);
      g.lineTo(8, -23);
      g.stroke();
    }
  });

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function flakeCount(width: number, height: number, coarse: boolean): number {
  return Math.round(Math.min(coarse ? 64 : 120, (width * height) / (coarse ? 5400 : 9400)));
}

/** Tỉ lệ đường đi của cú phóng ở thời điểm t (0..1): gần đúng EASE_CAMERA, đủ để tuyết và máy quay cùng nhịp. */
const ease = (t: number) => 1 - (1 - t) ** 3.4 * (1 + 2.1 * t);

export function startSnow(canvas: HTMLCanvasElement, onTired: () => void, options: SnowOptions = {}): Snow {
  const ctx = canvas.getContext('2d');
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const { tone = 'toi', amount = 1, size = 1, wind = 10 } = options;
  const paper = tone === 'giay';
  const measure =
    options.measure ??
    (() => ({
      // Không tính thanh cuộn: tính cả nó thì khung vẽ bị ép hẹp lại 15px và mọi hạt lệch sang trái.
      w: document.documentElement.clientWidth,
      h: window.innerHeight,
      // Hạt vốn mờ rìa nên vẽ ở mật độ 1 trên điện thoại không ai thấy khác, mà số điểm phải tô ít đi chín lần.
      density: coarse ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    }));
  const art = paper
    ? [shaded(0.85), shaded(1), haze(), crystal('rgba(118, 146, 196, 0.95)')]
    : [soft(0.34, 0.9), soft(0.5, 1), soft(0.12, 0.62), crystal('rgba(255, 255, 255, 0.95)')];
  // 30 hình/giây trên điện thoại (tuyết rơi chậm, mắt không thấy khác, máy đỡ nóng); màn 144 Hz thì vẽ cách một khung.
  const beat = coarse ? 30 : 11;
  let density = 1;
  let still = false;
  let owed = 0;
  let w = 0;
  let h = 0;
  let flakes: Flake[] = [];
  let puffs: Puff[] = [];
  let solids: Rect[] = [];
  let quiet: Rect[] = [];
  let floor = Infinity;
  let cam: { x: number; y: number; k: number; ms: number; t: number; at: number } | null = null;
  let frame = 0;
  let last = 0;
  let slow = 0;
  let seen = 0;
  let dead = false;

  const make = (anywhere: boolean): Flake => {
    // z: 0 xa, 1 gần
    const u = Math.random();
    const z = u < 0.46 ? rand(0, 0.3) : u < 0.9 ? rand(0.35, 0.68) : rand(0.82, 1);
    const kind = z < 0.32 ? 0 : z < 0.7 ? (Math.random() < (paper ? 0.4 : 0.1) ? 3 : 1) : 2;
    return {
      x: rand(-20, w + 20),
      y: anywhere ? rand(-20, Math.min(h, floor)) : rand(-60, -10),
      z,
      r: size * (kind === 0 ? rand(1.3, 2.1) : kind === 1 ? rand(2, 3.2) : kind === 3 ? rand(6, 9) : rand(6, 11)),
      v: size * (16 + z * 52 + rand(-4, 6)),
      sway: size * rand(6, 20) * (0.4 + z),
      phase: rand(0, 6.28),
      spin: rand(-0.5, 0.5),
      kind,
    };
  };

  const wanted = () => Math.round(flakeCount(w / size, h / size, coarse) * amount);

  const resize = () => {
    const now = measure();
    // Đổi cỡ canvas là xoá trắng nó; thanh địa chỉ điện thoại co giãn bắn `resize` liên tục nên chỉ đổi khi khác thật.
    if (canvas.width !== Math.round(now.w * now.density) || canvas.height !== Math.round(now.h * now.density)) {
      canvas.width = Math.round(now.w * now.density);
      canvas.height = Math.round(now.h * now.density);
    }
    w = now.w;
    h = now.h;
    density = now.density;
    const want = wanted();
    flakes = flakes.length > want ? flakes.slice(0, want) : flakes;
    while (flakes.length < want) flakes.push(make(true));
  };

  /** 1 ở ngoài xa ô chữ, giảm dần về 0 trong 26px sát mép ô. */
  const clear = (x: number, y: number) => {
    let a = 1;
    for (const q of quiet) {
      const off = Math.max(q.left - x, x - q.right, q.top - y, y - q.bottom);
      if (off < 26) a = Math.min(a, Math.max(0, off / 26));
    }
    return a;
  };

  const draw = (now: number) => {
    if (dead || !ctx) return;
    frame = requestAnimationFrame(draw);
    const gap = last ? now - last : 16;
    last = now;
    // Trung bình trượt: quá 25 ms mỗi khung (dưới 40 hình/giây) suốt một giây rưỡi thì bớt nửa số hạt, lần nữa thì nghỉ.
    if (gap < 250) slow += (gap - slow) * 0.05;
    seen += 1;
    if (seen > 90 && slow > 25) {
      seen = 0;
      slow = 16;
      if (flakes.length < wanted() * 0.6) {
        stop();
        onTired();
        return;
      }
      flakes = flakes.slice(0, flakes.length >> 1);
    }

    owed += gap;
    if (owed < beat && !cam && puffs.length === 0) return;
    const dt = Math.min(owed, 50) / 1000;
    owed = 0;

    let push = 0;
    if (cam) {
      cam.t += dt * 1000;
      const to = Math.log(cam.k) * ease(Math.min(1, cam.t / cam.ms));
      push = to - cam.at;
      cam.at = to;
    }

    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      f.phase += dt * (0.5 + f.z * 0.6);
      f.y += f.v * dt;
      f.x += Math.cos(f.phase) * f.sway * dt - size * (4 + wind * f.z) * dt;
      if (cam) {
        const by = push * (0.55 + f.z * 1.1);
        f.x += (f.x - cam.x) * by;
        f.y += (f.y - cam.y) * by;
      }
      const fade = Math.min(1, 1 - (f.y - floor) / 60);
      if (f.y > h + 14 || fade <= 0 || f.x < -40 || f.x > w + 40 || f.y < -80) {
        Object.assign(f, make(cam !== null));
        if (cam) f.phase = 0;
        continue;
      }
      if (f.kind === 0 && solids.some((s) => f.x > s.left && f.x < s.right && f.y > s.top && f.y < s.bottom)) continue;
      const seenAt = fade * clear(f.x, f.y);
      if (seenAt <= 0) continue;
      const d = f.r * 2;
      if (f.kind === 3) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.phase * f.spin);
        ctx.globalAlpha = 0.78 * seenAt;
        ctx.drawImage(art[3], -f.r, -f.r, d, d);
        ctx.restore();
      } else {
        ctx.globalAlpha = (f.kind === 0 ? 0.72 : 1) * seenAt;
        ctx.drawImage(art[f.kind], f.x - f.r, f.y - f.r, d, d);
      }
    }
    if (cam && cam.t >= cam.ms) cam = null;

    if (puffs.length > 0) {
      for (const p of puffs) {
        p.age += dt;
        p.vx *= 1 - 2.2 * dt;
        p.vy = p.vy * (1 - 1.6 * dt) + 210 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const left = 1 - p.age / p.life;
        if (left <= 0) continue;
        ctx.globalAlpha = Math.min(1, left * 1.6);
        const r = p.r * (0.7 + 0.5 * left);
        ctx.drawImage(art[1], p.x - r, p.y - r, r * 2, r * 2);
      }
      puffs = puffs.filter((p) => p.age < p.life);
    }
    ctx.globalAlpha = 1;
  };

  const run = () => {
    cancelAnimationFrame(frame);
    last = 0;
    slow = 16;
    seen = 0;
    if (!document.hidden && !dead && !still) frame = requestAnimationFrame(draw);
  };
  const stop = () => {
    dead = true;
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', run);
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', run);
  run();

  return {
    zoom: (x, y, scale, ms) => {
      cam = { x, y, k: scale, ms, t: 0, at: 0 };
    },
    burst: (x, y, width, count) => {
      const n = coarse ? Math.round(count * 0.6) : count;
      for (let i = 0; i < n; i += 1) {
        const u = Math.random();
        puffs.push({
          x: x + u * width,
          y: y + rand(-5, 5),
          vx: (u - 0.5) * 150 + rand(-46, 46),
          vy: rand(-125, -18),
          r: rand(1.4, 4.4),
          life: rand(0.55, 1.15),
          age: 0,
        });
      }
    },
    hideBehind: (rects) => {
      solids = rects;
    },
    keepOff: (rects) => {
      quiet = rects;
    },
    settleAt: (y) => {
      floor = y;
    },
    rest: (on) => {
      if (still === on) return;
      still = on;
      run();
    },
    stop,
  };
}
