'use client';

import { useRef, type CSSProperties } from 'react';

import { keoVaoMan } from '@/lib/keo-vao-man';

import type { BookshelfStage } from './bookshelf-catalog';
import { codeParts, isNumeric, layRows, ROW, type StageSlip as Slip } from './stage-slips';
import type { SlipStep } from './useSlipPlay';
import styles from './stage-slip.module.css';

const at = (y: number, tall: number, order: number) => ({ '--y': `${y}px`, '--tall': `${tall}px`, '--order': order }) as CSSProperties;

const BUTTON = ['Chạy', 'Xem luôn', 'Xem luôn', 'Làm lại'] as const;

export function StageSlip({ slip, stage, step, onPress }: { slip: Slip; stage: BookshelfStage; step: SlipStep; onPress: () => void }) {
  const lesson = stage.lessons.find((l) => l.code === slip.lesson);
  const numeric = slip.columns.map((_, c) => isNumeric(slip.rows.map((r) => r.cells[c])));
  const numericResult = slip.resultColumns.map((_, c) => isNumeric(slip.results.map((r) => r.cells[c])));
  const { room, tall, results, goes } = layRows(slip);
  const hasBars = slip.results.some((r) => r.bar !== undefined);
  const ran = step === 3;
  const ref = useRef<HTMLElement>(null);
  const head = ran ? slip.resultColumns : slip.columns;
  const headNumeric = ran ? numericResult : numeric;

  return (
    <section
      ref={ref}
      className={styles.slip}
      data-step={step}
      data-big={tall > ROW ? '' : undefined}
      aria-label={`Thử một dòng mã của chặng ${stage.stageNumber}`}
    >
      <h3 className={styles.question}>{slip.question}</h3>

      <div role="table" aria-label={slip.name}>
        <div role="rowgroup">
          <div role="row" className={styles.head} data-cols={head.length}>
            {head.map((name, c) => (
              <span key={name} role="columnheader" data-num={headNumeric[c] ? '' : undefined}>
                {name}
              </span>
            ))}
          </div>
        </div>
        <div role="rowgroup" className={styles.body} style={{ height: room }}>
          {slip.rows.map((row, i) => {
            const goal = goes[i];
            return (
              <div
                key={row.id}
                role="row"
                className={styles.row}
                data-part="before"
                data-tint={goal === null ? 'gone' : goal.to % 5}
                data-cols={row.cells.length}
                aria-hidden={ran || undefined}
                style={at(step >= 2 && goal ? goal.y : i * ROW, ROW, i)}
              >
                {row.cells.map((cell, c) => (
                  <span key={c} role="cell" data-num={numeric[c] ? '' : undefined}>
                    {cell}
                  </span>
                ))}
              </div>
            );
          })}
          {slip.results.map((row, i) => (
            <div
              key={row.from.join()}
              role="row"
              className={styles.row}
              data-part="after"
              data-tint={i % 5}
              data-cols={row.cells.length}
              data-hit={slip.hit === i ? '' : undefined}
              aria-hidden={!ran || undefined}
              style={at(results[i], tall, i)}
            >
              {hasBars && <i className={styles.bar} style={{ '--fill': row.bar } as CSSProperties} aria-hidden="true" />}
              {row.cells.map((cell, c) => (
                <span
                  key={c}
                  role="cell"
                  data-num={numericResult[c] ? '' : undefined}
                  data-aside={slip.asides?.includes(c) ? '' : undefined}
                >
                  {cell}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className={styles.line}>
        <code className={styles.code}>
          <span>
            {codeParts(slip).map((part, i) => (
              <span key={i} data-lit={part.step !== undefined && part.step === step ? '' : undefined}>
                {part.text}
              </span>
            ))}
          </span>
        </code>
        <button
          type="button"
          className={styles.run}
          onClick={() => {
            onPress();
            keoVaoMan(ref.current, { canThay: Infinity });
          }}
        >
          {BUTTON[step]}
        </button>
      </div>

      <p className={styles.answer} aria-live="polite">
        {step === 0 && 'Đoán trước, rồi bấm Chạy.'}
        {(step === 1 || step === 2) && <span className={styles.say}>{slip.steps[step - 1].say}</span>}
        {ran && (
          <>
            <strong>{slip.answer}</strong> {lesson && `Bài ${lesson.no} dạy cách này.`}
          </>
        )}
      </p>
    </section>
  );
}
