// Nạp CSS byte-nguyên-xi từ /public/static/css qua <link> — đúng cơ chế Flask cũ:
// mỗi trang chỉ load ĐÚNG tổ hợp CSS của nó, đúng thứ tự; không qua bundler
// (CSS gốc có vài đoạn non-strict mà parser của Next từ chối, trình duyệt thì không).
//
// ── VÌ SAO DÙNG `precedence` ─────────────────────────────────────────────
// Đã thử hai cách trước, cách nào cũng hỏng một đầu:
//
//  1. <link> thuần trong JSX: SSR có sẵn thẻ nên lần tải đầu KHÔNG nhấp nháy,
//     nhưng khi đi client-side routing React gỡ HẾT thẻ của trang cũ rồi tạo
//     lại thẻ của trang mới — kể cả 6 file cả hai trang đều dùng. Thẻ mới phải
//     tải/parse lại nên có một nhịp không stylesheet nào được áp.
//
//  2. Tự tạo thẻ bằng JS trong useLayoutEffect: đi client-side thì mượt, nhưng
//     thẻ chỉ sinh ra SAU khi React chạy nên HTML máy chủ trả về KHÔNG có thẻ
//     CSS nào. Đo được: khung hình đầu vẽ lúc 368ms hoàn toàn trần, tới 786ms
//     style.css mới áp — gần 0,8 giây HTML thô mỗi lần tải trang.
//
// `precedence` (React 19) giải quyết cả hai: thẻ vẫn nằm trong JSX nên SSR có
// và chặn vẽ như thường; đồng thời React quản lý chúng như TÀI NGUYÊN TOÀN CỤC
// — gộp theo href và GIỮ LẠI khi component unmount, nên đổi trang không gỡ rồi
// tạo lại file dùng chung.
//
// Thứ tự trong <head> đi theo thứ tự các nhóm precedence được đăng ký. Nếu để
// tên nhóm theo từng trang thì trang nào nạp trước sẽ ghim thứ tự của nó, trang
// sau chèn lung tung. Nên dùng BẢNG HẠNG CỐ ĐỊNH dưới đây — hạng của một file
// là như nhau ở mọi trang, và mọi hạng đều được "ghim" sẵn trong layout gốc.
//
// Tem ?v= dùng chung với LegacyScripts — xem src/lib/assetVersion.ts.
import { withAssetVersion } from '@/lib/assetVersion';

/**
 * Thứ tự nạp toàn cục. Ràng buộc thật sự cần giữ:
 *   · edu-theme  TRƯỚC  mọi file edu-* còn lại (chúng đè lên token của nó)
 * Những file không liệt kê ở đây rơi vào hạng mặc định (giữa nhóm gốc và nhóm
 * edu-*), đủ an toàn vì chúng đều là CSS riêng của một trang.
 */
const RANK: Record<string, number> = {
  // @font-face tự lưu trữ — đứng đầu trước mọi stylesheet khác.
  'edu-fonts.css': 5,
  'lesson.css': 22,
  'chatbot.css': 24,
  // các file pages/*.inline.css → 30 (mặc định)
  'edu-theme.css': 40,
  'edu-lesson.css': 44,
  'edu-card.css': 47,
  // token riêng của Python Studio — sau edu-theme, trước lớp co giãn
  'studio-tokens.css': 50,
  // giao diện thứ hai "Đài thiên văn" — CHỈ ghi đè token, sau studio-tokens
  // (cùng độ ưu tiên thì file sau thắng) và trước lớp co giãn
  'theme-thien-van.css': 55,
  // da "sách mở trong Góc học" của bài học — sau bảng token để ghi đè được
  'goc-hoc-lesson.css': 56,
  // "phòng đêm" thiên văn của các trang vỏ lofi và lớp của Tủ sách — ghi đè biến --bs-* nên phải sau bảng
  // token (hạng mặc định)
  'phong-thien-van.css': 57,
  'bookshelf-thien-van.css': 57,
  'lo-trinh-thien-van.css': 57,
  // lớp co giãn điện thoại/tablet — PHẢI cuối cùng, xem RESPONSIVE_CSS bên dưới
  'edu-responsive.css': 60,
};
const DEFAULT_RANK = 30;

/**
 * Lớp co giãn dùng chung, tự thêm vào MỌI trang.
 *
 * Không liệt kê trong `hrefs` của từng trang vì đây là quy tắc toàn cục: bỏ
 * sót một trang là trang đó vỡ trên điện thoại, mà 18 chỗ gọi PageStyles thì
 * rất dễ sót khi thêm trang mới. Gom về một chỗ để không thể quên.
 */
