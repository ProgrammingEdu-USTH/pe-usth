'use client';

import { useEffect, useId, useRef, useState } from 'react';

import CodeKeys from '@/components/code-input/CodeKeys';
import { useCodeTyping } from '@/components/code-input/use-code-typing';
import { doCuonKetQua } from '@/lib/ide-output-scroll';
import { tamNhin } from '@/lib/keo-vao-man';
import { NHAN_KET_QUA_CU } from '@/lib/run-freshness';

import styles from './exercises.module.css';
import Console, { ConsoleLine } from './Console';

export interface SandboxTestRow {
  label: string;
  detail?: string;
  status: 'pass' | 'fail' | 'pending';
}

export interface SandboxEditorProps {
  filename?: string;
  langTag?: string;
  code: string;
  onCodeChange: (code: string) => void;
  running: boolean;
  onRun: () => void;
  onStop: () => void;
  onShowSolution?: () => void;
  onRestoreMine?: () => void;
  consoleLines: ConsoleLine[] | null;
  consoleMeta?: string;
  figures?: string[];
  tests: SandboxTestRow[];
  stale?: boolean;
  disabled?: boolean;
  placeholder?: string;
  noTestsHint?: string;
  coCuon?: boolean;
}

const STATUS_STYLE: Record<SandboxTestRow['status'], { bg: string; text: string; label: string }> = {
  pass: { bg: 'var(--st-ok-bg)', text: 'var(--st-ok-text)', label: '✓ Đạt' },
  fail: { bg: 'var(--st-err-bg)', text: 'var(--st-err-text)', label: '✕ Chưa đạt' },
  pending: { bg: 'var(--edu-card-bg)', text: 'var(--edu-t3)', label: '• Chưa chạy' },
};

