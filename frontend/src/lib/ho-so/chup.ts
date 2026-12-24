import { docHoSo, phanMayChu } from './doc.ts';
import { hoSoDeGoiY } from './goi-y.ts';
import { khoMay, type Kho } from './kho.ts';
import { khoaBai, KHOA_CHUP, PHIEN_BAN_HO_SO, type BaiRef, type BangChung, type GoiY, type HoSo, type KhaoSat } from './kieu.ts';
import type { KhoaTong } from '../lo-trinh/tong.ts';

export type BanChup = {
  v: typeof PHIEN_BAN_HO_SO;
  luc: number;
  khaoSat: KhaoSat | null;
  daHoi: boolean;
  xong: BaiRef[];
  sai: BaiRef[];
  phanVung: string[];
  lanSai: BangChung[];
  goiY: GoiY[];
};

const NHIEU_NHAT = 40;

export function dungBanChup(hoSoDu: HoSo, goiY: GoiY[], luc: number): BanChup {
  const hoSo = hoSoDeGoiY(hoSoDu);
  const loc = (chon: (k: keyof HoSo['bai']) => boolean): BaiRef[] =>
    (Object.keys(hoSo.bai) as (keyof HoSo['bai'])[]).filter(chon).map((k) => {
      const at = k.indexOf(':');
      return { khoa: k.slice(0, at) as KhoaTong, ma: k.slice(at + 1) };
    });
  return {
    v: PHIEN_BAN_HO_SO, luc, khaoSat: hoSo.khaoSat, daHoi: hoSoDu.daHoi,
    xong: loc((k) => hoSo.bai[k]!.xong), sai: loc((k) => hoSo.bai[k]!.lanDau === 'sai'), phanVung: hoSo.phanVung,
    lanSai: hoSo.bangChung.filter((b) => b.ketQua !== 'tu-lam').sort((a, b) => b.luc - a.luc).slice(0, NHIEU_NHAT), goiY,
  };
}

function docBanChup(kho: Kho): BanChup | null {
  try {
    const c = JSON.parse(kho.getItem(KHOA_CHUP) ?? 'null') as BanChup | null;
    return c?.v === PHIEN_BAN_HO_SO && Array.isArray(c.xong) && Array.isArray(c.phanVung) ? c : null;
  } catch {
    return null;
  }
}

export function ghiBanChup(goiY: GoiY[] = [], kho: Kho | null = khoMay(), luc = Date.now()): void {
  if (!kho) return;
  try {
    const hoSo = docHoSo();
    const moi = dungBanChup(hoSo, goiY, luc);
    const cu = phanMayChu() ? null : docBanChup(kho);
    if (cu) {
      const co = new Set(moi.xong.map((b) => khoaBai(b.khoa, b.ma)));
      moi.xong.push(...cu.xong.filter((b) => !co.has(khoaBai(b.khoa, b.ma))));
      if (!hoSo.tatGoiY) moi.phanVung = cu.phanVung;
    }
    if (moi.daHoi || moi.xong.length || moi.lanSai.length || moi.phanVung.length || Object.keys(hoSo.bai).length) kho.setItem(KHOA_CHUP, JSON.stringify(moi));
    else kho.removeItem(KHOA_CHUP);
  } catch {
  }
}
