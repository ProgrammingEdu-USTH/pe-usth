import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";
import { DAI_LA_TRANG_CHU } from "./src/lib/dai-thien-van/cau-hinh";
import { COOKIE_XEM_TRUOC, KHOA_GIAO_DIEN, THIEN_VAN_DOT_2 } from "./src/lib/giao-dien";

const isDev = process.env.NODE_ENV === "development";
const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""} https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://cdn.tailwindcss.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
  "font-src 'self' data: https://fonts.gstatic.com https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
  "img-src 'self' data: blob: https:",
  `connect-src 'self' ${API_ORIGIN}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

const workerCsp = [
  "default-src 'none'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "connect-src 'self'",
  "worker-src 'none'",
].join("; ");

const PYTHON_WORKERS = [
  "ide.worker.js",
  "python-studio.worker.js",
  "studio-lesson.worker.js",
];

const TEP_IDE = ["ide.worker.js", "ide-boc.js", "dem-tai.js"];
const temIde = isDev
  ? ""
  : `?v=${TEP_IDE.reduce((h, tep) => h.update(readFileSync(join(__dirname, "public/static/js", tep))), createHash("sha256")).digest("hex").slice(0, 12)}`;

const xemTruoc = { type: "cookie" as const, key: COOKIE_XEM_TRUOC, value: "1" };

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_TEM_IDE: temIde },
  turbopack: {
    root: __dirname,
  },
  async redirects() {
    return [
      { source: "/courses/python_advanced", destination: "/bookshelf/python", permanent: false },
      { source: "/quan-may/xep-don", destination: "/quan-may#ep2", permanent: false },
      { source: "/quan-may/ket-hut-tien", destination: "/quan-may#ep3", permanent: false },
      { source: "/courses/db_design", destination: "/bookshelf/sql", permanent: false },
      { source: "/courses/db_design_tc", destination: "/bookshelf/sql", permanent: false },
      { source: "/courses/db_design_nc", destination: "/bookshelf/sql", permanent: false },
      { source: "/lesson/db_design", destination: "/bookshelf/sql", permanent: false },
      { source: "/lesson/db_design_tc", destination: "/bookshelf/sql", permanent: false },
      { source: "/lesson/db_design_nc", destination: "/bookshelf/sql", permanent: false },
    ];
  },
  async rewrites() {
    const chonDai = { type: "cookie" as const, key: KHOA_GIAO_DIEN, value: "thien-van" };
    return {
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
        THIEN_VAN_DOT_2 && DAI_LA_TRANG_CHU
          ? { source: "/", missing: [{ ...chonDai, value: "lofi" }], destination: "/dai-thien-van" }
          : { source: "/", has: [chonDai, ...(THIEN_VAN_DOT_2 ? [] : [xemTruoc])], destination: "/dai-thien-van" },
      ],
      afterFiles: [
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
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        ],
      },
      ...PYTHON_WORKERS.map((file) => ({
        source: `/static/js/${file}`,
        headers: [{ key: "Content-Security-Policy", value: workerCsp }],
      })),
      ...TEP_IDE.map((file) => ({
        source: `/static/js/${file}`,
        has: [{ type: "query" as const, key: "v" }],
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      })),
      {
        source: "/goc-hoc/may-tinh/py-worker.js",
        headers: [{ key: "Content-Security-Policy", value: workerCsp }],
      },
      {
        source: "/goc-hoc/may-tinh/arena/grader.worker.js",
        headers: [{ key: "Content-Security-Policy", value: workerCsp }],
      },
      {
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
        source: "/pyodide/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/monaco/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/static/anim/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, must-revalidate" },
        ],
      },
      {
        source: "/static/css/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      ...["/goc-hoc/items/:path*", "/goc-hoc/:name.webp", "/tu-sach/:name.webp", "/lo-trinh/:name.webp", "/static/tuyet/:name.webp"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      })),
      {
        source: "/static/fonts/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }],
      },
      ...["/dai-thien-van/:name.webp", "/dai-thien-van/boong/:name.webp", "/dai-thien-van/bia/:name.svg", "/dai-thien-van/phong-chu/:name.woff2"].map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
        ...(THIEN_VAN_DOT_2 ? {} : { has: [xemTruoc] }),
      })),
      {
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
