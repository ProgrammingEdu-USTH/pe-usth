export const COOKIE_DA_HOI = 'pe_da_hoi';
const HAN_GIAY = 180 * 24 * 60 * 60;

type CoCookie = { cookie: string };

const dau = (phienBan: string) => `${COOKIE_DA_HOI}=${encodeURIComponent(phienBan)}`;

export function daHoi(phienBan: string, doc: CoCookie = document): boolean {
  return !!phienBan && doc.cookie.split(';').some((c) => c.trim() === dau(phienBan));
}

export function nhoDaHoi(
  phienBan: string,
  doc: CoCookie = document,
  https: boolean = typeof location !== 'undefined' && location.protocol === 'https:',
): void {
  if (phienBan) doc.cookie = `${dau(phienBan)}; path=/; max-age=${HAN_GIAY}; SameSite=Lax${https ? '; Secure' : ''}`;
}

export function quenDaHoi(doc: CoCookie = document): void {
  doc.cookie = `${COOKIE_DA_HOI}=; path=/; max-age=0; SameSite=Lax`;
}
