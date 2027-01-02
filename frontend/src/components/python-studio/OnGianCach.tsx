'use client';

import { useState } from 'react';

import CodeBlock from '@/components/lesson-chrome/exercises/CodeBlock';
import { withInlineCode } from '@/lib/inline-code';
import { toCodeLines } from '@/lib/py-highlight';
import { tachDeVaCode } from '@/lib/studio-lesson';
import type { CauOn } from '@/lib/spaced-review';

import c from './studio-chrome.module.css';

export default function OnGianCach({
  cau,
  onXong,
}: {
  cau: CauOn;
  onXong: (dung: boolean) => void;
}) {
  const [chon, setChon] = useState<number | null>(null);
  const { de, code } = tachDeVaCode(cau.question);
  const daChon = chon !== null;
  const dung = daChon && Boolean(cau.options[chon]?.correct);

  return (
    <section className={c.onGianCach} aria-label="Ôn lại một câu đã trả lời sai">
      <p className={c.onGianCachNhan}>
        <span aria-hidden="true">🔁</span> ÔN 30 GIÂY · câu này bạn từng trả lời sai ở bài{' '}
        {cau.maBai}
      </p>
      <p className={c.onGianCachHoi}>{withInlineCode(de)}</p>
      {code && <CodeBlock filename="python" langTag="đoạn code của câu hỏi" lines={toCodeLines(code)} />}

      <ul className={c.onGianCachDs}>
        {cau.options.map((o, i) => {
          const lop = !daChon
            ? c.onGianCachNut
            : o.correct
              ? `${c.onGianCachNut} ${c.onGianCachDung}`
              : i === chon
                ? `${c.onGianCachNut} ${c.onGianCachSai}`
                : c.onGianCachNut;
          return (
            <li key={i}>
              <button type="button" className={lop} disabled={daChon} onClick={() => setChon(i)}>
                {withInlineCode(o.text)}
                {daChon && o.detail && (
                  <span className={c.onGianCachChiTiet}>{withInlineCode(o.detail)}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {daChon && (
        <>
          <p className={c.onGianCachKetLuan}>
            {dung
              ? 'Lần này đúng. Câu này sẽ không hỏi lại nữa.'
              : 'Chưa đúng — đáp án đúng đã được đánh dấu ở trên.'}{' '}
            Câu ôn KHÔNG tính vào điểm bài này.
          </p>
          <button type="button" className={c.onGianCachTiep} onClick={() => onXong(dung)}>
            Vào bài →
          </button>
        </>
      )}
    </section>
  );
}
