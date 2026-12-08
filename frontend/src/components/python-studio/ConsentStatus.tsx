'use client';

// Đường RÚT LẠI sự đồng ý. Hộp xin đồng ý nói "bạn đổi ý lúc nào cũng được", mà trước tệp này không có chỗ nào để đổi.
// Tắt là một chạm. Bật lại thì mở đúng hộp mô tả: người từng từ chối không được bật bằng một nút mà chưa đọc phạm vi.
import { useState } from 'react';

import ConsentBanner from './ConsentBanner';
import c from './consent-banner.module.css';

export default function ConsentStatus({
  dangBat,
  onDecide,
}: {
  dangBat: boolean;
  onDecide: (granted: boolean) => Promise<void>;
}) {
  const [moHop, setMoHop] = useState(false);

  if (moHop)
    return (
      <ConsentBanner
        onDecide={async (granted) => {
          await onDecide(granted);
          setMoHop(false);
        }}
      />
    );

  return (
    <p className={c.trangThai}>
      Ghi lại quá trình học: {dangBat ? 'đang bật' : 'đang tắt'}.
      <button type="button" className={c.doi} onClick={() => (dangBat ? void onDecide(false) : setMoHop(true))}>
        {dangBat ? 'Tắt' : 'Xem và bật'}
      </button>
    </p>
  );
}
