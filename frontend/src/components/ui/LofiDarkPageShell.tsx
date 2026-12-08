import type { ReactNode } from 'react';
import PageStyles from '@/components/PageStyles';

// phong-thien-van.css: "phòng đêm" của giao diện thiên văn; chỉ màn khai `data-phong-dem` mới đổi (xem đầu tệp đó).
const TOKENS = ['/static/css/studio-tokens.css', '/static/css/bookshelf-tokens.css', '/static/css/phong-thien-van.css'];

/** `css`: tệp riêng của một trang (vd. lớp giao diện thiên văn của Tủ sách), nạp cùng bảng token. */
export default function LofiDarkPageShell({ children, css = [] }: { children: ReactNode; css?: string[] }) {
  return (
    <>
      <style>{`
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          width: 100%;
          min-height: 100%;
          background: #14121b;
        }
      `}</style>
      <PageStyles hrefs={[...TOKENS, ...css]} />
      {children}
    </>
  );
}
