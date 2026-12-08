// GIAO DIỆN (theme) — trục chọn "lofi chill" / "Đài thiên văn", độc lập với sáng/tối.
//
// VÌ SAO CÓ MỘT FILE RIÊNG, KHÔNG IMPORT GÌ.
// Ba nơi phải đồng ý về cùng một danh sách id: script đặt giao diện TRƯỚC khi
// vẽ (`layout.tsx`), nút chọn (`ThemePicker`), và selector trong
// `public/static/css/theme-thien-van.css`. Ba bản chép là ba thứ trôi lệch nhau
// mà không exception nào ném — gõ sai một chữ trong CSS thì theme im lặng không
// bao giờ bật. File này là NGUỒN DUY NHẤT; `giao-dien.test.mjs` đọc cả ba nơi và
// bắt chúng khớp, và chạy script trong `node:vm` để chứng minh whitelist có răng.
//
// KHÔNG import gì: test nạp thẳng file `.ts` này bằng `node --test`, nơi alias
// `@/` không tồn tại.
//
// MÔ HÌNH: `data-theme="<id>"` trên <html>. VẮNG thuộc tính = lofi (mặc định),
// nên người dùng cũ và mọi trang di sản không đổi một pixel. Sáng/tối vẫn là
// `body.dark` / `body.light` như trước, cho nên có BỐN tổ hợp.

/** Mọi giao diện hợp lệ. Phần tử đầu là mặc định. */
export const GIAO_DIEN = ['lofi', 'thien-van'] as const;
export type GiaoDien = (typeof GIAO_DIEN)[number];

export const GIAO_DIEN_MAC_DINH: GiaoDien = 'lofi';

/**
 * Giao diện khi người học CHƯA chọn gì — khác `GIAO_DIEN_MAC_DINH` (giá trị viết
 * bằng cách KHÔNG đặt thuộc tính). Trên main là lofi.
 */
export const GIAO_DIEN_KHI_CHUA_CHON: GiaoDien = 'lofi';

/** Khoá localStorage của giao diện. Khoá sáng/tối vẫn là `theme` (cũ, nhiều chỗ đọc). */
export const KHOA_GIAO_DIEN = 'pe-giao-dien';
export const KHOA_CHE_DO = 'theme';

/** Thuộc tính trên <html>. */
export const THUOC_TINH = 'data-theme';

/**
 * Lựa chọn được chép sang cookie (tên = `KHOA_GIAO_DIEN`), CHỈ khi khác lúc chưa
 * chọn. Máy chủ không đọc được localStorage, mà nó phải biết người này chọn gì
 * trước khi gửi HTML. localStorage vẫn là bản gốc: script trước-paint sửa cookie
 * theo nó. Người dùng lofi không có cookie nào.
 */
const COOKIE_DUOI = ';path=/;samesite=lax;max-age=';
const MOT_NAM = 31536000;

export const NHAN_GIAO_DIEN: Record<GiaoDien, string> = {
  lofi: 'Lofi chill',
  'thien-van': 'Đài thiên văn',
};

/** Giá trị từ localStorage/DOM là CHUỖI BẤT KỲ — chỉ id trong danh sách mới được tin. */
export function laGiaoDien(v: unknown): v is GiaoDien {
  return typeof v === 'string' && (GIAO_DIEN as readonly string[]).includes(v);
}

// ── CỔNG ĐỢT 2 (#60) — năm luật viết ở docs/giao-dien-thien-van.md ─────────
// Đợt 1 là phần "Đài thiên văn" người học đang thấy. Mọi thứ thêm sau đó nằm
// dưới `html[data-tv-dot="2"]`, để mã lên `main` từng lát mà không ai thấy một
// giao diện nửa vời.

/** Đợt 2 đã mở cho mọi người học chọn "Đài thiên văn" chưa. `false` tới PR bật. */
export const THIEN_VAN_DOT_2: boolean = false;
/**
 * Cookie xem trước: `1` = máy này thấy đợt 2 dù hằng số còn tắt. Cookie chứ
 * không localStorage vì rewrite ở máy chủ cũng phải đọc được. Repo công khai:
 * đây là đường KHÔNG QUẢNG BÁ, không phải bí mật.
 */
export const COOKIE_XEM_TRUOC = 'pe-tv-thu';
/** Tham số trên URL: `=1` ghi cookie xem trước, `=0` xoá. */
const THAM_SO_XEM_TRUOC = 'tv-thu';
export const THUOC_TINH_DOT = 'data-tv-dot';

// Một mẫu cho cả script trước-paint lẫn `datGiaoDien`: hai nơi đọc cookie như nhau.
const MAU_COOKIE = new RegExp(`(?:^|;\\s*)${COOKIE_XEM_TRUOC}=1(?:;|$)`);

