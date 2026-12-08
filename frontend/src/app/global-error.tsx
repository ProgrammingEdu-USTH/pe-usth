'use client';

import posthog from 'posthog-js';
import { useEffect } from 'react';

// Biên lỗi cấp cao nhất: bắt lỗi ném từ chính root layout, nơi error.tsx không với tới.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    posthog.captureException(error);
  }, [error]);

  return (
    <html lang="vi">
      <body>
        <h1>Đã có lỗi xảy ra</h1>
        <button type="button" onClick={reset}>
          Thử lại
        </button>
      </body>
    </html>
  );
}
