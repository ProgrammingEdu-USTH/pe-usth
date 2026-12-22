/* SINH bởi scripts/tuyet/gop.mjs từ frontend/src/lib/snow và scripts/tuyet/trang-tinh.js. Đừng sửa ở đây: sửa nguồn rồi chạy lại. */
(() => {
function isChristmasSeason(now      )          {
  const vn = new Date(now.getTime() + 7 * 3600_000);
  const month = vn.getUTCMonth() + 1;
  return month === 12 || (month === 1 && vn.getUTCDate() <= 6);
}
const SNOW_KEY = 'pe-tuyet';
const TIRED_KEY = 'pe-tuyet-met';
const listeners = new Set            ();
let state            = '';
let offered = false;
let watching = false;
function read(storage                                   , key        )                {
  try {
    return window[storage].getItem(key);
  } catch {
    return null;
  }
}
function write(storage                                   , key        , value               )       {
  try {
    if (value === null) window[storage].removeItem(key);
    else window[storage].setItem(key, value);
  } catch {
  }
}
function decide(at
 )            {
  if (!at.season || at.spaceTheme || at.choice === 'tat') return '';
  if (at.tired) return 'dong';
  if (at.choice === 'bat') return 'roi';
  return at.reducedMotion || at.saveData ? 'dong' : 'roi';
}
const spaceTheme = () => {
  const { theme, giaoDien } = document.documentElement.dataset;
  return theme === 'thien-van' || giaoDien === 'thien-van';
};
function look()            {
  const link = (navigator                                                       ).connection;
  return decide({
    season: isChristmasSeason(new Date()),
    spaceTheme: spaceTheme(),
    choice: read('localStorage', SNOW_KEY),
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: link?.saveData === true,
    tired: read('sessionStorage', TIRED_KEY) === '1',
  });
}
function refresh()       {
  const next = look();
  if (next) document.documentElement.dataset.tuyet = next;
  else delete document.documentElement.dataset.tuyet;
  const offer = isChristmasSeason(new Date()) && !spaceTheme();
  if (next === state && offer === offered) return;
  state = next;
  offered = offer;
  listeners.forEach((tell) => tell());
}
function snowState()            {
  return state;
}
function snowOffered()          {
  return offered;
}
function subscribeSnow(tell            )             {
  listeners.add(tell);
  if (!watching) {
    watching = true;
    window.addEventListener('storage', (e) => {
      if (e.key === SNOW_KEY || e.key === null) refresh();
    });
    new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-giao-dien'] });
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', refresh);
  }
  refresh();
  return () => {
    listeners.delete(tell);
  };
}
function toggleSnow()       {
  write('sessionStorage', TIRED_KEY, null);
  write('localStorage', SNOW_KEY, state === 'roi' ? 'tat' : 'bat');
  refresh();
}
function snowTired()       {
  write('sessionStorage', TIRED_KEY, '1');
  refresh();
}
const SIZE = 32;
function sprite(draw                                       )                    {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE * 2;
  const g = c.getContext('2d');
  if (g) {
    g.translate(SIZE, SIZE);
    draw(g);
  }
  return c;
}
const soft = (core        , alpha        ) =>
  sprite((g) => {
    const f = g.createRadialGradient(0, 0, 0, 0, 0, SIZE);
    f.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    f.addColorStop(core, `rgba(250, 252, 255, ${alpha * 0.92})`);
    f.addColorStop(1, 'rgba(235, 243, 255, 0)');
    g.fillStyle = f;
    g.fillRect(-SIZE, -SIZE, SIZE * 2, SIZE * 2);
  });
const shaded = (alpha        ) =>
  sprite((g) => {
    const f = g.createRadialGradient(-9, -11, 2, 0, 0, SIZE);
    f.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    f.addColorStop(0.4, `rgba(241, 246, 255, ${alpha})`);
    f.addColorStop(0.76, `rgba(172, 193, 229, ${alpha * 0.8})`);
    f.addColorStop(1, 'rgba(172, 193, 229, 0)');
    g.fillStyle = f;
    g.fillRect(-SIZE, -SIZE, SIZE * 2, SIZE * 2);
  });
const haze = () =>
  sprite((g) => {
    const f = g.createRadialGradient(0, 0, 0, 0, 0, SIZE);
    f.addColorStop(0, 'rgba(186, 204, 236, 0.62)');
    f.addColorStop(0.5, 'rgba(190, 207, 237, 0.46)');
    f.addColorStop(1, 'rgba(196, 212, 240, 0)');
    g.fillStyle = f;
    g.fillRect(-SIZE, -SIZE, SIZE * 2, SIZE * 2);
  });
const crystal = (color        ) =>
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
const rand = (a        , b        ) => a + Math.random() * (b - a);
function flakeCount(width        , height        , coarse         )         {
  return Math.round(Math.min(coarse ? 64 : 120, (width * height) / (coarse ? 5400 : 9400)));
}
const ease = (t        ) => 1 - (1 - t) ** 3.4 * (1 + 2.1 * t);
function startSnow(canvas                   , onTired            , options              = {})       {
  const ctx = canvas.getContext('2d');
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const { tone = 'toi', amount = 1, size = 1, wind = 10 } = options;
  const paper = tone === 'giay';
  const measure =
    options.measure ??
    (() => ({
      w: document.documentElement.clientWidth,
      h: window.innerHeight,
      density: coarse ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    }));
  const art = paper
    ? [shaded(0.85), shaded(1), haze(), crystal('rgba(118, 146, 196, 0.95)')]
    : [soft(0.34, 0.9), soft(0.5, 1), soft(0.12, 0.62), crystal('rgba(255, 255, 255, 0.95)')];
  const beat = coarse ? 30 : 11;
  let density = 1;
  let still = false;
  let owed = 0;
  let w = 0;
  let h = 0;
  let flakes          = [];
  let puffs         = [];
  let solids         = [];
  let quiet         = [];
  let floor = Infinity;
  let cam                                                                                = null;
  let frame = 0;
  let last = 0;
  let slow = 0;
  let seen = 0;
  let dead = false;
  const make = (anywhere         )        => {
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
  const clear = (x        , y        ) => {
    let a = 1;
    for (const q of quiet) {
      const off = Math.max(q.left - x, x - q.right, q.top - y, y - q.bottom);
      if (off < 26) a = Math.min(a, Math.max(0, off / 26));
    }
    return a;
  };
  const draw = (now        ) => {
    if (dead || !ctx) return;
    frame = requestAnimationFrame(draw);
    const gap = last ? now - last : 16;
    last = now;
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
function whileTyping(tell                           )             {
  let timer = 0;
  const onKey = (e       ) => {
    const at = e.target                      ;
    if (!at?.matches?.('input, textarea, [contenteditable], [contenteditable] *, [role="textbox"]')) return;
    window.clearTimeout(timer);
    tell(true);
    timer = window.setTimeout(() => tell(false), 3000);
  };
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('input', onKey, true);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('input', onKey, true);
  };
}
{
const tag = document.currentScript;
const cfg = tag.dataset;
const ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g class="bong">' +
  [0, 60, 120].map((a) => `<path transform="rotate(${a} 12 12)" d="M12 2.5v19M9.2 4.6 12 7.4l2.8-2.8M9.2 19.4 12 16.6l2.8 2.8"/>`).join('') +
  '</g><path class="gach" d="M4.5 4.5l15 15"/></svg>';
const canvas = document.createElement('canvas');
canvas.className = 'tuyet-lop';
canvas.setAttribute('aria-hidden', 'true');
if ('tren' in cfg) canvas.dataset.tren = '';
const button = document.createElement('button');
button.type = 'button';
button.setAttribute('role', 'switch');
button.setAttribute('aria-label', 'Tuyết rơi');
button.className = cfg.nutLop || 'tuyet-nut';
button.innerHTML = ICON;
button.addEventListener('click', toggleSnow);
if (!cfg.nut) button.dataset.goc = '';
let snow = null;
let tone = '';
let fading = null;
let queued = 0;
const melt = () => {
  if (!fading) return;
  clearTimeout(fading.timer);
  fading.snow.stop();
  fading = null;
};
const pageTone = () => {
  const c = (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || []).map(Number);
  if (c.length < 3 || c[3] === 0) return 'toi';
  return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 140 ? 'giay' : 'toi';
};
const dress = () => {
  queued = 0;
  const on = snowState() !== '';
  if (cfg.nut) {
    const host = document.querySelector(cfg.nut);
    if (host && button.parentElement !== host) host.prepend(button);
  } else if (!button.isConnected) document.body.append(button);
  if (cfg.mu && on)
    document.querySelectorAll(cfg.mu).forEach((card, i) => {
      if (card.querySelector(':scope > .tuyet-mu')) return;
      const cap = document.createElement('span');
      cap.className = 'tuyet-mu';
      cap.setAttribute('aria-hidden', 'true');
      cap.style.setProperty('--mu-lech', `${(i * -317) % 900}px`);
      if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
      card.append(cap);
    });
  if (snow && cfg.tranh)
    snow.keepOff(
      [...document.querySelectorAll(cfg.tranh)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.bottom > -30 && r.top < innerHeight + 30),
    );
};
const ask = () => {
  queued ||= requestAnimationFrame(dress);
};
const look = () => {
  const falling = snowState() === 'roi';
  const next = pageTone();
  button.hidden = !snowOffered();
  button.dataset.nen = next;
  button.setAttribute('aria-checked', String(falling));
  button.title = falling ? 'Tắt tuyết' : 'Bật tuyết';
  const run = falling && innerWidth >= Number(cfg.tu || 0);
  canvas.toggleAttribute('data-roi', run);
  if (snow && (!run || next !== tone)) {
    melt();
    fading = { snow, timer: setTimeout(melt, 650) };
    snow = null;
  }
  if (run && !snow) {
    melt();
    tone = next;
    snow = startSnow(canvas, snowTired, { tone });
  }
  ask();
};
const boot = () => {
  (cfg.khung ? document.querySelector(cfg.khung) : document.body).append(canvas);
  subscribeSnow(look);
  look();
  whileTyping((typing) => snow && snow.rest(typing));
  addEventListener('resize', look);
  addEventListener('scroll', ask, { passive: true });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', look);
  new MutationObserver(look).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-giao-dien'] });
  if (cfg.nut || cfg.mu || cfg.tranh) new MutationObserver(ask).observe(document.body, { childList: true, subtree: true });
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
}
})();
