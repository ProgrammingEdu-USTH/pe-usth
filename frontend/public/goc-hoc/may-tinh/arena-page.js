// Trang Đấu trường đứng riêng (arena.html). Xem chú thích openArena() trong mac.js về việc vì sao Arena
// không còn là một cửa sổ trong máy tính.
import { mount, unmount, status } from './arena/index.js';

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

/** Đang trong trận thì cú bấm đầu chỉ báo, cú thứ hai trong 3 giây mới rời. Trang cha gọi hàm này khi người chơi bấm
 *  nút Back của điện thoại (ArenaOverlay): trước đây Back bỏ luôn trận và về Góc học. */
let choRoiDen = 0;
function roiDuoc() {
  if (!status().live || Date.now() < choRoiDen) return true;
  choRoiDen = Date.now() + 3000;
  toast('Bạn đang trong trận. Bấm lần nữa để rời.');
  return false;
}
window.peRoiDuoc = roiDuoc;

// Mở từ một trang khác của site (bảng Lộ trình dẫn tới đúng một đề): nút trên cùng về lại trang đó. Tab mới thì không có gì để lùi.
const tuTrangKhac = !host() && history.length > 1 && document.referrer.startsWith(`${location.origin}/`)
  && !document.referrer.startsWith(new URL('./', location.href).href);
if (tuTrangKhac) {
  $('#arBack').lastChild.data = 'Quay lại';
  $('#arBack').setAttribute('aria-label', 'Quay lại trang trước');
}

function back() {
  if (!roiDuoc()) return;
  const h = host();
  if (h) h.postMessage({ type: 'pe-arena:close' }, location.origin);
  else if (tuTrangKhac) history.back();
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
// Bấm Back từ bài học về đây, trình duyệt có thể dựng lại nguyên trang đã gỡ ở trên: nút nào cũng chết. Tải lại thì trận và
// màn kết quả được lấy lại từ sessionStorage.
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

mount($('#arStage'), { toast }).catch(() => {
  $('#arStage').innerHTML = '<p style="padding:20px">Không mở được Đấu trường. Thử Chrome, Edge, Firefox hoặc Safari bản mới.</p>';
});
