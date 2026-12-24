'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { OnMount } from '@monaco-editor/react';

import {
  AUTOPLAY_INTERVAL_MS,
  changedNames,
  EVENT_LABELS,
  formatValue,
  nextIndex,
  outputAt,
  outputDelta,
  stackDelta,
  stepMotion,
  stopNotice,
  TRACE_COST_NOTE,
  type TraceDocument,
  type TraceRunInfo,
} from '@/lib/trace';

import { traceInBrowser } from '@/lib/ide-trace';
import { keoVaoMan } from '@/lib/keo-vao-man';

import styles from './CodeVisualizer.module.css';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function nhipLop(motion: { durationMs: number; travel: boolean }): string {
  if (motion.durationMs <= 70) return styles.stepInstant;
  if (motion.travel) return styles.monacoLineTravel;
  return motion.durationMs <= 150 ? styles.stepNear : styles.stepFar;
}

type MountArgs = Parameters<OnMount>;
export type MonacoHandle = { editor: MountArgs[0]; monaco: MountArgs[1] };

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; doc: TraceDocument; run: TraceRunInfo; code: string; dauVao?: string }
  | { status: 'error'; kind: 'infra' | 'other'; message: string; detail?: string };

function SourceWindow({ code, line }: { code: string; line: number }) {
  const lines = code.replace(/\n$/, '').split('\n');
  const from = Math.max(0, Math.min(line - 3, lines.length - 5));
  return (
    <ol className={styles.source} start={from + 1} aria-label="Mã quanh dòng đang chạy">
      {lines.slice(from, from + 5).map((text, i) => (
        <li key={from + i} aria-current={from + i + 1 === line ? 'step' : undefined}>{text || ' '}</li>
      ))}
    </ol>
  );
}

