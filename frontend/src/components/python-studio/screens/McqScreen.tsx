'use client';

import CodeBlock from '@/components/lesson-chrome/exercises/CodeBlock';
import Mcq from '@/components/lesson-chrome/exercises/Mcq';
import { toCodeLines } from '@/lib/py-highlight';
import { correctIndex, letterKey, optionDetail, optionText, tachDeVaCode } from '@/lib/studio-lesson';

import { paragraphs, ScreenShell } from './chrome';
import type { LessonScreenProps } from './props';

type Props = Pick<
  LessonScreenProps,
  'lesson' | 'scr' | 'metaLabel' | 'draft' | 'update' | 'clearChecked' | 'checked' | 'verdict'
>;

export default function McqScreen({
  lesson,
  scr,
  metaLabel,
  draft,
  update,
  clearChecked,
  checked,
  verdict,
}: Props) {
  const i = scr.index ?? 0;
  const q = lesson.step_2?.mcq?.[i];
  if (!q) return null;
  const { de, code } = tachDeVaCode(q.question);
  return (
    <ScreenShell scr={scr} metaLabel={metaLabel} title={paragraphs(de)} verdict={verdict}>
      {code ? (
        <div>
          <CodeBlock filename="python" langTag="đoạn code của câu hỏi" lines={toCodeLines(code)} />
        </div>
      ) : null}
      <Mcq
        options={q.options.map((o, oi) => ({
          key: letterKey(oi),
          label: optionText(o),
          sub: checked ? optionDetail(o) : undefined,
        }))}
        selected={draft.mcq[i] ?? null}
        onSelect={(key) => {
          clearChecked();
          update({ mcq: { ...draft.mcq, [i]: key } });
        }}
        correctKey={letterKey(correctIndex(q))}
        checked={checked}
      />
    </ScreenShell>
  );
}
