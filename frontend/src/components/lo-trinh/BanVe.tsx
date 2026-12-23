'use client';

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';

import { BUOC, CHO_CHAY, MUC_TIEU, type LoTrinh, type MaBuoc, type MaVat } from '@/lib/lo-trinh/cua-ban';
import { KHOI, O_BAO } from '@/lib/lo-trinh/khoi';

import styles from './cua-ban.module.css';

/**
 * Chỗ đứng của mười tám phần. Hàng giữa là đường một yêu cầu đi qua, từ điện thoại tới kho dữ liệu; mỗi phần còn lại đứng cạnh
 * đúng phần nó phục vụ, nên không đường nối nào phải cắt ngang phần khác. Điện thoại xoay bảng này thành ba cột.
 */
const LUOI: ReadonlyArray<readonly MaVat[]> = [
  ['usecase', 'sodo', 'ma', 'cache', 'hangdoi', 'dichvu'],
  ['vitri', 'quyen', 'nhieumay', 'api', 'hoi', 'dulieu'],
  ['chonha', 'donggoi', 'do', 'dunglan', 'chimuc', 'bansao'],
];
export const DUONG_CHINH = LUOI[1] as readonly MaBuoc[];

/** `cum`: vùng phần đó chiếm (hình kèm chữ), để đường nối dừng ở mép; `hinh`: ô đặt hình, `tren` = hình treo từ mép trên của ô. */
type Cho = { x: number; y: number; cum: readonly [number, number, number, number]; hinh: readonly [number, number, number, number]; tren?: true; chu: number; phu: number; ghim: readonly [number, number] };
type Kho = { rong: number; cao: number; cho: Record<MaVat, Cho> };

const cacCho = (lam: (hang: number, cot: number) => Cho) =>
  Object.fromEntries(LUOI.flatMap((ds, h) => ds.map((m, c) => [m, lam(h, c)]))) as Record<MaVat, Cho>;

const NGANG: Kho = {
  rong: 1070, cao: 484,
  cho: cacCho((h, c) => {
    const x = 98 + c * 175;
    if (h === 0) return { x, y: 92, cum: [-66, -80, 132, 126], hinh: [132, 80, 0, -36], tren: true, chu: -62, phu: -45, ghim: [-58, -20] };
    const y = h === 1 ? 240 + (c % 2 ? 9 : -9) : 412;
    return { x, y, cum: [-64, -62, 128, 132], hinh: [132, 88, 0, 26], chu: 47, phu: 64, ghim: [-54, -38] };
  }),
};
const DOC: Kho = {
  rong: 400, cao: 806,
  cho: cacCho((h, c) => ({ x: 68 + h * 132, y: 66 + c * 133, cum: [-50, -52, 100, 116], hinh: [96, 72, 0, 20], chu: 41, phu: 58, ghim: [-44, -34] })),
};

/** Đường nối và động từ trên mũi tên; chữ chỉ hiện khi đã học vẽ sơ đồ kiến trúc hoặc khi đang lần theo một việc. */
const NOI: ReadonlyArray<{ a: MaVat; b: MaVat; chu?: string }> = [
  { a: 'vitri', b: 'quyen', chu: 'gửi' }, { a: 'quyen', b: 'nhieumay' }, { a: 'quyen', b: 'api', chu: 'cho vào' }, { a: 'nhieumay', b: 'api', chu: 'chia' },
  { a: 'api', b: 'hoi', chu: 'hỏi' }, { a: 'api', b: 'dulieu', chu: 'ghi' }, { a: 'hoi', b: 'dulieu' }, { a: 'usecase', b: 'vitri' }, { a: 'ma', b: 'api', chu: 'chạy' },
  { a: 'api', b: 'cache', chu: 'xem' }, { a: 'api', b: 'hangdoi', chu: 'xếp' }, { a: 'hangdoi', b: 'dichvu', chu: 'gọi' }, { a: 'api', b: 'dichvu', chu: 'gọi' },
  { a: 'api', b: 'dunglan', chu: 'soát' }, { a: 'do', b: 'api', chu: 'đo' }, { a: 'donggoi', b: 'chonha' }, { a: 'dulieu', b: 'chimuc' }, { a: 'dulieu', b: 'bansao', chu: 'chép' },
];

