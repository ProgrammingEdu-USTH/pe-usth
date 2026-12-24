'use client';

import { Fragment, useState } from 'react';

import { khopDapAn, type ReadTrace, type TraceRow } from '@/lib/studio-lesson';

import c from '../studio-chrome.module.css';
import { paragraphs } from './chrome';

function dienBien(r: TraceRow) {
  const mau: { khoa: string; chu: string }[] = [];
  for (const [ten, gt] of r.set ?? []) mau.push({ khoa: `set-${ten}`, chu: `${ten} = ${gt}` });
  if (r.ret !== undefined) mau.push({ khoa: 'ret', chu: `trả về ${r.ret}` });
  if (r.exc) mau.push({ khoa: 'exc', chu: `ném ${r.exc}` });
  return mau;
}

export default function StepTrace({
  trace,
  code,
  onDoan,
}: {
  trace: ReadTrace;
  code: string;
  onDoan?: (dung: boolean) => void;
}) {
  const [moPanel, setMoPanel] = useState(false);
  const [doan, setDoan] = useState('');
  const [daNop, setDaNop] = useState<string | null>(null);
  const dong = code.split('\n');

  if (!moPanel) {
    return (
      <p className={c.traceRow}>
        <button
          type="button"
          className={c.traceOpen}
          aria-expanded={false}
          onClick={() => setMoPanel(true)}
        >
          Xem từng bước
          <span aria-hidden="true"> ▸</span>
        </button>
      </p>
    );
  }

  const khop = daNop !== null && khopDapAn(daNop, trace.predict.answer);

  return (
    <section className={c.trace} aria-label="Bảng từng bước của đoạn code trên">
      {daNop === null ? (
        <form
          className={c.tracePredict}
          onSubmit={(e) => {
            e.preventDefault();
            if (doan.trim()) {
              setDaNop(doan.trim());
              onDoan?.(khopDapAn(doan.trim(), trace.predict.answer));
            }
          }}
        >
          <p className={c.tracePredictAsk}>
            <strong>Đoán trước đã:</strong> {paragraphs(trace.predict.prompt)}
          </p>
          <p className={c.tracePredictWhy}>
            Đoán sai cũng được — chính lúc thấy mình đoán sai là lúc bảng dưới đây
            đáng xem nhất. Xem mà không đoán thì gần như không đọng lại gì.
          </p>
          <span className={c.tracePredictLine}>
            <input
              className={c.tracePredictInput}
              value={doan}
              onChange={(e) => setDoan(e.target.value)}
              placeholder="câu trả lời của bạn"
              aria-label={trace.predict.prompt.replace(/`/g, '')}
              autoComplete="off"
              spellCheck={false}
            />
            <button type="submit" className={c.tracePredictGo} disabled={!doan.trim()}>
              Mở bảng
            </button>
          </span>
        </form>
      ) : (
        <>
          <p className={khop ? c.traceVerdictOk : c.traceVerdictNo}>
            {khop ? 'Khớp. ' : 'Chưa khớp. '}
            <span className={c.traceVerdictNote}>
              Bạn đoán <code>{daNop}</code>
              {khop ? '' : <> — đáp án là <code>{trace.predict.answer}</code></>}.
            </span>
          </p>
          <div className={c.traceTable}>
            <table role="table">
              <caption>
                <span className={c.traceCaptionText}>
                  Từng bước chạy của đoạn code trên: dòng nào vừa chạy, biến nào đổi,
                  và chương trình in ra gì.
                </span>
              </caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">Dòng</th>
                  <th role="columnheader" scope="col">Lệnh vừa chạy</th>
                  <th role="columnheader" scope="col">Sau đó</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {trace.rows.map((r, i) => (
                  <Fragment key={i}>
                    {trace.elided && trace.elidedAt === i ? (
                      <tr role="row" className={c.traceElided}>
                        <td role="cell" colSpan={3}>
                          … {trace.elided} bước ở giữa không hiện (chúng lặp lại cùng
                          một dòng) …
                        </td>
                      </tr>
                    ) : null}
                    <tr role="row" className={c.traceBuoc}>
                      <th role="rowheader" scope="row">
                        {r.line}
                        {r.fn ? <span className={c.traceFn}>trong {r.fn}()</span> : null}
                      </th>
                      <td role="cell">
                        <code
                          className={c.traceCode}
                          style={r.depth ? { paddingLeft: Math.min(r.depth, 3) * 10 } : undefined}
                        >
                          {(dong[r.line - 1] ?? '').replace(/\s+$/, '') || ' '}
                        </code>
                        {r.enter ? <span className={c.traceEnter}>vào hàm</span> : null}
                      </td>
                      <td role="cell" className={c.traceSau}>
                        {dienBien(r).map((m) => (
                          <code key={m.khoa} className={c.traceSet}>
                            {m.chu}
                          </code>
                        ))}
                        {r.out ? (
                          <span className={c.traceOut}>
                            in ra: <code>{r.out}</code>
                          </span>
                        ) : null}
                        {!dienBien(r).length && !r.out ? (
                          <span className={c.traceNone} aria-label="không đổi gì">
                            —
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className={c.traceRow}>
            <button type="button" className={c.traceOpen} onClick={() => setMoPanel(false)}>
              Đóng bảng
              <span aria-hidden="true"> ▾</span>
            </button>
          </p>
        </>
      )}
    </section>
  );
}
