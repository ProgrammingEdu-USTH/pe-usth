import type { BaiNut } from '@/lib/lo-trinh/tong';
import { viTriDung, type DeOn, type KetQuaCham } from '@/lib/review-quiz';
import { tachDeVaCode } from '@/lib/studio-lesson';

import styles from './lo-trinh.module.css';

/** Các câu của một đề, và đáp án kèm lời giải thích sau khi máy chủ chấm. */
export default function CacCauHoi({
  de,
  chon,
  onChon,
  ketQua,
  khoa,
}: {
  de: DeOn;
  chon: Array<number | null>;
  onChon: (cau: number, phuongAn: number) => void;
  ketQua: KetQuaCham | null;
  khoa: boolean;
}) {
  return de.cauHoi.map((q, i) => {
    const ct = ketQua?.chiTiet[i];
    const dung = ct ? viTriDung(ct.correct, q.options) : null;
    const { de: deBai, code } = tachDeVaCode(q.question);
    return (
      <div className={styles.ktCau} key={`${q.index}-${i}`}>
        <p className={styles.ktDeBai}>
          <span>
            Câu {i + 1}/{de.cauHoi.length}
          </span>
          {deBai}
        </p>
        {code && (
          <pre className={styles.ktMa} tabIndex={0}>
            <code>{code}</code>
          </pre>
        )}
        <div role="group" aria-label={`Câu ${i + 1}`} className={styles.ktPhuongAn}>
          {q.options.map((o, j) => {
            const daChon = chon[i] === j;
            const lop = [styles.ktChon, ketQua ? (dung === j ? styles.ktDung : daChon ? styles.ktSai : '') : daChon ? styles.ktDaChon : ''];
            return (
              <label
                className={lop.join(' ')}
                key={j}
                data-kt={ketQua ? (dung === j ? 'dung' : daChon ? 'sai' : undefined) : undefined}
              >
                <input
                  type="radio"
                  name={`kt-${de.quizId}-${i}`}
                  checked={daChon}
                  disabled={Boolean(ketQua) || khoa}
                  onChange={() => onChon(i, j)}
                />
                <span>{o}</span>
              </label>
            );
          })}
        </div>
        {ct?.giaiThich && <p className={styles.ktGiaiThich}>{ct.giaiThich}</p>}
      </div>
    );
  });
}

/** Những bài mà câu sai hỏi tới. Rỗng khi máy chủ bản cũ chưa gửi mã bài, khi đó không hiện gì. */
export function NenMoLai({ ketQua, bai }: { ketQua: KetQuaCham; bai: readonly BaiNut[] }) {
  const sai = new Set(ketQua.chiTiet.filter((c) => !c.dung).map((c) => c.maBai));
  const moLai = bai.filter((b) => sai.has(b.code));
  if (!moLai.length) return null;
  return (
    <div className={styles.ktMoLai}>
      <b>Nên mở lại, theo những câu bạn vừa sai:</b>
      <ul>
        {moLai.map((b) => (
          <li key={b.code}>
            <a href={b.href}>{b.ten}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