/** Hình một phần đứng riêng, cho thẻ ở hàng "Thứ tự học". */
export function HinhKhoi({ ma, phan }: { ma: MaBuoc; phan: number }) {
  const [x, y, w, h] = O_BAO[ma];
  return (
    <svg className={styles.hinhThe} viewBox={`${x - 4} ${y - 4} ${w + 8} ${h + 8}`} aria-hidden="true">
      <Khoi ma={ma} phan={phan} />
    </svg>
  );
}

/** `phan` 0..1: chưa học là nét chì đứt, học tới đâu nét mực và màu đậm lên tới đó. */
function Khoi({ ma, phan }: { ma: MaVat; phan: number }) {
  const { mat, net } = KHOI[ma], cacNet = [...mat.map((x) => x[0]), ...net];
  return (
    <g style={{ '--phan': phan } as CSSProperties}>
      <g className={styles.che}>{mat.map((x, i) => <path key={i} d={x[0]} />)}</g>
      <g className={styles.mau}>{mat.map((x, i) => <path key={i} d={x[0]} fill={x[1]} />)}</g>
      {phan < 1 && <g className={styles.netChi}>{cacNet.map((d, i) => <path key={i} d={d} />)}</g>}
      {phan > 0 && <g className={styles.netHoc}>{cacNet.map((d, i) => <path key={i} pathLength={phan < 1 ? 1 : undefined} d={d} />)}</g>}
    </g>
  );
}

const r1 = (v: number) => Math.round(v * 10) / 10;

function noi(p: Cho, q: Cho, cong: number) {
  const tam = (c: Cho) => [c.x + c.cum[0] + c.cum[2] / 2, c.y + c.cum[1] + c.cum[3] / 2] as const;
  const [ax, ay] = tam(p), [bx, by] = tam(q), dx = bx - ax, dy = by - ay;
  const ra = (c: Cho) => Math.min(dx ? c.cum[2] / 2 / Math.abs(dx) : Infinity, dy ? c.cum[3] / 2 / Math.abs(dy) : Infinity);
  const t1 = ra(p), t2 = 1 - ra(q), x1 = ax + dx * t1, y1 = ay + dy * t1, x2 = ax + dx * t2, y2 = ay + dy * t2;
  const l = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / l, uy = (y2 - y1) / l, k = l * cong;
  const mx = (x1 + x2) / 2 - uy * k, my = (y1 + y2) / 2 + ux * k;
  /* Mũi tên theo hướng cuối của đường cong. */
  const e = Math.hypot(x2 - mx, y2 - my) || 1, vx = (x2 - mx) / e, vy = (y2 - my) / e;
  const canh = (g: number) => `${r1(x2 - 9 * (vx * Math.cos(g) - vy * Math.sin(g)))} ${r1(y2 - 9 * (vy * Math.cos(g) + vx * Math.sin(g)))}`;
  return { d: `M${r1(x1)} ${r1(y1)}Q${r1(mx)} ${r1(my)} ${r1(x2)} ${r1(y2)}`, mui: `M${canh(0.5)}L${r1(x2)} ${r1(y2)}L${canh(-0.5)}`, x: r1((mx + (x1 + x2) / 2) / 2), y: r1((my + (y1 + y2) / 2) / 2), dung: Math.abs(ux) < 0.35 };
}

/** Một phần đã đi qua bao nhiêu bài; `tong` bằng 0 là phần chưa có bài, người học tự làm rồi đánh dấu. */
export type SoBai = { xong: number; tong: number };

