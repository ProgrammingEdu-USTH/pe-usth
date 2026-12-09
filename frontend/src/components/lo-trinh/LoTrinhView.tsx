'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';

import type { BookshelfCourse } from '@/components/bookshelf/bookshelf-catalog';
import { useBookshelfProgress } from '@/components/bookshelf/useBookshelfProgress';
import { LofiRoomTopBar } from '@/components/ui';
import { BAN_DO, MUC } from '@/lib/lo-trinh/backend';
import type { BaiHoc } from '@/lib/lo-trinh/bai-hoc';
import { RONG, type O } from '@/lib/lo-trinh/ban-do';
import { danhDau, docTienDo, ghiTienDo, tongKet, type TienDo, type TrangThai } from '@/lib/lo-trinh/tien-do';
import { readDone } from '@/lib/static-courses';

import NenBanDo from './NenBanDo';
import NganChiTiet, { NHAN_TRANG_THAI } from './NganChiTiet';
import styles from './lo-trinh.module.css';
// Phông của giao diện thiên văn; chỉ tải khi một luật của theme dùng tới họ phông đó.
import '@/components/dai-thien-van/phong-chu.css';

const IDS = BAN_DO.o.map((o) => o.id);
const NHAN_DAU = { nen: 'nên học', khac: 'lựa chọn khác', tuy: 'học lúc nào cũng được' } as const;
/** Nghề chưa có bản đồ: ghi rõ "Sắp có", không dựng nút dẫn tới chỗ trống. */
const NGHE_SAP_CO = ['Data Analyst', 'AI Engineer', 'DevOps'];
const LE_NET = 76;

/** Chỉ cần `courseId` và số bài để đọc tiến độ khoá Python (xem useBookshelfProgress). */
const PYTHON = { courseId: 'python_advanced', lessonCount: 179 } as BookshelfCourse;

function Sach() {
  return (
    <svg className={styles.sach} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 3c2-1 4-1 6 .6C10 2 12 2 14 3v10c-2-1-4-1-6 .6C6 12 4 12 2 13z" />
      <path d="M8 3.6v10" />
    </svg>
  );
}

function Dau({ dau, ben }: { dau: O['dau']; ben?: O['ben'] }) {
  return <i className={`${styles.dau} ${styles[dau]} ${ben ? styles[ben] : ''}`} aria-hidden="true" />;
}

function ChuThich({ className }: { className: string }) {
  return (
    <ul className={`${styles.bang} ${className}`} aria-label="Chú thích">
      <li><Dau dau="nen" />Nên học</li>
      <li><Dau dau="khac" />Lựa chọn khác, chọn một</li>
      <li><Dau dau="tuy" />Học lúc nào cũng được</li>
      <li><Sach />Có bài trên Programming EDU</li>
    </ul>
  );
}

