'use client';

import { type CSSProperties, useState } from 'react';

import type { BookshelfStage } from './bookshelf-catalog';
import { isNumeric, layRows, ROW, type StageSlip as Slip } from './stage-slips';
import styles from './stage-slip.module.css';

const at = (y: number, tall: number, order: number) => ({ '--y': `${y}px`, '--tall': `${tall}px`, '--order': order }) as CSSProperties;

export function StageSlip({ slip, stage }: { slip: Slip; stage: BookshelfStage }) {
  const [ran, setRan] = useState(false);
  const lesson = stage.lessons.find((l) => l.code === slip.lesson);
  const numeric = slip.columns.map((_, c) => isNumeric(slip.rows.map((r) => r.cells[c])));
  const numericResult = slip.resultColumns.map((_, c) => isNumeric(slip.results.map((r) => r.cells[c])));
  const { room, tall, results, goes } = layRows(slip);
  const hasBars = slip.results.some((r) => r.bar !== undefined);
  const head = ran ? slip.resultColumns : slip.columns;
  const headNumeric = ran ? numericResult : numeric;

  return (
    <section className={styles.slip} data-ran={ran ? '' : undefined} data-big={tall > ROW ? '' : undefined} aria-label={`Thử một dòng mã của chặng ${stage.stageNumber}`}>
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
          {slip.rows.map((row, i) => (
            <div
              key={row.id}
              role="row"
              className={styles.row}
              data-part="before"
              data-gone={goes[i] === null ? '' : undefined}
              data-cols={row.cells.length}
              aria-hidden={ran || undefined}
              style={at((ran ? goes[i] : null) ?? i * ROW, ROW, i)}
            >
              {row.cells.map((cell, c) => (
                <span key={c} role="cell" data-num={numeric[c] ? '' : undefined}>
                  {cell}
                </span>
              ))}
            </div>
          ))}
          {slip.results.map((row, i) => (
            <div
              key={row.from.join()}
              role="row"
              className={styles.row}
              data-part="after"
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
        <code className={styles.code}>{slip.code}</code>
        <button type="button" className={styles.run} onClick={() => setRan((r) => !r)}>
          {ran ? 'Làm lại' : 'Chạy'}
        </button>
      </div>

      <p className={styles.answer} aria-live="polite">
        {ran ? (
          <>
            <strong>{slip.answer}</strong> {lesson && `Bài ${lesson.no} dạy cách này.`}
          </>
        ) : (
          'Đoán trước, rồi bấm Chạy.'
        )}
      </p>
    </section>
  );
}
