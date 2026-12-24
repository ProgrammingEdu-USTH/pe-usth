import { useState, type CSSProperties } from 'react';

import { withInlineCode } from '@/lib/inline-code';

import styles from './exercises.module.css';

export interface RecapStat {
  icon: string;
  value: string;
  label: string;
}

export interface RecapProps {
  xpLabel: string;
  title: string;
  description: string;
  stats: RecapStat[];
  facts: string[];
  onFinish: () => void;
  finishLabel?: string;
  finishDisabled?: boolean;
  extra?: React.ReactNode;
  hoiTruoc?: { daViet: boolean; onNop: (chu: string) => void };
  soSao?: number;
}

function OHoiTuong({ onNop }: { onNop: (chu: string) => void }) {
  const [chu, setChu] = useState('');
  return (
    <form
      className={styles.recapLeft}
      onSubmit={(e) => {
        e.preventDefault();
        if (chu.trim()) onNop(chu.trim());
      }}
    >
      <div className={styles.recapEyebrow}>
        <span aria-hidden="true">🧠</span> TRƯỚC KHI XEM TÓM TẮT
      </div>
      <p className={styles.recapLead}>
        Không nhìn lại bài: viết 1–2 câu bạn nhớ được. Nhớ lại được bao nhiêu
        không quan trọng — chính việc cố nhớ mới làm kiến thức ở lại. Phần tóm
        tắt hiện ra ngay sau đó, và không ai chấm câu bạn viết.
      </p>
      <textarea
        value={chu}
        onChange={(e) => setChu(e.target.value)}
        rows={3}
        aria-label="Viết lại thứ bạn nhớ được từ bài này"
        placeholder="Bài này dạy…"
        className={styles.recapInput}
      />
      <button
        type="submit"
        disabled={!chu.trim()}
        className={styles.recapGo}
      >
        Xem tóm tắt
      </button>
    </form>
  );
}

export default function Recap({
  xpLabel,
  title,
  description,
  stats,
  facts,
  onFinish,
  finishLabel = 'Hoàn thành\u00a0✓',
  finishDisabled,
  extra,
  hoiTruoc,
  soSao,
}: RecapProps) {
  return (
    <div className={styles.recapRoot} data-gh-pair="">
      <span
        className={styles.recapXp}
      >
        <span aria-hidden="true">💎</span> {xpLabel} <span aria-hidden="true">✨</span>
      </span>
      <h2 className={styles.recapTitle}>{title}</h2>
      <p className={styles.recapDesc}>{description}</p>
      <div className={styles.recapStats} style={{ gridTemplateColumns: `repeat(${stats.length}, 1fr)` }}>
        {stats.map((s, i) => (
          <div key={i} className={styles.recapStat}>
            <div className={styles.recapStatIcon} aria-hidden="true">{s.icon}</div>
            <div className={styles.recapStatValue}>{s.value}</div>
            <div className={styles.recapStatLabel}>{s.label}</div>
          </div>
        ))}
      </div>
      {soSao !== undefined && soSao > 1 && (
        <div className={styles.recapChom} aria-hidden="true">
          <i className={styles.recapChomNoi} />
          {Array.from({ length: Math.min(soSao, 24) }, (_, k) => (
            <i key={k} className={styles.recapSao} style={{ '--tv-i': k } as CSSProperties} />
          ))}
        </div>
      )}
      <div data-gh-right="">
      {hoiTruoc && !hoiTruoc.daViet ? (
        <OHoiTuong onNop={hoiTruoc.onNop} />
      ) : (
      <div className={styles.recapLeft}>
        <div className={styles.recapEyebrow}>
          <span aria-hidden="true">📖</span> KIẾN THỨC CỐT LÕI ĐÃ HỌC
        </div>
        <ul className={styles.recapFactList}>
          {facts.map((f, i) => (
            <li key={i} className={styles.recapFact}>
              <span aria-hidden="true" className={styles.recapTick}>✓</span>
              <span>{withInlineCode(f)}</span>
            </li>
          ))}
        </ul>
      </div>
      )}

      {extra}
      <button
        type="button"
        onClick={onFinish}
        disabled={finishDisabled}
        className={styles.recapFinish}
      >
        {finishLabel}
      </button>
      </div>
    </div>
  );
}
