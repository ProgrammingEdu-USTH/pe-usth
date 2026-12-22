'use client';

// HỘP XIN ĐỒNG Ý cho lớp ghi nhật ký lần thử.
//
// VÌ SAO NÓ TỒN TẠI: lớp ghi (frontend/src/lib/learning-events.ts +
// src/learning-events/) đã dựng xong và nằm im, vì chưa có đường nào để người
// học nói được "có" hay "không". Dữ liệu theo dõi hành vi là dữ liệu NHẠY CẢM
// theo Luật 91/2025 + Nghị định 356/2025, và Điều 9(4) nói nguyên văn rằng "sự
// im lặng hoặc không phản hồi không được coi là sự đồng ý" — nên KHÔNG có đường
// nào bật lớp ghi mà không đi qua một cái hộp như thế này.
//
// BA THỨ Ở ĐÂY LÀ YÊU CẦU, KHÔNG PHẢI THẨM MỸ:
//
//  1. HAI NÚT NGANG NHAU. Không "Đồng ý" to màu xanh cạnh một dòng chữ xám "bỏ
//     qua". Sự đồng ý phải TỰ NGUYỆN, và một thiết kế làm việc từ chối khó thấy
//     hơn là một thiết kế lấy sự đồng ý bằng ma sát — thứ đó không phải sự đồng
//     ý theo nghĩa của luật. Vì vậy hai nút cùng cỡ, cùng độ nổi.
//
//  2. KHÔNG CÓ NÚT ĐÓNG (×), và không tự tắt sau mấy giây. Đóng hộp mà không
//     trả lời là "im lặng", và im lặng không được coi là đồng ý — nhưng nếu hộp
//     đóng được thì nó sẽ hiện lại lần sau, và một hộp hiện lại mãi là cách ép
//     đồng ý bằng sự mệt mỏi. Nên: phải trả lời MỘT lần, rồi không bao giờ thấy
//     nữa (xem `canHoiLai` ở backend — người đã từ chối KHÔNG bị hỏi lại).
//     Người KHÔNG trả lời từng gặp lại hộp ở mọi bài, tức đúng thứ câu trên
//     cấm. Từ 22/12/2026 hộp chỉ TỰ hiện một lần mỗi trình duyệt
//     (lib/da-hoi-dong-y.ts); chưa trả lời vẫn là không ghi, và `ConsentLine`
//     ở chân trang bài mở lại hộp này bất cứ lúc nào. "Đóng lại" chỉ có ở hai ca
//     không phải trang đang hỏi: người học TỰ mở hộp ra xem, hoặc đã trả lời
//     mà máy chủ không ghi được (giữ hộp lại thì họ mắc kẹt với nó).
//
//  3. NÓI THẲNG CÁI GÌ BỊ GHI, kể cả cái KHÔNG bị ghi. Hai dòng "không gửi mã
//     Python của bạn, kể cả hash" và "không có tên/email" là hai câu hỏi đầu
//     tiên người ta thật sự có — bỏ chúng đi thì người học phải tự đoán, và họ
//     sẽ đoán theo hướng xấu.
//
// Nguyên văn nằm ở `MO_TA_PHAM_VI` trong frontend/src/lib/log-consent.ts, cạnh
// phiên bản mà nó mô tả — không phải trong file này. Lý do: khi phạm vi thu thập
// đổi, ca ghim ở learning-event-consent.spec.ts đỏ và câu dặn ở đó trỏ tới ĐÚNG
// MỘT chỗ phải sửa.
import { useEffect, useRef, useState } from 'react';

import { nhoDaHoi } from '@/lib/da-hoi-dong-y';
import { MO_TA_PHAM_VI } from '@/lib/log-consent';

import c from './consent-banner.module.css';