export default function SandboxEditor({
  filename = 'solution.py',
  langTag = 'CPython',
  code,
  onCodeChange,
  running,
  onRun,
  onStop,
  onShowSolution,
  onRestoreMine,
  consoleLines,
  consoleMeta,
  figures,
  tests,
  stale,
  disabled,
  placeholder,
  noTestsHint = 'Bài này không có ca kiểm thử tự động',
  coCuon = true,
}: SandboxEditorProps) {
  const passed = tests.filter((t) => t.status === 'pass').length;
  const truot = tests.find((t) => t.status === 'fail');
  const coLoi = Boolean(consoleLines?.some((l) => l.tone === 'err'));
  const hintId = useId();
  const [tabEscapes, setTabEscapes] = useState(false);
  const codeRef = useRef<HTMLTextAreaElement>(null);
  useCodeTyping(codeRef);

  const ketQuaRef = useRef<HTMLDivElement>(null);
  const dangChayRef = useRef(false);
  const choHinhRef = useRef(false);
  const hinhRef = useRef<HTMLImageElement>(null);
  const cuonToiKetQua = () => {
    const el = ketQuaRef.current;
    if (!el) return;
    const hinh = hinhRef.current;
    const nguong = hinh?.complete && hinh.naturalHeight
      ? hinh.getBoundingClientRect().bottom - el.getBoundingClientRect().top
      : undefined;
    const thanhDuoi = document.querySelector('[data-thanh-duoi]');
    const caoThay = thanhDuoi ? thanhDuoi.getBoundingClientRect().top : window.innerHeight;
    const r = el.getBoundingClientRect();
    let delta = doCuonKetQua(r.top, r.bottom, caoThay, nguong);
    if (truot || coLoi) delta = Math.min(delta, r.top - tamNhin().tren);
    if (delta <= 0) return;
    const giamChuyenDong = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: delta, behavior: giamChuyenDong ? 'auto' : 'smooth' });
  };
  useEffect(() => {
    const vuaXong = dangChayRef.current && !running;
    dangChayRef.current = running;
    if (running) choHinhRef.current = true;
    if (vuaXong && coCuon) cuonToiKetQua();
  }, [running, coCuon]);

  return (
    <div>
      <div className={styles.codeCard}>
        <div className={styles.codeHeader}>
          <div className={styles.dots}><i /><i /><i /></div>
          <span className={styles.filename}>{filename}</span>
          <span className={styles.langTag}>{langTag}</span>
        </div>
        <textarea
          ref={codeRef}
          className={styles.codeBody}
          aria-label="Trình soạn mã Python"
          aria-describedby={hintId}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          placeholder={placeholder}
          value={code}
          disabled={disabled}
          onChange={(e) => onCodeChange(e.target.value)}
          style={{
            width: '100%',
            resize: 'vertical',
            border: 0,
            color: 'var(--st-syn-plain)',
            background: 'transparent',
            fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
            lineHeight: 1.7,
            tabSize: 4,
          }}
          onBlur={() => setTabEscapes(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setTabEscapes(true);
              return;
            }
            if (e.key !== 'Tab') {
              if (tabEscapes) setTabEscapes(false);
              return;
            }
            if (e.shiftKey || tabEscapes) {
              setTabEscapes(false);
              return;
            }
            e.preventDefault();
            const el = e.currentTarget;
            const at = el.selectionStart;
            onCodeChange(code.slice(0, at) + '    ' + code.slice(el.selectionEnd));
            requestAnimationFrame(() => el.setSelectionRange(at + 4, at + 4));
          }}
        />
        <CodeKeys target={codeRef} disabled={disabled} />
      </div>
      <div className={styles.runRow}>
        <button
          type="button"
          className={styles.runBtn}
          onClick={() => {
            if (running) return onStop();
            codeRef.current?.blur();
            onRun();
          }}
          disabled={disabled}
        >
          <span aria-hidden="true">{running ? '■' : '▶'}</span> {running ? 'Dừng' : 'Chạy thử'}
        </button>
        {onShowSolution && (
          <button type="button" className={styles.chip} onClick={onShowSolution}>
            Xem lời giải mẫu
          </button>
        )}
        {onRestoreMine && (
          <button type="button" className={styles.chip} onClick={onRestoreMine}>
            ↩ Lấy lại mã của tôi
          </button>
        )}
        <span className={styles.runHint} role="status">
          {tests.length ? `${passed}/${tests.length} ca kiểm thử đạt` : noTestsHint}
        </span>
      </div>
      <p id={hintId} className={styles.editorHint} role="status">
        {tabEscapes
          ? 'Đã nhả Tab: nhấn Tab để chuyển ra khỏi trình soạn mã.'
          : 'Tab thụt lề 4 dấu cách. Nhấn Escape rồi Tab để chuyển ra khỏi trình soạn mã; Shift+Tab lùi về điều khiển trước.'}
      </p>


      {stale && (
        <p className={styles.staleNotice} role="status">
          <span aria-hidden="true">⟳ </span>
          {NHAN_KET_QUA_CU}
        </p>
      )}

      <div ref={ketQuaRef} className={stale ? styles.staleResult : undefined}>
        {truot && !coLoi && !running && (
          <p className={styles.failSummary}>
            <strong>
              Đạt {passed}/{tests.length} ca.
            </strong>{' '}
            {truot.label}{truot.detail ? `: ${truot.detail}` : ''}
          </p>
        )}
        <Console
          title="KẾT QUẢ CHẠY"
          meta={consoleMeta}
          running={running}
          lines={consoleLines}
          placeholder={`Bấm "Chạy thử" để thực thi ${filename} ngay trong trình duyệt.`}
        />

        {!!figures?.length && (
          <div style={{ marginTop: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--edu-t3)', marginBottom: 8, letterSpacing: '.04em' }}>
              {figures.length > 1 ? `${figures.length} HÌNH VỪA VẼ` : 'HÌNH VỪA VẼ'}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {figures.map((png, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={i}
                  src={`data:image/png;base64,${png}`}
                  ref={i === 0 ? hinhRef : undefined}
                  onLoad={
                    i === 0
                      ? () => {
                          if (!choHinhRef.current) return;
                          choHinhRef.current = false;
                          cuonToiKetQua();
                        }
                      : undefined
                  }
                  alt={figures.length > 1 ? `Hình ${i + 1} do chương trình vừa vẽ` : 'Hình do chương trình vừa vẽ'}
                  style={{
                    maxWidth: '100%',
                    background: '#fff',
                    borderRadius: 8,
                    border: '1px solid var(--edu-line, rgba(0,0,0,.12))',
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {tests.length > 0 && (
          <div style={{ marginTop: 16, background: 'var(--edu-card-bg)', borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--edu-t1)', marginBottom: 10 }}>
              Kiểm thử &nbsp;
              <span style={{ color: 'var(--edu-t3)', fontWeight: 500 }}>
                {passed}/{tests.length} đạt
              </span>
            </div>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 8, listStyle: 'none', margin: 0, padding: 0 }}>
              {tests.map((t, i) => {
                const style = STATUS_STYLE[t.status];
                return (
                  <li
                    key={i}
                    style={{
                      background: 'var(--edu-panel-bg-solid)',
                      border: '1px solid var(--edu-sidebar-border)',
                      borderRadius: 8,
                      padding: '8px 12px',
                      fontSize: 13,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <span style={{ color: 'var(--edu-t1)' }}>{t.label}</span>
                      <span
                        className={styles.testStatus}
                        style={{ background: style.bg, color: style.text }}
                      >
                        {style.label}
                      </span>
                    </div>
                    {t.detail && t.status !== 'pending' && (
                      <div style={{ fontSize: 13, color: 'var(--edu-t2)', marginTop: 4 }}>{t.detail}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
