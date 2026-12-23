import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";
import { DAI_LA_TRANG_CHU } from "./src/lib/dai-thien-van/cau-hinh";
import { COOKIE_XEM_TRUOC, KHOA_GIAO_DIEN, THIEN_VAN_DOT_2 } from "./src/lib/giao-dien";

const isDev = process.env.NODE_ENV === "development";
const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

// CSP cho các trang frontend (CSP của NestJS chỉ áp lên response API, không
// bảo vệ được trang nơi JS thực sự chạy).
//
// script-src còn 'unsafe-inline' vì JS legacy dùng ~70 handler nội tuyến
// (onclick=...) trong chuỗi innerHTML — nonce không áp được cho thuộc tính
// handler. Dù vậy policy này vẫn chặn: nạp script từ domain lạ, gửi dữ liệu
// (fetch/XHR) tới domain lạ, <base> injection, plugin, và bị nhúng iframe.
// Khi JS legacy đã chuyển hết sang React thì bỏ 'unsafe-inline' và dùng nonce.
//
// 'wasm-unsafe-eval': Pyodide (Python Studio) biên dịch WebAssembly.
//
// connect-src KHÔNG còn cdn.jsdelivr.net: runtime Pyodide đã nằm trong repo
// (frontend/public/pyodide/v314.0.7/) nên hai worker Python nạp .wasm +
// python_stdlib.zip bằng fetch CÙNG ORIGIN. Domain này vẫn phải ở lại
// script-src và style-src vì lớp legacy còn nạp mermaid, svg-pan-zoom,
// canvas-confetti và CodeMirror 5 (js + css) từ đó — xem dashboard/page.tsx,
// interface/page.tsx, lesson/{htmlcss,java}/page.tsx, LessonDbDesign.tsx.
//
// /ide thì KHÔNG còn cần jsdelivr nữa: Monaco đã tự host ở
// public/monaco/v0.57.0/ (14/10/2026). Nhưng chưa bỏ được domain khỏi CSP —
// chừng nào còn một trang legacy nạp từ đó thì bỏ là trang đó trắng.
//
// Tương tự với fonts.googleapis.com / fonts.gstatic.com (#49): Montserrat,
// Baloo 2 và Patrick Hand đã tự lưu trữ trong /static/fonts/ và khai tại
// /static/css/edu-fonts.css, nhưng CSP vẫn giữ hai origin Google vì các trang
// khác chưa chuyển vẫn đang nạp từ đó (public/quan-may/index.html,
// public/lab-sql/ad01.html, public/goc-hoc/may-tinh/arena/index.js, các trang
// di sản /card, /interface, /lesson/htmlcss, /lesson/java, PythonStudio).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""} https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://cdn.tailwindcss.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
  "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
  // Avatar OAuth (Google/Facebook) là URL https bất kỳ.
  "img-src 'self' data: blob: https:",
  `connect-src 'self' ${API_ORIGIN}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

// CSP RIÊNG cho chính response của ba worker Python. Theo CSP3 §4.2 worker
// nhận policy từ response CỦA NÓ, không phải của trang tạo ra nó — và hôm nay
// entry "/(.*)" bên dưới khớp cả `/static/js/*.worker.js`, nên ba worker đang
// chạy với ĐÚNG `csp` ở trên. Vấn đề nằm ở chỗ `csp` cố ý cho phép
// `connect-src ... ${API_ORIGIN}`: đo được trong worker rằng
// `fetch(API_ORIGIN + '/auth/refresh', { credentials: 'include' })` trả về một
// access token THẬT. Code Python của học viên gọi được JS qua `pyodide.ffi`,
// nên một đoạn code dán từ link lạ đọc được tiến độ/XP của tài khoản đang mở.
//
// Ba worker này chỉ cần CÙNG ORIGIN: `import()` runtime Pyodide, fetch .wasm +
// python_stdlib.zip + wheel, `studio-harness.py`, `pe_tracer.min.py`. Không cái
// nào gọi API. Nên bỏ hẳn API_ORIGIN khỏi connect-src của chúng.
//
// `worker-src 'none'` KHÔNG được bỏ: thiếu nó thì worker tạo được worker con từ
// một file cùng origin khác (vd `/static/js/pe-bridge.js`), file đó lại nhận
// policy của TRANG — tức là có lại API_ORIGIN, và bản sửa này thành vô nghĩa.
//
// `default-src 'none'`: worker không có DOM nên không cần img/style/font.
const workerCsp = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "connect-src 'self'",
  "worker-src 'none'",
].join("; ");

// Liệt kê TỪNG tên file, không dùng regex đuôi `.worker.js`: pattern viết sai là
// im lặng không khớp, và mất CSP thì không có gì đỏ lên để biết.
const PYTHON_WORKERS = [
  "ide.worker.js",
  "python-studio.worker.js",
  "studio-lesson.worker.js",
];

// TEM CỦA WORKER /ide. Trình duyệt chỉ giữ worker lâu được khi nội dung đổi thì địa chỉ cũng đổi, nên tem là sha256 của chính
// ba tệp ấy: sửa tệp là tự có tem mới, không ai phải nhớ tăng số. Nhờ vậy rớt mạng mà vẫn cắt được vòng lặp vô hạn rồi dựng
// lại worker. `next dev` để trống, không thì sửa worker xong trình duyệt vẫn chạy bản cũ.
const TEP_IDE = ["ide.worker.js", "ide-boc.js", "dem-tai.js"];
const temIde = isDev
  ? ""
  : `?v=${TEP_IDE.reduce((h, tep) => h.update(readFileSync(join(__dirname, "public/static/js", tep))), createHash("sha256")).digest("hex").slice(0, 12)}`;

// Máy đã bật xem trước giao diện thiên văn (`/?tv-thu=1`).
const xemTruoc = { type: "cookie" as const, key: COOKIE_XEM_TRUOC, value: "1" };

const nextConfig: NextConfig = {
  // Không quảng cáo máy chủ đang chạy gì.
  poweredByHeader: false,
  env: { NEXT_PUBLIC_TEM_IDE: temIde },
  turbopack: {
    // Ghim gốc dự án vào chính thư mục frontend/.
    // Turbopack tự dò gốc bằng cách đi ngược lên tìm lockfile; ở repo này thư
    // mục cha (backend NestJS) có package-lock.json nên nó có thể chọn nhầm
    // D:\EDU\PE_nest_next_js làm gốc. Khi đó id module thành
    // "[project]/frontend/src/app/..." lệch với React Client Manifest →
    // /dashboard trả 500 "Could not find the module ... in the React Client
    // Manifest". Ghim cứng ở đây thì id luôn là "[project]/src/app/...".
    root: __dirname,
  },
  // Trang khoá học cũ đã gộp vào Tủ sách. Tham số `?lesson=` đi theo sang đích.
  async redirects() {
    return [
      { source: "/courses/python_advanced", destination: "/bookshelf/python", permanent: false },
      // Hai tập Quán Mây của bản thử đầu nay là tập 2 và 3 của bản đủ mười tập.
      { source: "/quan-may/xep-don", destination: "/quan-may#ep2", permanent: false },
      { source: "/quan-may/ket-hut-tien", destination: "/quan-may#ep3", permanent: false },
      { source: "/courses/db_design", destination: "/bookshelf/sql", permanent: false },
      { source: "/courses/db_design_tc", destination: "/bookshelf/sql", permanent: false },
      { source: "/courses/db_design_nc", destination: "/bookshelf/sql", permanent: false },
      // Trang bài học SQL cũ đã xoá; khoá Database trên Tủ sách thay nó.
      { source: "/lesson/db_design", destination: "/bookshelf/sql", permanent: false },
      { source: "/lesson/db_design_tc", destination: "/bookshelf/sql", permanent: false },
      { source: "/lesson/db_design_nc", destination: "/bookshelf/sql", permanent: false },
    ];
  },
  // Quán Mây là một trang tĩnh tự chứa ở public/quan-may.
  async rewrites() {
    const chonDai = { type: "cookie" as const, key: KHOA_GIAO_DIEN, value: "thien-van" };
    return {
      // CỔNG ĐỢT 2 ở máy chủ (#60). Khi chưa mở, mọi đường dưới /dai-thien-van (cả ảnh và phông của nó) chỉ có với máy
      // mang cookie xem trước; máy khác bị đưa vào một đường không tồn tại, tức 404 thật. PHẢI ở beforeFiles, không thì
      // trang trong app/ và tệp trong public/ thắng. Tham số trên URL cố ý KHÔNG mở được cổng.
      beforeFiles: [
        ...(THIEN_VAN_DOT_2
          ? []
          : [
              {
                source: "/dai-thien-van/:duong*",
                missing: [xemTruoc],
                destination: "/__khong-co-trang-nay",
              },
            ]),
        // `/` là phòng nào do lựa chọn giao diện của người học (cookie do lib/giao-dien.ts ghi, CHỈ khi họ chọn khác lúc
        // chưa chọn). Đợt 2 còn khoá thì thêm điều kiện cookie xem trước. Nhánh đầu chỉ có khi đợt 2 đã mở VÀ đài là
        // giao diện của người chưa chọn: khi đó chỉ ai chọn lofi mới giữ Góc học ở `/`.
        THIEN_VAN_DOT_2 && DAI_LA_TRANG_CHU
          ? { source: "/", missing: [{ ...chonDai, value: "lofi" }], destination: "/dai-thien-van" }
          : { source: "/", has: [chonDai, ...(THIEN_VAN_DOT_2 ? [] : [xemTruoc])], destination: "/dai-thien-van" },
      ],
      afterFiles: [
        // Trình duyệt vẫn tự xin /favicon.ico dù trang đã khai icon.svg: trả cùng hình thay vì 404.
        { source: "/favicon.ico", destination: "/icon.svg" },
        { source: "/quan-may", destination: "/quan-may/index.html" },
      ],
      fallback: [],
    };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // Trang không dùng máy ảnh, micro, vị trí, thanh toán hay USB: khai tắt để mã chèn vào cũng không dùng được.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        ],
      },
      // PHẢI nằm sau entry "/(.*)" ở trên: Next.js lấy giá trị của entry SAU khi
      // hai entry cùng khớp và cùng tên header (01-next-config-js/headers.md).
      // Đổi thứ tự là ba worker lại nhận CSP của trang, kèm API_ORIGIN.
      ...PYTHON_WORKERS.map((file) => ({
        source: `/static/js/${file}`,
        headers: [{ key: "Content-Security-Policy", value: workerCsp }],
      })),
      // Chỉ khi có tem: đường trần (Quán Mây còn dùng) vẫn phải hỏi lại máy chủ mỗi lần.
      ...TEP_IDE.map((file) => ({
        source: `/static/js/${file}`,
        has: [{ type: "query" as const, key: "v" }],
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      })),
      {
        // Worker Python của máy tính Góc học cũng chạy mã học viên.
        source: "/goc-hoc/may-tinh/py-worker.js",
        headers: [{ key: "Content-Security-Policy", value: workerCsp }],
      },
      {
        // Worker chấm bài "Đấu với máy" của Đấu trường cũng chạy mã người chơi bằng Pyodide.
        source: "/goc-hoc/may-tinh/arena/grader.worker.js",
        headers: [{ key: "Content-Security-Policy", value: workerCsp }],
      },
      {
        // Hai bài tương tác của Machine Learning là trang HTML tự chứa, có
        // script riêng và không cần gì của trang chủ. `sandbox` không kèm
        // allow-same-origin: script của chúng chạy ở nguồn rỗng, không đọc được
        // token hay gọi API bằng phiên của người học. Đứng SAU "/(.*)" để thắng.
        source: "/static/courses/machine_learning/interactive/:file*.html",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "sandbox allow-scripts allow-popups; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'",
          },
        ],
      },
      {
        // Runtime Pyodide (~32 MB: wasm + stdlib + wheel numpy/pandas/matplotlib)
        // nằm trong thư mục ĐÃ GHIM PHIÊN BẢN, nên nội dung không bao giờ đổi:
        // muốn nâng cấp là đổi sang /pyodide/v0.28.x/, không ghi đè file cũ.
        // Mặc định `public/` được phục vụ với cache ngắn — cả lớp mở bài là mỗi
        // máy tải lại 32 MB, chưa kể mỗi lần vào lại. immutable cắt hẳn việc đó.
        source: "/pyodide/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // Monaco Editor của /ide (~9,3 MB trên đĩa; một phiên python tải ~3 MB).
        // Cùng lý lẽ với /pyodide ở trên: thư mục ĐÃ GHIM PHIÊN BẢN
        // (public/monaco/v0.57.0/) nên nội dung không bao giờ đổi, nâng cấp là
        // chép sang thư mục mới chứ không ghi đè.
        //
        // Trước bản này Monaco tải từ cdn.jsdelivr.net (12 script mỗi lần mở
        // /ide) và KHÔNG có bản dự phòng: phòng máy chặn jsdelivr là khung soạn
        // thảo đứng mãi ở chữ "Loading…". Xem MONACO_VS_PATH trong
        // src/app/ide/IdeClient.tsx.
        source: "/monaco/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        // Hình minh hoạ lý thuyết (SVG động) cũng là tài nguyên tĩnh, nhưng tên
        // file KHÔNG ghim phiên bản — sửa hình là ghi đè. Cho cache một ngày và
        // bắt kiểm lại bằng revalidate để bản sửa tới được người học trong ngày.
        source: "/static/anim/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, must-revalidate" },
        ],
      },
      {
        // CSS legacy: cache CỨNG được vì mọi thẻ <link> đều đi qua PageStyles →
        // withAssetVersion() gắn `?v=ASSET_VERSION`, nên sửa file là đổi URL.
        // Trước bản này `public/` trả max-age=0, must-revalidate: đo 13/10/2026,
        // mỗi lần mở bài là 3 lượt 304 cho 3 file CSS, mỗi lượt 132–143 ms.
        //
        // KHÔNG thêm /static/js/:path* vào đây: pyodide-runner.ts dùng
        // WORKER_URL = '/static/js/studio-lesson.worker.js' TRẦN (không qua
        // withAssetVersion), và worker tự fetch studio-harness.py cũng trần —
        // cache cứng hai file đó là ghim học viên vào bộ chấm cũ. Muốn cache thì
        // phải gắn tem cho chúng trước.
        source: "/static/css/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      // Ảnh cảnh Góc học: trang chủ tải ~100 tệp, mặc định `public/` bắt hỏi lại từng tệp mỗi lần vào
      // (đo 26/11/2026: 95 lượt 304, ảnh hiện sau phòng ~1,8 s). Một ngày dùng lại, tuần sau vừa dùng
      // vừa hỏi lại. Tên tệp không ghim phiên bản nên KHÔNG immutable. Thư mục may-tinh đứng ngoài: có worker.
      ...["/goc-hoc/items/:path*", "/goc-hoc/:name.webp", "/tu-sach/:name.webp", "/lo-trinh/:name.webp", "/static/tuyet/:name.webp"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      })),
      {
        // Phông tự lưu trữ (#49). Đo production 23/12/2026: `max-age=0, must-revalidate`, nên MỖI trang mở ra là 5 tới 8
        // lượt hỏi lại, và vì `font-display: swap` chữ hiện bằng phông máy rồi nhảy sang phông thật, lượt nào cũng vậy.
        // 30 ngày chứ không immutable: tên tệp không ghim phiên bản. Đổi bản phông thì đặt tên mới; quên thì người đã
        // vào vẫn đọc được bằng bản cũ, không có gì vỡ.
        source: "/static/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }],
      },
      // Ảnh và phông của Đài thiên văn: cùng lý lẽ với ảnh Góc học ở trên (tên không ghim phiên bản nên không immutable).
      // Khi đợt 2 còn khoá, máy không mang cookie nhận 404 ở các đường này (rewrite beforeFiles ở trên). Header vẫn
      // khớp thì chính cái 404 đó bị giữ một ngày, và bật xem trước xong ảnh vẫn vỡ: chỉ gửi cho máy được vào.
      ...["/dai-thien-van/:name.webp", "/dai-thien-van/bia/:name.svg", "/dai-thien-van/phong-chu/:name.woff2"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
        ...(THIEN_VAN_DOT_2 ? {} : { has: [xemTruoc] }),
      })),
      {
        // Ảnh của giáo trình (80 PNG, 2,3 MB) và bộ dữ liệu quán (1,44 MB, riêng
        // don_hang.csv là 1 289 915 byte). Trước bản này cả hai rơi về mặc định
        // của `public/` — ĐO TRÊN PRODUCTION 1/11/2026, không suy từ config:
        // `curl -I /static/da/VZ01-1.png` và `/static/da-dulieu/don_hang.csv`
        // đều trả `public, max-age=0, must-revalidate`. Tức mỗi lần mở lại một
        // bài biểu đồ là một lượt kiểm lại cho MỖI ảnh, và mỗi lần worker bị
        // terminate() (cắt vòng lặp, bấm Dừng) là mất Map `daTaiDuLieu` nên CSV
        // tải lại từ đầu.
        //
        // KHÔNG `immutable`, và đây là chỗ dễ sai nhất: tên `VZ01-1.png` và
        // `don_hang.csv` KHÔNG ghim phiên bản, còn worker thì fetch
        // `/static/da-dulieu/<tên>` TRẦN — không qua withAssetVersion(). Cache
        // cứng là ghim học viên vào một bộ dữ liệu cũ, mà hỏng kiểu đó thì IM
        // LẶNG: ca chấm đọc file sẽ trượt và không ai hiểu vì sao. Cùng lý lẽ
        // với đoạn dặn về /static/js ngay trên.
        // Hai khối rời, KHÔNG gộp thành `/static/da:path*`: cái đó còn khớp cả
        // `/static/database.json` mai này ai đó thêm vào.
        source: "/static/da/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, must-revalidate" },
        ],
      },
      {
        source: "/static/da-dulieu/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, must-revalidate" },
        ],
      },
    ];
  },
};

export default nextConfig;
