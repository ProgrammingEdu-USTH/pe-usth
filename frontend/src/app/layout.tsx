import type { Metadata } from 'next';

import HoiDuLieuCu from '@/components/auth/HoiDuLieuCu';
import { ALL_PRECEDENCES } from '@/components/PageStyles';
import GhiBanChup from '@/components/ho-so/GhiBanChup';
import ThanhTaiPython from '@/components/ThanhTaiPython';
import { SCRIPT_TRUOC_PAINT } from '@/lib/giao-dien';

export const metadata: Metadata = {
  title: 'Programming EDU',
  description:
    'Programming EDU — học lập trình Python, Java, HTML/CSS và thiết kế cơ sở dữ liệu '
    + 'bằng bài tập chạy ngay trong trình duyệt, có chấm tự động và theo dõi tiến độ.',
};

const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

const BUILD_SHA = (
  process.env.VERCEL_GIT_COMMIT_SHA
  || process.env.BUILD_SHA
  || 'dev'
).slice(0, 7);

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="csrf-token" content="" />
        <meta name="pe-build" content={BUILD_SHA} />
        <link rel="preconnect" href={API_ORIGIN} crossOrigin="use-credentials" />
        <link rel="preconnect" href={API_ORIGIN} crossOrigin="anonymous" />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.__PE_API_ORIGIN=${JSON.stringify(API_ORIGIN)};`,
          }}
        />
        {ALL_PRECEDENCES.map((p) => (
          <style key={p} href={`pe-anchor-${p}`} precedence={p}>
            {`/*${p}*/`}
          </style>
        ))}
        <style
          dangerouslySetInnerHTML={{
            __html: [
              'html{-webkit-tap-highlight-color:rgba(150,110,80,.18)}',
              '[id^="page-"].page{display:none}[id^="page-"].page.active{display:block}',
              '.hidden{display:none!important}.chatbot-hidden{display:none!important}',
              '.un-overlay,.cp-overlay,.streak-overlay,.edu-rq-overlay{opacity:0;visibility:hidden}',
              '.un-overlay.active,.cp-overlay.active,.streak-overlay.active,.edu-rq-overlay.active{opacity:1;visibility:visible}',
              '.bell-panel,.user-dropdown{opacity:0;visibility:hidden}',
              '.bell-panel.open,.user-dropdown.open{opacity:1;visibility:visible}',
            ].join(''),
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TRUOC_PAINT }} />
        {children}
        <ThanhTaiPython />
        <HoiDuLieuCu />
        <GhiBanChup />
      </body>
    </html>
  );
}
