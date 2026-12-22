/**
 * Chuyển động của Tủ sách, tối đa 2.5D: các lớp phẳng trượt lệch nhau khi rút và cất sách, và bìa lật quanh gáy khi mở sách.
 * Không chỗ nào dùng `perspective`: chủ dự án đã bác bản có phối cảnh ("3D quá", 22/12/2026).
 *
 * Mọi hoạt ảnh ở đây chỉ đổi `transform` và `opacity`, chạy bằng Web Animations nên trình duyệt làm ở luồng ghép hình: React
 * dựng trang mới giữa chừng cũng không làm cuốn sách khựng. Một chuyển động là MỘT đường cong. Bản trước viết ba mốc
 * trong một @keyframes, đường cong áp lại cho từng đoạn, nên cuốn sách đứng im khoảng 0,1 giây giữa đường rồi vọt đi.
 */

export type Box = { left: number; top: number; width: number; height: number };

/** Rút sách, cất sách, mở bìa, gập bìa (mili giây). */
export const PULL_MS = 760;
export const RETURN_MS = 720;
export const OPEN_MS = 860;
export const CLOSE_MS = 640;

/** Vào êm, ra rất êm: cú bấm có phản hồi ngay mà điểm dừng không bị dừng cứng. */
export const EASE_CAMERA = 'cubic-bezier(0.45, 0.02, 0.09, 1)';
const EASE_LID = 'cubic-bezier(0.5, 0.04, 0.18, 1)';

/**
 * Từng lớp tan ở đoạn nào của chuyến đi. Rút sách: các cuốn khác lùi đi (`books`), đồ vật của màn bìa hiện ra (`near`), rồi đồ
 * vật của kệ cũ (`old`) và bức tường (`far`) mới tan. Hai ván kệ không bao giờ cùng mờ một lúc, nếu không mép ván nhạt đi giữa
 * đường. Cất sách thì ngược lại.
 */
export const MELT = {
  pull: { books: [0.02, 0.3], near: [0.12, 0.34], old: [0.24, 0.42], far: [0.2, 0.5] },
  return: { far: [0.06, 0.34], old: [0.08, 0.26], near: [0.18, 0.4], books: [0.28, 0.64] },
} as const;
/** Từ lúc này ảnh màn bìa đã phủ kín: trang mới có thể thay vào bên dưới. */
export const COVERED_MS = Math.round(PULL_MS * MELT.pull.far[1]);

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const boxOf = (el: Element): Box => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { left, top, width, height };
};

const px = (n: number) => `${n.toFixed(2)}px`;

/** Phép dời đưa ô `at` (gốc ở góc trái dưới) tới trùng ô `to`. */
export function moveBox(at: Box, to: Box): string {
  const dx = to.left - at.left;
  const dy = to.top + to.height - (at.top + at.height);
  return `translate(${px(dx)}, ${px(dy)}) scale(${(to.width / at.width).toFixed(5)})`;
}

type Point = { x: number; y: number };
/** Chân cuốn sách, tức là một điểm trên mép ván. */
const foot = (b: Box): Point => ({ x: b.left + b.width / 2, y: b.top + b.height });
const clamp = (n: number, low: number, high: number) => Math.min(Math.max(n, low), high);

const originAt = (el: HTMLElement, p: Point) => {
  const r = el.getBoundingClientRect();
  el.style.transformOrigin = `${px(p.x - r.left)} ${px(p.y - r.top)}`;
};

export type FlightParts = {
  /** Kệ sách đang hiện (cả cảnh, sách và chữ). */
  cabinet: HTMLElement;
  /** Cảnh của màn bìa ở lớp phủ. */
  scene: HTMLElement;
  /** Cuốn sách bay: ngoài cùng là đường đi, `lift` là độ nhấc và nghiêng. */
  fly: HTMLElement;
  lift: HTMLElement;
  shadow: HTMLElement;
  /** Bìa trên kệ lúc bấm: nó đang nhấc lên dưới con trỏ, cuốn bay phải bắt đầu đúng tư thế đó. */
  held?: Element;
};

const REST = 'translate(0px, 0px) scale(1)';
/** Kệ phóng to thêm bấy nhiêu lần khi cuốn sách bước ra; ít hơn cuốn sách nên sách đi trước, kệ lùi lại sau. */
const NEAR_ZOOM = 1.22;

