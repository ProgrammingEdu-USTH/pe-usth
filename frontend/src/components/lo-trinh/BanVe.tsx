'use client';

import { BUOC, CHO_CHAY, MUC_TIEU, type LoTrinh, type MaBuoc, type MaVat } from '@/lib/lo-trinh/cua-ban';

import { VatVe } from './HinhVe';
import styles from './cua-ban.module.css';

const RONG = 520, CAO = 384;

/** Chỗ đứng của từng phần. Khung nét đứt là chỗ chạy: cổng có khoá nằm đúng trên ranh giới của nó. */
const CHO: Record<MaVat, readonly [number, number]> = {
  usecase: [42, 44], sodo: [42, 238], vitri: [42, 141], quyen: [142, 141], nhieumay: [222, 141], api: [298, 141], cache: [396, 141],
  ma: [298, 44], hangdoi: [392, 44], dichvu: [478, 44], do: [222, 238], dunglan: [298, 238], dulieu: [392, 238], bansao: [478, 238],
  donggoi: [142, 337], chonha: [222, 337], hoi: [340, 337], chimuc: [440, 337],
};
const KHUNG = { x: 142, y: 4, w: 292, h: 290 };

/** Đường nối và động từ trên mũi tên; chữ chỉ hiện khi đã học vẽ sơ đồ kiến trúc hoặc khi đang lần theo một việc. */
const NOI: ReadonlyArray<{ a: MaVat; b: MaVat; chu?: string }> = [
  { a: 'vitri', b: 'quyen', chu: 'gửi' }, { a: 'quyen', b: 'api', chu: 'cho vào' }, { a: 'quyen', b: 'nhieumay' }, { a: 'nhieumay', b: 'api', chu: 'chia' },
  { a: 'ma', b: 'api', chu: 'chạy' }, { a: 'api', b: 'cache', chu: 'xem' }, { a: 'api', b: 'hangdoi', chu: 'xếp' }, { a: 'hangdoi', b: 'dichvu', chu: 'gọi' },
  { a: 'api', b: 'dichvu', chu: 'gọi' }, { a: 'api', b: 'dulieu', chu: 'ghi' }, { a: 'api', b: 'dunglan', chu: 'soát' }, { a: 'dunglan', b: 'dulieu' },
  { a: 'dulieu', b: 'bansao', chu: 'chép' }, { a: 'dulieu', b: 'chimuc' }, { a: 'hoi', b: 'dulieu', chu: 'hỏi' }, { a: 'do', b: 'api', chu: 'đo' },
  { a: 'donggoi', b: 'chonha' }, { a: 'usecase', b: 'vitri' },
];

/** Bán trục của vùng một hình chiếm (kèm nhãn bên dưới), để mũi tên dừng ở mép chứ không đâm vào hình. */
function mep([x, y]: readonly [number, number], dx: number, dy: number): [number, number] {
  const nx = 33, ny = dy > 0 ? 46 : 31;
  const t = Math.min(dx ? nx / Math.abs(dx) : Infinity, dy ? ny / Math.abs(dy) : Infinity);
  return [x + dx * t, y + dy * t];
}

function noi(a: MaVat, b: MaVat) {
  const p = CHO[a], q = CHO[b], dx = q[0] - p[0], dy = q[1] - p[1];
  const [x1, y1] = mep(p, dx, dy), [x2, y2] = mep(q, -dx, -dy);
  const l = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / l, uy = (y2 - y1) / l, cong = Math.min(7, l * 0.08);
  const mx = (x1 + x2) / 2 - uy * cong, my = (y1 + y2) / 2 + ux * cong;
  const r = (v: number) => Math.round(v * 10) / 10;
  const canh = (goc: number) => `${r(x2 - 8 * (ux * Math.cos(goc) - uy * Math.sin(goc)))} ${r(y2 - 8 * (uy * Math.cos(goc) + ux * Math.sin(goc)))}`;
  return { d: `M${r(x1)} ${r(y1)}Q${r(mx)} ${r(my)} ${r(x2)} ${r(y2)}`, mui: `M${canh(0.5)}L${r(x2)} ${r(y2)}L${canh(-0.5)}`, x: r(mx), y: r(my), dung: Math.abs(ux) < 0.35 };
}

