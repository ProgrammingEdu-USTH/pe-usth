import { useId } from 'react';

import { ART, coverArt, type Mark } from './cover-art';

/** Viền kép khoét góc, cùng kiểu với viền nhũ trên bìa. */
const FRAME_BOX = { left: ART.left - 28, top: ART.top - 28, right: ART.right + 28, bottom: ART.bottom + 28 };
const frame = (o: number, r: number) => {
  const [l, t, rr, b] = [FRAME_BOX.left + o, FRAME_BOX.top + o, FRAME_BOX.right - o, FRAME_BOX.bottom - o];
  return `M${l + r} ${t}H${rr - r}A${r} ${r} 0 0 0 ${rr} ${t + r}V${b - r}A${r} ${r} 0 0 0 ${rr - r} ${b}H${l + r}A${r} ${r} 0 0 0 ${l} ${b - r}V${t + r}A${r} ${r} 0 0 0 ${l + r} ${t}z`;
};
const VIEW = `${FRAME_BOX.left - 4} ${FRAME_BOX.top - 4} ${FRAME_BOX.right - FRAME_BOX.left + 8} ${FRAME_BOX.bottom - FRAME_BOX.top + 8}`;

const draw = (marks: Mark[], ink: string, ground: string) =>
  marks.map((m) => {
    const colour = m.cut ? ground : ink;
    return m.w ? (
      <path key={m.d} d={m.d} fill="none" stroke={colour} strokeWidth={m.w} strokeLinejoin="round" />
    ) : (
      <path key={m.d} d={m.d} fill={colour} />
    );
  });

export interface CoverDrawingProps {
  slug: string;
  stageCount: number;
  /** Chỉ số (từ 0) của các chặng đã xong. */
  doneStages?: number[];
  /** Chặng cần chỉ ra ở trang mở chặng; các mảnh khác lùi xuống. */
  spotlight?: number;
  className?: string;
}

/** Tranh của khoá in trong trang giấy ("bạn đang ở mảnh này"). Trang trí: mọi thông tin đều có bằng chữ cạnh đó. */
export function CoverDrawing({ slug, stageCount, doneStages = [], spotlight, className }: CoverDrawingProps) {
  const done = new Set(doneStages);
  const ink = (i: number) => {
    const colour = done.has(i) ? 'var(--bs-foil-deep)' : 'var(--bs-primary-text)';
    // Pha ĐẶC với màu giấy, không dùng opacity: nét chồng nhau mà trong suốt thì chỗ chồng đậm lên thành vệt.
    return spotlight === undefined || spotlight === i ? colour : `color-mix(in srgb, ${colour} 26%, var(--bs-paper))`;
  };
  return (
    <svg className={className} viewBox={VIEW} aria-hidden="true" focusable="false">
      {coverArt(slug, stageCount).pieces.map((marks, i) => (
        <g key={i}>{draw(marks, ink(i), 'var(--bs-paper)')}</g>
      ))}
      <g fill="none" stroke="var(--bs-paper-border)">
        <path d={frame(0, 24)} strokeWidth="4" />
        <path d={frame(10, 22)} strokeWidth="1.8" />
      </g>
    </svg>
  );
}

/** Lớp nhũ vàng đè lên tranh bìa, chỉ lộ ra ở mảnh của chặng đã xong; viền mực của ảnh bên dưới vẫn còn nguyên. */
export function GoldPieces({
  slug,
  stageCount,
  doneStages,
  className,
}: {
  slug: string;
  stageCount: number;
  doneStages: number[];
  className?: string;
}) {
  const id = useId().replace(/[^\w-]/g, '');
  const { pieces } = coverArt(slug, stageCount);
  return (
    <svg className={className} viewBox="0 0 651 900" aria-hidden="true" focusable="false">
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="651" height="900">
        {doneStages.map((i) => (
          <g key={i}>{draw(pieces[i] ?? [], '#fff', '#000')}</g>
        ))}
      </mask>
      <linearGradient id={`${id}v`} x1="0" y1="0" x2="1" y2="1">
        {['hi', '', 'hi', '', 'hi'].map((tone, i) => (
          <stop key={i} offset={`${i * 25}%`} stopColor={`var(--bs-foil${tone && `-${tone}`})`} />
        ))}
      </linearGradient>
      <rect width="651" height="900" fill={`url(#${id}v)`} mask={`url(#${id})`} />
    </svg>
  );
}
