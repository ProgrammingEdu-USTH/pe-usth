'use client';

import type { LessonFigure } from '@/lib/studio-lesson';

import c from '../studio-chrome.module.css';
import { paragraphs, ScreenShell } from './chrome';
import type { ShellProps } from './props';

export function Figure({ figure }: { figure: LessonFigure }) {
  return (
    <figure className={c.theoryFigure}>
      <a href={figure.src} target="_blank" rel="noopener noreferrer" title="Mở hình ở khổ lớn">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={figure.src} alt={figure.alt} width={1280} height={640} loading="lazy" />
      </a>
      <figcaption>
        {figure.caption}
        <a href={figure.src} target="_blank" rel="noopener noreferrer">
          Xem khổ lớn ↗
        </a>
      </figcaption>
    </figure>
  );
}

export default function TheoryScreen({ lesson, scr, metaLabel }: ShellProps) {
  const one = lesson.step_1;
  const blocks = one?.theory ?? [];
  const shown = blocks.some((b) => b.figure?.src);
  const trailing = !shown && one?.figure?.src ? one.figure : null;
  const slides = lesson.source?.slides;

  return (
    <ScreenShell scr={scr} metaLabel={metaLabel} title="Lý thuyết của bài">
      <div className={c.theory} data-gh-flow="">
        {blocks.map((block, i) => (
          <section key={i} className={c.theoryBlock}>
            <h4>{block.title}</h4>
            {block.body && <p>{paragraphs(block.body)}</p>}
            {block.bullets?.length ? (
              <ul>
                {block.bullets.map((bullet, j) => (
                  <li key={j}>{bullet}</li>
                ))}
              </ul>
            ) : null}
            {block.figure?.src && <Figure figure={block.figure} />}
          </section>
        ))}
        {trailing && (
          <section className={c.theoryBlock}>
            <Figure figure={trailing} />
          </section>
        )}
      </div>
      {slides && <p className={c.theorySource}>Nguồn: {slides}</p>}
    </ScreenShell>
  );
}
