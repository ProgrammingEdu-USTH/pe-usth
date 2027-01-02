import { mount, unmount, status } from './arena/index.js';

const $ = (s) => document.querySelector(s);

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

function host() {
  try { return window.parent !== window && window.parent.location.origin === location.origin ? window.parent : null; } catch { return null; }
}

let choRoiDen = 0;
function roiDuoc() {
  if (!status().live || Date.now() < choRoiDen) return true;
  choRoiDen = Date.now() + 3000;
  toast('Bạn đang trong trận. Bấm lần nữa để rời.');
  return false;
}
window.peRoiDuoc = roiDuoc;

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
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (e.target instanceof Element && e.target.closest('textarea,input,dialog,[contenteditable="true"]')) return;
  if (document.querySelector('dialog[open]')) return;
  back();
});
addEventListener('pagehide', () => { try { unmount(); } catch { } });
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

function moiDangNhap() {
  let quayLai = '/may-tinh';
  try { if (window.parent === window) quayLai = location.pathname + location.search; } catch {  }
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
