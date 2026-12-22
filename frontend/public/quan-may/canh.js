/* Máy quay cho màn kể chuyện: mỗi câu thoại, khung hình dời tới đúng chỗ đang được nói tới.
 *
 * VÌ SAO CÓ TỆP NÀY: cả quán vẽ trên khung 760×570. Thu vừa điện thoại 390px thì tỉ lệ còn 0,44, nên thứ mang manh mối của câu chuyện ("−120k",
 * "✉ 8", "✕ offline", "03:00") chỉ cao 5,7 tới 6,3px, và chín tập mở đầu bằng chín bức hình trông như nhau. Phóng to cả bức thì tràn màn; quay cận
 * thì vừa đọc được, vừa cho thấy tập này chuyện xảy ra ở đâu. Khung hình khi đó theo chiều dọc hay ngang đều được, không còn bị buộc vào 4:3.
 *
 * CHỈ DỜI KHUNG, KHÔNG VẼ LẠI: iso.js vẽ gì thì ở đây có nấy. Toạ độ của cảnh quay là toạ độ sàn của iso.js (x xuôi phải, y xuôi trái, z lên trên),
 * nên dời đồ đạc trong iso.js thì phải dời cảnh quay theo. Tệp này không nạp được thì cảnh hiện nguyên cả quán như cũ, vẫn chơi được.
 */
(() => {
'use strict';
const QM = window.QuanMay;
const { onLeave, later, still } = QM.lib;

/* một cảnh quay: [x, y, z] là tâm, số cuối là bề ngang phải thấy trọn (đơn vị của bản vẽ) */
const ALL = [4.2, 3.2, 0.75, 690], UPPER = [3.6, 2.0, 1.35, 600], ROOM = [2.9, 2.6, 0.75, 540];
const BAR = [2.3, 1.65, 1.4, 270], QUEUE = [3.7, 2.9, 0.75, 330], TILL = [4.5, 1.6, 1.45, 240], KIOSK = [6.6, 1.1, 1.35, 250], ROUTER = [0.5, 1.7, 1.9, 270], NOTES = [2.2, 1.7, 1.45, 270];
const BOXES = [5.5, 4.0, 0.5, 330], BOARD = [6.5, 2.7, 0.85, 270], DESK = [3.8, 1.5, 1.3, 330], CROWD = [4.9, 2.1, 0.95, 420], TALK = [2.9, 2.8, 0.85, 320];
/* theo đúng thứ tự câu thoại của tập; hồ sơ vụ việc chỉ có một cảnh */
const SHOTS = {
  ep1: [BOXES, BAR, ALL], ep2: [QUEUE, BAR, QUEUE], ep3: [TILL, DESK, TILL], ep4: [BOARD, BAR, BOARD], ep5: [KIOSK, BAR, KIOSK],
  ep6: [ROUTER, UPPER, ROUTER], ep7: [KIOSK, CROWD], ep8: [NOTES, DESK, NOTES], ep9: [NOTES, ALL, BAR], ep10: [ROOM, TALK, TALK],
  'case-a': [TILL], 'case-b': [CROWD], 'case-c': [NOTES],
};
/* cảnh cao tối thiểu bằng ngần này bề ngang của nó; khung dẹt hơn thì tỉ lệ tính theo chiều cao */
const TALL = 0.7, CLOSEST = 1.5;

const eyes = new WeakMap();
QM.film = (box, id) => {
  const svg = box.querySelector('svg'), shots = SHOTS[id];
  const view = svg && (svg.getAttribute('viewBox') || '').split(' ').map(Number);
  if (!shots || !view || view.length !== 4 || !box.clientWidth) return () => {};
  const { P } = window.QuanMayIso.kit(52), wide = svg.classList.contains('phong') ? ROOM : ALL;
  let shot = wide;
  box.classList.add('quay');
  svg.style.width = view[2] + 'px'; svg.style.height = view[3] + 'px';

  function aim(cut) {
    const w = box.clientWidth, tall = box.clientHeight;
    if (!w || !tall) return;
    const [x, y, z, span] = shot, [cx, cy] = P(x, y, z), k = Math.min(w / span, tall / (span * TALL), CLOSEST);
    box.classList.toggle('cat', Boolean(cut) || still());
    svg.style.transform = `translate(${(w / 2 - (cx - view[0]) * k).toFixed(1)}px, ${(tall / 2 - (cy - view[1]) * k).toFixed(1)}px) scale(${k.toFixed(4)})`;
    /* nhãn giữ cỡ chữ đọc được dù khung lùi xa tới đâu: xem .iso-nhan ở canh.css */
    box.style.setProperty('--pk', Math.max(1, 1 / k).toFixed(3));
  }
  if (window.ResizeObserver) {
    const eye = new ResizeObserver(() => aim(true));
    /* cùng một khung có thể vẽ lại cảnh nhiều lần (phỏng vấn ở tập 10): chỉ giữ một mắt theo dõi */
    if (eyes.has(box)) eyes.get(box).disconnect();
    eyes.set(box, eye);
    eye.observe(box);
    onLeave(() => eye.disconnect());
  }
  aim(true);
  /* mở đầu bằng cả quán rồi mới tới gần: người học biết góc này nằm ở đâu */
  let opened = false;
  return (beat, cut) => {
    const go = () => { shot = shots[beat] || shots[0]; aim(cut); };
    if (opened || beat || still()) go(); else later(450, () => { if (shot === wide) go(); });
    opened = true;
  };
};
})();
