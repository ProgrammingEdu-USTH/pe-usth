'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';

import type { BookshelfCourse } from '@/components/bookshelf/bookshelf-catalog';
import { useBookshelfProgress } from '@/components/bookshelf/useBookshelfProgress';
import { useHoSo } from '@/components/ho-so/useHoSo';
import { LofiRoomTopBar } from '@/components/ui';
import { napMayChu } from '@/lib/ho-so/doc';
import { taoDoThi } from '@/lib/lo-trinh/do-thi';
import { DU_AN, DU_AN_THEO_ID } from '@/lib/lo-trinh/du-an';
import type { CayBai } from '@/lib/lo-trinh/ke-hoach';
import {
  NUT, NUT_THEO_ID, SAP_CO, TEN_KHOA, goiYHocTiep, tienDoNut, type BaiNut, type KhoaTong, type NutTong,
} from '@/lib/lo-trinh/tong';
import { readDone } from '@/lib/static-courses';

import CuaBanView from './CuaBanView';
import DuAnView, { khoaManh } from './DuAnView';
import NganManh from './NganManh';
import { useVung } from './useVung';
import NganNut from './NganNut';
import { NetVe, type HinhNen } from './NenBanDo';
import SnowCap from '@/components/snow/SnowCap';
import rieng from './cua-ban.module.css';
import styles from './lo-trinh.module.css';
// Phông của giao diện thiên văn; chỉ tải khi một luật của theme dùng tới họ phông đó.
import '@/components/dai-thien-van/phong-chu.css';

const DO_THI = taoDoThi(NUT, SAP_CO);
/** Nét vẽ lấp các khoảng giấy trống giữa khung các khoá: [hình, x, y, cỡ] theo toạ độ của DO_THI. */
const NEN_TONG: ReadonlyArray<readonly [HinhNen, number, number, number]> = [
  ['may', 480, 1010, 1.2], ['laBan', 590, 1190, 2.1], ['cay', 700, 1040, 1.3], ['cay', 742, 1062, 0.9], ['nui', 470, 1400, 1.7], ['cay', 560, 1412, 1.2],
  ['song', 700, 1370, 1.4], ['may', 90, 1390, 1.2], ['nui', 250, 1480, 1.9], ['nui', 150, 1500, 1.3], ['cay', 60, 1510, 1.3], ['cay', 345, 1505, 1],
  ['song', 460, 1560, 1.4], ['cay', 690, 1540, 1.4], ['cay', 735, 1560, 1], ['song', 110, 1650, 1.4], ['cay', 270, 1660, 1.3], ['cay', 312, 1682, 0.9],
  ['may', 600, 1660, 1.2], ['nui', 480, 1720, 1.4],
];
const KHOA_THU_TU: KhoaTong[] = ['python_advanced', 'machine_learning', 'database', 'database_advanced'];
const HOC_TINH = ['database', 'database_advanced', 'machine_learning'] as const;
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

function ChuThich({ className }: { className: string }) {
  return (
    <ul className={`${styles.bang} ${className}`} aria-label="Cách đọc bản đồ">
      <li><svg className={styles.maLienKet} viewBox="0 0 46 14" aria-hidden="true"><path className={styles.canhCan} d="M2 7H44" /></svg>Cần học trước</li>
      <li><svg className={styles.maLienKet} viewBox="0 0 46 14" aria-hidden="true"><path className={styles.canhNen} d="M2 7H44" /></svg>Nên biết trước</li>
      <li><svg className={styles.maLienKet} viewBox="0 0 46 14" aria-hidden="true"><path className={`${styles.canhCan} ${styles.canhKhoa}`} d="M2 7H44" /></svg>Nối sang khoá khác</li>
      <li><Sach />Có bài trên Programming EDU</li>
      <li className={styles.ghiChuBang}>Phần cùng hàng, khác nhánh: học song song được.</li>
    </ul>
  );
}

type Kieu = 'cua-ban' | 'ban-do' | 'du-an';
const TEN_KIEU: Record<Kieu, { nut: string; tieuDe: string }> = {
  'cua-ban': { nut: 'Của bạn', tieuDe: 'Lộ trình của bạn' },
  'ban-do': { nut: 'Toàn khoá', tieuDe: 'Bản đồ toàn khoá' },
  'du-an': { nut: 'Project ở giữa', tieuDe: 'Làm ra một sản phẩm' },
};