export default function ConsentBanner({
  onDecide,
  version,
  focus = false,
  onClose,
}: {
  /** Gửi quyết định. `true` khi máy chủ đã GHI (hộp biến mất sau đó), `false` khi chưa ghi được. */
  onDecide: (granted: boolean) => Promise<boolean>;
  /** Người học tự mở hộp: đưa tiêu điểm vào đây. Hộp TỰ hiện thì không cướp tiêu điểm của người đang đọc. */
  focus?: boolean;
  /** Phiên bản bản mô tả đang hiện: hộp hiện ra rồi mới tính là đã hỏi. */
  version: string;
  /** Đóng mà không trả lời; xem lý do 2 ở đầu file. */
  onClose: () => void;
}) {
  const [dangGui, setDangGui] = useState<null | 'yes' | 'no'>(null);
  const [chuaLuu, setChuaLuu] = useState(false);
  const hop = useRef<HTMLElement>(null);
  useEffect(() => nhoDaHoi(version), [version]);
  useEffect(() => {
    if (focus) hop.current?.focus({ preventScroll: true });
  }, [focus]);

  async function quyet(granted: boolean) {
    // Chặn bấm đúp: bảng `learning_event_consents` là append-only KHÔNG có khoá
    // unique (có chủ đích — phải ghi được cả lần rút lại), nên bấm đúp sinh hai
    // hàng. Vô hại về kết quả, nhưng không có lý do gì để sinh rác.
    if (dangGui) return;
    setDangGui(granted ? 'yes' : 'no');
    setChuaLuu(false);
    try {
      setChuaLuu(!(await onDecide(granted)));
    } finally {
      // Mở lại nút nếu hộp vẫn còn đây — tức máy chủ không ghi được. Để nút
      // khoá mãi là người học mắc kẹt với một hộp không bấm được.
      setDangGui(null);
    }
  }

  return (
    // `role="dialog"` + `aria-modal={false}`: nó là một hộp cần trả lời, nhưng
    // KHÔNG chặn bài học — người học đọc bài bình thường trong lúc chưa trả lời.
    // Chặn bài học để lấy sự đồng ý là đúng định nghĩa của sự đồng ý bị cưỡng
    // chế.
    <section
      ref={hop}
      tabIndex={-1}
      className={c.hop}
      role="dialog"
      aria-modal={false}
      aria-labelledby="consent-title"
    >
      {/* Phần chữ cuộn trong khung thấp (thanh kiểu cookie); hai nút luôn nằm ngoài khung cuộn. */}
      <div className={c.noiDung}>
        <h2 id="consent-title" className={c.tieuDe}>
          {MO_TA_PHAM_VI.tieuDe}
        </h2>

        <p className={c.dungDeLam}>{MO_TA_PHAM_VI.dungDeLam}</p>

        {/* "KHÔNG ghi" luôn MỞ: nó là nửa người đọc cần thấy nhất (lý do 3 ở đầu file), gập nó là chôn nó.
            Mỗi mục tự mở đầu bằng "KHÔNG" nên viết liền thành một đoạn cho vừa thanh trên điện thoại. */}
        <ul className={c.khong} aria-label="Chúng tôi KHÔNG ghi">
          {MO_TA_PHAM_VI.khongThu.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>

        <p className={c.phu}>
          {MO_TA_PHAM_VI.hanLuu} {MO_TA_PHAM_VI.rutLai}
        </p>

        {/* Danh sách "ghi lại" GẬP (26/11/2026, chủ dự án duyệt): chữ KHÔNG đổi (nên không nâng
            PHIEN_BAN_DONG_Y) và vẫn một chạm là đọc đủ. `details` là phần tử gốc của trình duyệt, không
            phải `button`, nên ca "đúng hai nút" vẫn đúng. */}
        <details className={c.chiTiet}>
          <summary className={c.tomTat}>
            Chúng tôi ghi lại ({MO_TA_PHAM_VI.thu.length} mục) — bấm để xem
          </summary>
          <ul className={c.danh}>
            {MO_TA_PHAM_VI.thu.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </details>
      </div>

      {/* Luôn có trong DOM để trình đọc màn hình nghe được lúc chữ xuất hiện. */}
      <p className={c.chuaLuu} role="status">
        {chuaLuu ? 'Chưa lưu được lựa chọn của bạn. Hãy thử lại sau ít phút.' : ''}
      </p>

      {/* Hai nút CÙNG CỠ, CÙNG ĐỘ NỔI — xem lý do 1 ở đầu file. Thứ tự đặt
          "Không" TRƯỚC: nút cuối cùng là nút tay phải chạm đầu tiên trên điện
          thoại, và mặc định đó không nên là nút đồng ý. */}
      <div className={c.nut}>
        {focus || chuaLuu ? (
          <button type="button" className={c.dongNut} disabled={dangGui !== null} onClick={onClose}>
            <span className={c.dongDoi}>Đóng lại</span>
          </button>
        ) : null}
        <button
          type="button"
          className={c.chon}
          disabled={dangGui !== null}
          onClick={() => void quyet(false)}
        >
          {dangGui === 'no' ? 'Đang lưu…' : 'Không, cảm ơn'}
        </button>
        <button
          type="button"
          className={c.chon}
          disabled={dangGui !== null}
          onClick={() => void quyet(true)}
        >
          {dangGui === 'yes' ? 'Đang lưu…' : 'Đồng ý'}
        </button>
      </div>
    </section>
  );
}
