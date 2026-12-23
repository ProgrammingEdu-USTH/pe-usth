/**
 * Nét vẽ tay của "Lộ trình của bạn": các phần của một hệ thống, và hình thu nhỏ của thứ người học sẽ vẽ ra ở mỗi bước.
 *
 * Mỗi hình có hai lớp như in tay: mảng màu nằm lệch một chút dưới nét mực. Học tới đâu thì mảng màu đậm lên tới đó,
 * nên màu tách khỏi nét. Gốc toạ độ ở giữa hình, khung khoảng 60 × 54.
 */
import type { MaBuoc, MaVat } from '@/lib/lo-trinh/cua-ban';

import styles from './cua-ban.module.css';

type Mau = 'vang' | 'la' | 'da' | 'xanh' | 'do' | 'ngoc' | 'giay';
type Hinh = { to: ReadonlyArray<readonly [Mau, string]>; net: string; manh?: string };

const tron = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const bau = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`;
const hop = (x: number, y: number, w: number, h: number) => `M${x + 2} ${y}H${x + w - 2}Q${x + w} ${y} ${x + w} ${y + 2}V${y + h - 2}Q${x + w} ${y + h} ${x + w - 2} ${y + h}H${x + 2}Q${x} ${y + h} ${x} ${y + h - 2}V${y + 2}Q${x} ${y} ${x + 2} ${y}z`;
const tru = (x: number, y: number, r: number, h: number) =>
  `M${x - r} ${y - h / 2}c0 ${-r * 0.42} ${2 * r} ${-r * 0.42} ${2 * r} 0v${h}c0 ${r * 0.42} ${-2 * r} ${r * 0.42} ${-2 * r} 0z`;
const vong = (x: number, y: number, r: number) => `M${x - r} ${y}c0 ${r * 0.42} ${2 * r} ${r * 0.42} ${2 * r} 0`;

const VAT: Record<MaVat, Hinh> = {
  vitri: {
    to: [['xanh', hop(-13, -26, 27, 49)], ['giay', hop(-9, -19, 19, 30)], ['vang', 'M-5 -10h9v7q0 4-4.500 4t-4.500-4z']],
    net: `${hop(-13, -26, 27, 49)}M-9 -19H10V11H-9zM-5 -10h9v7q0 4-4.500 4t-4.500-4zM4 -8q5 0 4 4-1 2-4 2M-2 17h5`,
    manh: 'M-2 -14q2 -2 0 -4M2 -14q2 -2 0 -4M-6 6h13M20 -8q5 6 0 13M25 -13q9 11 0 23',
  },
  quyen: {
    to: [['da', 'M-27 25V-8Q-26 -27 0 -27T27 -8V25H15V-5Q14 -15 0 -15T-15 -5V25z'], ['vang', hop(-9, 1, 18, 15)]],
    net: `M-27 25V-8Q-26 -27 0 -27T27 -8V25H15V-5Q14 -15 0 -15T-15 -5V25zM-15 25H15${hop(-9, 1, 18, 15)}M-5 1v-5q0 -6 5 -6t5 6v5`,
    manh: 'M-27 12h12M-27 0h12M15 12h12M15 0h12M-19 -17l7 6M19 -17l-7 6M0 -27v12M0 6v5M-8 25V16M8 25V16',
  },
  nhieumay: {
    to: [['da', 'M-3 -26h6v51h-6z'], ['vang', 'M-4 -21H18l8 7-8 7H-4z'], ['ngoc', 'M4 -3H-18l-8 7 8 7H4z']],
    net: 'M-3 -26h6v5M-3 -26v5M-3 -7v4M3 -7v4M-3 11v15h6V11M-4 -21H18l8 7-8 7H-4zM4 -3H-18l-8 7 8 7H4z',
    manh: 'M3 -14h13M-3 4h-13M-12 26q4 -5 9 0M3 26q5 -5 10 0',
  },
  api: {
    to: [['ngoc', 'M-23 -18l9 -8H25l-8 8z'], ['xanh', 'M-23 -18H17V24H-23z'], ['ngoc', 'M17 -18l8 -8V16l-8 8z']],
    net: 'M-23 -18l9 -8H25l-8 8zM-23 -18H17V24H-23zM17 24l8 -8V-26M-23 -4H17M-23 10H17M17 -4l8 -8M17 10l8 -8',
    manh: `${tron(-16, -11, 2)}${tron(-9, -11, 2)}M-1 -11h12${tron(-16, 3, 2)}${tron(-9, 3, 2)}M-1 3h12${tron(-16, 17, 2)}${tron(-9, 17, 2)}M-1 17h12`,
  },
  ma: {
    to: [['giay', 'M-20 -22H17V16Q17 24 9 24H-26Q-19 23 -20 15z'], ['vang', 'M17 16H24Q24 24 16 24H9Q17 24 17 16z']],
    net: 'M-20 -22H17V16Q17 24 9 24H-26Q-19 23 -20 15zM17 16H24Q24 24 16 24H9M-8 -13q-5 0 -5 5t-4 5q4 0 4 5t5 5M5 -13q5 0 5 5t4 5q-4 0 -4 5t-5 5',
    manh: `M-4 -3h0.500M-1 -3h0.500M2 -3h0.500M-14 17h18`,
  },
  hangdoi: {
    to: [['vang', hop(-29, -11, 13, 18)], ['vang', hop(-12, -13, 13, 18)], ['do', hop(5, -10, 13, 18)], ['da', 'M-31 14H31V20H-31z']],
    net: `${hop(-29, -11, 13, 18)}${hop(-12, -13, 13, 18)}${hop(5, -10, 13, 18)}M-31 14H31M-31 20H31M-31 14q-4 3 0 6M31 14q4 3 0 6M22 -2h8m-4 -4l4 4-4 4`,
    manh: `M-26 -6h7M-26 -2h7M-9 -8h7M-9 -4h7M8 -5h7M8 -1h7${tron(-20, 17, 1.5)}${tron(0, 17, 1.5)}${tron(20, 17, 1.5)}`,
  },
  cache: {
    to: [['da', 'M-28 -2H28V3H-28zM-28 22H28V26H-28z'], ['do', hop(-23, -19, 13, 17)], ['vang', hop(-5, -22, 12, 20)], ['la', hop(12, -16, 12, 14)], ['ngoc', hop(-14, 8, 13, 14)], ['xanh', hop(5, 10, 14, 12)]],
    net: `M-28 -2H28V3H-28zM-28 22H28V26H-28zM-25 3V22M25 3V22${hop(-23, -19, 13, 17)}${hop(-5, -22, 12, 20)}${hop(12, -16, 12, 14)}${hop(-14, 8, 13, 14)}${hop(5, 10, 14, 12)}`,
    manh: 'M-23 -13h13M-5 -16h12M12 -11h12M-20 -8h7M-2 -10h6',
  },
  dulieu: {
    to: [['la', tru(0, 1, 22, 38)], ['giay', bau(0, -18, 21, 7)]],
    net: `${tru(0, 1, 22, 38)}${vong(0, -18, 22)}${vong(0, -5, 22)}${vong(0, 8, 22)}`,
    manh: 'M12 -9v6M16 -11v6M12 4v6M16 2v6M12 17v5M16 15v5',
  },
  bansao: {
    to: [['la', tru(9, -5, 16, 28)], ['ngoc', tru(-9, 6, 16, 28)]],
    net: `M-6 -13q-1 -13 15 -12 16 -1 16 7v26c0 5 -8 7 -18 7${tru(-9, 6, 16, 28)}${vong(-9, -8, 16)}${vong(-9, 4, 16)}M-7 -20q0 9 18 8 14 0 14 -7`,
    manh: 'M0 0v5M3 -1v5M0 12v5M3 11v5M-20 -22q-7 6 -6 14m-3 -4l3 5 5 -3',
  },
  do: {
    to: [['giay', 'M-26 14A26 26 0 0 1 26 14z'], ['la', 'M-26 14A26 26 0 0 1 -14 -8L-7 3A13 13 0 0 0 -13 14z'], ['vang', 'M-14 -8A26 26 0 0 1 12 -9L6 3A13 13 0 0 0 -7 3z'], ['do', 'M12 -9A26 26 0 0 1 26 14H13A13 13 0 0 0 6 3z']],
    net: `M-26 14A26 26 0 0 1 26 14zM-13 14A13 13 0 0 1 13 14M0 14L12 -4${tron(0, 14, 3)}`,
    manh: 'M-14 -8L-7 3M12 -9L6 3M-22 21h11l4 -5 5 9 5 -7 4 3h15',
  },
  dunglan: {
    to: [['do', 'M-25 -20Q-12 -26 0 -18V22Q-12 15 -25 20z'], ['giay', 'M25 -20Q12 -26 0 -18V22Q12 15 25 20z'], ['la', tron(13, 6, 9)]],
    net: `M-25 -20Q-12 -26 0 -18V22Q-12 15 -25 20zM25 -20Q12 -26 0 -18M25 -20V20Q12 15 0 22${tron(13, 6, 9)}M9 6l3 4 6 -8`,
    manh: 'M-20 -12q8 -3 15 1M-20 -5q8 -3 15 1M-20 2q8 -3 15 1M-20 9q8 -3 15 1M5 -11q8 -5 15 -2',
  },
  hoi: {
    to: [['giay', hop(-26, -20, 38, 38)], ['vang', 'M-26 -5H12V4H-26z'], ['xanh', tron(12, 7, 13)]],
    net: `${hop(-26, -20, 38, 38)}M-26 -11H12M-26 -2H0M-26 8H0M-13 -20V18${tron(12, 7, 13)}M21 17l8 9`,
    manh: 'M0 -20V-3M6 3q5 -5 10 -1M-22 -15h5M-9 -15h5M4 -15h5',
  },
  chimuc: {
    to: [['do', 'M-24 -14H-10V-20H4V-14H24V22H-24z'], ['giay', 'M-26 -6H26V24H-26z'], ['vang', 'M-18 -12h11v6h-11z']],
    net: 'M-26 -6H26V24H-26zM-24 -6V-14H-10V-20H4V-14H24V-6M-18 -6v-6h11v6M6 -6v-6h11v6',
    manh: 'M-19 3h16M-19 9h24M-19 15h12M14 1v9h8M14 10v7h8M-7 -17h8',
  },
  donggoi: {
    to: [['da', 'M-25 -10L0 -2V25L-25 15z'], ['vang', 'M25 -10L0 -2V25L25 15z'], ['giay', 'M-25 -10L0 -20 25 -10 0 -2z']],
    net: 'M-25 -10L0 -2V25L-25 15zM25 -10L0 -2M25 -10V15L0 25M-25 -10L0 -20 25 -10M-12 -15L13 -6V3L6 5V-4z',
    manh: 'M-20 2l14 5M-20 8l14 5M8 14l11 -4M8 9l11 -4',
  },
  chonha: {
    to: [['xanh', 'M-20 4C-32 4 -31 -12 -18 -11 -16 -27 7 -28 11 -14 24 -19 32 -2 20 4z'], ['vang', 'M-14 8H14V22H-14z']],
    net: 'M-20 4C-32 4 -31 -12 -18 -11 -16 -27 7 -28 11 -14 24 -19 32 -2 20 4zM-14 8H14V22H-14zM0 22v5M-9 4v4M9 4v4',
    manh: 'M-9 15h4M-7.500 12.500v5M0 13q4 -1 4 2t-4 3h5M-12 -14q3 -7 9 -7',
  },
  usecase: {
    to: [['giay', 'M-26 -24H26V24H-26z'], ['vang', bau(9, -9, 13, 7)], ['la', bau(9, 11, 13, 7)]],
    net: `M-26 -24H26V24H-26z${bau(9, -9, 13, 7)}${bau(9, 11, 13, 7)}${tron(-16, -8, 4)}M-16 -4v11M-22 0h12M-16 7l-5 7M-16 7l5 7`,
    manh: 'M-9 0l6 -6M-9 2l6 6M4 -9h10M4 11h10',
  },
  sodo: {
    to: [['giay', 'M-27 -18Q-14 -25 0 -19T27 -20V19Q13 24 0 19T-27 21z'], ['vang', hop(-21, -10, 14, 11)], ['ngoc', hop(6, -10, 14, 11)], ['la', hop(-7, 6, 14, 10)]],
    net: `M-27 -18Q-14 -25 0 -19T27 -20V19Q13 24 0 19T-27 21z${hop(-21, -10, 14, 11)}${hop(6, -10, 14, 11)}${hop(-7, 6, 14, 10)}M-7 -5H5M-14 1V11H-8M13 1V11H8`,
    manh: 'M2 -8l3 3-3 3M-18 -5h8M9 -5h8M-4 11h8',
  },
  dichvu: {
    to: [['giay', 'M-21 -6H21V24H-21z'], ['do', 'M-26 -6L-20 -22H20L26 -6Q21 1 15 -6 9 1 4 -6 -1 1 -6 -6 -12 1 -16 -6 -21 1 -26 -6z'], ['vang', hop(-15, 6, 15, 11)]],
    net: `M-21 -3V24H21V-3M-26 -6L-20 -22H20L26 -6Q21 1 15 -6 9 1 4 -6 -1 1 -6 -6 -12 1 -16 -6 -21 1 -26 -6z${hop(-15, 6, 15, 11)}M6 24V5H15V24`,
    manh: 'M-12 -22l-4 16M-4 -22l-2 16M4 -22v16M12 -22l3 16M-15 10h15M12 14h0.500',
  },
};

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

/** Một phần của hệ thống trên bản vẽ. `doi` vẽ thêm một máy chủ phía sau khi đã có người chia khách. */
export function VatVe({ ma, doi }: { ma: MaVat; doi?: boolean }) {
  return (
    <>
      {doi && (
        <g transform="translate(13 -10) scale(0.94)" opacity="0.8">
          <Ve h={VAT[ma]} />
        </g>
      )}
      <Ve h={VAT[ma]} />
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
