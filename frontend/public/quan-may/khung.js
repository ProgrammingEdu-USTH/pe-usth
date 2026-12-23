/* Khung màn học: thanh trên MỘT HÀNG và ngăn kéo "Các tập".
 *
 * VÌ SAO CÓ TỆP NÀY: đầu trang cũ bày cùng lúc 13 nút tập, ba bộ đếm, bản đồ môn và nút ngôn ngữ. Ở điện thoại 390×844 nó cao 200px, nên cảnh
 * của tập bắt đầu ở y = 511 và bị hàng nút phía dưới che mất một phần. Người đang làm một tập không cần 13 nút kia; khi cần thì mở ngăn kéo.
 *
 * NÚT MỞ PHẢI CÓ CHỮ ("Các tập · Tập 3/10"), không chỉ một biểu tượng ba gạch: menu giấu kín làm người dùng khó tìm hơn (NN/g 2016). Máy tính
 * còn chỗ nên giữ thêm hai nút sang tập trước và tập sau.
 *
 * CHỈ XẾP LẠI, KHÔNG DỰNG LẠI: renderChrome() ở quan-may.js vẫn dựng đủ các phần của đầu trang; tệp này nhặt chúng và đặt vào chỗ mới. Nhờ thế
 * trạng thái của từng tập (xong, đang mở) chỉ được quyết định ở một nơi. Tệp này không nạp được thì trang còn đầu trang cũ, vẫn chơi được.
 */
