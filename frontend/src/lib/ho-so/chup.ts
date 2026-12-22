/**
 * BẢN CHỤP hồ sơ cho TRANG TĨNH (Quán Mây, phòng SQL, Đấu trường trong máy tính Góc học): các trang đó không nạp được
 * TypeScript của app, nên đọc một khoá JSON. App ghi lại bản chụp mỗi lần đọc hồ sơ; trang tĩnh CHỈ ĐỌC.
 *
 * Không có bản chụp, sai phiên bản hay JSON hỏng thì trang tĩnh chạy theo luật mặc định của nó.
 */
import { khoMay, type Kho } from './kho.ts';
import { KHOA_CHUP, PHIEN_BAN_HO_SO, type BaiRef, type GoiY, type HoSo, type KhaoSat } from './kieu.ts';
import type { KhoaTong } from '../lo-trinh/tong.ts';

export type BanChup = {
  v: typeof PHIEN_BAN_HO_SO;
  luc: number;
  khaoSat: KhaoSat | null;
  daHoi: boolean;
  /** Bài đã học xong. */
  xong: BaiRef[];
  /** Bài từng làm sai nhiều hơn đúng ở lần đầu. */
  sai: BaiRef[];
  phanVung: string[];
  goiY: GoiY[];
};

export function dungBanChup(hoSo: HoSo, goiY: GoiY[], luc: number): BanChup {
  const loc = (chon: (k: keyof HoSo['bai']) => boolean): BaiRef[] =>
    (Object.keys(hoSo.bai) as (keyof HoSo['bai'])[]).filter(chon).map((k) => {
      const at = k.indexOf(':');
      return { khoa: k.slice(0, at) as KhoaTong, ma: k.slice(at + 1) };
    });
  return {
    v: PHIEN_BAN_HO_SO, luc, khaoSat: hoSo.khaoSat, daHoi: hoSo.daHoi,
    xong: loc((k) => hoSo.bai[k]!.xong), sai: loc((k) => hoSo.bai[k]!.lanDau === 'sai'), phanVung: hoSo.phanVung, goiY,
  };
}

export function ghiBanChup(hoSo: HoSo, goiY: GoiY[] = [], kho: Kho | null = khoMay(), luc = Date.now()): void {
  try {
    kho?.setItem(KHOA_CHUP, JSON.stringify(dungBanChup(hoSo, goiY, luc)));
  } catch {
    /* hết chỗ hoặc bị chặn: trang tĩnh dùng luật mặc định */
  }
}