/** Địa chỉ giữ kiểu đang xem để chia sẻ được: `?kieu=ban-do`, `?kieu=du-an&da=<project>`; "của bạn" là mặc định nên không cần tham số. */
function ghiUrl(kieu: Kieu, daId: string, hash = '') {
  const q = kieu === 'du-an' ? `?kieu=du-an&da=${daId}` : kieu === 'ban-do' ? '?kieu=ban-do' : '';
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${q}${hash}`);
}

export default function TongView({
  bai,
  baiManh,
  cay,
  idBackend,
  gopY,
}: {
  bai: Record<string, BaiNut[]>;
  /** Bài của từng mảnh, theo `project/mảnh`. */
  baiManh: Record<string, BaiNut[]>;
  /** Các bài mà "Lộ trình của bạn" dùng tới, kèm quan hệ học trước. */
  cay: CayBai;
  idBackend: string[];
  /** Địa chỉ form góp ý của nhóm; null khi chưa đặt. */
  gopY: string | null;
}) {
  const [mo, setMo] = useState<string | null>(null);
  const [kieu, setKieu] = useState<Kieu>('cua-ban');
  const [daId, setDaId] = useState(DU_AN[0].id);
  const [moManh, setMoManh] = useState<string | null>(null);
  const [daHocTinh, setDaHocTinh] = useState<string[]>([]);
  const { hoSo, sanSang, docLai } = useHoSo();
  const python = useBookshelfProgress(PYTHON);
  const { vung, coPhien, lamMoi } = useVung();

  useEffect(() => {
    /* Đọc sau khung hình đầu: máy chủ không thấy được `localStorage`. Bấm "quay lại" từ bài học thì trang có thể sống lại từ
       bộ nhớ đệm, không dựng lại: đọc thêm ở `pageshow`, nếu không gợi ý vẫn chỉ vào bài vừa học xong. */
    const doc = () => {
      setDaHocTinh(HOC_TINH.flatMap((khoa) => readDone(khoa).map((no) => `${khoa}:${no}`)));
      docLai();
    };
    const id = window.requestAnimationFrame(doc);
    /* Bài Python học xong nằm ở máy chủ, nên trang sống lại thì hỏi lại máy chủ. */
    const songLai = (e: PageTransitionEvent) => {
      doc();
      if (e.persisted) void napMayChu().then(doc);
    };
    window.addEventListener('pageshow', songLai);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener('pageshow', songLai);
    };
  }, [docLai]);

  useEffect(() => {
    /* Đọc sau khung hình đầu: máy chủ không thấy được `localStorage`. */
    const id = window.requestAnimationFrame(() => {
      const q = new URLSearchParams(window.location.search);
      const k = q.get('kieu');
      if (k === 'du-an' || k === 'ban-do') setKieu(k);
      const da = q.get('da');
      if (da && DU_AN_THEO_ID[da]) setDaId(da);
      const ma = decodeURIComponent(window.location.hash.slice(1));
      /* Liên kết cũ tới một mục của bản đồ nghề Backend: chuyển sang trang của nó. */
      if (idBackend.includes(ma)) window.location.replace(`/lo-trinh/backend#${ma}`);
      else if (NUT_THEO_ID[ma]) {
        setKieu('ban-do');
        setMo(ma);
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [idBackend]);

  const daHoc = useMemo(
    () => new Set([...daHocTinh, ...python.completedNos.map((no) => `python_advanced:${no}`)]),
    [daHocTinh, python.completedNos],
  );
  const tien = useMemo(
    () => Object.fromEntries(NUT.map((n) => [n.id, { ...tienDoNut(bai[n.id] ?? [], daHoc), vung: vung[n.id]?.daVung === true }])),
    [bai, daHoc, vung],
  );
  const goiY = useMemo(() => goiYHocTiep(tien), [tien]);

  const moNut = useCallback((id: string) => {
    setMoManh(null);
    setKieu('ban-do');
    setMo(id);
    window.history.replaceState(window.history.state, '', `${window.location.pathname}#${id}`);
  }, []);
  const dongNut = useCallback(() => {
    setMo(null);
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }, []);
  const chonKieu = (k: Kieu) => {
    setMo(null);
    setMoManh(null);
    setKieu(k);
    ghiUrl(k, daId);
  };
  const chonDuAn = (id: string) => {
    setMoManh(null);
    setDaId(id);
    ghiUrl('du-an', id);
  };
  const duAn = DU_AN_THEO_ID[daId];
  const manhMo = duAn.manh.find((m) => m.id === moManh) ?? null;

  const tongBai = NUT.reduce((s, n) => s + (tien[n.id]?.tong ?? 0), 0);
  const daXongBai = NUT.reduce((s, n) => s + (tien[n.id]?.xong ?? 0), 0);
  const nutXong = NUT.filter((n) => tien[n.id]?.trangThai === 'xong').length;
  const dangHoc = NUT.filter((n) => tien[n.id]?.trangThai === 'dang').length;
  const daVung = NUT.filter((n) => tien[n.id]?.vung).length;
  const ds = NUT.filter((n) => goiY.has(n.id));

  const nhanNut = (n: NutTong) => {
    const t = tien[n.id];
    if (n.duAn) return 'Dự án';
    if (goiY.has(n.id)) return n.vao && !t?.xong ? 'Điểm vào' : 'Học tiếp';
    return n.vao ? 'Điểm vào' : '';
  };

  const nut = (n: NutTong, tren: boolean) => {
    const o = DO_THI.o.find((q) => q.id === n.id)!;
    const t = tien[n.id] ?? { xong: 0, tong: 0, trangThai: 'chua' as const };
    const nhan = nhanNut(n);
    const aria = [n.ten, `${t.xong} trên ${t.tong} bài`, t.trangThai === 'xong' ? 'đã xong' : t.trangThai === 'dang' ? 'đang học' : '', 'vung' in t && t.vung ? 'đã vững' : '', nhan.toLowerCase()].filter(Boolean).join(', ');
    const viTri: CSSProperties | undefined = tren
      ? { left: `${(o.x / DO_THI.rong) * 100}%`, top: `${(o.y / DO_THI.cao) * 100}%`, width: `${(o.w / DO_THI.rong) * 100}%`, height: `${(o.h / DO_THI.cao) * 100}%` }
      : undefined;
    return (
      <button
        key={n.id}
        type="button"
        data-nut={n.id}
        style={viTri}
        aria-label={aria}
        aria-haspopup="dialog"
        className={`${styles.nutTong} ${t.trangThai === 'xong' ? styles.nutXong : t.trangThai === 'dang' ? styles.nutDang : ''} ${goiY.has(n.id) ? styles.nutGoiY : ''} ${n.duAn ? styles.nutDuAn : ''} ${mo === n.id ? styles.dangMo : ''}`}
        onClick={() => moNut(n.id)}
      >
        {nhan && <i className={`${styles.nhanNut} ${n.duAn ? styles.nhanDuAn : nhan === 'Học tiếp' ? styles.nhanTiep : styles.nhanVao}`}>{nhan}</i>}
        {'vung' in t && t.vung && <i className={styles.dauVung} aria-hidden="true">Vững</i>}
        <span className={styles.tenNutTong}>{n.ten}</span>
        <span className={styles.phuNut}>{t.trangThai === 'xong' ? '✓ ' : ''}{t.xong}/{t.tong} bài</span>
        <span className={styles.thanhNut} aria-hidden="true"><b style={{ width: `${t.tong ? (100 * t.xong) / t.tong : 0}%` }} /></span>
        <Sach />
      </button>
    );
  };

  const theoKhoa = (khoa: KhoaTong) => NUT.filter((n) => n.khoa === khoa).sort((a, b) => a.hang - b.hang || a.lan - b.lan);
  const canTruoc = (n: NutTong) => [...n.can, ...(n.nen ?? [])].map((id) => NUT_THEO_ID[id].ten);

  return (
    // Ba dấu cho giao diện thiên văn: màn đợt 2, nền phòng đêm, bảng màu bản đồ.
    <div className={styles.khung} data-tv-surface="2" data-phong-dem="" data-lo-trinh="">
      <LofiRoomTopBar activeTab="roadmap" lessonsDone={python.source === 'api' ? python.completedNos.length : null} totalLessons={PYTHON.lessonCount} />
      <main className={styles.trang}>
        <div className={`${styles.mepGiay} ${rieng.mepBang}`}><SnowCap inset={16} /></div>
        {/* Cùng một tấm bảng ghim với bảng treo cạnh cửa sổ ở Góc học: bấm vào bảng đó là tới đây. */}
        <div className={`${rieng.bang} ${kieu === 'cua-ban' ? rieng.bangCuaBan : ''}`}>
          <h1 className={rieng.tenBang}>{TEN_KIEU[kieu].tieuDe}</h1>
          <div className={`${styles.baNutKieu} ${rieng.kieuXem}`} role="group" aria-label="Chọn cách xem lộ trình">
            {(Object.keys(TEN_KIEU) as Kieu[]).map((k) => (
              <button key={k} type="button" aria-pressed={kieu === k} onClick={() => chonKieu(k)}>{TEN_KIEU[k].nut}</button>
            ))}
          </div>

          {kieu === 'cua-ban' && <CuaBanView cay={cay} hs={hoSo} sanSang={sanSang} />}

          <div hidden={kieu === 'cua-ban'} className={`${styles.giay} ${styles.giayRong} ${rieng.giayGhim}`}>
            <header className={styles.dauGiay}>
              <p>
                {kieu === 'ban-do'
                  ? 'Học theo đường nối, hoặc chọn nhánh bạn cần. Bài nào cũng mở sẵn.'
                  : 'Chọn một sản phẩm muốn làm, rồi bấm vào từng mảnh để học đúng các bài của nó. Bài nào cũng mở sẵn.'}
              </p>
              <div className={styles.gonTien}>
                <div className={styles.tienDo} title="Tính theo các bài bạn đã học thật, không có nút tự đánh dấu.">
                  <span className={styles.phanTram}>{tongBai ? Math.round((100 * daXongBai) / tongBai) : 0}%</span>
                  <span>
                    {daXongBai}/{tongBai} bài đã học · {nutXong}/{NUT.length} phần đã xong{dangHoc > 0 ? ` · ${dangHoc} đang học` : ''}{daVung > 0 ? ` · ${daVung} phần đã vững` : ''}
                  </span>
                  <span className={styles.thanh} aria-hidden="true">
                    <b style={{ width: `${tongBai ? (100 * daXongBai) / tongBai : 0}%` }} />
                  </span>
                </div>
                {ds.length > 0 && (
                  <div className={styles.goiYHang}>
                    <b>Học tiếp</b>
                    <ul aria-label="Các phần nên học tiếp">
                      {ds.slice(0, 3).map((n) => (
                        <li key={n.id}>
                          <button type="button" className={styles.chipNut} onClick={() => moNut(n.id)}>
                            {n.ten} <small>· {TEN_KHOA[n.khoa]}</small>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </header>

            {kieu === 'du-an' && (
              <DuAnView duAn={duAn} baiManh={baiManh} daHoc={daHoc} mo={moManh} onChon={chonDuAn} onMoManh={(id) => { setMo(null); setMoManh(id); }} />
            )}

            {/* Bản đồ cho màn rộng */}
            <div hidden={kieu !== 'ban-do'} className={styles.banDoTong} style={{ aspectRatio: `${DO_THI.rong} / ${DO_THI.cao}` }}>
              <svg viewBox={`0 0 ${DO_THI.rong} ${DO_THI.cao}`} aria-hidden="true">
                <g className={styles.net}>
                  {NEN_TONG.map(([hinh, x, y, co]) => (
                    <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${co})`}><NetVe hinh={hinh} /></g>
                  ))}
                </g>
                {DO_THI.khung.map((k) => (
                  <g key={k.khoa}>
                    <rect className={styles.khungKhoa} x={k.x} y={k.y} width={k.w} height={k.h} rx="18" />
                    <text className={`${styles.tenKhoaTong} ${k.tieuDe === 'phai' ? styles.tenKhoaPhai : ''}`} x={k.tieuDe === 'phai' ? k.x + k.w - 18 : k.x + 18} y={k.y + 30}>
                      {TEN_KHOA[k.khoa]}
                    </text>
                  </g>
                ))}
                <rect className={`${styles.khungKhoa} ${styles.khungSapCo}`} x={DO_THI.khungSapCo.x} y={DO_THI.khungSapCo.y} width={DO_THI.khungSapCo.w} height={DO_THI.khungSapCo.h} rx="18" />
                <text className={styles.tenKhoaTong} x={DO_THI.khungSapCo.x + 18} y={DO_THI.khungSapCo.y + 30}>Sắp có</text>
                {DO_THI.canh.map((c) => (
                  <g key={`${c.tu}>${c.den}`} data-canh={`${c.tu}>${c.den}`}>
                    <path className={`${c.loai === 'can' ? styles.canhCan : styles.canhNen} ${c.sangKhoa ? styles.canhKhoa : ''}`} d={c.d} />
                    <path className={`${styles.muiTen} ${c.sangKhoa ? styles.muiKhoa : ''}`} d={`M${c.mui[0]} ${c.mui[1]} l-7 -11 h14z`} />
                  </g>
                ))}
              </svg>
              <ChuThich className={styles.chuThichTong} />
              {NUT.map((n) => nut(n, true))}
              {DO_THI.sapCo.map((s) => (
                <div
                  key={s.id}
                  className={styles.nutSapCo}
                  style={{ left: `${(s.x / DO_THI.rong) * 100}%`, top: `${(s.y / DO_THI.cao) * 100}%`, width: `${(s.w / DO_THI.rong) * 100}%`, height: `${(s.h / DO_THI.cao) * 100}%` }}
                >
                  <i className={`${styles.nhanNut} ${styles.nhanSap}`}>Sắp có</i>
                  <span className={styles.tenNutTong}>{SAP_CO.find((x) => x.id === s.id)!.ten}</span>
                </div>
              ))}
            </div>

            {/* Điện thoại và máy tính bảng: cùng nội dung, xếp dọc theo khoá */}
            <div hidden={kieu !== 'ban-do'} className={styles.danhSachTong}>
              <ChuThich className={styles.chuThichDoc} />
              {KHOA_THU_TU.map((khoa) => (
                <section key={khoa} className={styles.khoaDoc} aria-label={TEN_KHOA[khoa]}>
                  <h2>{TEN_KHOA[khoa]}</h2>
                  <ol>
                    {theoKhoa(khoa).map((n) => (
                      <li key={n.id}>
                        {nut(n, false)}
                        {canTruoc(n).length > 0 && <p className={styles.canTruoc}>Cần trước: {canTruoc(n).join(', ')}</p>}
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
              <section className={styles.khoaDoc} aria-label="Sắp có">
                <h2>Sắp có</h2>
                <ul className={styles.sapCoDoc}>
                  {SAP_CO.map((s) => (
                    <li key={s.id}>{s.ten}</li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
          <div className={`${styles.chanTrang} ${rieng.chanBang}`}>
            <Link className={styles.ngheLien} href="/lo-trinh/backend">
              <b>Lộ trình theo nghề: Backend Developer</b>
              <span>Từng kỹ năng, bài học của mình và tài liệu miễn phí →</span>
            </Link>
            {gopY && (
              <a className={styles.mauGiay} href={gopY} target="_blank" rel="noreferrer">
                Bạn thấy kiểu nào dễ hiểu hơn? Góp ý <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
        </div>
      </main>

      {manhMo && (
        <NganManh duAn={duAn} manh={manhMo} bai={baiManh[khoaManh(duAn.id, manhMo.id)] ?? []} daHoc={daHoc} onMoNut={moNut} onDong={() => setMoManh(null)} />
      )}
      {mo && NUT_THEO_ID[mo] && (
        <NganNut nut={NUT_THEO_ID[mo]} bai={bai[mo] ?? []} daHoc={daHoc} tien={tien} goiY={goiY} vung={vung[mo]} coPhien={coPhien} onNopKiemTra={lamMoi} onMo={moNut} onDong={dongNut} />
      )}
    </div>
  );
}
