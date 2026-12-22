import { useId } from 'react';

import { ART, COVER_H, COVER_W, coverArt } from './cover-art';

export interface CoverDrawingProps {
  slug: string;
  stageCount: number;
  /** Chỉ số (từ 0) của các chặng đã xong: mảnh tương ứng dát vàng. */
  doneStages?: number[];
  /** Cắt sát hình (tranh in trong ruột sách), thay vì giữ khung cả tấm bìa. */
  crop?: boolean;
  /** Chỉ số chặng cần chỉ ra ở trang mở chặng; các mảnh khác lùi xuống. */
  spotlight?: number;
  className?: string;
}

/** Tranh bìa, và cũng là hình nhỏ ở trang mở chặng ("bạn đang ở khúc này"). Trang trí: mọi thông tin đều có bằng chữ. */
export function CoverDrawing({ slug, stageCount, doneStages = [], crop = false, spotlight, className }: CoverDrawingProps) {
  const art = coverArt(slug, stageCount);
  const id = useId().replace(/[^\w-]/g, '');
  const done = new Set(doneStages);
  const viewBox = crop
    ? `${ART.left - 34} ${ART.top - 52} ${ART.right - ART.left + 68} ${ART.bottom - ART.top + 84}`
    : `0 0 ${COVER_W} ${COVER_H}`;
  // Mảnh lùi xuống pha ĐẶC với màu giấy, không dùng opacity: đĩa và vòng đồng mức chồng lên nhau, trong suốt thì mảnh dưới
  // lộ qua và không còn đọc được mảnh nào đang được chỉ.
  const paint = (i: number, foil: string, print: string) => {
    const colour = done.has(i) ? foil : print;
    if (spotlight === undefined || spotlight === i) return colour === 'var(--bs-foil)' ? `url(#${id}v)` : colour;
    return `color-mix(in srgb, ${colour} 28%, var(--bs-paper))`;
  };
  const ink = (i: number) => paint(i, 'var(--bs-foil)', 'var(--bs-print)');
  const inkDeep = (i: number) => paint(i, 'var(--bs-foil-deep)', 'var(--bs-print-deep)');

  return (
    <svg className={className} viewBox={viewBox} preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
      <defs>
        {/* Theo khung toạ độ của tranh, không theo từng mảnh: ánh vàng chạy liền qua mọi mảnh, và nét ngang vẫn có màu. */}
        <linearGradient id={`${id}v`} gradientUnits="userSpaceOnUse" x1={ART.left} y1={ART.top} x2={ART.right} y2={ART.bottom}>
          <stop offset="0" stopColor="var(--bs-foil-hi)" />
          <stop offset="0.28" stopColor="var(--bs-foil)" />
          <stop offset="0.5" stopColor="var(--bs-foil-hi)" />
          <stop offset="0.74" stopColor="var(--bs-foil)" />
          <stop offset="1" stopColor="var(--bs-foil-hi)" />
        </linearGradient>
      </defs>

      {art.kind === 'snake' && (
        <g fill="none">
          {art.pieces.map((d, i) => (
            <g key={d}>
              <path d={d} stroke={ink(i)} strokeWidth={art.body} strokeLinecap={i === 0 ? 'round' : 'butt'} />
              {/* Vảy: vạch ngắn giữa sống lưng, cùng nhịp với dấu thụt lề. */}
              <path d={d} stroke={inkDeep(i)} strokeWidth={art.body * 0.34} strokeDasharray="5 15" strokeDashoffset="-12" />
            </g>
          ))}
          <g
            transform={`translate(${art.head.x} ${art.head.y}) scale(${art.head.dir} 1)`}
          >
            <path d="M58 0h26m-9 0l12-9m-12 9l12 9" stroke="var(--bs-tongue)" strokeWidth="5" strokeLinecap="round" />
            <path
              d={`M-1 ${-art.body / 2}C16 ${-art.body * 0.9} 62 ${-art.body * 0.8} 64 0C62 ${art.body * 0.8} 16 ${art.body * 0.9} -1 ${art.body / 2}Z`}
              fill={ink(art.pieces.length - 1)}
            />
            <circle cx="36" cy={-art.body * 0.18} r="5.5" fill="var(--bs-cover-deep)" />
          </g>
        </g>
      )}

      {art.kind === 'stack' &&
        art.pieces.map((p, i) => (
          <g key={p.y}>
            <path
              d={`M${p.cx - art.rx} ${p.y}v${art.thick}a${art.rx} ${art.ry} 0 0 0 ${art.rx * 2} 0v${-art.thick}z`}
              fill={inkDeep(i)}
            />
            <ellipse cx={p.cx} cy={p.y} rx={art.rx} ry={art.ry} fill={ink(i)} />
            {i === art.pieces.length - 1 && (
              <ellipse cx={p.cx} cy={p.y} rx={art.rx * 0.62} ry={art.ry * 0.56} fill="none" stroke={inkDeep(i)} strokeWidth="5" />
            )}
          </g>
        ))}

      {art.kind === 'tree' && (
        <>
          {art.pieces.map((p, i) => {
            const cha = p.parent === null ? null : art.pieces[p.parent];
            if (!cha) return null;
            const x = p.x + p.w / 2;
            const x0 = cha.x + cha.w / 2;
            const y0 = cha.y + cha.h;
            return (
              <path
                key={`${x}-${p.y}`}
                d={`M${x0} ${y0}C${x0} ${y0 + 36} ${x} ${p.y - 36} ${x} ${p.y}`}
                fill="none"
                stroke={inkDeep(i)}
                strokeWidth="6"
              />
            );
          })}
          {art.pieces.map((p, i) => (
            <g key={`${p.x}-${p.y}`}>
              <rect x={p.x} y={p.y} width={p.w} height={p.h} rx="9" fill={ink(i)} />
              {p.h > 100
                ? [24, 46, 68, 90].map((dy) => (
                    <path key={dy} d={`M${p.x + 11} ${p.y + dy}h${p.w - 22}`} stroke={inkDeep(i)} strokeWidth="6" strokeLinecap="round" />
                  ))
                : Array.from({ length: p.keys }, (_, k) => (
                    <rect
                      key={k}
                      x={p.x + (p.w / p.keys) * (k + 0.5) - 13}
                      y={p.y + p.h / 2 - 11}
                      width="26"
                      height="22"
                      rx="5"
                      fill={inkDeep(i)}
                    />
                  ))}
            </g>
          ))}
        </>
      )}

      {art.kind === 'contour' && (
        <>
          {art.pieces.map((d, i) => (
            <path
              key={d.slice(0, 24)}
              d={d}
              fill={i % 2 === 0 ? inkDeep(i) : ink(i)}
              stroke={done.has(i) ? 'var(--bs-foil-hi)' : 'none'}
              strokeWidth="4"
            />
          ))}
          <path
            d={`M${art.descent.map((p) => `${p.x} ${p.y}`).join('L')}`}
            fill="none"
            stroke="var(--bs-ink)"
            strokeWidth="5"
            strokeLinejoin="round"
            strokeDasharray="1 13"
            strokeLinecap="round"
          />
          {art.descent.map((p, i) => (
            <circle key={p.x} cx={p.x} cy={p.y} r={i === art.descent.length - 1 ? 14 : 8} fill="var(--bs-ink)" />
          ))}
        </>
      )}
    </svg>
  );
}
