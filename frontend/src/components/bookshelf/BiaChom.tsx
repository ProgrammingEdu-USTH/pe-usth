import { useId } from 'react';

import type { HinhBia } from '@/lib/dai-thien-van/bia-chom';

/** Sao bốn cánh cong ở bốn góc khung (cùng tay vẽ với bìa tĩnh đã duyệt ở TV-08). */
const GOC_SAO = [
  [74, 46],
  [550, 46],
  [74, 840],
  [550, 840],
] as const;
const sao4 = (x: number, y: number) => `M${x} ${y - 15}Q${x + 3} ${y - 3} ${x + 15} ${y}Q${x + 3} ${y + 3} ${x} ${y + 15}Q${x - 3} ${y + 3} ${x - 15} ${y}Q${x - 3} ${y - 3} ${x} ${y - 15}Z`;
/** Mép bìa trước: góc bo 18. */
const MEP_BIA = 'M18 0H580a18 18 0 0 1 18 18V868a18 18 0 0 1-18 18H18A18 18 0 0 1 0 868V18A18 18 0 0 1 18 0Z';

/**
 * Bìa sách của một khoá, vẽ bằng SVG từ hình chòm của chính khoá (xem `bia-chom.ts`). Khung 651 × 900 trùng ảnh lofi
 * nên mặt chữ (`.coverFace`) và tỉ lệ bìa giữ nguyên.
 *
 * KHÔNG có chữ trong SVG: tên khoá và nhãn "PY · 11 HỌC PHẦN" là chữ thật của `BookCoverArt`, nằm trên tấm nhãn (y 464 →
 * 688) và dải đuôi (y 700 → 806) mà tranh chừa sẵn. Chữ thật phóng được 200% và đọc được bằng trình đọc màn hình;
 * SVG chỉ là hình nên ẩn khỏi cây truy cập.
 *
 * Mã định danh gradient lấy từ `useId`: cuốn bay ra giữa màn là bản sao thứ hai của cùng bìa trong một tài liệu.
 */
export function BiaChom({ bia }: { bia: HinhBia }) {
  const id = useId().replace(/[^\w-]/g, '');
  const [sang, giua, sau] = bia.da;
  const da = `da${id}`;
  const giay = `giay${id}`;
  const nguc = `nguc${id}`;
  const kep = `kep${id}`;
  return (
    <svg
      data-bia-chom=""
      viewBox="0 0 651 900"
      aria-hidden="true"
      focusable="false"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
    >
      <defs>
        <linearGradient id={da} x1="0" y1="0" x2=".8" y2="1">
          <stop offset="0" stopColor={sang} />
          <stop offset=".45" stopColor={giua} />
          <stop offset="1" stopColor={sau} />
        </linearGradient>
        <radialGradient id={nguc} cx=".22" cy=".16" r=".75">
          <stop offset="0" stopColor="#fff" stopOpacity=".09" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={giay} x1="0" x2="1">
          <stop offset="0" stopColor="#EFE3C2" />
          <stop offset="1" stopColor="#BFAE84" />
        </linearGradient>
        <clipPath id={kep}>
          <path d={MEP_BIA} />
        </clipPath>
      </defs>
      {/* bìa sau, gáy giấy, bìa trước */}
      <rect x="30" y="16" width="610" height="874" rx="16" fill={sau} />
      <rect x="586" y="30" width="44" height="846" rx="3" fill={`url(#${giay})`} />
      <path d="M600 34V872M609 34V872M618 34V872" stroke="#6B5530" strokeWidth="1.4" opacity=".35" />
      <path d={MEP_BIA} fill={`url(#${da})`} />
      <g clipPath={`url(#${kep})`}>
        <rect width="44" height="886" fill={sau} opacity=".5" />
        <path d={MEP_BIA} fill={`url(#${nguc})`} />
      </g>
      <path d="M45 10V876" stroke={sau} strokeWidth="4" />
      <path d="M50 10V876" stroke="#fff" strokeWidth="2" opacity=".07" />
      <path d={MEP_BIA} fill="none" stroke={sau} strokeWidth="3" />
      {/* khung đồng hai nét + nét chìm */}
      <rect x="74" y="46" width="476" height="794" rx="4" fill="none" stroke="#C9A646" strokeWidth="3.5" />
      <rect x="87" y="59" width="450" height="768" rx="3" fill="none" stroke="#C9A646" strokeWidth="1.4" opacity=".85" />
      <rect x="100" y="72" width="424" height="742" rx="3" fill="none" stroke={sau} strokeWidth="2" opacity=".8" />
      {GOC_SAO.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="12" fill={giua} />
          <path d={sao4(x, y)} fill="#E6C765" />
        </g>
      ))}
      {/* chòm: chấm của từng bài, nét nối, nét đứt, tâm cụm, rồi các sao */}
      <g data-bia-cham="">
        {bia.cham.map((c, i) => (
          <circle key={i} cx={c.cx} cy={c.cy} r="1.6" fill={c.xong ? '#F2C46D' : '#FFF6DA'} fillOpacity={c.xong ? 0.95 : 0.35} data-xong={c.xong ? '' : undefined} />
        ))}
      </g>
      {bia.canh.map((l, i) => (
        <line key={`c${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="#FFF6DA" strokeOpacity=".55" strokeWidth="1.6" />
      ))}
      {bia.net.map((l, i) => (
        <line key={`n${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={bia.mau} strokeOpacity=".8" strokeWidth="1.6" strokeDasharray="5 7" />
      ))}
      {bia.tam.map((t, i) => (
        <path key={`t${i}`} d={`M${t.cx - 9} ${t.cy}h18M${t.cx} ${t.cy - 9}v18`} stroke={bia.mau} strokeWidth="2.4" />
      ))}
      {bia.sao.map((s, i) => (
        <g key={`s${i}`}>
          <circle cx={s.cx} cy={s.cy} r={Math.round(s.r * 22) / 10} fill={bia.mau} opacity=".18" />
          <circle cx={s.cx} cy={s.cy} r={s.r} fill={bia.mau} />
          <circle cx={s.cx} cy={s.cy} r={Math.round(s.r * 45) / 100} fill="#FFF6DA" />
        </g>
      ))}
      {/* tấm nhãn đặt tên khoá, và dải đuôi đặt nhãn "PY · 11 HỌC PHẦN" */}
      <rect x="108" y="464" width="408" height="224" rx="10" fill={sau} stroke="#C9A646" strokeWidth="2.2" />
      <rect x="113" y="469" width="398" height="214" rx="7" fill="none" stroke="#E6C765" strokeWidth="1" opacity=".35" />
      <rect x="46" y="700" width="552" height="106" fill={sau} />
      <path d="M46 700H598M46 806H598" stroke="#C9A646" strokeWidth="2.2" />
    </svg>
  );
}