/**
 * Script chạy ĐẦU <body>, trước khi vẽ: đặt `dark`/`light` (hành vi cũ, giữ
 * nguyên) và `data-theme` nếu localStorage giữ một giao diện KHÁC mặc định mà
 * nằm trong WHITELIST. Chuỗi lạ — kể cả do ai đó gõ tay vào localStorage —
 * không bao giờ thành thuộc tính. Giao diện mặc định không được ghi ra: vắng
 * thuộc tính là lofi.
 *
 * Rồi tới cổng đợt 2: `?tv-thu=1/0` ghi/xoá cookie xem trước, và đặt
 * `data-tv-dot="2"` khi đã chọn "Đài thiên văn" VÀ (hằng số bật HOẶC có cookie).
 * Khối `try` riêng: localStorage bị chặn thì `?tv-thu=0` vẫn gỡ được cookie.
 *
 * Máy chủ chọn phòng cho "/" bằng cookie xem trước gửi KÈM request, tức bản cũ.
 * Khi tham số vừa đổi cookie thật, người đã chọn đài và đang ở "/" được chuyển
 * sang "/" không còn tham số để máy chủ chọn lại. Không dùng `reload()`: đích
 * không mang tham số nên lượt sau không có gì để đổi — không lặp được, kể cả khi
 * cookie ghi được trong trang mà không giữ sang lượt tải sau. Hằng số bật thì
 * máy chủ không xét cookie này nữa nên đoạn chuyển không được sinh ra.
 *
 * Là HÀM theo hằng số để test chạy được cả hai giá trị của nó.
 * Phải nằm trong <body> vì cần `document.body` (xem chú thích ở layout.tsx).
 */
export function taoScriptTruocPaint(dot2: boolean): string {
  return (
    '(function(){try{' +
    `var d=localStorage.getItem(${JSON.stringify(KHOA_CHE_DO)})==='dark';` +
    "document.body.classList.toggle('dark',d);" +
    "document.body.classList.toggle('light',!d);" +
    `var t=localStorage.getItem(${JSON.stringify(KHOA_GIAO_DIEN)});` +
    `var w=${JSON.stringify(GIAO_DIEN)},n=${JSON.stringify(GIAO_DIEN_KHI_CHUA_CHON)},g=w.indexOf(t)>-1?t:n;` +
    `if(g!==${JSON.stringify(GIAO_DIEN_MAC_DINH)})document.documentElement.setAttribute(${JSON.stringify(THUOC_TINH)},g);` +
    // cookie đi theo localStorage (người đã chọn trước khi có cookie, hoặc đã xoá một trong hai)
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

/** Giao diện đang áp lên <html>. Ngoài trình duyệt (SSR) trả về mặc định. */
export function docGiaoDien(): GiaoDien {
  if (typeof document === 'undefined') return GIAO_DIEN_MAC_DINH;
  const v = document.documentElement.getAttribute(THUOC_TINH);
  return laGiaoDien(v) ? v : GIAO_DIEN_MAC_DINH;
}

/** Trang này có đang ở đợt 2 không. Hành vi MỚI hỏi hàm này, không hỏi `docGiaoDien()`. */
export function docDotTv(): boolean {
  return typeof document !== 'undefined' && document.documentElement.getAttribute(THUOC_TINH_DOT) === '2';
}

/** Đổi giao diện: áp lên <html> NGAY và nhớ lại. localStorage có thể ném (chế độ riêng tư). */
export function datGiaoDien(g: GiaoDien): void {
  if (typeof document === 'undefined') return;
  if (g === GIAO_DIEN_MAC_DINH) document.documentElement.removeAttribute(THUOC_TINH);
  else document.documentElement.setAttribute(THUOC_TINH, g);
  // Cổng đợt 2 đổi CÙNG LÚC với data-theme, không đợi lần tải trang sau.
  if (g === 'thien-van' && (THIEN_VAN_DOT_2 || MAU_COOKIE.test(document.cookie))) {
    document.documentElement.setAttribute(THUOC_TINH_DOT, '2');
  } else {
    document.documentElement.removeAttribute(THUOC_TINH_DOT);
  }
  // Chỉ nhớ điều KHÁC với lúc chưa chọn: người không đổi gì thì kho lẫn cookie đều trống.
  const nhuChuaChon = g === GIAO_DIEN_KHI_CHUA_CHON;
  try {
    if (nhuChuaChon) localStorage.removeItem(KHOA_GIAO_DIEN);
    else localStorage.setItem(KHOA_GIAO_DIEN, g);
  } catch {
    /* không nhớ được cũng không sao: lần tải sau về lúc chưa chọn */
  }
  document.cookie = nhuChuaChon
    ? `${KHOA_GIAO_DIEN}=${COOKIE_DUOI}0`
    : `${KHOA_GIAO_DIEN}=${g}${COOKIE_DUOI}${MOT_NAM}`;
}

/** Sáng/tối hiện tại. */
export function docCheDoToi(): boolean {
  return typeof document !== 'undefined' && document.body.classList.contains('dark');
}

/** Đổi sáng/tối — đúng hai lớp + khoá mà `SiteHeader` và script trước-paint dùng. */
export function datCheDoToi(toi: boolean): void {
  if (typeof document === 'undefined') return;
  document.body.classList.toggle('dark', toi);
  document.body.classList.toggle('light', !toi);
  try {
    localStorage.setItem(KHOA_CHE_DO, toi ? 'dark' : 'light');
  } catch {
    /* như trên */
  }
}

/**
 * Đăng ký theo dõi thay đổi giao diện / sáng-tối (cho `useSyncExternalStore`).
 * Dùng MutationObserver thay vì tự phát sự kiện: `SiteHeader` đổi sáng/tối bằng
 * cách chạm thẳng vào `body.classList`, nên chỉ quan sát DOM mới thấy mọi nguồn.
 */
export function dangKyGiaoDien(goi: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const ob = new MutationObserver(goi);
  ob.observe(document.documentElement, { attributes: true, attributeFilter: [THUOC_TINH] });
  ob.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  return () => ob.disconnect();
}