function NgheKhac({ className }: { className: string }) {
  return (
    <div className={`${styles.bang} ${className}`}>
      <b>Lộ trình nghề khác</b>
      <ul>
        {NGHE_SAP_CO.map((ten) => (
          <li key={ten}>
            {ten} <small>Sắp có</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function LoTrinhView({ baiHoc }: { baiHoc: Record<string, BaiHoc[]> }) {
  const [tienDo, setTienDo] = useState<TienDo>({});
  const [mo, setMo] = useState<string | null>(null);
  const [khongLuu, setKhongLuu] = useState(false);
  const [daHocTinh, setDaHocTinh] = useState<string[]>([]);
  const python = useBookshelfProgress(PYTHON);

  useEffect(() => {
    /* Đọc sau khung hình đầu: máy chủ không thấy được `localStorage`. */
    const id = window.requestAnimationFrame(() => {
      setTienDo(docTienDo(IDS));
      setDaHocTinh(
        (['database', 'database_advanced'] as const).flatMap((khoa) => readDone(khoa).map((no) => `${khoa}:${no}`)),
      );
      const ma = decodeURIComponent(window.location.hash.slice(1));
      if (Object.hasOwn(MUC, ma)) setMo(ma);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const daHoc = useMemo(
    () => new Set([...daHocTinh, ...python.completedNos.map((no) => `python_advanced:${no}`)]),
    [daHocTinh, python.completedNos],
  );

  const moMuc = useCallback((id: string) => {
    setMo(id);
    window.history.replaceState(window.history.state, '', `#${id}`);
  }, []);
  const dongMuc = useCallback(() => {
    setMo(null);
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }, []);
  const doiTrangThai = (t: TrangThai) => {
    if (!mo) return;
    const moi = danhDau(tienDo, mo, t);
    setTienDo(moi);
    setKhongLuu(!ghiTienDo(moi));
  };

  const dem = tongKet(IDS, tienDo);

  /* Đoạn đường tô đỏ: đi qua mọi trạm đã đánh dấu xong hoặc bỏ qua, kể từ đầu, không nhảy cóc. */
  let soKhuc = 0;
  for (const khuc of BAN_DO.doan) {
    if (khuc.tram && tienDo[khuc.tram] !== 'xong' && tienDo[khuc.tram] !== 'bo') break;
    soKhuc += 1;
  }
  const coTram = BAN_DO.doan.slice(0, soKhuc).some((k) => k.tram);
  const daQua = coTram
    ? `M${BAN_DO.goc.x} ${BAN_DO.goc.y} ${BAN_DO.doan.slice(0, soKhuc + 1).map((k) => k.d).join(' ')}`
    : '';

  const nut = (o: O, tren: boolean) => {
    const m = MUC[o.id], t = tienDo[o.id], coBai = (baiHoc[o.id]?.length ?? 0) > 0;
    const nhan = [m.ten, o.loai === 'muc' ? NHAN_DAU[o.dau] : 'chặng', coBai ? 'có bài trên Programming EDU' : '', t ? NHAN_TRANG_THAI[t] : '']
      .filter(Boolean)
      .join(', ');
    const viTri: CSSProperties | undefined = tren
      ? {
          left: `${(o.x / RONG) * 100}%`,
          top: `${(o.y / BAN_DO.cao) * 100}%`,
          width: `${(o.w / RONG) * 100}%`,
          height: `${(o.h / BAN_DO.cao) * 100}%`,
        }
      : undefined;
    return (
      <button
        key={o.id}
        type="button"
        className={`${styles.o} ${o.loai === 'tram' ? styles.tram : styles.muc} ${t ? styles[t] : ''} ${mo === o.id ? styles.dangMo : ''}`}
        style={viTri}
        data-muc={o.id}
        aria-label={nhan}
        aria-haspopup="dialog"
        onClick={() => moMuc(o.id)}
      >
        {o.loai === 'muc' && <Dau dau={o.dau} ben={tren ? o.ben : undefined} />}
        <span>{m.ten}</span>
        {coBai && <Sach />}
      </button>
    );
  };

  const tram = BAN_DO.o.filter((o) => o.loai === 'tram');

  return (
    // Ba dấu cho giao diện thiên văn: màn đợt 2, nền phòng đêm, bảng màu bản đồ.
    <div className={styles.khung} data-tv-surface="2" data-phong-dem="" data-lo-trinh="">
      {/* Phông viết tay có dấu tiếng Việt, chỉ trang này dùng; React đưa thẻ lên `<head>`. */}
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Patrick+Hand&display=swap" precedence="default" />
      <LofiRoomTopBar
        activeTab="roadmap"
        lessonsDone={python.source === 'api' ? python.completedNos.length : null}
        totalLessons={PYTHON.lessonCount}
      />
      <main className={styles.trang}>
        <div className={styles.giay}>
          <header className={styles.dauGiay}>
            <Link className={styles.veToanKhoa} href="/lo-trinh">
              ← Bản đồ toàn khoá
            </Link>
            <h1>Lộ trình Backend Developer</h1>
            <p>Từng bước để làm được phần máy chủ của một sản phẩm: dữ liệu, API, an toàn và đưa lên chạy thật.</p>
            <div className={styles.tienDo}>
              <span className={styles.phanTram}>{dem.phanTram}%</span>
              <span>
                {dem.xong}/{dem.tong} mục đã xong · {dem.dang} đang học · {dem.bo} bỏ qua
              </span>
              <span className={styles.thanh} aria-hidden="true">
                <b style={{ width: `${(dem.xong / dem.tong) * 100}%` }} />
                <i style={{ width: `${(dem.dang / dem.tong) * 100}%` }} />
              </span>
            </div>
            <p className={styles.ghiChu}>Đánh dấu của bạn lưu trên máy này.</p>
          </header>

          {/* Bản đồ cho màn rộng */}
          <div className={styles.banDo} style={{ aspectRatio: `${RONG} / ${BAN_DO.cao}` }}>
            <svg viewBox={`0 0 ${RONG} ${BAN_DO.cao}`} aria-hidden="true">
              <NenBanDo le={LE_NET} />
              <g className={styles.duong}>
                <path className={styles.duongBong} d={BAN_DO.duongChinh} />
                <path className={styles.duongNen} d={BAN_DO.duongChinh} />
                <path className={styles.duongNet} d={BAN_DO.duongChinh} />
                {daQua && <path className={styles.duongDaQua} d={daQua} />}
              </g>
              <path className={styles.chamDau} d={`M${BAN_DO.goc.x} 0V46`} />
              <text className={styles.tenNghe} x={BAN_DO.goc.x} y="98">Backend</text>
              {BAN_DO.khung.map((k) => (
                <g key={k.ten}>
                  <rect className={styles.khung} x={k.x} y={k.y} width={k.w} height={k.h} rx="16" />
                  <text className={styles.tenKhung} x={k.x + k.w / 2} y={k.y + 27}>{k.ten}</text>
                </g>
              ))}
              {BAN_DO.nhanh.map((n) => (
                <path key={n.d} className={n.kieu === 'cham' ? styles.nhanhCham : styles.nhanhLien} d={n.d} />
              ))}
              {BAN_DO.diemToa.map(([x, y]) => (
                <circle key={`${x}-${y}`} className={styles.diemToa} cx={x} cy={y} r="5" />
              ))}
              {BAN_DO.chu.map((c) => (
                <text key={c.ten} className={styles.tenKhung} x={c.x} y={c.y}>{c.ten}</text>
              ))}
              {BAN_DO.moc.map((m) => (
                <g key={m.ten} transform={`translate(${m.cx - m.w / 2} ${m.cy - 25})`}>
                  <rect className={styles.moc} width={m.w} height="50" rx="25" />
                  <path className={styles.cotCo} d="M34 39V9" />
                  <path className={styles.co} d="M35 10h22l-6 7 6 7H35z" />
                  <text className={styles.chuMoc} x={m.w / 2 + 18} y="31">{m.ten}</text>
                </g>
              ))}
            </svg>
            <ChuThich className={styles.chuThichTren} />
            <NgheKhac className={styles.ngheKhacTren} />
            {BAN_DO.o.map((o) => nut(o, true))}
          </div>

          {/* Điện thoại và máy tính bảng: cùng nội dung, một đường dọc */}
          <div className={styles.danhSach}>
            <ChuThich className={styles.chuThichDoc} />
            <ol>
              {tram.map((t) => (
                <li key={t.id}>
                  {nut(t, false)}
                  <div className={styles.cacMuc}>{BAN_DO.o.filter((o) => o.tram === t.id && o.loai === 'muc').map((o) => nut(o, false))}</div>
                </li>
              ))}
            </ol>
            <p className={styles.dich}>Đích · sẵn sàng thực tập Backend</p>
            <NgheKhac className={styles.ngheKhacDoc} />
          </div>
        </div>
      </main>

      {mo && MUC[mo] && (
        <NganChiTiet
          muc={MUC[mo]}
          bai={baiHoc[mo] ?? []}
          daHoc={daHoc}
          trangThai={tienDo[mo]}
          khongLuu={khongLuu}
          onDanhDau={doiTrangThai}
          onDong={dongMuc}
        />
      )}
    </div>
  );
}
