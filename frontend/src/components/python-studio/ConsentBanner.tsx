'use client';

import { useEffect, useRef, useState } from 'react';

import { nhoDaHoi } from '@/lib/da-hoi-dong-y';
import { MO_TA_PHAM_VI } from '@/lib/log-consent';

import c from './consent-banner.module.css';

export default function ConsentBanner({
  onDecide,
  version,
  focus = false,
  onClose,
}: {
  onDecide: (granted: boolean) => Promise<boolean>;
  focus?: boolean;
  version: string;
  onClose: () => void;
}) {
  const [dangGui, setDangGui] = useState<null | 'yes' | 'no'>(null);
  const [chuaLuu, setChuaLuu] = useState(false);
  const hop = useRef<HTMLElement>(null);
  useEffect(() => nhoDaHoi(version), [version]);
  useEffect(() => {
    if (focus) hop.current?.focus({ preventScroll: true });
  }, [focus]);

  async function quyet(granted: boolean) {
    if (dangGui) return;
    setDangGui(granted ? 'yes' : 'no');
    setChuaLuu(false);
    try {
      setChuaLuu(!(await onDecide(granted)));
    } finally {
      setDangGui(null);
    }
  }

  return (
    <section
      ref={hop}
      tabIndex={-1}
      className={c.hop}
      role="dialog"
      data-hop-dong-y=""
      aria-modal={false}
      aria-labelledby="consent-title"
    >
      <div className={c.noiDung}>
        <h2 id="consent-title" className={c.tieuDe}>
          {MO_TA_PHAM_VI.tieuDe}
        </h2>

        <p className={c.dungDeLam}>{MO_TA_PHAM_VI.dungDeLam}</p>

        <ul className={c.khong} aria-label="Chúng tôi KHÔNG ghi">
          {MO_TA_PHAM_VI.khongThu.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>

        <p className={c.phu}>
          {MO_TA_PHAM_VI.hanLuu} {MO_TA_PHAM_VI.rutLai}
        </p>

        <details className={c.chiTiet}>
          <summary className={c.tomTat}>
            Chúng tôi ghi lại ({MO_TA_PHAM_VI.thu.length} mục) — bấm để xem
          </summary>
          <ul className={c.danh}>
            {MO_TA_PHAM_VI.thu.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </details>
      </div>

      <p className={c.chuaLuu} role="status">
        {chuaLuu ? 'Chưa lưu được lựa chọn của bạn. Hãy thử lại sau ít phút.' : ''}
      </p>

      <div className={c.nut}>
        {focus || chuaLuu ? (
          <button type="button" className={c.dongNut} disabled={dangGui !== null} onClick={onClose}>
            <span className={c.dongDoi}>Đóng lại</span>
          </button>
        ) : null}
        <button
          type="button"
          className={c.chon}
          disabled={dangGui !== null}
          onClick={() => void quyet(false)}
        >
          {dangGui === 'no' ? 'Đang lưu…' : 'Không, cảm ơn'}
        </button>
        <button
          type="button"
          className={c.chon}
          disabled={dangGui !== null}
          onClick={() => void quyet(true)}
        >
          {dangGui === 'yes' ? 'Đang lưu…' : 'Đồng ý'}
        </button>
      </div>
    </section>
  );
}
