// Trang Đấu trường đứng riêng (arena.html). Xem chú thích openArena() trong mac.js về việc vì sao Arena
// không còn là một cửa sổ trong máy tính.
import { mount, unmount } from './arena/index.js';

const $ = (s) => document.querySelector(s);

// html.touch: arena-base.css dựa vào nó để nâng đích bấm lên 44 px và ô gõ lên 16 px trên màn cảm ứng
// (trong máy tính thì mac.js đặt; trang này đứng riêng nên tự đặt).
const COARSE = matchMedia('(pointer: coarse)');
const setTouch = () => document.documentElement.classList.toggle('touch', COARSE.matches);
setTouch();
COARSE.addEventListener?.('change', setTouch);

function toast(m) {
  const t = $('#toastS');
  t.textContent = m;
  t.hidden = false;
  clearTimeout(toast.h);
  toast.h = setTimeout(() => { t.hidden = true; }, 2200);
}

/** Trang cha cùng origin (trang /may-tinh dựng lớp phủ, ArenaOverlay) hay null khi mở thẳng URL. */
function host() {
  try { return window.parent !== window && window.parent.location.origin === location.origin ? window.parent : null; } catch { return null; }
}

function back() {
  const h = host();
  if (h) h.postMessage({ type: 'pe-arena:close' }, location.origin);
  else location.href = 'index.html';
}

$('#arBack').addEventListener('click', back);
// Esc quay về máy tính — trừ khi đang gõ trong ô soạn mã / ô mã phòng / hộp thoại (đang giữa trận).
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (e.target instanceof Element && e.target.closest('textarea,input,dialog,[contenteditable="true"]')) return;
  if (document.querySelector('dialog[open]')) return;
  back();
});
addEventListener('pagehide', () => { try { unmount(); } catch { /* đã gỡ */ } });

/**
 * KHÁCH không vào Đấu trường (T-03, kể cả đấu với máy): hiện lời mời đăng nhập, không mount, không gọi API, không tải
 * Pyodide. Đây là khoá ở giao diện (xem src/lib/quyen-khach.ts); máy chủ vẫn tự từ chối khách ở các route ghi.
 * `?next=` đưa người học về /may-tinh (trang cha) hoặc về chính trang này khi mở thẳng.
 */
function moiDangNhap() {
  let quayLai = '/may-tinh';
  try { if (window.parent === window) quayLai = location.pathname + location.search; } catch { /* khác origin */ }
  const next = encodeURIComponent(quayLai);
  $('#arStage').innerHTML = '<section data-khoa-khach="arena" style="max-width:520px;margin:48px auto;padding:0 16px;text-align:center">'
    + '<h2 style="margin:0 0 8px;font-size:22px">Đăng nhập để vào Đấu trường</h2>'
    + '<p style="margin:0 0 16px;color:var(--mute)">Đấu trường dành cho tài khoản đã đăng nhập.</p>'
    + '<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center">'
    + `<a href="/login?next=${next}" target="_top" class="back" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px">Đăng nhập</a>`
    + `<a href="/register?next=${next}" target="_top" class="back" style="text-decoration:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px">Tạo tài khoản</a>`
    + '</div></section>';
}

if (window.PE_VAI_TRO && window.PE_VAI_TRO.vaiTro() === 'nguoi-dung') {
  mount($('#arStage'), { toast }).catch(() => {
    $('#arStage').innerHTML = '<p style="padding:20px">Không mở được Đấu trường. Thử Chrome, Edge, Firefox hoặc Safari bản mới.</p>';
  });
} else {
  moiDangNhap();
}
