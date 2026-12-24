import * as Luyen from './luyen.js';

const BASE = new URL('./', import.meta.url).href;

const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" id="arSprite">
<symbol id="i-play" viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"/></symbol>
<symbol id="i-send" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></symbol>
</svg>`;

let assets = null;
function ensureAssets() {
  if (assets) return assets;
  if (!document.getElementById('arSprite')) document.body.insertAdjacentHTML('beforeend', SPRITE);
  const css = ['arena-base.css', 'arena.css'].map((f) => new Promise((ok) => {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = BASE + f;
    l.onload = l.onerror = () => ok();
    document.head.appendChild(l);
  }));
  const f = document.createElement('link');
  f.rel = 'stylesheet';
  f.href = 'https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap';
  document.head.appendChild(f);
  assets = Promise.all(css);
  return assets;
}

const ONLINE = 'pe-arena-online';
const nho = (v) => { try { if (v) sessionStorage.setItem(ONLINE, '1'); else sessionStorage.removeItem(ONLINE); } catch { } };
const dangNho = () => { try { return sessionStorage.getItem(ONLINE) === '1' && !location.hash; } catch { return false; } };

let nua = null;

export async function mount(el, options = {}) {
  el.innerHTML = '<div class="arena-host"><div class="arena" style="padding:20px;color:#cdbfd6">Đang mở đấu trường…</div></div>';
  await ensureAssets();
  const host = el.querySelector('.arena-host');
  if (!host?.isConnected) return;
  const vao = async (online) => {
    nua?.unmount();
    nua = null;
    host.innerHTML = '<div class="arena"></div>';
    const root = host.firstElementChild;
    let N = Luyen;
    if (online) {
      try { N = await import('./ui.js'); } catch { options.toast?.('Chưa tải được phần đấu online. Kiểm tra mạng rồi thử lại.'); }
    }
    if (!root.isConnected) return;
    nho(N !== Luyen);
    nua = N;
    N.mount(root, { ...options, vaoOnline: () => void vao(true), veLuyen: () => void vao(false) });
  };
  await vao(dangNho());
}
export function unmount() { nua?.unmount(); nua = null; }
export const status = () => nua?.status() ?? { text: 'Đấu trường', live: false };
