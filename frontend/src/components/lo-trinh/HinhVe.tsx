/**
 * Hình thu nhỏ của thứ người học sẽ vẽ ra ở mỗi bước. Hình của từng phần trong hệ thống nằm ở `lib/lo-trinh/khoi.ts`.
 *
 * Mỗi hình có hai lớp như in tay: mảng màu nằm lệch một chút dưới nét mực. Gốc toạ độ ở giữa hình.
 */
import type { MaBuoc } from '@/lib/lo-trinh/cua-ban';

import styles from './cua-ban.module.css';

type Mau = 'vang' | 'la' | 'da' | 'xanh' | 'do' | 'ngoc' | 'giay';
type Hinh = { to: ReadonlyArray<readonly [Mau, string]>; net: string; manh?: string };

const tron = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const bau = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
const hop = (x: number, y: number, w: number, h: number) => `M${x + 2} ${y}H${x + w - 2}Q${x + w} ${y} ${x + w} ${y + 2}V${y + h - 2}Q${x + w} ${y + h} ${x + w - 2} ${y + h}H${x + 2}Q${x} ${y + h} ${x} ${y + h - 2}V${y + 2}Q${x} ${y} ${x + 2} ${y}z`;
const tru = (x: number, y: number, r: number, h: number) =>
  `M${x - r} ${y - h / 2}c0 ${-r * 0.42} ${2 * r} ${-r * 0.42} ${2 * r} 0v${h}c0 ${r * 0.42} ${-2 * r} ${r * 0.42} ${-2 * r} 0z`;
const vong = (x: number, y: number, r: number) => `M${x - r} ${y}c0 ${r * 0.42} ${2 * r} ${r * 0.42} ${2 * r} 0`;

