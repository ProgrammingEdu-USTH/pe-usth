import type { Duong, OBai } from '@/lib/ho-so/duong-hoc';

import css from './ho-so.module.css';

const CHU_GIAI: [OBai, string][] = [
  ['can-on', 'cần ôn lại'], ['xong', 'đã học'], ['cho-thay', 'câu trả lời cho thấy bạn đã biết'], ['khai', 'bạn nói đã biết'], ['con', 'chưa học'],
];

/** Con đường tới mục tiêu: mỗi ô là một bài thật. Trả lời đúng thì lá cờ dời lên, không ô nào biến mất. */
export default function DuongView({ duong }: { duong: Duong }) {
  const co = new Set(duong.phan.flatMap((p) => p.bai.map((b) => b.o)));
  const { loai } = duong.tiep;
  const nhan = loai === 'on-lai' ? 'Ôn lại' : loai === 'quay-lai' ? 'Quay lại' : co.has('xong') ? 'Học tiếp' : 'Bắt đầu';
  return (
    <section className={css.duong} aria-labelledby="duong-cua-ban">
      <h3 id="duong-cua-ban">Đường của bạn <small>{duong.tong} bài</small></h3>
      <ol>
        {duong.phan.map((p, i) => {
          const xong = p.bai.filter((b) => b.o === 'xong').length;
          return (
            <li key={i} data-co={p.batDau || undefined}>
              <span className={css.tenPhan}>{p.ten}{p.batDau && <b>{nhan}</b>}</span>
              <small>{xong > 0 ? `${xong} trên ${p.bai.length} bài` : `${p.bai.length} bài`}</small>
              <span className={css.cacO} aria-hidden="true">
                {p.bai.map((b) => <i key={b.ma} data-o={b.o} data-co={b.batDau || undefined} />)}
              </span>
            </li>
          );
        })}
      </ol>
      {co.size > 1 && (
        <ul className={css.chuGiai} aria-label="Màu của các ô">
          {CHU_GIAI.filter(([o]) => co.has(o)).map(([o, chu]) => <li key={o}><i data-o={o} />{chu}</li>)}
        </ul>
      )}
    </section>
  );
}
