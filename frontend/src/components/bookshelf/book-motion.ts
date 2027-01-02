export type Box = { left: number; top: number; width: number; height: number };

export const PULL_MS = 760;
export const RETURN_MS = 720;
export const OPEN_MS = 860;
export const CLOSE_MS = 640;

export const EASE_CAMERA = 'cubic-bezier(0.45, 0.02, 0.09, 1)';
const EASE_LID = 'cubic-bezier(0.5, 0.04, 0.18, 1)';

export const MELT = {
  pull: { books: [0.02, 0.3], near: [0.12, 0.34], old: [0.24, 0.42], far: [0.2, 0.5] },
  return: { far: [0.06, 0.34], old: [0.08, 0.26], near: [0.18, 0.4], books: [0.28, 0.64] },
} as const;
export const COVERED_MS = Math.round(PULL_MS * MELT.pull.far[1]);

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const boxOf = (el: Element): Box => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { left, top, width, height };
};

const px = (n: number) => `${n.toFixed(2)}px`;

export function moveBox(at: Box, to: Box): string {
  const dx = to.left - at.left;
  const dy = to.top + to.height - (at.top + at.height);
  return `translate(${px(dx)}, ${px(dy)}) scale(${(to.width / at.width).toFixed(5)})`;
}

type Point = { x: number; y: number };
const foot = (b: Box): Point => ({ x: b.left + b.width / 2, y: b.top + b.height });
const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), high);

const originAt = (el: HTMLElement, p: Point) => {
  const r = el.getBoundingClientRect();
  el.style.transformOrigin = `${px(p.x - r.left)} ${px(p.y - r.top)}`;
};

export type FlightParts = {
  cabinet: HTMLElement;
  scene: HTMLElement;
  fly: HTMLElement;
  lift: HTMLElement;
  shadow: HTMLElement;
  held?: Element;
};

const REST = 'translate(0px, 0px) scale(1)';
const NEAR_ZOOM = 1.22;

export function playFlight(mode: 'pull' | 'return', parts: FlightParts, slot: Box, seat: Box): Animation[] {
  const { cabinet, scene, fly, lift, shadow, held } = parts;
  const back = mode === 'return';
  const duration = back ? RETURN_MS : PULL_MS;
  const base: KeyframeAnimationOptions = { duration, fill: 'both', easing: EASE_CAMERA };
  const order = <T,>(from: T, to: T) => (back ? [to, from] : [from, to]);
  const melt = MELT[mode];
  const fade = (el: Element, [a, b]: readonly [number, number], from: number, to: number) =>
    el.animate({ opacity: [from, from, to, to], offset: [0, a, b, 1] }, { duration, fill: 'both', easing: 'linear' });
  const slide = (el: HTMLElement, at: Point, there: string, home: 'start' | 'end') => {
    originAt(el, at);
    return el.animate({ transform: home === 'start' ? order(REST, there) : order(there, REST) }, base);
  };
  const layers = (root: HTMLElement, name: string) => [...root.querySelectorAll<HTMLElement>(`[data-lop='${name}']`)];

  const [s, e] = [foot(slot), foot(seat)];
  const [dx, dy] = [e.x - s.x, e.y - s.y];
  const grow = NEAR_ZOOM - 1;
  const nearX = clamp(dx, -(window.innerWidth - s.x) * grow, s.x * grow);
  const oldNear = `translate(${px(nearX)}, ${px(dy)}) scale(${NEAR_ZOOM})`;
  const newNear = `translate(0px, ${px(-dy)}) scale(1)`;
  const farGrow = 0.06;
  const farX = clamp(dx * 0.12, -(window.innerWidth - s.x) * farGrow, s.x * farGrow);
  const oldFar = `translate(${px(farX)}, ${px(clamp(dy * 0.12, 0, s.y * farGrow))}) scale(${1 + farGrow})`;

  const hidden = back ? 1 : 0;
  const top = back ? 0.62 : 0.36;

  const flat = 'translateY(0) rotate(0deg) scale(1)';
  const pose = held ? new DOMMatrix(getComputedStyle(held).transform) : null;
  if (pose) {
    pose.e *= seat.width / slot.width;
    pose.f *= seat.width / slot.width;
  }

  return [
    ...layers(cabinet, 'xa').map((el) => slide(el, s, oldFar, 'start')),
    ...layers(cabinet, 'gan').flatMap((el) => [slide(el, s, oldNear, 'start'), fade(el, melt.old, 1 - hidden, hidden)]),
    ...layers(cabinet, 'sach').flatMap((el) => [
      slide(el, s, oldNear, 'start'),
      fade(el, melt.books, 1 - hidden, hidden),
    ]),
    ...layers(scene, 'xa').map((el) => fade(el, melt.far, hidden, 1 - hidden)),
    ...layers(scene, 'gan').flatMap((el) => [slide(el, e, newNear, 'end'), fade(el, melt.near, hidden, 1 - hidden)]),
    fly.animate({ transform: order(moveBox(seat, slot), REST) }, base),
    lift.animate(
      {
        transform: [pose?.toString() ?? flat, `translateY(-5%) rotate(${back ? 1.6 : -2.6}deg) scale(1.035)`, flat],
        offset: [0, top, 1],
        easing: ['cubic-bezier(0.3, 0.1, 0.4, 1)', 'cubic-bezier(0.6, 0, 0.3, 1)', 'linear'],
      },
      { duration, fill: 'both' },
    ),
    shadow.animate(
      {
        opacity: [1, 0.45, 1],
        transform: ['translate(0, 0)', 'translate(3%, 1.5%)', 'translate(0, 0)'],
        offset: [0, top, 1],
      },
      { duration, fill: 'both', easing: 'ease-in-out' },
    ),
  ];
}

