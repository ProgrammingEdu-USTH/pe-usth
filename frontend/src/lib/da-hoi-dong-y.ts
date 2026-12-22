/**
 * Cookie "trình duyệt này đã được hỏi": hộp xin đồng ý chỉ TỰ hiện một lần, thay vì ở mọi bài khi người học chưa trả lời.
 *
 * COOKIE KHÔNG PHẢI SỰ ĐỒNG Ý. Nó chỉ chứa phiên bản của bản mô tả đã đưa ra hỏi, không chứa câu trả lời, không chứa
 * danh tính. Câu trả lời nằm ở bảng `learning_event_consents` và chỉ có khi người học bấm nút; đã hỏi mà chưa trả lời thì
 * vẫn KHÔNG ghi gì (Luật 91/2025, Điều 9 khoản 4: im lặng không phải là đồng ý). Muốn trả lời hay đổi ý sau đó thì dùng
 * dòng `ConsentLine` ở chân trang bài.
 *
 * Trang tĩnh Quán Mây dùng CHUNG cookie này (`public/quan-may/log.js`, bản chép tay); test so hai bản với nhau.
 */
export const COOKIE_DA_HOI = 'pe_da_hoi';
const HAN_GIAY = 180 * 24 * 60 * 60;

type CoCookie = { cookie: string };

const dau = (phienBan: string) => `${COOKIE_DA_HOI}=${encodeURIComponent(phienBan)}`;

/**
 * Bản mô tả này đã được đưa ra hỏi trên trình duyệt này chưa? Đổi phiên bản thì là chưa. Không biết phiên bản (máy chủ
 * cũ) hoặc trình duyệt chặn cookie cũng là chưa: quay về cách hỏi cũ, không mất câu hỏi.
 */
export function daHoi(phienBan: string, doc: CoCookie = document): boolean {
  return !!phienBan && doc.cookie.split(';').some((c) => c.trim() === dau(phienBan));
}

/** Chỉ gọi khi hộp ĐÃ HIỆN (ConsentBanner). Ghi lúc vừa nạp xong thì người bấm Back trước đó mất luôn câu hỏi. */
export function nhoDaHoi(
  phienBan: string,
  doc: CoCookie = document,
  https: boolean = typeof location !== 'undefined' && location.protocol === 'https:',
): void {
  if (phienBan) doc.cookie = `${dau(phienBan)}; path=/; max-age=${HAN_GIAY}; SameSite=Lax${https ? '; Secure' : ''}`;
}

/** Người học rời máy (đăng xuất, hoặc phiên "không ghi nhớ" đã đóng): người ngồi sau phải được hỏi. */
export function quenDaHoi(doc: CoCookie = document): void {
  doc.cookie = `${COOKIE_DA_HOI}=; path=/; max-age=0; SameSite=Lax`;
}
