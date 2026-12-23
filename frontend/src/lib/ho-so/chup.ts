/**
 * BẢN CHỤP hồ sơ cho TRANG TĨNH (Quán Mây, phòng SQL, Đấu trường trong máy tính Góc học): các trang đó không nạp được
 * TypeScript của app, nên đọc một khoá JSON. App ghi lại bản chụp khi mở trang và lúc rời trang (components/ho-so/GhiBanChup.tsx);
 * trang tĩnh CHỈ ĐỌC.
 *
 * Không có bản chụp, sai phiên bản hay JSON hỏng thì trang tĩnh chạy theo luật mặc định của nó.
 */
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
  /** Bài đã học xong. */
  xong: BaiRef[];
  /** Bài từng làm sai nhiều hơn đúng ở lần đầu. */
  sai: BaiRef[];
  phanVung: string[];
  /** Các lần làm chưa đúng gần đây nhất, để trang tĩnh nói được đúng lần nào khiến nó đổi. Tối đa `NHIEU_NHAT`. */
  lanSai: BangChung[];
  goiY: GoiY[];
};

const NHIEU_NHAT = 40;

export function dungBanChup(hoSoDu: HoSo, goiY: GoiY[], luc: number): BanChup {
  const hoSo = hoSoDeGoiY(hoSoDu); // đã tắt gợi ý thì trang tĩnh cũng không được thấy khảo sát hay kết quả làm bài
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

/**
 * Chụp lại hồ sơ từ những gì đang có trong tab, không gọi mạng.
 *
 * Bài đã xong của khoá Python và phần đã vững nằm ở máy chủ, nhiều trang không đọc chúng. Trang nào chưa đọc thì giữ như bản
 * chụp trước: học xong rồi không thành chưa học. Đổi tài khoản thì bản chụp cũ đã bị xoá (api.ts), nên không lẫn người.
 * Chưa có gì để chụp thì không ghi khoá nào vào máy người chỉ ghé xem.
 */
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
    /* hết chỗ hoặc bị chặn: trang tĩnh dùng luật mặc định */
  }
}
