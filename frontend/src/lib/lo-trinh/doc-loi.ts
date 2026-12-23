/**
 * Đọc câu người học viết ("mình biết Python rồi, muốn học bảo mật trước") thành danh sách thay đổi cho lộ trình.
 *
 * Đây là bản chạy bằng LUẬT, không gọi AI. Khi có AI thật thì AI cũng chỉ được chọn trong đúng các thay đổi của tệp này,
 * nên kết quả nào cũng là một lộ trình hợp lệ, và hết hạn mức thì quay về chính bản luật.
 */
import {
  BUOC, CHO_CHAY, DA_BIET, LOI, MUC_TIEU, boBuoc, chuan, lenDau, themBuoc,
  type LoTrinh, type MaBiet, type MaBuoc, type MaCho, type MaMuc,
} from './cua-ban.ts';

export type ThayDoi = { id: string; nhan: string; vi: string; lam: (l: LoTrinh) => LoTrinh };

const khongDau = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

const TU_KHOA: ReadonlyArray<readonly [MaBuoc, RegExp]> = [
  ['ma', /lap trinh|python|java|\bcode\b|viet ham/],
  ['hoi', /\bsql\b|truy van/],
  ['dulieu', /\berd\b|co so du lieu|database/],
  ['quyen', /bao mat|an toan|\bhack|mat khau|phan quyen/],
  ['cache', /\bcache\b|bo nho dem|de san/],
  ['hangdoi', /hang doi|\bqueue\b|kafka|rabbit/],
  ['donggoi', /docker|dong goi|deploy|dua (no )?len mang|ci\/?cd/],
  ['do', /giam sat|do dac|monitor|toi uu/],
  ['chimuc', /chi muc|\bindex\b/],
  ['nhieumay', /can bang tai|load balanc/],
  ['bansao', /sao luu|backup|ban sao/],
  ['sodo', /so do kien truc|architecture|\buml\b|\bc4\b/],
  ['usecase', /use ?case/],
  ['chonha', /chi phi|gia thue/],
  ['api', /\bapi\b|backend/],
  ['dunglan', /tru tien|transaction/],
];

function doanMuc(loi: string, k: string): MaMuc | null {
  if (/\bAI\b/.test(loi) || /chatbot|tro ly/.test(k)) return 'ai';
  if (/nhan tin|\bchat\b/.test(k)) return 'nhantin';
  if (/tra cuu|xem lich|lich hoc|tin tuc|blog/.test(k)) return 'tracuu';
  // "quán" phải đọc CÓ dấu: bỏ dấu thì trùng "quan tâm", "quản lý".
  if (/quán/i.test(loi) || /goi mon|dat mon|ban hang|cua hang|\bshop\b/.test(k)) return 'quan';
  return null;
}

function doanCho(k: string): MaCho | null {
  if (/khong (duoc |bao gio )?(sap|chet)|nhieu may|mo rong|rat dong|chiu tai/.test(k)) return 'nhieu';
  if (/cloud|dam may|\bthue\b|\baws\b|azure|vercel|khong muon lo may/.test(k)) return 'thue';
  if (/mot may|it tien|re nhat/.test(k)) return 'mot';
  return null;
}

export function docLoi(loiTho: string, l: LoTrinh): ThayDoi[] {
  const loi = loiTho.normalize('NFC'), ca = khongDau(loi), ra: ThayDoi[] = [];
  const ghi = (t: ThayDoi) => { if (!ra.some((x) => x.id === t.id)) ra.push(t); };

  const muc = doanMuc(loi, ca);
  if (muc && muc !== l.muc) ghi({ id: 'muc', nhan: `Đổi thứ cần dựng thành “${MUC_TIEU[muc].ten}”`, vi: 'Gần nhất với điều bạn kể, trong bốn mẫu đang có.', lam: (x) => chuan({ ...x, muc }) });
  const cho = doanCho(ca);
  if (cho && cho !== l.cho) ghi({ id: 'cho', nhan: `Chạy trên ${CHO_CHAY[cho].ten}`, vi: CHO_CHAY[cho].doiLay, lam: (x) => chuan({ ...x, cho }) });

  for (const cau of loi.split(/[,.;\n!?]|\snhưng\s|\scòn\s/)) {
    const k = khongDau(cau), co = cau.toLowerCase();
    const bo = /(^|\s)bỏ(\s|$)/.test(co) || /\bbo (phan|qua|buoc|bai)\b|khong (can|muon|hoc)|chua can/.test(k);
    const biet = (/\b(biet|da hoc|hoc roi|tung)\b/.test(k) || /(^|\s)quen(\s|$)/.test(co)) && !/(chua|khong|muon) biet|chua (tung|hoc)/.test(k);
    const truoc = /\btruoc\b(?! (day|kia|do)\b)|uu tien/.test(k);
    for (const [m, tu] of TU_KHOA) {
      if (!tu.test(k)) continue;
      const { ten } = BUOC[m];
      if (bo) {
        if (l.thu.includes(m)) ghi({ id: `bo-${m}`, nhan: `Bỏ “${ten}”`, vi: 'Bạn nói không cần phần này. Lấy lại lúc nào cũng được.', lam: (x) => boBuoc(x, m) });
      } else if (biet) {
        const b = (Object.keys(DA_BIET) as MaBiet[]).find((x) => DA_BIET[x].buoc.includes(m));
        if (b && !l.biet.includes(b)) ghi({ id: `biet-${b}`, nhan: `Đánh dấu đã biết “${ten}”`, vi: 'Bạn tự khai. Có một câu thử nếu muốn chắc.', lam: (x) => ({ ...x, biet: x.biet.includes(b) ? x.biet : [...x.biet, b] }) });
      } else if (truoc) {
        ghi({ id: `truoc-${m}`, nhan: `Đưa “${ten}” lên sớm nhất có thể`, vi: BUOC[m].can.length ? 'Chỉ các bước nó cần mới đứng trước nó.' : 'Bước này không cần gì đi trước.', lam: (x) => lenDau(x, m) });
      } else if (!l.thu.includes(m)) {
        ghi({ id: `them-${m}`, nhan: `Thêm “${ten}”`, vi: 'Bạn nhắc tới phần này mà lộ trình chưa có.', lam: (x) => themBuoc(x, m) });
      }
    }
  }

  if (/it thoi gian|\bgap\b|(hai|2|ba|3) tuan|sap thi/.test(ca)) {
    for (const m of l.thu) if (!LOI.includes(m)) ghi({ id: `bo-${m}`, nhan: `Để “${BUOC[m].ten}” học sau`, vi: 'Bạn nói ít thời gian. Bước này không nằm trong phần lõi.', lam: (x) => boBuoc(x, m) });
  }
  return ra;
}
