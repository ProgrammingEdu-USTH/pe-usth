'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { withInlineCode } from '@/lib/inline-code';
import { keoVaoMan } from '@/lib/keo-vao-man';
import { khung } from '@/lib/phim/khung';
import type { Phim } from '@/lib/phim';
import type { Canh } from '@/lib/phim/py01';
import { highlightPython as highlight } from '@/lib/py-highlight';
import type { LessonDraft } from '@/lib/studio-lesson';

import SanKhau from './SanKhau';
import styles from './phim.module.css';

const taiLuc = <T extends { tu: number }>(ds: readonly T[], p: number): number => {
  let i = -1;
  ds.forEach((x, n) => {
    if (p >= x.tu) i = n;
  });
  return i;
};

const IT_DONG = '(prefers-reduced-motion: reduce)';
const nghe = (doi: () => void) => {
  const m = window.matchMedia(IT_DONG);
  m.addEventListener('change', doi);
  return () => m.removeEventListener('change', doi);
};

function DongMa({ ma, chu, sang }: { ma: string; chu?: string; sang: boolean }) {
  const at = sang && chu ? ma.indexOf(chu) : -1;
  if (at < 0 || !chu) return <code data-sang={sang || undefined}>{highlight(ma)}</code>;
  return (
    <code data-sang="">
      {highlight(ma.slice(0, at))}
      <mark>{highlight(chu)}</mark>
      {highlight(ma.slice(at + chu.length))}
    </code>
  );
}

export default function PhimScreen({
  phim,
  draft,
  update,
}: {
  phim: Phim;
  draft: LessonDraft;
  update: (changes: Partial<LessonDraft>) => void;
}) {
  const at = Math.min(draft.phim?.canh ?? 0, phim.canh.length - 1);
  const canh: Canh = phim.canh[at];
  const chon = draft.phim?.chon;
  const hoi = phim.canh.find((x) => x.hoi)!;
  const [luc, setLuc] = useState({ id: canh.id, loi: 0, sang: -1 });
  const now = luc.id === canh.id ? luc : { id: canh.id, loi: 0, sang: taiLuc(canh.sang, 0) };
  const sanRef = useRef<HTMLElement>(null);
  const daVao = useRef(at);
  useEffect(() => {
    if (daVao.current === at) return;
    daVao.current = at;
    keoVaoMan(sanRef.current, { tuDau: true, canThay: 480 });
  }, [at]);

  const itDong = useSyncExternalStore(nghe, () => window.matchMedia(IT_DONG).matches, () => false);
  const loi = itDong ? canh.loi : [canh.loi[now.loi] ?? canh.loi[0]];
  const sang = canh.sang[now.sang];
  const doiCanh = (n: number) => update({ phim: { ...draft.phim, canh: n } });

  return (
    <section ref={sanRef} className={styles.phim} aria-label={`Phim: ${canh.ten}`}>
      <SanKhau
        khoa={canh.id}
        giay={canh.giay}
        moNhan={canh.hoi || canh.id === 'lo-ra' ? 'doanh thu' : undefined}
        onLui={at > 0 ? () => doiCanh(at - 1) : undefined}
        nhan={canh.loi.map((x) => x.cau.replaceAll('`', '')).join(' ')}
        tinh={(p, bo) => khung(canh.id, p, bo)}
        onP={(p) => {
          const l = Math.max(0, taiLuc(canh.loi, p));
          const s = taiLuc(canh.sang, p);
          setLuc((x) => (x.id === canh.id && x.loi === l && x.sang === s ? x : { id: canh.id, loi: l, sang: s }));
        }}
      />
      <div className={styles.ben}>
        <ol className={styles.moc} aria-label="Các cảnh">
          {phim.canh.map((x, i) => (
            <li key={x.id}>
              <button
                type="button"
                aria-label={`Cảnh ${i + 1}: ${x.ten}`}
                aria-current={i === at ? 'step' : undefined}
                data-qua={i < at || undefined}
                disabled={i > at}
                onClick={() => doiCanh(i)}
              />
            </li>
          ))}
        </ol>
        <h2 className={styles.ten}>{canh.ten}</h2>
        <div className={styles.cacLoi} aria-live="polite">
          {loi.map((x) => (
            <p key={x.tu} className={styles.loi} data-ai={x.ai || undefined}>
              {x.ai && <strong>{x.ai}</strong>}
              {withInlineCode(x.cau)}
            </p>
          ))}
        </div>
        {canh.ma.length > 0 && (
          <pre className={styles.ma} aria-label="Mã đang chạy">
            {canh.ma.map((m, i) => (
              <DongMa key={m} ma={m} chu={sang?.chu} sang={sang?.dong === i} />
            ))}
          </pre>
        )}
        {canh.id === 'lo-ra' && chon !== undefined && (
          <p className={styles.dap} role="status">{hoi.hoi!.chon[chon]?.dap}</p>
        )}
        {canh.hoi && (
          <fieldset className={styles.hoi}>
            <legend>{canh.hoi.cau}</legend>
            {canh.hoi.chon.map((x, i) => (
              <button key={x.chu} type="button" onClick={() => update({ phim: { canh: at + 1, chon: i } })}>
                {x.chu}
              </button>
            ))}
          </fieldset>
        )}
      </div>
    </section>
  );
}