/**
 * Rút sách kiểu sân khấu giấy: mọi thứ là lớp phẳng, chiều sâu chỉ do lớp gần đi nhanh hơn lớp xa. Cuốn sách nhấc khỏi kệ rồi
 * trượt sang chỗ của nó ở màn bìa; ván kệ cũ và ván kệ mới đi cùng một đường nên mép ván không đứt lúc hai cảnh tan vào nhau;
 * bức tường gần như đứng yên. `slot` là ô của sách trên kệ, `seat` là ô ở màn bìa.
 */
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
  // Lớp gần chỉ dời ngang chừng nào hai đầu ván còn phủ kín màn.
  const grow = NEAR_ZOOM - 1;
  const nearX = clamp(dx, -(window.innerWidth - s.x) * grow, s.x * grow);
  const oldNear = `translate(${px(nearX)}, ${px(dy)}) scale(${NEAR_ZOOM})`;
  const newNear = `translate(0px, ${px(-dy)}) scale(1)`;
  const farGrow = 0.06;
  const farX = clamp(dx * 0.12, -(window.innerWidth - s.x) * farGrow, s.x * farGrow);
  const oldFar = `translate(${px(farX)}, ${px(clamp(dy * 0.12, 0, s.y * farGrow))}) scale(${1 + farGrow})`;

  /** Độ mờ lúc đầu của các lớp màn bìa; lớp của kệ thì ngược lại. */
  const hidden = back ? 1 : 0;
  // Nhấc lên nhanh, đặt xuống êm. Đi về thì đảo lại, để cuốn sách "hạ" vào khe.
  const top = back ? 0.62 : 0.36;

  const flat = 'translateY(0) rotate(0deg) scale(1)';
  const pose = held ? new DOMMatrix(getComputedStyle(held).transform) : null;
  if (pose) {
    // Cuốn bay được vẽ ở cỡ màn bìa rồi thu nhỏ lại: số điểm ảnh phải nhân lên chừng đó.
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
    // Sách rời ván thì bóng nhạt và lệch ra xa hơn.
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
  /** Sách đang mở (hai trang hoặc một tờ): cả khối dời và co giãn từ ô của bìa ra tới chỗ của nó. */
  book: HTMLElement;
  lid: HTMLElement;
  /** Gáy và ruột giấy của cuốn sách đứng; tan đi khi sách nằm xuống bàn. */
  body: HTMLElement;
  /** Bóng của bìa đổ lên trang bên phải, và bóng trên chính tấm bìa. */
  shades: HTMLElement[];
  /** Hiện ra khi sách đã nằm yên: nhãn chặng, số trang. */
  late: HTMLElement[];
};

/** Tìm các phần của khớp bìa trong cuốn sách vừa dựng; thiếu phần nào thì thôi hoạt ảnh. */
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

/**
 * Bìa lật quanh gáy. `cover` là ô của bìa ở màn bìa. Không có phối cảnh nên bìa chỉ hẹp dần rồi mở sang bên kia như tranh bìa
 * cứng; mép ngoài hơi nhấc lên giữa đường (`skewY`) cho mắt thấy nó đang rời trang giấy.
 */
export function playHinge(mode: 'open' | 'close', parts: HingeParts, cover: Box): Animation[] {
  const { book, lid, body, shades, late } = parts;
  const back = mode === 'close';
  const duration = back ? CLOSE_MS : OPEN_MS;
  const r = book.getBoundingClientRect();
  const hinge = lid.parentElement as HTMLElement;
  // Một tờ (điện thoại): tờ giấy dài hơn màn. Chỉ phần đang thấy tham gia, và bìa lật ra khỏi mép trái rồi mất.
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

/** Hết hạn thì coi như xong: một hoạt ảnh bị trình duyệt treo (tab nền) không được giữ người học lại. */
export function whenDone(list: Animation[], ms: number): Promise<void> {
  const all = Promise.all(list.map((a) => a.finished)).then(
    () => undefined,
    () => undefined,
  );
  return Promise.race([all, new Promise<void>((r) => window.setTimeout(r, ms + 400))]);
}

/** Đợi ảnh trong một phần tử giải mã xong, để lúc đổi lớp không có khung hình trống. */
export function whenPainted(el: Element | null, ms = 900): Promise<void> {
  const imgs = [...(el?.querySelectorAll('img') ?? [])];
  const all = Promise.all(imgs.map((i) => i.decode().catch(() => undefined))).then(() => undefined);
  return Promise.race([all, new Promise<void>((r) => window.setTimeout(r, ms))]);
}