export default function CodeVisualizer({
  codeRef,
  editorRef,
  triggerHost,
  showSource = false,
  locked = false,
  moRef,
}: {
  codeRef: { current: string };
  editorRef?: { current: MonacoHandle | null };
  triggerHost?: HTMLElement | null;
  showSource?: boolean;
  locked?: boolean;
  moRef?: { current: ((ma: string, dauVao: string) => void) | null };
}) {
  const [state, setState] = useState<State>({ status: 'idle' });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const veRef = useRef<HTMLDivElement | null>(null);
  const lastMoveRef = useRef<number | null>(null);

  const doc = state.status === 'ready' ? state.doc : null;
  const steps = useMemo(
    () => (state.status === 'ready' ? state.doc.steps : []),
    [state],
  );
  const step = steps[index];

  useEffect(() => {
    if (state.status !== 'ready' && state.status !== 'error') return;
    const hep = window.matchMedia('(max-width: 899.98px)').matches;
    keoVaoMan(veRef.current, { tuDau: true, canThay: hep ? 380 : 120, den: panelRef.current });
  }, [state]);

  const start = useCallback(async (rieng?: { ma: string; dauVao: string }) => {
    if (abortRef.current) return;
    if (window.matchMedia('(pointer: coarse)').matches) (document.activeElement as HTMLElement | null)?.blur();
    const controller = new AbortController();
    abortRef.current = controller;
    const code = rieng?.ma ?? codeRef.current;
    setState({ status: 'loading' });
    setIndex(0);
    setPlaying(false);
    lastMoveRef.current = null;
    try {
      try {
        const payload = await traceInBrowser(code);
        if (!controller.signal.aborted) {
          setState({ status: 'ready', doc: payload.trace, run: payload.run, code, dauVao: rieng?.dauVao });
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setState({
            status: 'error',
            kind: 'infra',
            message:
              'Không khởi động được bộ ghi vết trong trình duyệt. Thử tải lại trang; '
              + 'nút “Chạy” vẫn dùng được bình thường.',
            detail: e instanceof Error ? e.message : String(e),
          });
        }
      }
    } catch (e) {
      if (controller.signal.aborted) return;
      setState({
        status: 'error',
        kind: 'other',
        message:
          e instanceof Error
            ? `Không kết nối được máy chủ: ${e.message}`
            : 'Không kết nối được máy chủ.',
      });
    } finally {
      abortRef.current = null;
    }
  }, [codeRef]);
  useEffect(() => {
    if (!moRef) return;
    moRef.current = (ma, dauVao) => void start({ ma, dauVao });
    return () => {
      moRef.current = null;
    };
  }, [moRef, start]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    const handle = editorRef?.current;
    if (!handle || !step) return;
    const { editor, monaco } = handle;

    const now = performance.now();
    const last = lastMoveRef.current;
    lastMoveRef.current = now;
    const motion = stepMotion(steps[index - 1], step, {
      reduced: prefersReducedMotion(),
      paceMs: last === null ? undefined : now - last,
    });

    const collection = editor.createDecorationsCollection([
      {
        range: new monaco.Range(step.line, 1, step.line, 1),
        options: {
          isWholeLine: true,
          className: `${styles.monacoLine} ${nhipLop(motion)}`,
          glyphMarginClassName: styles.monacoGlyph,
        },
      },
    ]);
    editor.revealLineInCenterIfOutsideViewport(step.line);
    return () => collection.clear();
  }, [editorRef, step, steps, index]);

  const total = steps.length;
  const atEnd = index >= total - 1;
  const autoRunning = playing && !atEnd;

  useEffect(() => {
    if (!autoRunning) return;
    const id = window.setTimeout(
      () => setIndex((i) => nextIndex(i, total, 'next')),
      AUTOPLAY_INTERVAL_MS,
    );
    return () => window.clearTimeout(id);
  }, [autoRunning, index, total]);

  const toggleAuto = useCallback(() => {
    if (autoRunning) {
      setPlaying(false);
      return;
    }
    if (atEnd) setIndex(0);
    setPlaying(true);
  }, [autoRunning, atEnd]);

  const go = useCallback(
    (move: 'first' | 'prev' | 'next' | 'last') =>
      setIndex((i) => nextIndex(i, steps.length, move)),
    [steps.length],
  );

  const changed = useMemo(
    () => (step ? changedNames(steps[index - 1], step) : new Set<string>()),
    [step, steps, index],
  );
  const stack = useMemo(
    () => (step ? stackDelta(steps[index - 1], step) : { pushed: [], popped: [] }),
    [step, steps, index],
  );
  const output = doc ? outputAt(doc, index) : { stdout: '', stderr: '' };
  const printed = doc ? outputDelta(doc, index) : { seen: '', fresh: '' };
  const notice = doc ? stopNotice(doc) : null;

  const trigger = (
    <button
      type="button"
      className={styles.start}
      onClick={() => void start()}
      disabled={state.status === 'loading' || locked}
      title={locked
        ? 'Xác nhận đoạn mã đến từ link ở bên dưới trước khi chạy'
        : 'Chạy một lượt rồi bước qua từng dòng của chính đoạn mã đang soạn'}
    >
      {state.status === 'loading'
        ? 'Đang ghi vết…'
        : state.status === 'ready'
          ? '↻ Ghi vết lại'
          : '⇥ Xem từng bước'}
    </button>
  );

  return (
    <section
      className={styles.panel}
      ref={panelRef}
      aria-label="Xem từng bước"
      onKeyDown={(e) => {
        if (e.target instanceof HTMLInputElement) return;
        if (e.key === ' ') {
          if (e.target instanceof HTMLButtonElement || total < 2) return;
          e.preventDefault();
          toggleAuto();
          return;
        }
        const move =
          e.key === 'ArrowLeft'
            ? 'prev'
            : e.key === 'ArrowRight'
              ? 'next'
              : e.key === 'Home'
                ? 'first'
                : e.key === 'End'
                  ? 'last'
                  : null;
        if (!move) return;
        e.preventDefault();
        go(move);
      }}
    >
      <header className={styles.head}>
        <h2 className={styles.title}>Xem từng bước</h2>
        {triggerHost ? createPortal(trigger, triggerHost) : trigger}
        {state.status === 'ready' && (
          <span className={styles.cost}>
            Ghi vết mất {(state.run.durationMs / 1000).toFixed(2)} s
            {state.run.queuedMs > 0 && ` (chờ hàng đợi ${(state.run.queuedMs / 1000).toFixed(1)} s)`}
            {' · '}
            {state.doc.stats.steps.toLocaleString('vi-VN')} bước ghi được
            {state.doc.stats.events > state.doc.stats.steps
              && ` / ${state.doc.stats.events.toLocaleString('vi-VN')} bước đã chạy`}
          </span>
        )}
      </header>

      <p className={styles.note}>{TRACE_COST_NOTE}</p>
      {state.status === 'ready' && state.dauVao && (
        <p className={styles.hint}>Đang xem với đầu vào vừa tìm được: <code>{state.dauVao}</code></p>
      )}

      {state.status === 'error' && (
        <div
          className={`${styles.notice} ${
            state.kind === 'infra' ? styles.noticeWarn : styles.noticeError
          }`}
          ref={veRef}
          role="alert"
        >
          <p>{state.message}</p>
          {state.detail && (
            <details className={styles.detail}>
              <summary>Chi tiết kỹ thuật</summary>
              <pre className={styles.detailBody}>{state.detail}</pre>
            </details>
          )}
        </div>
      )}

      {state.status === 'loading' && (
        <>
          <p className={styles.hint}>
            <span className={styles.spinner} aria-hidden="true" />
            Đang chạy và ghi vết trong sandbox…
          </p>
          <div className={styles.progress} aria-hidden="true">
            <span className={styles.progressBar} />
          </div>
        </>
      )}

      {doc && (
        <>
          {notice && (
            <div
              className={`${styles.notice} ${
                notice.kind === 'error' ? styles.noticeError : styles.noticeWarn
              }`}
              ref={veRef}
              role="status"
            >
              <p>{notice.text}</p>
            </div>
          )}

          {steps.length === 0 ? (
            <p className={styles.hint}>
              Không có bước nào để xem — chương trình chưa chạy được dòng nào.
            </p>
          ) : (
            <>
              <div className={styles.controls} ref={notice ? undefined : veRef}>
                <div className={styles.buttons} role="group" aria-label="Điều khiển bước">
                  <button
                    type="button"
                    className={styles.ctrl}
                    onClick={() => go('first')}
                    disabled={index === 0}
                    aria-label="Về bước đầu"
                    title="Về bước đầu (Home)"
                  >
                    ⏮
                  </button>
                  <button
                    type="button"
                    className={styles.ctrl}
                    onClick={() => go('prev')}
                    disabled={index === 0}
                    aria-label="Bước trước"
                    title="Bước trước (←)"
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    className={styles.ctrl}
                    onClick={() => go('next')}
                    disabled={index >= steps.length - 1}
                    aria-label="Bước sau"
                    title="Bước sau (→)"
                  >
                    ▶
                  </button>
                  <button
                    type="button"
                    className={styles.ctrl}
                    onClick={() => go('last')}
                    disabled={index >= steps.length - 1}
                    aria-label="Tới bước cuối"
                    title="Tới bước cuối (End)"
                  >
                    ⏭
                  </button>
                  <button
                    type="button"
                    className={
                      autoRunning ? `${styles.ctrl} ${styles.ctrlOn}` : styles.ctrl
                    }
                    onClick={toggleAuto}
                    disabled={total < 2}
                    aria-pressed={autoRunning}
                    aria-label={autoRunning ? 'Dừng tự chạy' : 'Tự chạy'}
                    title={autoRunning ? 'Dừng tự chạy (Space)' : 'Tự chạy (Space)'}
                  >
                    {autoRunning ? '⏸' : '⏩'}
                  </button>
                </div>
                <input
                  className={styles.scrub}
                  type="range"
                  min={0}
                  max={steps.length - 1}
                  value={index}
                  onChange={(e) => setIndex(Number(e.target.value))}
                  onKeyDown={(e) => {
                    if (e.key === 'Home') {
                      e.preventDefault();
                      go('first');
                    } else if (e.key === 'End') {
                      e.preventDefault();
                      go('last');
                    }
                  }}
                  aria-label="Chọn bước"
                  aria-valuetext={`Bước ${index + 1} trên ${steps.length}`}
                />
                <span className={styles.counter} aria-live={autoRunning ? 'off' : 'polite'}>
                  Bước {(index + 1).toLocaleString('vi-VN')}/
                  {steps.length.toLocaleString('vi-VN')}
                  {step && ` · ${EVENT_LABELS[step.event]} ${step.line}`}
                </span>
              </div>

              {showSource && step && state.status === 'ready' && <SourceWindow code={state.code} line={step.line} />}

              <div className={styles.grid}>
                <div className={styles.sidePane}>
                  <h3 className={styles.paneTitle}>Call stack</h3>
                  <ol className={styles.stack}>
                    {stack.popped.map((f, i) => (
                      <li
                        key={`pop-${index}-${i}`}
                        className={`${styles.frame} ${styles.frameTop} ${styles.framePopped}`}
                        aria-hidden="true"
                      >
                        <span className={styles.frameName}>{f.name}</span>
                        <span className={styles.frameLine}>dòng {f.line}</span>
                      </li>
                    ))}
                    {step?.framesElided ? (
                      <li className={styles.stackElided}>
                        … bỏ {step.framesElided.toLocaleString('vi-VN')} khung ở giữa (đệ quy sâu)
                      </li>
                    ) : null}
                    {step?.frames
                      .slice()
                      .reverse()
                      .map((f, i) => {
                        const pushed = stack.pushed.includes(f);
                        return (
                          <li
                            key={`${step.frames.length - 1 - i}-${f.name}`}
                            className={[
                              styles.frame,
                              i === 0 ? styles.frameTop : '',
                              pushed ? styles.framePushed : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                          >
                            <span className={styles.frameName}>{f.name}</span>
                            <span className={styles.frameLine}>dòng {f.line}</span>
                          </li>
                        );
                      })}
                  </ol>

                  <h3 className={styles.paneTitle}>Biến</h3>
                  {step && step.frames.length > 0 ? (
                    step.frames
                      .slice()
                      .reverse()
                      .map((f, fi) => (
                        <div key={`vars-${f.name}-${fi}`} className={styles.varGroup}>
                          <p className={styles.varScope}>
                            {f.name === '<module>' ? 'toàn cục' : `trong ${f.name}`}
                          </p>
                          {f.locals.length === 0 ? (
                            <p className={styles.hint}>(chưa có biến nào)</p>
                          ) : (
                            <dl className={styles.vars}>
                              {f.locals.map(([name, value]) => {
                                const fresh = fi === 0 && changed.has(name);
                                const text = formatValue(value);
                                return (
                                  <div
                                    key={name}
                                    className={
                                      fresh
                                        ? `${styles.varRow} ${styles.varChanged}`
                                        : styles.varRow
                                    }
                                  >
                                    <dt className={styles.varName}>{name}</dt>
                                    <dd className={styles.varValue}>
                                      <span
                                        key={text}
                                        className={
                                          [
                                            fresh ? styles.varNew : '',
                                            text.includes('\n') ? styles.varPre : '',
                                          ]
                                            .filter(Boolean)
                                            .join(' ') || undefined
                                        }
                                      >
                                        {text}
                                      </span>
                                    </dd>
                                  </div>
                                );
                              })}
                            </dl>
                          )}
                        </div>
                      ))
                  ) : (
                    <p className={styles.hint}>(chưa có biến nào)</p>
                  )}

                  {step?.ret !== undefined && (
                    <p className={styles.returned}>
                      Trả về: <code>{formatValue(step.ret)}</code>
                    </p>
                  )}
                  {step?.exc && (
                    <p className={styles.thrown}>
                      Ngoại lệ: <code>{step.exc.type}: {step.exc.message}</code>
                    </p>
                  )}
                </div>

                <div className={styles.outPane}>
                  <h3 className={styles.paneTitle}>Đầu ra tới bước này</h3>
                  {output.stdout ? (
                    <pre className={styles.stdout}>
                      {printed.seen}
                      {printed.fresh && (
                        <span key={index} className={styles.freshOut}>
                          {printed.fresh}
                        </span>
                      )}
                    </pre>
                  ) : (
                    <p className={styles.hint}>(chưa in gì)</p>
                  )}
                  {output.stderr && <pre className={styles.stderr}>{output.stderr}</pre>}
                  {doc.stdoutTruncated && (
                    <p className={styles.hint}>
                      … đầu ra vượt {doc.limits.maxOutputChars.toLocaleString('vi-VN')} ký tự nên
                      phần sau không được giữ.
                    </p>
                  )}
                  {doc.error?.traceback && (
                    <details className={styles.detail} open>
                      <summary>Traceback</summary>
                      <pre className={styles.stderr}>{doc.error.traceback}</pre>
                    </details>
                  )}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