export default function BanVe({
  doc, l, qua, toi, so, bai, moi, tam, sang, yeu, cuu, phong, don, ghim, onMo, onRe,
}: {
  /** Bản xếp dọc cho điện thoại. */
  doc?: boolean;
  l: LoTrinh;
  /** Đã đi qua hết bài, đã biết, hoặc tự đánh dấu xong. */
  qua: ReadonlySet<MaBuoc>;
  toi: MaBuoc | undefined;
  so: (m: MaBuoc) => number;
  bai: (m: MaBuoc) => SoBai;
  /** Vừa được đề xuất thêm. */
  moi: ReadonlySet<MaBuoc>;
  /** Bước người học đang rê chuột tới ở hàng thẻ bên dưới. */
  tam: MaBuoc | null;
  /** Đường đi đang soi; null là không soi gì. */
  sang: readonly MaVat[] | null;
  yeu: MaBuoc | null;
  cuu: MaBuoc | null;
  /** Phần đang được nhìn gần. */
  phong: MaBuoc | null;
  /** Chỗ tờ đơn gửi thử đang đứng. */
  don: MaBuoc | null;
  /** Đinh ghim trên tờ "Bài nên học tiếp": có thì một sợi chỉ đỏ nối nó tới phần đang học. */
  ghim?: RefObject<HTMLElement | null>;
  onMo: (m: MaBuoc) => void;
  onRe: (m: MaBuoc | null) => void;
}) {
  const kho = doc ? DOC : NGANG, { rong, cao, cho } = kho;
  const svg = useRef<SVGSVGElement>(null);

  /* Nhìn gần một phần: đưa khung nhìn tới đó. Đổi viewBox chứ không đổi `transform`, để nét và chữ luôn được vẽ lại sắc. */
  useEffect(() => {
    const s = svg.current;
    if (!s) return;
    const w = rong * 0.56, h = cao * 0.56, c = phong && cho[phong];
    const dich = c ? [Math.max(-24, Math.min(rong - w + 24, c.x - w / 2)), Math.max(-10, Math.min(cao - h + 10, c.y - h / 2)), w, h] : [0, 0, rong, cao];
    const tu = s.getAttribute('viewBox')!.split(' ').map(Number);
    if (tu.every((v, i) => Math.abs(v - dich[i]) < 0.5)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return s.setAttribute('viewBox', dich.join(' '));
    let khung = 0;
    const dau = performance.now();
    const di = (n: number) => {
      const t = Math.min(1, (n - dau) / 560), e = 1 - (1 - t) ** 3;
      s.setAttribute('viewBox', tu.map((v, i) => r1(v + (dich[i] - v) * e)).join(' '));
      if (t < 1) khung = requestAnimationFrame(di);
    };
    khung = requestAnimationFrame(di);
    return () => cancelAnimationFrame(khung);
  }, [phong, rong, cao, cho]);

  /* Đầu chỉ nằm ở một tờ giấy khác nên phải đo. Tính từ khung của cả bản vẽ, không từ viewBox: viewBox có thể đang chạy. */
  const [day, setDay] = useState<readonly [number, number] | null>(null);
  useEffect(() => {
    const s = svg.current, g = ghim?.current;
    if (!s || !g) return;
    const mat = new ResizeObserver(() => {
      const a = s.getBoundingClientRect(), b = g.getBoundingClientRect(), q = Math.min(a.width / rong, a.height / cao);
      setDay(q && b.width ? [r1((b.x + b.width / 2 - a.x - (a.width - rong * q) / 2) / q), r1((b.y + b.height / 2 - a.y - (a.height - cao * q) / 2) / q)] : null);
    });
    mat.observe(s);
    if (g.parentElement) mat.observe(g.parentElement);
    return () => mat.disconnect();
  }, [ghim, rong, cao]);

  const co = (m: MaVat) => m === 'dichvu' || l.thu.includes(m);
  const coChu = qua.has('sodo');
  const duong = NOI.filter(({ a, b }) => {
    if (!co(a) || !co(b)) return false;
    /* Có người đứng giữa thì đường đi thẳng không còn. */
    if (a === 'quyen' && b === 'api') return !co('nhieumay');
    if (a === 'api' && b === 'dulieu') return !co('hoi');
    if (a === 'api' && b === 'dichvu') return !co('hangdoi') || (sang?.includes('dichvu') && !sang.includes('hangdoi'));
    return true;
  });
  /** Trên đường đang soi: hai đầu đều nằm trong đường, tính cả ngã rẽ và câu hỏi đứng giữa nếu lộ trình có. */
  const trongSang = (m: MaVat) => !sang || sang.includes(m) || (m === 'nhieumay' && sang.includes('quyen') && sang.includes('api')) || (m === 'hoi' && sang.includes('api') && sang.includes('dulieu'));
  const chinh = (m: MaVat) => (DUONG_CHINH as readonly MaVat[]).includes(m);
  const daXong = (m: MaVat) => m === 'dichvu' || qua.has(m);

  return (
    <svg ref={svg} className={`${styles.banVe} ${doc ? styles.banDoc : styles.banNgang} ${phong ? styles.dangGan : ''}`} viewBox={`0 0 ${rong} ${cao}`} role="group" aria-label={`Bản vẽ ${MUC_TIEU[l.muc].ten}, chạy trên ${CHO_CHAY[l.cho].ten}`}>
      {day && ghim && toi && !sang && (() => {
        const c = cho[toi], x = c.x + c.cum[0] + c.cum[2] * 0.36, y = c.y + c.cum[1] - 8;
        return <path className={styles.day} d={`M${day[0]} ${day[1]}Q${r1((day[0] + x) / 2)} ${r1((day[1] + y) / 2 + 14)} ${x} ${y}`} />;
      })()}
      {duong.map(({ a, b, chu }, i) => {
        const lon = chinh(a) && chinh(b), n = noi(cho[a], cho[b], lon ? (i % 2 ? 0.22 : -0.22) : a === 'api' && b === 'dichvu' ? -0.12 : 0.07), den = sang && trongSang(a) && trongSang(b);
        return (
          <g key={`${a}-${b}`} className={[lon ? styles.duongLon : '', daXong(a) && daXong(b) ? styles.noiXong : '', sang ? (den ? styles.noiSang : styles.noiMo) : ''].filter(Boolean).join(' ')}>
            <path className={styles.noi} d={n.d} />
            <path className={styles.muiNoi} d={n.mui} />
            {chu && (coChu || den) && <text className={`${styles.chuNoi} ${n.dung ? styles.chuBen : ''}`} x={n.x + (n.dung ? 9 : 0)} y={n.y + (n.dung ? 5 : -8)}>{chu}</text>}
          </g>
        );
      })}
      {LUOI.flat().map((m) => {
        const c = cho[m], ngoai = m === 'dichvu', trong = co(m);
        if (!trong) {
          /* Phần chưa chọn: một mẩu giấy nhỏ ghi tên, để thấy hệ thống còn lớn thêm được và thêm ngay tại chỗ. */
          return (
            <g key={m} className={`${styles.vat} ${sang ? styles.vatMo : ''} ${cuu === m ? styles.vatCuu : ''}`} transform={`translate(${c.x} ${c.y})`} role="button" tabIndex={0} aria-label={`${BUOC[m as MaBuoc].ten}: chưa có trong lộ trình`} data-vat={m} onClick={() => onMo(m as MaBuoc)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onMo(m as MaBuoc); } }}>
              <rect className={styles.vungBam} x={-c.cum[2] / 2} y="-27" width={c.cum[2]} height="54" rx="8" />
              <rect className={styles.mauGiayTrong} x={-c.cum[2] / 2 + 3} y="-17" width={c.cum[2] - 6} height="34" rx="3" />
              <text className={styles.tenThieu} y="5.500">+ {BUOC[m as MaBuoc].nhan}</text>
            </g>
          );
        }
        const daQua = !ngoai && qua.has(m), b = ngoai ? null : bai(m), phan = daQua ? 1 : b?.tong ? b.xong / b.tong : 0;
        const [bx, by, bw, bh] = O_BAO[m], [hw, hh, hx, hy] = c.hinh, q = Math.min(1.2, hw / bw, hh / bh);
        const dat = `translate(${r1(hx - (bx + bw / 2) * q)} ${r1(c.tren ? hy - by * q : hy - (by + bh) * q)}) scale(${r1(q * 100) / 100})`;
        const lop = [
          styles.vat,
          ngoai ? styles.vatNgoai : daQua ? styles.vatXong : m === toi ? styles.vatToi : '',
          !trongSang(m) ? styles.vatMo : '',
          !ngoai && (tam === m || phong === m) ? styles.vatTam : '',
          yeu === m ? styles.vatYeu : '',
          cuu === m ? styles.vatCuu : '',
          !ngoai && moi.has(m) ? styles.vatMoi : '',
        ].filter(Boolean).join(' ');
        const chuBai = !b ? 'bên ngoài' : !b.tong ? (daQua ? 'đã xong' : 'tự làm') : `${b.xong}/${b.tong} bài`;
        const ruot = (
          <>
            <rect className={styles.vungBam} x={c.cum[0]} y={c.cum[1]} width={c.cum[2]} height={c.cum[3]} rx="12" />
            {m === toi && <path className={styles.khoanh} data-toi="" transform={`translate(0 ${c.cum[1] + c.cum[3] / 2}) scale(${r1((c.cum[2] / 128) * 100) / 100} ${r1((c.cum[3] / 132) * 100) / 100})`} d="M-70 12C-82 -48 -34 -76 14 -72C70 -68 86 -22 76 26C66 72 -12 84 -52 66C-82 52 -84 6 -62 -28" />}
            <g className={styles.hinhVat}>
              <g transform={dat}><Khoi ma={m} phan={phan} /></g>
            </g>
            <text className={styles.tenVat} y={c.chu}>{ngoai ? MUC_TIEU[l.muc].ngoai : BUOC[m].nhan}</text>
            <text className={styles.phuVat} y={c.phu}>{chuBai}</text>
            {!ngoai && (
              <g className={styles.soVat} transform={`translate(${c.ghim[0]} ${c.ghim[1]})`}>
                <circle r="12" />
                {daQua ? <path d="M-5 0l3.500 4 6.500-8" /> : <text y="4.500">{so(m)}</text>}
              </g>
            )}
          </>
        );
        if (ngoai) return <g key={m} className={lop} transform={`translate(${c.x} ${c.y})`}>{ruot}</g>;
        return (
          <g
            key={m}
            className={lop}
           
            transform={`translate(${c.x} ${c.y})`}
            role="button"
            tabIndex={0}
            aria-label={`${BUOC[m].ten}: ${daQua ? 'đã xong' : `bước ${so(m)}`}, ${chuBai}`}
            data-vat={m}
            onClick={() => onMo(m)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onMo(m); } }}
            onPointerEnter={() => onRe(m)}
            onPointerLeave={() => onRe(null)}
          >
            {ruot}
          </g>
        );
      })}
      {don && (
        <g className={styles.don} style={{ transform: `translate(${cho[don].x + 30}px, ${cho[don].y - 40}px)` }}>
          <path d="M-13 -16H13V16H-13z" />
          <path d="M-7 -8H7M-7 0H7M-7 8H2" />
        </g>
      )}
    </svg>
  );
}

