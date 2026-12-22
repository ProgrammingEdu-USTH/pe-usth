/**
 * MÀN CHÀO của trang chủ — phần không React, để `node --test` chạy thẳng được.
 *
 * VÌ SAO CÓ MÀN NÀY: đo 22/12/2026 trên bản `main`, người mở trang chủ lần đầu gặp 31 thứ bấm được ở màn đầu (25 trên
 * điện thoại), năm chỗ in "—", ba chỗ nói "chưa có phiên học", mà không câu nào nói đây là gì và nên bấm gì trước. Người
 * học của đợt thử là tân sinh viên. Quyết định #106 điểm 3 đã chốt: `/` có màn riêng cho người chưa có phiên.
 *
 * Màn này đưa ra ĐÚNG MỘT việc: đổi tên trong một chương trình ba dòng rồi chạy nó bằng Python thật. Chạy được thì đèn
 * trong phòng bật (engine.js đang giữ phòng tối, xem `choDen`).
 */
import { LS_ACCESS, LS_LEGACY_REFRESH } from './course-progress.ts';
import { splitLessonTitle, type LessonMetaRow, type ModuleRow } from './goc-hoc.ts';

/** Đã qua màn chào trên máy này (vào bài, bấm vào góc học, hoặc từng có phiên). Chỉ là cờ giao diện, không chứa gì về người học. */
export const KHOA_DA_CHAO = 'pe-da-chao';

/** Thuộc tính trên <html>: `toi` = màn chào đang mở, phòng tối · `sang` = đang mở, đèn đã bật · vắng = không có màn chào. */
export const THUOC_TINH_CHAO = 'data-chao';

/** engine.js nghe sự kiện này để bật đèn. */
export const SU_KIEN_BAT_DEN = 'pe:bat-den';

/**
 * Script chạy TRƯỚC khi vẽ, nên người đã học không thấy màn chào nháy lên rồi tắt, và người mới không thấy căn phòng
 * nháy lên trước màn chào.
 *
 * Chỉ mở cho máy CHƯA có phiên: người đăng nhập ở máy mới mà bị hỏi "viết dòng code đầu tiên" là sai người. Phép kiểm
 * phiên chép luật của `hasStoredSession` (có ca test so hai bên trên cùng bộ dữ liệu). Có `#màn` trên địa chỉ thì
 * nhường: đó là liên kết tới một màn cụ thể của góc học. `/goc-hoc` dựng cùng trang này nhưng là lối vào PHÒNG, nên cũng
 * không chào. `?chao=1` mở lại màn này để xem, kể cả khi đã đăng nhập.
 *
 * Thấy phiên thì cũng ghi cờ: người đã học mà đăng xuất rồi quay lại không phải người mới.
 */
export const SCRIPT_MAN_CHAO =
  '(function(){try{var l=localStorage,' +
  `co=function(k){return (l.getItem(k)||'').trim()!==''},` +
  `phien=co(${JSON.stringify(LS_ACCESS)})||co(${JSON.stringify(LS_LEGACY_REFRESH)})||document.cookie.indexOf('pe_has_session=1')>-1;` +
  `if(/[?&]chao=1(?=&|$)/.test(location.search)||(!phien&&location.pathname==='/'&&!location.hash&&!co(${JSON.stringify(KHOA_DA_CHAO)})))` +
  `document.documentElement.setAttribute(${JSON.stringify(THUOC_TINH_CHAO)},'toi');` +
  `if(phien)l.setItem(${JSON.stringify(KHOA_DA_CHAO)},'1');` +
  '}catch(e){}})()';

export const TEN_MAC_DINH = 'tân sinh viên';
export const TEN_DAI_NHAT = 40;

/**
 * Tên người học gõ vào, bỏ những ký tự sẽ làm hỏng chuỗi Python bao quanh nó.
 *
 * Bỏ thay vì thêm dấu `\`: chương trình CHẠY phải đúng từng chữ với chương trình HIỆN trên màn. NFC vì `len()` đếm từng
 * mã: "ế" gõ dạng tổ hợp là ba mã, và con số in ra sẽ không khớp với số chữ người học đếm được.
 */
export function lamSachTen(tho: string): string {
  // Cắt theo KÝ TỰ, không theo đơn vị UTF-16: cắt đôi một emoji là gửi cho Python một mã không mã hoá được.
  return [...tho.normalize('NFC').replace(/["\\\p{Cc}]/gu, '')].slice(0, TEN_DAI_NHAT).join('');
}

/** Ba dòng của chương trình; dòng đầu chừa chỗ cho ô tên. Màn hình và Python cùng đọc từ đây. */
export const DONG_1 = ['ten = "', '"'] as const;
export const DONG_SAU = ['print("Xin chào,", ten)', 'print("Số ký tự:", len(ten))'] as const;

export function maChay(ten: string): string {
  return [`${DONG_1[0]}${lamSachTen(ten)}${DONG_1[1]}`, ...DONG_SAU].join('\n');
}

export type BaiDau = { no: number; title: string; minutes: number; href: string };

/** Mấy bài đầu khoá, đọc từ giáo trình thật: tên bài và số phút không gõ tay ở đây. */
export function baiDauKhoa(modules: ModuleRow[], meta: LessonMetaRow[], lessonUrl: string, n = 3): BaiDau[] {
  const phut = new Map(meta.map((m) => [m.code, m.minutes ?? 0]));
  return modules
    .flatMap((m) => m.lessons)
    .slice(0, n)
    .map((tho, i) => {
      const { code, title } = splitLessonTitle(tho);
      return { no: i + 1, title, minutes: phut.get(code) ?? 0, href: `${lessonUrl}?lesson=${i}` };
    });
}