const VE: Record<MaBuoc, Hinh> = {
  vitri: { to: [['vang', tron(0, 0, 13)], ['giay', hop(-34, -20, 17, 12)], ['giay', hop(17, -20, 17, 12)], ['la', hop(-9, 15, 18, 10)]], net: `${tron(0, 0, 11)}${hop(-34, -20, 17, 12)}${hop(17, -20, 17, 12)}${hop(-9, 16, 18, 9)}M-17 -10l7 5M17 -10l-7 5M0 11v5`, manh: 'M-5 0h10M-30 -14h9M21 -14h9M-5 21h10' },
  usecase: { to: [['vang', bau(12, -12, 17, 8)], ['la', bau(12, 11, 17, 8)]], net: `${bau(12, -12, 17, 8)}${bau(12, 11, 17, 8)}${tron(-24, -10, 5)}M-24 -5v13M-32 -1h16M-24 8l-6 9M-24 8l6 9M-15 -4l9 -6M-15 2l9 6`, manh: 'M5 -12h14M5 11h14' },
  ma: { to: [['ngoc', hop(-14, -15, 28, 28)]], net: `${hop(-14, -15, 28, 28)}M-34 -1h17m-5 -4l5 4-5 4M17 -1h17m-5 -4l5 4-5 4M-3 -8q-4 0 -4 4t-3 3q3 0 3 3t4 4M3 -8q4 0 4 4t3 3q-3 0 -3 3t-4 4`, manh: 'M-34 -9h8M26 -9h8' },
  dulieu: { to: [['vang', 'M-34 -21H-10V-13H-34z'], ['vang', 'M10 -5H34V3H10z']], net: `${hop(-34, -21, 24, 26)}${hop(10, -5, 24, 26)}M-34 -13H-10M10 3H34M-10 -4H0V11H10M10 6l-6 5 6 5M-7 -7v6`, manh: 'M-30 -7h14M-30 -1h11M14 9h14M14 15h11M-30 -17h9M14 -1h9' },
  hoi: { to: [['vang', 'M-30 -4H8V4H-30z']], net: `${hop(-30, -20, 38, 40)}M-30 -12H8M-30 -4H8M-30 4H8M-30 12H8M-17 -20V20${tron(20, 2, 10)}M27 9l7 9`, manh: 'M-26 -16h5M-13 -16h12M15 0q5 -5 9 0' },
  api: { to: [['xanh', hop(-24, -24, 48, 12)], ['vang', hop(-24, -6, 48, 12)], ['la', hop(-24, 12, 48, 12)]], net: `${hop(-24, -24, 48, 12)}${hop(-24, -6, 48, 12)}${hop(-24, 12, 48, 12)}M-8 -12v5M8 -7v-5M-8 6v5M8 11V6`, manh: 'M-12 -18h24M-12 0h24M-12 18h24' },
  sodo: { to: [['giay', hop(-34, -20, 18, 13)], ['vang', hop(-9, -20, 18, 13)], ['ngoc', hop(16, -20, 18, 13)]], net: `${hop(-34, -20, 18, 13)}${hop(-9, -20, 18, 13)}${hop(16, -20, 18, 13)}M-25 -7V22M0 -7V22M25 -7V22M-25 0H-2m-5 -3l5 3-5 3M0 8H23m-5 -3l5 3-5 3M0 17H-23m5 -3l-5 3 5 3`, manh: 'M-30 -13h10M-5 -13h10M20 -13h10' },
  quyen: { to: [['la', 'M-14 -10H2V20H-14z'], ['do', 'M18 -10H32V20H18z']], net: `${hop(-32, -20, 64, 40)}M-32 -10H32M-14 -20V20M2 -20V20M18 -20V20M-32 5H32M-10 -3l3 4 5 -7M22 -5l6 6M28 -5l-6 6M-10 12l3 4 5 -7M7 -3l3 4 5 -7M22 10l6 6M28 10l-6 6`, manh: 'M-28 -2h9M-28 13h9M7 10l6 6M13 10l-6 6' },
  dunglan: { to: [['giay', hop(-32, -22, 18, 11)], ['vang', hop(14, -22, 18, 11)]], net: `${hop(-32, -22, 18, 11)}${hop(14, -22, 18, 11)}M-23 -11V22M23 -11V22M-23 -2H21m-5 -3l5 3-5 3M-23 12H12M14 7l9 10M23 7l-9 10`, manh: 'M-8 -7h14M-8 7h14' },
  donggoi: { to: [['xanh', hop(-32, -20, 40, 40)], ['vang', hop(-26, -9, 14, 11)], ['la', hop(-9, 4, 13, 11)]], net: `${hop(-32, -20, 40, 40)}${hop(-26, -9, 14, 11)}${hop(-9, 4, 13, 11)}M-12 -3h9v7M33 4v14M26 12l7 6 M33 18H18M33 -14H14m5 -4l-5 4 5 4`, manh: 'M-28 -15h16' },
  do: { to: [['la', 'M-26 18V4H-16V18z'], ['vang', 'M-8 18V-6H2V18z'], ['do', 'M10 18V-16H20V18z']], net: 'M-34 -20V18H32M-26 18V4H-16V18M-8 18V-6H2V18M10 18V-16H20V18', manh: 'M-30 -9H30M-24 -9h2M27 -13l5 4-5 4' },
  chimuc: { to: [['vang', hop(-9, -22, 18, 10)], ['la', hop(-32, -3, 17, 10)], ['la', hop(-8, -3, 17, 10)], ['la', hop(16, -3, 17, 10)]], net: `${hop(-9, -22, 18, 10)}${hop(-32, -3, 17, 10)}${hop(-8, -3, 17, 10)}${hop(16, -3, 17, 10)}M-6 -12L-22 -3M0 -12V-3M6 -12L22 -3M0 7L-6 16M0 7L7 16`, manh: 'M-10 19h7M4 19h7M-28 2h9M20 2h9' },
  cache: { to: [['giay', hop(-32, -20, 40, 40)], ['vang', 'M-32 -20H8V-10H-32z'], ['do', tron(21, 6, 11)]], net: `${hop(-32, -20, 40, 40)}M-32 -10H8M-32 0H6M-32 10H8M-10 -20V20${tron(21, 6, 11)}M21 0V6l5 4`, manh: 'M-28 -5h12M-28 5h12M-28 15h12M-5 -5h7M-5 15h7' },
  hangdoi: { to: [['vang', hop(-14, -7, 9, 14)], ['vang', hop(-3, -7, 9, 14)], ['vang', hop(8, -7, 9, 14)]], net: `${tron(-28, 0, 6)}M-20 -12H22M-20 12H22${hop(-14, -7, 9, 14)}${hop(-3, -7, 9, 14)}${hop(8, -7, 9, 14)}M24 0h10m-5 -4l5 4-5 4`, manh: 'M-30 -14q2 -5 7 -5M27 -13h7M27 13h7' },
  nhieumay: { to: [['vang', 'M-14 0L-4 -11 6 0 -4 11z'], ['xanh', hop(18, -22, 16, 14)], ['xanh', hop(18, 8, 16, 14)]], net: `M-14 0L-4 -11 6 0 -4 11zM-34 0H-17m-5 -4l5 4-5 4M3 -6L17 -14M3 6L17 14${hop(18, -22, 16, 14)}${hop(18, 8, 16, 14)}`, manh: 'M21 -15h10M21 15h10' },
  bansao: { to: [['la', tru(-20, 0, 12, 24)], ['ngoc', tru(20, 0, 12, 24)]], net: `${tru(-20, 0, 12, 24)}${vong(-20, -12, 12)}${tru(20, 0, 12, 24)}${vong(20, -12, 12)}M-6 -3H6m-4 -4l4 4-4 4M6 7H-6`, manh: 'M-13 -4v5M27 -4v5M-13 6v4M27 6v4' },
  chonha: { to: [['giay', 'M-22 -23H14L22 -15V23H-22z'], ['vang', 'M-15 -6h9v9h-9z']], net: 'M-22 -23H14L22 -15V23H-22zM14 -23V-15H22M-15 -6h9v9h-9zM-13 -2l3 4 6 -9M-15 9h9v9h-9z', manh: 'M-15 -15h20M0 -2h15M0 13h15' },
};

function Ve({ h }: { h: Hinh }) {
  return (
    <>
      <g className={styles.mang} transform="translate(1.6 1.8)">
        {h.to.map(([mau, d]) => (
          <path key={d} className={styles[mau]} d={d} />
        ))}
      </g>
      <path className={styles.netMuc} d={h.net} />
      {h.manh && <path className={styles.netManh} d={h.manh} />}
    </>
  );
}

/** Hình thu nhỏ của thứ người học vẽ ra ở một bước. */
export function HinhBuoc({ ma, className }: { ma: MaBuoc; className?: string }) {
  return (
    <svg className={className} viewBox="-38 -28 76 56" aria-hidden="true">
      <Ve h={VE[ma]} />
    </svg>
  );
}
