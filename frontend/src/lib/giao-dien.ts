export const GIAO_DIEN = ['lofi', 'thien-van'] as const;
export type GiaoDien = (typeof GIAO_DIEN)[number];

export const GIAO_DIEN_MAC_DINH: GiaoDien = 'lofi';

export const GIAO_DIEN_KHI_CHUA_CHON: GiaoDien = 'lofi';

export const KHOA_GIAO_DIEN = 'pe-giao-dien';
export const KHOA_CHE_DO = 'theme';

export const THUOC_TINH = 'data-theme';

const COOKIE_DUOI = ';path=/;samesite=lax;max-age=';
const MOT_NAM = 31536000;

export const NHAN_GIAO_DIEN: Record<GiaoDien, string> = {
  lofi: 'Lofi chill',
  'thien-van': 'Đài thiên văn',
};

export function laGiaoDien(v: unknown): v is GiaoDien {
  return typeof v === 'string' && (GIAO_DIEN as readonly string[]).includes(v);
}

export const THIEN_VAN_DOT_2: boolean = false;
export const COOKIE_XEM_TRUOC = 'pe-tv-thu';
const THAM_SO_XEM_TRUOC = 'tv-thu';
export const THUOC_TINH_DOT = 'data-tv-dot';

const MAU_COOKIE = new RegExp(`(?:^|;\\s*)${COOKIE_XEM_TRUOC}=1(?:;|$)`);

export function taoScriptTruocPaint(dot2: boolean): string {
  return (
    '(function(){try{' +
    `var d=localStorage.getItem(${JSON.stringify(KHOA_CHE_DO)})==='dark';` +
    "document.body.classList.toggle('dark',d);" +
    "document.body.classList.toggle('light',!d);" +
    `var t=localStorage.getItem(${JSON.stringify(KHOA_GIAO_DIEN)});` +
    `var w=${JSON.stringify(GIAO_DIEN)},n=${JSON.stringify(GIAO_DIEN_KHI_CHUA_CHON)},g=w.indexOf(t)>-1?t:n;` +
    `if(g!==${JSON.stringify(GIAO_DIEN_MAC_DINH)})document.documentElement.setAttribute(${JSON.stringify(THUOC_TINH)},g);` +
    `var k=${JSON.stringify(`${KHOA_GIAO_DIEN}=`)};` +
    `if(g!==n)document.cookie=k+g+${JSON.stringify(COOKIE_DUOI + MOT_NAM)};` +
    `else if(('; '+(document.cookie||'')).indexOf('; '+k)>-1)document.cookie=k+${JSON.stringify(`${COOKIE_DUOI}0`)};` +
    '}catch(e){}' +
    'try{' +
    `var q=/[?&]${THAM_SO_XEM_TRUOC}=([01])(?=&|$)/.exec(location.search);` +
    `var m=${MAU_COOKIE},cu=m.test(document.cookie);` +
    `if(q)document.cookie=${JSON.stringify(`${COOKIE_XEM_TRUOC}=`)}+(q[1]==='1'?'1;max-age=31536000':';max-age=0')+';path=/;samesite=lax';` +
    'var moi=m.test(document.cookie);' +
    `if(g==='thien-van'&&(${dot2}||moi))` +
    `document.documentElement.setAttribute(${JSON.stringify(THUOC_TINH_DOT)},'2');` +
    (dot2
      ? ''
      : "if(moi!==cu&&g==='thien-van'&&location.pathname==='/'){" +
        `var p=new URLSearchParams(location.search);p.delete(${JSON.stringify(THAM_SO_XEM_TRUOC)});var s=p.toString();` +
        "location.replace('/'+(s?'?'+s:'')+location.hash)}") +
    '}catch(e){}})();'
  );
}

export const SCRIPT_TRUOC_PAINT = taoScriptTruocPaint(THIEN_VAN_DOT_2);

export function docGiaoDien(): GiaoDien {
  if (typeof document === 'undefined') return GIAO_DIEN_MAC_DINH;
  const v = document.documentElement.getAttribute(THUOC_TINH);
  return laGiaoDien(v) ? v : GIAO_DIEN_MAC_DINH;
}

export function docDotTv(): boolean {
  return typeof document !== 'undefined' && document.documentElement.getAttribute(THUOC_TINH_DOT) === '2';
}

export function datGiaoDien(g: GiaoDien): void {
  if (typeof document === 'undefined') return;
  if (g === GIAO_DIEN_MAC_DINH) document.documentElement.removeAttribute(THUOC_TINH);
  else document.documentElement.setAttribute(THUOC_TINH, g);
  if (g === 'thien-van' && (THIEN_VAN_DOT_2 || MAU_COOKIE.test(document.cookie))) {
    document.documentElement.setAttribute(THUOC_TINH_DOT, '2');
  } else {
    document.documentElement.removeAttribute(THUOC_TINH_DOT);
  }
  const nhuChuaChon = g === GIAO_DIEN_KHI_CHUA_CHON;
  try {
    if (nhuChuaChon) localStorage.removeItem(KHOA_GIAO_DIEN);
    else localStorage.setItem(KHOA_GIAO_DIEN, g);
  } catch {
  }
  document.cookie = nhuChuaChon
    ? `${KHOA_GIAO_DIEN}=${COOKIE_DUOI}0`
    : `${KHOA_GIAO_DIEN}=${g}${COOKIE_DUOI}${MOT_NAM}`;
}

export function docCheDoToi(): boolean {
  return typeof document !== 'undefined' && document.body.classList.contains('dark');
}

export function datCheDoToi(toi: boolean): void {
  if (typeof document === 'undefined') return;
  document.body.classList.toggle('dark', toi);
  document.body.classList.toggle('light', !toi);
  try {
    localStorage.setItem(KHOA_CHE_DO, toi ? 'dark' : 'light');
  } catch {
  }
}

export function dangKyGiaoDien(goi: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const ob = new MutationObserver(goi);
  ob.observe(document.documentElement, { attributes: true, attributeFilter: [THUOC_TINH] });
  ob.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  return () => ob.disconnect();
}
