/* Phần nối cho trang tĩnh: một thẻ <script> là đủ, mọi chi tiết khai ở thuộc tính của thẻ đó.
 *
 *   data-khung   khung chứa canvas (mặc định <body>); có `data-tren` thì tuyết đứng trên các lớp nền của khung
 *   data-tu      bề ngang nhỏ nhất để có tuyết rơi (hẹp hơn thì chỉ còn tuyết đọng)
 *   data-mu      những thẻ có tuyết đọng trên mép
 *   data-tranh   những chỗ có chữ nằm thẳng trên nền
 *   data-nut     chỗ đặt nút tắt; không khai thì nút đứng ở góc màn
 *   data-nut-lop lớp CSS sẵn có của trang cho cái nút đó
 */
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

/** Dừng hẳn máy tuyết cũ đang mờ dần; bật lại sớm thì gọi ngay, để không có hai máy cùng vẽ một canvas. */
const melt = () => {
  if (!fading) return;
  clearTimeout(fading.timer);
  fading.snow.stop();
  fading = null;
};

/** Nền trang đang sáng hay tối: đọc màu thật thay vì tên chế độ, vì mỗi trang đặt chế độ tối một kiểu. */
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
  // Trang tự vẽ lại từng phần nên tuyết đọng phải được gắn lại; thẻ đã có thì thôi.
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
    // Canvas mờ dần bằng CSS trong 0,6 giây rồi máy tuyết mới nghỉ; chỉ đổi màu thì thay ngay.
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
