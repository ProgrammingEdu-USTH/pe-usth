import { highlightPython } from '@/lib/py-highlight';
import { nhuPython } from '@/lib/bat-loi-ai/dau-vao';
import type { VuViec } from '@/lib/bat-loi-ai/vu-viec';

import css from './bat-loi-ai.module.css';

export function KhoiMa({ ma, nhan, sql = false }: { ma: string; nhan: string; sql?: boolean }) {
  return (
    <pre className={css.ma} aria-label={nhan} tabIndex={0}>
      {ma.trimEnd().split('\n').map((dong, i) => (
        <code key={i}>
          <i aria-hidden="true">{i + 1}</i>
          <span>{sql ? dong : highlightPython(dong)}</span>
        </code>
      ))}
    </pre>
  );
}

/** Yêu cầu của quán bên trên, câu trả lời của trợ lý AI bên dưới. Dùng chung cho câu đo và vụ luyện. */
export default function TheVu({ vu }: { vu: VuViec }) {
  return (
    <div className={css.vu}>
      <div className={css.yeuCau}>
        <b>Quán cần</b>
        <p>{vu.yeuCau}</p>
      </div>
      <div className={css.traLoi}>
        <b>Trợ lý AI trả lời</b>
        <KhoiMa ma={vu.maAI} nhan="Đoạn mã AI viết" />
        <p>
          Mình đã viết xong và chạy thử:{' '}
          {vu.viDu.map((v, i) => (
            <span key={i}>
              {i > 0 && ' và '}
              <code>{vu.ham}({nhuPython(v.vao)})</code> ra <code>{v.ra}</code>
            </span>
          ))}
          . Hàm chạy đúng yêu cầu.
        </p>
      </div>
    </div>
  );
}