(() => {
'use strict';
const QM = window.QuanMay;
const { S, save, calm, still, $, h, O, T, UI } = QM.lib;

const LIST_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg>';
let drawer = null, opener = null, shown = null;

const titleOf = (id) => T((QM.eps[id] || QM.cases[id]).title);
const placeOf = (id) => (QM.eps[id] ? `${T(O('Tập', 'Ep.'))} ${QM.order.indexOf(id) + 1}/${QM.order.length}` : `${T(O('Vụ', 'Case'))} ${QM.cases[id].letter}`);

function open() {
  drawer.showModal();
  opener.setAttribute('aria-expanded', 'true');
  const here = drawer.querySelector('.eps .on');
  if (here) here.scrollIntoView({ block: 'nearest' });
}

/* Nút tập trên thanh cũ chỉ có con số, tên nằm ở title (cảm ứng không bao giờ thấy). Trong ngăn kéo mỗi tập là một dòng có tên và môn. */
function spellOut(a) {
  const id = a.getAttribute('href').slice(1), ep = QM.eps[id], done = a.classList.contains('done');
  const name = a.getAttribute('title');
  a.removeAttribute('title');
  a.replaceChildren(
    h('i', { class: 'so', 'aria-hidden': 'true' }, ep ? String(QM.order.indexOf(id) + 1) : QM.cases[id].letter),
    h('span', { class: 'ten' }, h('b', {}, name), h('small', {}, T(ep ? ep.subjectName : QM.cases[id].tag))),
    done ? h('span', { class: 'xong' }, '✓', h('span', { class: 'sr' }, T(O('đã xong', 'done')))) : '');
}

function listIn(nav) {
  const heads = [...QM.seasons.map((s) => s.title), O('Vụ việc tổng hợp', 'Mixed cases')];
  const head = (k) => h('b', { class: 'muc' }, T(heads[k]));
  nav.querySelectorAll('a').forEach(spellOut);
  nav.querySelectorAll('.gap').forEach((gap, k) => gap.replaceWith(head(k + 1)));
  nav.prepend(head(0));
  return nav;
}

function neighbour(id, step) {
  const all = [...QM.order, ...QM.caseOrder], other = all[all.indexOf(id) + step];
  if (!other) return '';
  const label = `${T(step < 0 ? O('Trước', 'Previous') : O('Sau', 'Next'))}: ${titleOf(other)}`;
  return h('a', { class: 'ke', href: '#' + other, title: label, 'aria-label': label }, step < 0 ? '‹' : '›');
}

/* NÚT TẠM DỪNG. Hơi nước, đèn nháy, cây lay và hàng khách của tập 4 chạy mãi ngay cạnh lời thoại; người khó tập trung cần dừng được mà không phải
 * biết tới cài đặt của hệ điều hành (WCAG 2.2.2). Dừng thứ CHẠY MÃI và đường lướt của máy quay; phản hồi ngắn sau một cú bấm thì giữ.
 * Máy đã xin giảm chuyển động thì không còn gì để dừng, nên không có nút. */
const MOVING = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>', STOPPED = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="day" d="M8 5.5v13L18.5 12Z"/></svg>';
function hold() {
  const root = document.documentElement;
  if (S.still) root.dataset.yen = '1'; else delete root.dataset.yen;
}
hold();
function pauseButton() {
  if (calm) return '';
  const el = h('button', { type: 'button', class: 'yen', 'aria-label': T(O('Tạm dừng chuyển động', 'Pause motion')), onclick: () => { S.still = !S.still; save(); hold(); show(); } });
  const show = () => {
    el.setAttribute('aria-pressed', String(still()));
    el.setAttribute('title', T(still() ? O('Chuyển động đang tắt. Bấm để bật lại', 'Motion is off. Press to turn it back on') : O('Tạm dừng chuyển động', 'Pause motion')));
    el.innerHTML = still() ? STOPPED : MOVING;
  };
  show();
  return el;
}

/* gọi ở cuối renderChrome(): key là tập, vụ việc, 'map' hoặc 'home' */
QM.frame = (key) => {
  const bar = $('#bar'), inside = Boolean(QM.eps[key] || QM.cases[key]);
  const [exit, brand, nav, hud, map, lang] = ['.exit', '.brand', '.eps', '.hud', '.maplink', '.lang'].map((s) => bar.querySelector(s));
  /* đổi ngôn ngữ từ trong ngăn kéo thì cả đầu trang được dựng lại: mở lại đúng chỗ đang đứng */
  const again = Boolean(drawer && drawer.open && key === shown);
  shown = key;

  opener = h('button', { type: 'button', class: 'mo-ngan', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: open },
    h('span', { class: 'mo-ic', html: LIST_ICON }), h('span', { class: 'mo-chu' }, T(UI.episodes)), inside ? h('b', {}, placeOf(key)) : '');
  drawer = h('dialog', { class: 'ngan', 'aria-label': T(UI.episodes) },
    h('div', { class: 'ngan-trong' },
      h('div', { class: 'ngan-dau' }, h('h2', {}, T(UI.episodes)),
        h('button', { type: 'button', class: 'btn', autofocus: true, onclick: () => drawer.close() }, T(O('Đóng', 'Close')))),
      listIn(nav),
      h('div', { class: 'ngan-cuoi' }, map, inside ? exit : '', inside ? lang : '')));
  /* bấm ra ngoài, hoặc chọn một nơi để đi (kể cả tập đang mở) thì đóng; phím Esc là việc sẵn có của <dialog> */
  drawer.addEventListener('click', (e) => { if (e.target === drawer || e.target.closest('a')) drawer.close(); });
  drawer.addEventListener('close', () => opener.setAttribute('aria-expanded', 'false'));

  bar.className = inside ? 'trong-tap' : '';
  if (inside) {
    brand.prepend(h('span', { class: 'lui', 'aria-hidden': 'true' }, '‹'));
    brand.setAttribute('aria-label', `${T(UI.brand)}: ${T(O('về sơ đồ quán', 'back to the shop map'))}`);
    bar.replaceChildren(brand, opener, neighbour(key, -1), neighbour(key, 1), hud, h('div', { class: 'bar-r' }, pauseButton()), drawer);
  } else bar.replaceChildren(exit, brand, opener, hud, h('div', { class: 'bar-r' }, pauseButton(), lang), drawer);
  /* đứng ở nút mở trước đã: <dialog> trả tiêu điểm về nơi nó được mở */
  if (again) { opener.focus(); open(); lang.focus(); }
};
})();
