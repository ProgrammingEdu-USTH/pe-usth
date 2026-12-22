/**
 * Một trạng thái tuyết cho CẢ web: Tủ sách, các màn React và các trang tĩnh (Quán Mây, máy tính Góc học) cùng đọc một khoá,
 * nên tắt ở một chỗ là tắt ở mọi chỗ.
 *
 *   roi   tuyết đang rơi và có tuyết đọng trên mép thẻ
 *   dong  chỉ có tuyết đọng: máy bật "giảm chuyển động", tiết kiệm dữ liệu, hoặc máy yếu
 *   ''    không có tuyết: hết mùa, người học đã tắt, hoặc đang ở giao diện "Đài thiên văn" (đài có tuyết riêng)
 *
 * CSS đọc trạng thái ở thuộc tính `data-tuyet` của <html>.
 */
import { isChristmasSeason } from './season.ts';

export type SnowState = 'roi' | 'dong' | '';

export const SNOW_KEY = 'pe-tuyet';
/** Máy yếu: máy tuyết tự nghỉ thì các trang sau của lượt này cũng đừng chạy lại rồi lại giật. */
const TIRED_KEY = 'pe-tuyet-met';

const listeners = new Set<() => void>();
let state: SnowState = '';
let offered = false;
let watching = false;

function read(storage: 'localStorage' | 'sessionStorage', key: string): string | null {
  try {
    return window[storage].getItem(key);
  } catch {
    return null;
  }
}

function write(storage: 'localStorage' | 'sessionStorage', key: string, value: string | null): void {
  try {
    if (value === null) window[storage].removeItem(key);
    else window[storage].setItem(key, value);
  } catch {
    /* chế độ riêng tư: lựa chọn chỉ sống tới lúc đóng trang */
  }
}

/** Luật chọn trạng thái, tách khỏi trình duyệt để kiểm bằng `node --test`. */
export function decide(at: {
  season: boolean;
  spaceTheme: boolean;
  choice: string | null;
  reducedMotion: boolean;
  saveData: boolean;
  tired: boolean;
}): SnowState {
  if (!at.season || at.spaceTheme || at.choice === 'tat') return '';
  if (at.tired) return 'dong';
  // Bấm "Bật tuyết" là một lời xin rõ ràng, nên nó thắng mặc định của máy.
  if (at.choice === 'bat') return 'roi';
  return at.reducedMotion || at.saveData ? 'dong' : 'roi';
}

/** Trang React ghi giao diện ở `data-theme`, trang tĩnh ghi ở `data-giao-dien` (public/static/js/giao-dien-tinh.js). */
const spaceTheme = () => {
  const { theme, giaoDien } = document.documentElement.dataset;
  return theme === 'thien-van' || giaoDien === 'thien-van';
};

function look(): SnowState {
  const link = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return decide({
    season: isChristmasSeason(new Date()),
    spaceTheme: spaceTheme(),
    choice: read('localStorage', SNOW_KEY),
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: link?.saveData === true,
    tired: read('sessionStorage', TIRED_KEY) === '1',
  });
}

function refresh(): void {
  const next = look();
  if (next) document.documentElement.dataset.tuyet = next;
  else delete document.documentElement.dataset.tuyet;
  const offer = isChristmasSeason(new Date()) && !spaceTheme();
  if (next === state && offer === offered) return;
  state = next;
  offered = offer;
  listeners.forEach((tell) => tell());
}

export function snowState(): SnowState {
  return state;
}

/** Có nên hiện nút tắt/bật không: ngoài mùa và ở "Đài thiên văn" thì không có gì để bật. */
export function snowOffered(): boolean {
  return offered;
}

export function subscribeSnow(tell: () => void): () => void {
  listeners.add(tell);
  if (!watching) {
    watching = true;
    // Tab khác (hoặc máy tính Góc học nằm trong iframe) vừa tắt tuyết; người học vừa đổi giao diện.
    window.addEventListener('storage', (e) => {
      if (e.key === SNOW_KEY || e.key === null) refresh();
    });
    new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-giao-dien'] });
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', refresh);
  }
  refresh();
  return () => {
    listeners.delete(tell);
  };
}

export function toggleSnow(): void {
  write('sessionStorage', TIRED_KEY, null);
  write('localStorage', SNOW_KEY, state === 'roi' ? 'tat' : 'bat');
  refresh();
}

export function snowTired(): void {
  write('sessionStorage', TIRED_KEY, '1');
  refresh();
}
