// Thứ mà màn luyện (luyen.js) và màn đấu online (ui.js, quiz.js) cùng dùng.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const ico = (id) => `<svg class="i"><use href="#i-${id}"/></svg>`;
export const COARSE = matchMedia('(pointer: coarse)');
/** Tiết kiệm dữ liệu hoặc mạng 2G/3G: chưa vào trận thì đừng tự tải Python (cùng luật với mangYeu ở src/lib/tai-python.ts). */
export const mangYeu = () => { const c = navigator.connection; return !!c && (c.saveData || ['slow-2g', '2g', '3g'].includes(c.effectiveType)); };

const KW = /\b(def|return|if|elif|else|for|in|while|break|continue|try|except|finally|raise|as|import|from|class|with|lambda|and|or|not|is|None|True|False|print|len|range|self)\b/;
/** Tô màu Python đơn giản cho khung code (chú thích, chuỗi, từ khoá, số). */
export function hlPy(src) {
  const re = new RegExp(`(#[^\\n]*)|(f?"[^"\\n]*"|f?'[^'\\n]*')|${KW.source}|(\\b\\d+(?:\\.\\d+)?\\b)`, 'g');
  let out = '', last = 0, m;
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : 'n';
    out += `<span class="${cls}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(src.slice(last));
}

/** Ô soạn mã: số dòng, Tab / Shift+Tab, Enter giữ thụt lề, Ctrl+Enter chạy thử, Ctrl+Shift+Enter nộp. Esc rồi Tab thì ra khỏi ô: Tab để thụt dòng mà không có lối này là nhốt người dùng bàn phím. */
export function ganSoan(ta, gut, { doi, chayThu, nop }) {
  const sync = () => { gut.textContent = Array.from({ length: ta.value.split('\n').length }, (_, i) => i + 1).join('\n'); };
  const sua = () => { sync(); doi(ta.value); };
  let tha = false; // vừa bấm Esc: phím Tab kế tiếp là của trình duyệt
  sync();
  ta.addEventListener('input', sua);
  ta.addEventListener('blur', () => { tha = false; });
  ta.addEventListener('scroll', () => { gut.scrollTop = ta.scrollTop; });
  ta.addEventListener('keydown', (e) => {
    const { selectionStart: a, selectionEnd: b, value: v } = ta;
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); if (e.shiftKey) nop(); else chayThu(); return; }
    if (e.key === 'Shift') return;
    const raNgoai = tha; tha = e.key === 'Escape';
    if (e.key === 'Tab') {
      if (raNgoai) return;
      e.preventDefault();
      if (e.shiftKey) {
        const ls = v.lastIndexOf('\n', a - 1) + 1;
        const rm = v.slice(ls, ls + 4).match(/^ {1,4}/)?.[0].length || 0;
        if (rm) { ta.setRangeText('', ls, ls + rm, 'preserve'); ta.selectionStart = ta.selectionEnd = Math.max(ls, a - rm); }
      } else ta.setRangeText('    ', a, b, 'end');
      sua();
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const line = v.slice(v.lastIndexOf('\n', a - 1) + 1, a);
      ta.setRangeText('\n' + line.match(/^\s*/)[0] + (/:\s*$/.test(line) ? '    ' : ''), a, b, 'end');
      sua();
    }
  });
}
