'use client';

import CodeAnnotated from '@/components/lesson-chrome/exercises/CodeAnnotated';
import TryItButton from '@/components/lesson-chrome/TryItButton';
import { chayDuocTrongIde } from '@/lib/ide-brief-code';
import { toCodeLines } from '@/lib/py-highlight';

import c from '../studio-chrome.module.css';
import { ScreenShell } from './chrome';
import { Figure } from './TheoryScreen';
import type { ShellProps } from './props';

export default function ExplainScreen({ lesson, scr, metaLabel }: ShellProps) {
  const one = lesson.step_1;
  const rows = one?.explain ?? [];
  const demo = one?.code?.kind === 'demo';
  const figure = one?.figure?.src && !one?.theory?.length ? one.figure : null;

  if (!one?.code?.source)
    return (
      <ScreenShell scr={scr} metaLabel={metaLabel} title="Những điều cần nắm trước khi tự viết">
        <ol className={c.trace}>
          {rows.map((row, i) => (
            <li key={i}>
              <b>{row.title || `Ý ${row.n ?? i + 1}`}</b>
              <span>{row.body}</span>
            </li>
          ))}
        </ol>
        {figure && <Figure figure={figure} />}
      </ScreenShell>
    );

  const myth =
    lesson.play && one?.misconception?.body ? (
      <div className={`${c.note} ${c.noteWarn}`}>
        <strong>Ngộ nhận hay gặp: {one.misconception.title?.replace(/^["“]|["”]$/g, '')}</strong>
        <br />
        {one.misconception.body}
      </div>
    ) : null;

  return (
    <ScreenShell
      scr={scr}
      metaLabel={metaLabel}
      title={demo ? 'Ví dụ minh hoạ cơ chế' : 'Đọc lại ví dụ theo từng ý'}
      description={
        demo
          ? 'Cùng cơ chế với bài, nhưng dữ liệu khác — đọc hiểu rồi tự áp dụng vào đề.'
          : undefined
      }
    >
      <CodeAnnotated
        filename={one.code.filename || 'example.py'}
        langTag={one.code.version || 'Python'}
        code={toCodeLines(one.code.source)}
        annotations={rows.map((row, i) => ({
          label: row.title || `Ý ${row.n ?? i + 1}`,
          detail: row.body,
        }))}
      />
      <TryItButton
        code={chayDuocTrongIde(one.code.source) ? one.code.source : undefined}
        spaced
      />
      {figure && <Figure figure={figure} />}
      {myth}
    </ScreenShell>
  );
}
