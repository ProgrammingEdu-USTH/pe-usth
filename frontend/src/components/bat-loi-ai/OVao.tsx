import { useId, type FormEvent, type ReactNode } from 'react';

import { docDauVao, nhuPython } from '@/lib/bat-loi-ai/dau-vao';
import type { VuViec } from '@/lib/bat-loi-ai/vu-viec';

import css from './bat-loi-ai.module.css';

/** Ô nhập một đầu vào của hàm: lỗi gõ báo ngay dưới ô, kèm lời gọi hàm sẽ chạy. */
export default function OVao({ vu, tho, onTho, monChon, onGui, nut }: {
  vu: VuViec;
  tho: string;
  onTho: (v: string) => void;
  monChon?: string[];
  onGui?: () => void;
  nut?: ReactNode;
}) {
  const id = useId();
  const doc = docDauVao(tho, vu.thamSo);
  const gui = (e: FormEvent) => {
    e.preventDefault();
    if (doc.ok) onGui?.();
  };
  return (
    <form className={css.oVao} onSubmit={gui}>
      <label htmlFor={id}>{vu.thamSo.nhan}</label>
      <div className={css.hangO}>
        <input
          id={id}
          className={css.oGo}
          value={tho}
          onChange={(e) => onTho(e.target.value)}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint={onGui ? 'go' : 'done'}
          aria-invalid={tho.trim() !== '' && !doc.ok}
          aria-describedby={`${id}-loi`}
        />
        {nut}
      </div>
      {monChon && (
        <div className={css.monChon} role="group" aria-label="Bấm để thêm món vào đơn">
          {monChon.map((m) => (
            <button key={m} type="button" onClick={() => onTho(tho.trim() ? `${tho.trim().replace(/,$/, '')}, ${m}` : m)}>
              + {m}
            </button>
          ))}
          <button type="button" onClick={() => onTho('')}>Xoá hết</button>
        </div>
      )}
      <p id={`${id}-loi`} className={doc.ok || !tho.trim() ? css.goiHam : css.loiGo} aria-live="polite">
        {doc.ok ? <>Sẽ chạy <code>{vu.ham}({nhuPython(doc.giaTri)})</code></> : tho.trim() ? doc.loi : 'Gõ một đầu vào để thử.'}
      </p>
    </form>
  );
}
