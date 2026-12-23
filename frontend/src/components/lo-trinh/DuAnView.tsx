'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';

import { docTienDoLam } from '@/lib/du-an/tien-do';
import { DU_AN, KHUNG, TAM, xepVong, type DuAn, type Manh } from '@/lib/lo-trinh/du-an';
import { tienDoNut, type BaiNut } from '@/lib/lo-trinh/tong';

import { NetVe, type HinhNen } from './NenBanDo';
import styles from './lo-trinh.module.css';

/** Nét vẽ ở bốn góc và hai mép, nơi vòng mảnh không chạm tới: [hình, x, y, cỡ]. */
const NEN: ReadonlyArray<readonly [HinhNen, number, number, number]> = [
  ['nui', 60, 132, 1], ['cay', 120, 140, 0.8], ['may', 850, 56, 1], ['cay', 1060, 80, 1], ['cay', 1092, 94, 0.7], ['song', 1090, 300, 0.9],
  ['cay', 50, 640, 1], ['cay', 82, 655, 0.7], ['nui', 160, 645, 1.1], ['song', 590, 640, 1], ['laBan', 1080, 640, 1.2], ['cay', 960, 660, 0.8],
];

function Sach() {
  return (
    <svg className={styles.sach} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 3c2-1 4-1 6 .6C10 2 12 2 14 3v10c-2-1-4-1-6 .6C6 12 4 12 2 13z" />
      <path d="M8.6 3.6v10" />
    </svg>
  );
}

/** Khoá của bài trong tập `daHoc`; `baiManh` lấy theo `duAn/mảnh`. */
export const khoaManh = (duAn: string, manh: string) => `${duAn}/${manh}`;

type TrangThaiManh = 'chua' | 'dang' | 'xong' | 'khong';
function trangThai(m: Manh, bai: BaiNut[], daHoc: ReadonlySet<string>): { tt: TrangThaiManh; xong: number; tong: number } {
  if (!bai.length) return { tt: 'khong', xong: 0, tong: 0 };
  const t = tienDoNut(bai, daHoc);
  return { tt: t.trangThai, xong: t.xong, tong: t.tong };
}

