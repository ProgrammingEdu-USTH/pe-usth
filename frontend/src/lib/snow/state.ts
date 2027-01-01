import { isChristmasSeason } from './season.ts';

export type SnowState = 'roi' | 'dong' | '';

export const SNOW_KEY = 'pe-tuyet';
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
  }
}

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
  if (at.choice === 'bat') return 'roi';
  return at.reducedMotion || at.saveData ? 'dong' : 'roi';
}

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

export function snowOffered(): boolean {
  return offered;
}

export function subscribeSnow(tell: () => void): () => void {
  listeners.add(tell);
  if (!watching) {
    watching = true;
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