export type HingeParts = {
  book: HTMLElement;
  lid: HTMLElement;
  body: HTMLElement;
  shades: HTMLElement[];
  late: HTMLElement[];
};

export function hingeParts(root: HTMLElement | null): HingeParts | null {
  const book = root?.querySelector<HTMLElement>('[data-cuon]');
  const lid = book?.querySelector<HTMLElement>('[data-to-bia]');
  const body = book?.querySelector<HTMLElement>('[data-than-sach]');
  if (!book || !lid || !body) return null;
  return {
    book,
    lid,
    body,
    shades: [...book.querySelectorAll<HTMLElement>('[data-bong-bia]')],
    late: [...book.querySelectorAll<HTMLElement>('[data-hien-sau]')],
  };
}

export function playHinge(mode: 'open' | 'close', parts: HingeParts, cover: Box): Animation[] {
  const { book, lid, body, shades, late } = parts;
  const back = mode === 'close';
  const duration = back ? CLOSE_MS : OPEN_MS;
  const r = book.getBoundingClientRect();
  const hinge = lid.parentElement as HTMLElement;
  const sheet = book.dataset.cuon === 'to';
  if (sheet) {
    const seen = Math.min(r.height, window.innerHeight - r.top);
    hinge.style.height = px(seen);
    book.style.clipPath = `inset(-100vh -100vw ${px(r.height - seen)} -100vw)`;
  }
  const lidBox = boxOf(hinge);
  hinge.style.setProperty('--keo', (lidBox.width / ((lidBox.height * 651) / 900)).toFixed(5));
  const angle = sheet ? -112 : -180;
  book.style.transformOrigin = `${px(lidBox.left - r.left)} ${px(lidBox.top - r.top)}`;
  const seated = `translate(${px(cover.left - lidBox.left)}, ${px(cover.top - lidBox.top)}) scale(${(cover.width / lidBox.width).toFixed(5)}, ${(cover.height / lidBox.height).toFixed(5)})`;
  const order = <T,>(from: T, to: T) => (back ? [to, from] : [from, to]);
  const all: KeyframeAnimationOptions = { duration, fill: 'both' };
  return [
    book.animate({ transform: order(seated, 'translate(0px, 0px) scale(1, 1)') }, { ...all, easing: EASE_CAMERA }),
    lid.animate(
      { transform: ['rotateY(0deg) skewY(0deg)', `rotateY(${angle / 2}deg) skewY(-7deg)`, `rotateY(${angle}deg) skewY(0deg)`] },
      { ...all, easing: EASE_LID, direction: back ? 'reverse' : 'normal' },
    ),
    body.animate(
      { opacity: back ? [0, 0, 1] : [1, 0, 0], offset: back ? [0, 0.72, 1] : [0, 0.28, 1] },
      { ...all, easing: 'linear' },
    ),
    ...shades.map((s) => s.animate({ opacity: [0, 0.75, 0], offset: [0, back ? 0.6 : 0.38, 1] }, { ...all, easing: 'ease-in-out' })),
    ...late.map((e) => e.animate({ opacity: back ? [0, 0] : [0, 0, 1], offset: back ? [0, 1] : [0, 0.8, 1] }, all)),
    ...(sheet
      ? [lid.animate({ opacity: back ? [0, 1, 1] : [1, 1, 0], offset: back ? [0, 0.3, 1] : [0, 0.6, 1] }, all)]
      : []),
  ];
}

export function whenDone(list: Animation[], ms: number): Promise<void> {
  const all = Promise.all(list.map((a) => a.finished)).then(
    () => undefined,
    () => undefined,
  );
  return Promise.race([all, new Promise<void>((r) => window.setTimeout(r, ms + 400))]);
}

export function whenPainted(el: Element | null, ms = 900): Promise<void> {
  const imgs = [...(el?.querySelectorAll('img') ?? [])];
  const all = Promise.all(imgs.map((i) => i.decode().catch(() => undefined))).then(() => undefined);
  return Promise.race([all, new Promise<void>((r) => window.setTimeout(r, ms))]);
}