/** Tờ use case cao hơn tờ kiến trúc: năm việc xếp dọc, mỗi hàng phải còn đủ 44px khi tờ co lại trên điện thoại. */
const RONG_VIEC = 520, CAO_VIEC = 452, VUNG_VIEC = 380;
const Y_VIEC = (i: number, n: number) => 60 + ((i + 0.5) * VUNG_VIEC) / n;

/** Sơ đồ use case của thứ đang dựng: ai dùng, để làm gì. Bấm một việc để soi đường đi của nó trên bản vẽ. */
export function BanUseCase({ l, onViec }: { l: LoTrinh; onViec: (i: number) => void }) {
  const m = MUC_TIEU[l.muc], trai = m.nguoi.filter((x) => !x.ngoai), n = m.viec.length;
  const cho = m.nguoi.map((x) => {
    if (x.ngoai) return { x: 470, y: 226 };
    return { x: 48, y: 60 + ((trai.indexOf(x) + 0.5) * VUNG_VIEC) / trai.length };
  });
  return (
    <svg className={`${styles.banVe} ${styles.banViec}`} viewBox={`0 0 ${RONG_VIEC} ${CAO_VIEC}`} role="group" aria-label={`Sơ đồ use case của ${m.ten}`}>
      <rect className={styles.heThong} x="128" y="12" width="264" height={CAO_VIEC - 22} rx="14" />
      <text className={styles.tenHe} x="260" y="42">{m.ten}</text>
      {m.viec.flatMap((v, i) => v.ai.map((a) => {
        const c = cho[a], phai = c.x > 260;
        return <path key={`${i}-${a}`} className={styles.noiNguoi} d={`M${phai ? c.x - 24 : c.x + 24} ${c.y}L${phai ? 357 : 163} ${Y_VIEC(i, n)}`} />;
      }))}
      {m.nguoi.map((x, i) => (
        <g key={x.ten} className={styles.nguoi} transform={`translate(${cho[i].x} ${cho[i].y})`}>
          {x.ngoai ? <path d="M-18 -14H18V12H-18zM-18 -5H18M-12 5h9" /> : <path d="M-7 -20a7 7 0 1 0 14 0a7 7 0 1 0 -14 0zM0 -13V7M-14 -5H14M0 7L-10 22M0 7L10 22" />}
          <text y={x.ngoai ? 32 : 40}>{x.ten}</text>
        </g>
      ))}
      {m.viec.map((v, i) => (
        <g
          key={v.ten}
          className={styles.viec}
          transform={`translate(260 ${Y_VIEC(i, n)})`}
          role="button"
          tabIndex={0}
          aria-label={`${v.ten}: xem đường đi trên bản vẽ`}
          onClick={() => onViec(i)}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onViec(i); } }}
        >
          <rect className={styles.vungViec} x="-104" y={-VUNG_VIEC / n / 2} width="208" height={VUNG_VIEC / n} />
          <ellipse rx="98" ry="24" />
          <text y="6">{v.ten}</text>
        </g>
      ))}
    </svg>
  );
}
