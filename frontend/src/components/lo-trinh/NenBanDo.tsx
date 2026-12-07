/** Nét vẽ nền của bản đồ lộ trình: núi, cây, mây, sóng và la bàn. Chỉ để trang trí. */
import styles from './lo-trinh.module.css';

type Hinh = 'nui' | 'cay' | 'may' | 'song' | 'laBan';

/** [hình, x, y, cỡ] — theo bản vẽ, trước khi đẩy xuống `LE`. */
const DAT: Array<[Hinh, number, number, number]> = [
  ['may', 420, 200, 1], ['may', 760, 150, 0.8], ['nui', 160, 270, 1], ['cay', 100, 300, 0.9], ['cay', 225, 300, 0.75], ['nui', 330, 262, 0.7],
  ['cay', 445, 596, 0.8], ['cay', 475, 610, 0.6], ['nui', 210, 610, 0.9], ['song', 745, 640, 0.9], ['nui', 1060, 640, 0.8], ['cay', 60, 700, 0.9],
  ['cay', 90, 716, 0.65], ['nui', 120, 900, 0.9], ['cay', 205, 912, 0.8], ['song', 1000, 880, 0.9], ['cay', 1080, 860, 0.9], ['may', 560, 990, 0.7],
  ['song', 150, 1140, 0.9], ['cay', 560, 1170, 0.8], ['nui', 640, 1180, 0.7], ['nui', 340, 1380, 0.8], ['cay', 70, 1430, 0.9], ['cay', 100, 1450, 0.7],
  ['song', 1070, 1360, 0.9], ['may', 380, 1500, 0.8], ['laBan', 235, 1545, 1.1], ['cay', 60, 1640, 0.9], ['nui', 150, 1700, 0.9], ['cay', 560, 1750, 0.7],
  ['song', 80, 1820, 0.9], ['nui', 620, 1960, 0.8], ['cay', 500, 1950, 0.8], ['may', 990, 1980, 0.8], ['cay', 1130, 1980, 0.8], ['nui', 120, 2250, 0.9],
  ['cay', 60, 2300, 0.8], ['cay', 200, 2290, 0.65], ['song', 120, 2400, 0.9], ['nui', 1040, 2420, 1], ['cay', 960, 2440, 0.8], ['cay', 990, 2455, 0.6],
  ['may', 250, 2480, 0.8], ['song', 900, 2500, 0.9],
];

function Net({ hinh }: { hinh: Hinh }) {
  if (hinh === 'cay') {
    return (
      <>
        <path className={styles.netLa} d="M0 -22L13 -3H7L16 12H-16L-7 -3H-13z" />
        <path d="M0 12v9" />
      </>
    );
  }
  if (hinh === 'nui') {
    return (
      <>
        <path className={styles.netDa} d="M-38 18L-8 -22 10 2 20 -10 42 18z" />
        <path className={styles.netTrong} d="M-17 -10l9 5 6-6" />
      </>
    );
  }
  if (hinh === 'may') return <path className={styles.netMay} d="M-26 8c-10 0-9-15 3-13 1-13 21-16 26-4 10-7 22 4 15 12 8 2 6 9-2 9z" />;
  if (hinh === 'song') return <path className={styles.netTrong} d="M-30 0q8-8 15 0t15 0 15 0 15 0M-20 12q8-8 15 0t15 0 15 0" />;
  return (
    <>
      <circle className={styles.netGiay} r="30" />
      <circle className={styles.netTrong} r="23" />
      <path className={styles.netDa} d="M0 -38L8 -7 38 0 8 7 0 38 -8 7 -38 0 -8 -7z" />
      <path className={styles.netKim} d="M0 -38L8 -7 0 0zM38 0L8 7 0 0zM0 38L-8 7 0 0zM-38 0L-8 -7 0 0z" />
    </>
  );
}

export default function NenBanDo({ le }: { le: number }) {
  return (
    <g className={styles.net} transform={`translate(0 ${le})`}>
      {DAT.map(([hinh, x, y, co]) => (
        <g key={`${hinh}-${x}-${y}`} transform={`translate(${x} ${y}) scale(${co})`}>
          <Net hinh={hinh} />
        </g>
      ))}
    </g>
  );
}
