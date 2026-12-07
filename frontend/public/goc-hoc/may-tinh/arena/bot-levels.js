// Mức của máy khi đấu với máy (Đấu code và Đoán output dùng chung).
//
// "Máy" ở đây KHÔNG phải mô hình AI: đó là một kịch bản mô phỏng chạy ngay trên trình duyệt (offline.js lập
// lịch nộp bài, quiz.js lập lịch trả lời), nên chạy được trên máy yếu và không cần mạng. Mức chỉ đổi các con
// số của kịch bản: bot mạnh hay yếu hơn bạn bao nhiêu Elo, tỉ lệ giải xong, nhanh hay chậm, trả lời đúng bao nhiêu.
//
// Mức "Vừa" giữ NGUYÊN công thức trước khi có mức (arena-grader.test.mjs dựa vào nhịp nộp bài của nó).
export const LEVELS = {
  easy: {
    id: 'easy', label: 'Dễ', note: 'Máy chậm tay, hay sai. Hợp lúc mới làm quen.',
    ratingShift: -200,
    solveP: () => 0.2,                  // giải xong ~20% số trận
    endSolve: () => [0.6, 0.95],        // giải xong thì cũng đã gần hết giờ
    endFail: [0.7, 0.95],
    quiz: { right: 0.45, delayMin: 6000, delayMax: 13000 },
  },
  normal: {
    id: 'normal', label: 'Vừa', note: 'Máy cùng tầm Elo với bạn.',
    ratingShift: 0,
    solveP: (e) => 0.3 + 0.55 * e,
    endSolve: (e) => [0.22, 0.55 + 0.45 * (1 - e)],
    endFail: [0.55, 0.95],
    quiz: { right: 0.65, delayMin: 3000, delayMax: 11000 },
  },
  hard: {
    id: 'hard', label: 'Khó', note: 'Máy mạnh hơn bạn ~200 Elo, giải nhanh và ít sai.',
    ratingShift: 200,
    solveP: () => 0.9,
    endSolve: () => [0.22, 0.5],
    endFail: [0.5, 0.9],
    quiz: { right: 0.85, delayMin: 2000, delayMax: 6000 },
  },
};

export const DEFAULT_LEVEL = 'normal';
export const LS_KEY = 'pe-arena-bot-level';

/** Mức lạ (dữ liệu cũ, bị sửa tay) rơi về "Vừa" chứ không ném lỗi. */
export const levelOf = (id) => (Object.hasOwn(LEVELS, id) ? LEVELS[id] : LEVELS[DEFAULT_LEVEL]);

export function getLevel() {
  try { return levelOf(globalThis.localStorage?.getItem(LS_KEY)); } catch { return LEVELS[DEFAULT_LEVEL]; }
}
export function setLevel(id) {
  const l = levelOf(id);
  try { globalThis.localStorage?.setItem(LS_KEY, l.id); } catch { /* chế độ riêng tư: chỉ mất lựa chọn */ }
  return l;
}

/** Hàng chọn mức đặt cạnh nút "Đấu với máy". Nút giữ trạng thái bằng aria-pressed (không phải radio nên
 *  không đòi phím mũi tên); mỗi nút cao ≥44px (xem arena.css). */
export function levelPickerHTML() {
  const cur = getLevel().id;
  return `<div class="ar-levels" role="group" aria-label="Mức của máy"><span class="ar-levels-k">Mức của máy</span>${
    Object.values(LEVELS).map((l) => `<button type="button" class="ar-level" data-level="${l.id}" aria-pressed="${l.id === cur}" title="${l.note}">${l.label}</button>`).join('')}</div>`;
}
export function bindLevelPicker(scope) {
  const btns = [...(scope?.querySelectorAll('[data-level]') ?? [])];
  btns.forEach((b) => b.addEventListener('click', () => {
    setLevel(b.dataset.level);
    btns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
}
