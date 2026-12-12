/**
 * Cấu hình cho TRANG TĨNH trong `public/` (Quán Mây, Máy tính). Tệp tĩnh không đọc được biến môi trường hay hằng
 * TypeScript lúc build, nên tuyến này phát đúng hai dòng: địa chỉ API (công khai, đã nằm sẵn trong CSP của mọi trang)
 * và hai hằng của cổng giao diện, để `static/js/giao-dien-tinh.js` không giữ bản chép thứ hai.
 */
import { GIAO_DIEN_KHI_CHUA_CHON, THIEN_VAN_DOT_2 } from '@/lib/giao-dien';

export const dynamic = 'force-static';

export function GET() {
  const origin = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const tv = { dot2: THIEN_VAN_DOT_2, chuaChon: GIAO_DIEN_KHI_CHUA_CHON };
  return new Response(`window.__PE_API_ORIGIN=${JSON.stringify(origin)};\nwindow.__PE_TV=${JSON.stringify(tv)};\n`, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