export default function BanVe({
  l, qua, toi, so, moi, tam, sang, yeu, cuu, hienThieu, onMo, onRe,
}: {
  l: LoTrinh;
  /** Đã học xong hoặc đã biết: phần đó được tô màu đậm. */
  qua: ReadonlySet<MaBuoc>;
  toi: MaBuoc | undefined;
  so: (m: MaBuoc) => number;
  /** Vừa được đề xuất thêm. */
  moi: ReadonlySet<MaBuoc>;
  /** Bước người học đang rê chuột tới trên con đường. */
  tam: MaBuoc | null;
  /** Đường đi đang soi; null là không soi gì. */
  sang: readonly MaVat[] | null;
  yeu: MaBuoc | null;
  cuu: MaBuoc | null;
  /** Lúc tự xếp thì hiện cả phần chưa chọn để bấm thêm ngay trên bản vẽ. */
  hienThieu: boolean;
  onMo: (m: MaBuoc) => void;
  onRe: (m: MaBuoc | null) => void;
}) {
  const co = (m: MaVat) => m === 'dichvu' || l.thu.includes(m);
  const coChu = qua.has('sodo');
  const duong = NOI.filter(({ a, b }) => {
    if (!co(a) || !co(b)) return false;
    /* Có người chia khách hay có hàng đợi đứng giữa thì đường đi thẳng không còn. */
    if (a === 'quyen' && b === 'api') return !co('nhieumay');
    if (a === 'api' && b === 'dichvu') return !co('hangdoi') || (sang?.includes('dichvu') && !sang.includes('hangdoi'));
    return true;
  });
  /** Trên đường đang soi: hai đầu đều nằm trong đường, tính cả ngã rẽ nếu lộ trình có. */
  const trongSang = (m: MaVat) => !sang || sang.includes(m) || (m === 'nhieumay' && sang.includes('quyen') && sang.includes('api'));
  const vat = (Object.keys(CHO) as MaVat[]).filter((m) => co(m) || hienThieu);

  return (
    <svg className={`${styles.banVe} ${sang ? styles.dangSoi : ''}`} viewBox={`0 0 ${RONG} ${CAO}`} role="group" aria-label={`Bản vẽ ${MUC_TIEU[l.muc].ten}, chạy trên ${CHO_CHAY[l.cho].ten}`}>
      <rect className={styles.choChay} x={KHUNG.x} y={KHUNG.y} width={KHUNG.w} height={KHUNG.h} rx="18" />
      <text className={styles.tenCho} x={KHUNG.x + 16} y={KHUNG.y + 23}>{CHO_CHAY[l.cho].ten}</text>
      {duong.map(({ a, b, chu }) => {
        const n = noi(a, b), den = sang && trongSang(a) && trongSang(b);
        return (
          <g key={`${a}-${b}`} className={sang ? (den ? styles.noiSang : styles.noiMo) : undefined}>
            <path className={styles.noi} d={n.d} />
            <path className={styles.muiNoi} d={n.mui} />
            {chu && (coChu || den) && <text className={`${styles.chuNoi} ${n.dung ? styles.chuBen : ''}`} x={n.x + (n.dung ? 9 : 0)} y={n.y + (n.dung ? 7 : -5)}>{chu}</text>}
          </g>
        );
      })}
      {vat.map((m) => {
        const [x, y] = CHO[m], ngoai = m === 'dichvu', trong = co(m), daQua = !ngoai && qua.has(m), n = !ngoai && trong ? so(m) : 0;
        const lop = [
          styles.vat,
          ngoai ? styles.vatNgoai : !trong ? styles.vatThieu : daQua ? styles.vatXong : m === toi ? styles.vatToi : styles.vatCho,
          !trongSang(m) ? styles.vatMo : '',
          !ngoai && tam === m ? styles.vatTam : '',
          yeu === m ? styles.vatYeu : '',
          cuu === m ? styles.vatCuu : '',
          !ngoai && moi.has(m) ? styles.vatMoi : '',
        ].filter(Boolean).join(' ');
        const ten = ngoai ? MUC_TIEU[l.muc].ngoai : BUOC[m].nhan;
        const ruot = (
          <>
            <rect className={styles.vungBam} x="-40" y="-34" width="80" height="84" rx="12" />
            <g className={styles.hinhVat}>
              <VatVe ma={m} doi={m === 'api' && co('nhieumay')} />
            </g>
            <text className={styles.tenVat} y="43">{ten}</text>
            {!ngoai && (!trong || !daQua) && (
              <g className={styles.soVat} transform="translate(-27 -24)">
                <circle r="10" />
                <text y="4.500">{trong ? n : '+'}</text>
              </g>
            )}
            {daQua && trong && (
              <g className={styles.tichVat} transform="translate(-27 -24)">
                <circle r="10" />
                <path d="M-4.500 0l3 3.500 6-7" />
              </g>
            )}
          </>
        );
        if (ngoai) return <g key={m} className={lop} transform={`translate(${x} ${y})`}>{ruot}</g>;
        const nhan = `${BUOC[m].ten}: ${!trong ? 'chưa có trong lộ trình' : daQua ? 'đã xong' : `bước ${n}`}`;
        return (
          <g
            key={m}
            className={lop}
            transform={`translate(${x} ${y})`}
            role="button"
            tabIndex={0}
            aria-label={nhan}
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
    </svg>
  );
}

/** Tờ use case cao hơn tờ kiến trúc: năm việc xếp dọc, mỗi hàng phải còn đủ 44px khi tờ co lại trên điện thoại. */
const CAO_VIEC = 452, VUNG_VIEC = 380;
const Y_VIEC = (i: number, n: number) => 60 + ((i + 0.5) * VUNG_VIEC) / n;

/** Sơ đồ use case của thứ đang dựng: ai dùng, để làm gì. Bấm một việc để soi đường đi của nó trên bản vẽ. */
export function BanUseCase({ l, onViec }: { l: LoTrinh; onViec: (i: number) => void }) {
  const m = MUC_TIEU[l.muc], trai = m.nguoi.filter((x) => !x.ngoai), n = m.viec.length;
  const cho = m.nguoi.map((x) => {
    if (x.ngoai) return { x: 470, y: 226 };
    return { x: 48, y: 60 + ((trai.indexOf(x) + 0.5) * VUNG_VIEC) / trai.length };
  });
  return (
    <svg className={styles.banVe} viewBox={`0 0 ${RONG} ${CAO_VIEC}`} role="group" aria-label={`Sơ đồ use case của ${m.ten}`}>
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
