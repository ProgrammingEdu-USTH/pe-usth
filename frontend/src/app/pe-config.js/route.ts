/**
 * Địa chỉ API cho TRANG TĨNH trong `public/` (Quán Mây). Trang React nhận nó qua `window.__PE_API_ORIGIN` trong
 * layout; tệp tĩnh không đọc được biến môi trường lúc build, nên tuyến này phát đúng một dòng đó. Chỉ chứa địa chỉ
 * công khai đã nằm sẵn trong CSP của mọi trang.
 */
export const dynamic = 'force-static';

export function GET() {
  const origin = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  return new Response(`window.__PE_API_ORIGIN=${JSON.stringify(origin)};\n`, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
