// Điểm vào Arena trong Máy tính Góc học (pe-usth). Port từ PE-3d/web/src/arena/index.js.
//
// Vì sao là ES module gốc của trình duyệt chứ không qua bundler: /goc-hoc/may-tinh/ là trang TĨNH trong
// public/ (mac.js là script cổ điển, không qua Next). Bản PE-3d dựa vào Vite cho ba thứ, ở đây thay bằng:
//   - `import './arena.css'`     → chèn <link> lúc mở Arena lần đầu (ensureAssets);
//   - `import.meta.env.*`        → api.js đọc origin backend từ trang cha (window.__PE_API_ORIGIN),
//                                  grader.js trỏ thẳng Pyodide tự host /pyodide/v314.0.7/.
// Không đăng ký Service Worker như PE-3d (public/sw.js của họ cache cả trang ở gốc site): ở pe-usth một
// SW ở gốc sẽ chen vào MỌI trang của app; Pyodide đã có Cache-Control immutable (next.config.ts) nên
// lần mở sau vẫn không tải lại ~13 MB.
//
// Hai nửa: PHÒNG LUYỆN (luyen.js, màn mở đầu, chạy trọn trong trình duyệt) và ĐẤU VỚI NGƯỜI THẬT (ui.js, cần máy chủ và tài
// khoản). Nửa sau chỉ nạp khi người chơi bấm vào, vì mở nó là kết nối máy chủ và tạo phiên khách.
import * as Luyen from './luyen.js';

const BASE = new URL('./', import.meta.url).href;

// Bộ biểu tượng ui.js dùng (`<use href="#i-…">`), chép từ sprite của PE-3d/web/index.html.
const SPRITE = `<svg xmlns="http://www.w3.org/2000/svg" style="display:none" id="arSprite">
<symbol id="i-play" viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"/></symbol>
<symbol id="i-send" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></symbol>
</svg>`;

let assets = null;
/** Chèn CSS + sprite một lần. Trả Promise xong khi CSS đã nạp (tránh nháy bố cục chưa có kiểu). */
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
  // Phông của PE-3d (Baloo 2 cho tiêu đề poster). CSP style-src/font-src cho phép Google Fonts; không
  // chờ phông — thiếu thì rơi về system-ui.
  const f = document.createElement('link');
  f.rel = 'stylesheet';
  f.href = 'https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Be+Vietnam+Pro:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap';
  document.head.appendChild(f);
  assets = Promise.all(css);
  return assets;
}

const ONLINE = 'pe-arena-online'; // nhớ trong tab: tải lại trang giữa trận online thì về đúng trận
const nho = (v) => { try { if (v) sessionStorage.setItem(ONLINE, '1'); else sessionStorage.removeItem(ONLINE); } catch { /* chế độ riêng tư */ } };
const dangNho = () => { try { return sessionStorage.getItem(ONLINE) === '1' && !location.hash; } catch { return false; } };

let nua = null; // nửa đang hiện

/** Gắn Arena vào `el` (thân cửa sổ). options: { toast, playerName }. */
export async function mount(el, options = {}) {
  el.innerHTML = '<div class="arena-host"><div class="arena" style="padding:20px;color:#cdbfd6">Đang mở đấu trường…</div></div>';
  await ensureAssets();
  const host = el.querySelector('.arena-host');
  if (!host?.isConnected) return; // cửa sổ đã đóng trong lúc chờ CSS
  /** Mỗi lần đổi nửa là một khung mới: nửa cũ còn việc dang dở thì việc đó vẽ vào khung đã gỡ, không đè lên nửa mới. */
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
