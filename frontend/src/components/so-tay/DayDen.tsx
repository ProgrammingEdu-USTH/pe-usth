import type { CSSProperties } from 'react';

import css from './so-tay.module.css';

export type BaiDen = { ma: string; no: number; ten: string };

const MOI_NHIP = 6;
/** Độ võng của một nhịp dây, 0 ở hai đầu và 1 ở giữa: bóng treo đúng trên dây ở mọi bề rộng. */
const vong = (i: number) => { const t = (i + 0.5) / MOI_NHIP; return 4 * t * (1 - t); };

/**
 * Bài đã đi qua: mỗi bài một bóng đèn, học xong thì sáng và không bao giờ tắt. Ba nhịp sáu bóng, máy tính xếp ngang, điện
 * thoại xếp chồng, để bóng nào cũng là một liên kết đủ to cho ngón tay.
 */
export default function DayDen({ bai, xong, ke }: { bai: readonly BaiDen[]; xong: ReadonlySet<string>; /** Bài đang được mời học. */ ke: string | null }) {
  const nhip = Array.from({ length: Math.ceil(bai.length / MOI_NHIP) }, (_, i) => bai.slice(i * MOI_NHIP, (i + 1) * MOI_NHIP));
  return (
    <div className={css.day}>
      {nhip.map((ds, i) => (
        <div className={css.nhip} key={ds[0].ma}>
          <svg viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0Q50 40 100 0" vectorEffect="non-scaling-stroke" />
          </svg>
          <ol start={i * MOI_NHIP + 1}>
            {ds.map((b, j) => (
              <li key={b.ma} style={{ '--vong': vong(j) } as CSSProperties}>
                <a href={`/lesson/python_advanced?lesson=${b.no - 1}`} data-sang={xong.has(b.ma) || undefined} data-ke={b.ma === ke || undefined}
                  title={b.ten} aria-label={`Bài ${b.no}: ${b.ten}${xong.has(b.ma) ? ', đã học xong' : ''}${b.ma === ke ? ', nên học tiếp' : ''}`}>
                  <i aria-hidden="true" />
                  <span aria-hidden="true">{b.no}</span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