/** Kiểu "project ở giữa": chọn một sản phẩm, xung quanh là các mảnh kiến thức cần để làm ra nó. */
export default function DuAnView({
  duAn,
  baiManh,
  daHoc,
  mo,
  onChon,
  onMoManh,
}: {
  duAn: DuAn;
  baiManh: Record<string, BaiNut[]>;
  daHoc: ReadonlySet<string>;
  mo: string | null;
  onChon: (id: string) => void;
  onMoManh: (manhId: string) => void;
}) {
  /* Tiến độ mini project (lưu trên máy): đọc sau khung hình đầu vì máy chủ không thấy `localStorage`. */
  const [soChangXong, setSoChangXong] = useState(0);
  const lam = duAn.lam;
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setSoChangXong(lam ? docTienDoLam(lam).xong.length : 0));
    return () => window.cancelAnimationFrame(id);
  }, [lam]);
  const vong = xepVong(duAn.manh);
  const tt = duAn.manh.map((m) => trangThai(m, baiManh[khoaManh(duAn.id, m.id)] ?? [], daHoc));
  const du = tt.filter((t) => t.tt === 'xong').length;
  const coBai = duAn.manh.filter((_, i) => tt[i].tt !== 'khong').length;

  const nhan = (m: Manh, i: number) => {
    const t = tt[i];
    const ten = [m.ten, t.tt === 'khong' ? 'chưa có bài trên Programming EDU' : `${t.xong} trên ${t.tong} bài`, t.tt === 'xong' ? 'đã đủ' : t.tt === 'dang' ? 'đang học' : '', m.chot ? 'mảnh chốt' : ''];
    return ten.filter(Boolean).join(', ');
  };
  const the = (m: Manh, i: number, tren: boolean) => {
    const v = vong[i], t = tt[i];
    const viTri: CSSProperties | undefined = tren
      ? { left: `${(v.x / KHUNG.rong) * 100}%`, top: `${(v.y / KHUNG.cao) * 100}%`, width: `${(v.w / KHUNG.rong) * 100}%`, height: `${(v.h / KHUNG.cao) * 100}%` }
      : undefined;
    return (
      <button
        key={m.id}
        type="button"
        data-manh={m.id}
        style={viTri}
        aria-label={nhan(m, i)}
        aria-haspopup="dialog"
        className={`${styles.manhDuAn} ${t.tt === 'xong' ? styles.nutXong : t.tt === 'dang' ? styles.nutDang : ''} ${t.tt === 'khong' ? styles.manhKhong : ''} ${m.chot ? styles.nutDuAn : ''} ${mo === m.id ? styles.dangMo : ''}`}
        onClick={() => onMoManh(m.id)}
      >
        {m.chot && <i className={`${styles.nhanNut} ${styles.nhanDuAn}`}>Chốt</i>}
        <span className={styles.tenNutTong}>{m.ten}</span>
        <span className={styles.phuNut}>{t.tt === 'khong' ? 'chưa có bài · tự học' : `${t.tt === 'xong' ? '✓ ' : ''}${t.xong}/${t.tong} bài`}</span>
        <span className={styles.chipTu}>{m.tu}</span>
        {t.tt !== 'khong' && <Sach />}
      </button>
    );
  };

  return (
    <div className={styles.duAnKhung}>
      <div className={styles.chonDuAn} role="group" aria-label="Chọn sản phẩm muốn làm">
        {DU_AN.map((d, i) => (
          <button key={d.id} type="button" aria-pressed={d.id === duAn.id} onClick={() => onChon(d.id)}>
            {i + 1}. {d.ten}
          </button>
        ))}
      </div>
      <div className={styles.hangDuAn}>
        <p className={styles.moTaDuAn}>{duAn.moTa}</p>
        {lam && (
          <Link className={styles.lamDuAn} href={`/du-an/${lam.id}`}>
            <b>
              {soChangXong === 0 ? 'Làm mini project này' : soChangXong >= lam.chang.length ? 'Mini project đã xong ✓ · xem lại' : `Tiếp tục mini project · ${soChangXong}/${lam.chang.length} chặng`}
            </b>
            <span>
              {lam.chang.length} chặng nối nhau, viết Python ngay trong trình duyệt, chấm tự động. Bài tự kiểm, không cộng XP.
            </span>
          </Link>
        )}
        <Link className={`${styles.lamDuAn} ${styles.lamPhu}`} href="/bat-loi-ai">
          <b>Bắt lỗi AI</b>
          <span>Mười đoạn mã viết theo kiểu trợ lý AI, đoạn đúng đoạn sai. Tìm ca làm nó sai rồi sửa lại. Khoảng 15 phút, không cần tài khoản.</span>
        </Link>
        <Link className={`${styles.lamDuAn} ${styles.lamPhu}`} href="/thu-90-giay">
          <b>Thử 90 giây</b>
          <span>Chạy một đoạn mã sai của học viên mẫu, xem ba phần của web đổi gợi ý theo, rồi sửa lại. Không cần tài khoản.</span>
        </Link>
      </div>

      <div className={styles.banDoDuAn} style={{ aspectRatio: `${KHUNG.rong} / ${KHUNG.cao}` }}>
        <svg viewBox={`0 0 ${KHUNG.rong} ${KHUNG.cao}`} aria-hidden="true">
          <g className={styles.net}>
            {NEN.map(([hinh, x, y, co]) => (
              <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${co})`}><NetVe hinh={hinh} /></g>
            ))}
          </g>
          {duAn.manh.map((m, i) => (
            <path
              key={m.id}
              className={`${styles.nanDuAn} ${tt[i].tt === 'khong' ? styles.nanKhong : ''}`}
              d={`M${vong[i].tuX} ${vong[i].tuY}Q${(vong[i].tuX + vong[i].denX) / 2} ${(vong[i].tuY + vong[i].denY) / 2 - 18} ${vong[i].denX} ${vong[i].denY}`}
            />
          ))}
        </svg>
        <div
          className={styles.tamDuAn}
          style={{
            left: `${((TAM.cx - TAM.w / 2) / KHUNG.rong) * 100}%`,
            top: `${((TAM.cy - TAM.h / 2) / KHUNG.cao) * 100}%`,
            width: `${(TAM.w / KHUNG.rong) * 100}%`,
            height: `${(TAM.h / KHUNG.cao) * 100}%`,
          }}
        >
          <span className={styles.nhanTam}>Project {DU_AN.indexOf(duAn) + 1}</span>
          <h2>{duAn.ten}</h2>
          <span>{duAn.sanPham}</span>
          <span>{du}/{duAn.manh.length} mảnh đã đủ · {coBai}/{duAn.manh.length} có bài</span>
          <span className={styles.thanh} aria-hidden="true"><b style={{ width: `${(100 * du) / duAn.manh.length}%` }} /></span>
        </div>
        {duAn.manh.map((m, i) => the(m, i, true))}
        <ul className={`${styles.bang} ${styles.chuThichDuAn}`} aria-label="Cách đọc">
          <li><svg className={styles.maLienKet} viewBox="0 0 46 14" aria-hidden="true"><path className={styles.nanDuAn} d="M2 7H44" /></svg>Có bài của Programming EDU</li>
          <li><svg className={styles.maLienKet} viewBox="0 0 46 14" aria-hidden="true"><path className={`${styles.nanDuAn} ${styles.nanKhong}`} d="M2 7H44" /></svg>Chưa có bài, có tài liệu tự học</li>
        </ul>
      </div>

      {/* Điện thoại và máy tính bảng: tâm rồi từng mảnh theo thứ tự */}
      <div className={styles.danhSachDuAn}>
        <div className={styles.tamDoc}>
          <b>{duAn.ten}</b>
          <span>{duAn.sanPham} · {du}/{duAn.manh.length} mảnh đã đủ</span>
        </div>
        <ol>{duAn.manh.map((m, i) => <li key={m.id}>{the(m, i, false)}</li>)}</ol>
      </div>
    </div>
  );
}