const RESPONSIVE_CSS = '/static/css/edu-responsive.css';

/**
 * BẢNG TOKEN dùng chung, cũng tự thêm vào MỌI trang — và lý do là một lỗi THẬT
 * đã lên production ngày 04/11/2026.
 *
 * `studio-tokens.css` CHỈ KHAI BIẾN (`--ds-*` và bí danh `--st-*`), không một
 * quy tắc nào áp lên phần tử, nên nạp ở trang chưa chuyển cũng không đổi gì ở
 * đó. Nhưng nó từng phải khai TAY trong `hrefs`, và chỉ **3/13** chỗ gọi
 * PageStyles có khai.
 *
 * Hệ quả đã xảy ra: vòng trước tôi đổi nút "Bắt đầu học" của trang khoá học
 * sang `background: var(--ds-action)` trong `edu-course-detail.css`. Trang đó
 * KHÔNG khai bảng token ⇒ biến rỗng ⇒ trình duyệt BỎ cả khai báo ⇒ nút chính
 * thành TRẮNG TRÊN TRẮNG, không phân biệt được với nút phụ. Không exception,
 * không cảnh báo lint, và cổng `DA_SANG_LOFI` vẫn XANH vì nó chỉ kiểm TÊN
 * token chứ không kiểm token có GIẢI RA được trên trang nạp file ấy không.
 * Nhìn ảnh chụp production mới thấy.
 *
 * Cùng lý lẽ đã đưa `edu-responsive.css` về đây: bỏ sót một trang là trang đó
 * vỡ, mà 13 chỗ gọi thì rất dễ sót. Gom về một chỗ để không thể quên.
 */
const TOKENS_CSS = '/static/css/studio-tokens.css';

/**
 * Token của giao diện "Đài thiên văn", cũng tự thêm vào MỌI trang vì cùng lý do
 * với bảng token ở trên (bỏ sót một trang là trang đó chọn theme mà không đổi).
 *
 * File này CHỈ KHAI BIẾN và mọi khối đều bắt đầu bằng
 * `html[data-theme="thien-van"]:has([data-tv-surface])` — tức nó không áp gì
 * lên trang nào trừ khi người dùng đã chọn theme VÀ trang có bề mặt đã thiết
 * kế (`data-tv-surface`). Người dùng lofi trả đúng một request nhỏ, không đổi
 * pixel nào. Không đặt token trong `edu-theme.css`: `ds-contrast.test.mjs` đọc
 * file ấy bằng neo chuỗi (đếm ĐÚNG hai khai báo mỗi token, luật "ấm" R ≥ B).
 *
 * Đường dẫn phải được viết ĐẦY ĐỦ ở đây: `check-tai-nguyen-chet.mjs` chỉ coi
 * một tệp public là sống khi `src/` nhắc đúng đường dẫn đó.
 */
const THEME_CSS = '/static/css/theme-thien-van.css';

/**
 * Phông chữ tự lưu trữ (Montserrat, Baloo 2, Patrick Hand) ở `/static/fonts/`,
 * tự thêm vào mọi trang dùng PageStyles. Đường dẫn viết đầy đủ ở đây để
 * `check-tai-nguyen-chet.mjs` nhận diện là tài nguyên sống.
 */
const FONTS_CSS = '/static/css/edu-fonts.css';

/** Tên nhóm precedence — React xếp <head> theo thứ tự nhóm được đăng ký. */
export function cssPrecedence(href: string): string {
  const file = href.split('/').pop() || href;
  const rank = RANK[file] ?? DEFAULT_RANK;
  return `pe${String(rank).padStart(3, '0')}`;
}

/** Mọi hạng có thể có — layout gốc ghim sẵn theo đúng thứ tự này. */
export const ALL_PRECEDENCES: string[] = Array.from(
  new Set([...Object.values(RANK), DEFAULT_RANK]),
)
  .sort((a, b) => a - b)
  .map((r) => `pe${String(r).padStart(3, '0')}`);

export default function PageStyles({ hrefs }: { hrefs: string[] }) {
  // Lọc trùng phòng khi một trang đã tự liệt kê file co giãn.
  const co = (f: string, ds: string[]) => (ds.includes(f) ? ds : [...ds, f]);
  const all = co(RESPONSIVE_CSS, co(THEME_CSS, co(TOKENS_CSS, co(FONTS_CSS, hrefs))));
  return (
    <>
      {all.map((href) => (
        <link
          key={href}
          rel="stylesheet"
          href={withAssetVersion(href)}
          precedence={cssPrecedence(href)}
        />
      ))}
    </>
  );
}
