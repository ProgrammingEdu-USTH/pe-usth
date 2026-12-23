'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';

import {
  BUOC, CHO_CHAY, DA_BIET, MA_BUOC, MOI_TUAN, MUC_TIEU, boBuoc, buocDaBiet, cacHong, chuan, chuyen, daSua, docLoTrinh, ghiLoTrinh, loTrinhMau,
  loiNhac, mocTheoThuTu, themBuoc, veGoiY, xepLai,
  type LoTrinh, type MaBiet, type MaBuoc, type MaCho, type MaHong, type MaMuc, type MaVat,
} from '@/lib/lo-trinh/cua-ban';
import { docLoi, type ThayDoi } from '@/lib/lo-trinh/doc-loi';
import { RONG, THE, TRAM, doanDaDi, taoDuong, type Tram } from '@/lib/lo-trinh/duong-cua-ban';
import { baiTheoMa, nhacViVuong } from '@/lib/lo-trinh/vuong';
import { TEN_MOC, goiYTiep, lapKeHoach, mocDaDat, moiChung, soTuan, tuKhaoSat, type CayBai } from '@/lib/lo-trinh/ke-hoach';
import { hoSoDeGoiY } from '@/lib/ho-so/goi-y';
import type { HoSo } from '@/lib/ho-so/kieu';

import BanVe, { BanUseCase } from './BanVe';
import GoiYHoc from './GoiYHoc';
import { HinhBuoc } from './HinhVe';
import { NetVe, type HinhNen } from './NenBanDo';
import NganBuoc from './NganBuoc';
import rieng from './cua-ban.module.css';
import styles from './lo-trinh.module.css';

const VI_DU = [
  'Làm app gọi món cho quán. Mình biết Python rồi, muốn học bảo mật trước.',
  'Làm trang tra cứu lịch học, đông người xem và không được sập.',
  'Mình ít thời gian, bỏ phần đưa lên mạng.',
];
/** Người học hỏi ngôn ngữ thì trả lời thẳng: lộ trình này không xoay quanh ngôn ngữ. */
const NGON_NGU = /python|java|golang|\bc\+\+|\bc#|\bphp\b/i;
/** Nét vẽ hai bên đường, lặp theo hàng: [hình, x, y, cỡ]. x tính từ phía có trạm (hàng lẻ thì lật sang phải), y từ tâm trạm. */
const NEN_HANG: ReadonlyArray<ReadonlyArray<readonly [HinhNen, number, number, number]>> = [
  [['nui', 72, 82, 0.8], ['cay', 122, 88, 0.6], ['may', 716, -8, 1]],
  [['cay', 58, 78, 0.85], ['cay', 88, 90, 0.6], ['laBan', 716, 2, 0.95]],
  [['song', 74, 80, 0.85], ['nui', 706, 2, 1.05], ['cay', 758, 10, 0.75]],
  [['may', 80, 82, 0.85], ['cay', 690, 4, 0.95], ['cay', 726, 14, 0.7]],
  [['cay', 56, 84, 0.8], ['nui', 104, 84, 0.65], ['song', 712, 6, 1]],
  [['nui', 76, 82, 0.8], ['may', 712, -4, 1], ['cay', 752, 34, 0.6]],
];

type Soi = { kieu: 'viec'; i: number } | { kieu: 'hong'; id: MaHong } | null;

const danhSach = (ds: readonly string[]) => ds.join(', ');

export default function CuaBanView({ cay, hs: hoSo, sanSang }: { cay: CayBai; hs: HoSo; /** Đã đọc xong phần trên máy; trước đó đừng kết luận là chưa khảo sát. */ sanSang: boolean }) {
  /* Người học tắt gợi ý theo hồ sơ thì trang chỉ còn biết bài nào đã học. */
  const hs = useMemo(() => hoSoDeGoiY(hoSo), [hoSo]);
  const daHoiNhanh = hs.bangChung.some((b) => b.nguon === 'hoi-nhanh');
  const [l, setL] = useState<LoTrinh>(() => loTrinhMau());
  const [mo, setMo] = useState<MaBuoc | null>(null);
  const [tam, setTam] = useState<MaBuoc | null>(null);
  const [xep, setXep] = useState(false);
  const [moBiet, setMoBiet] = useState(false);
  const [to, setTo] = useState<'kien-truc' | 'use-case' | 'nho'>('kien-truc');
  const [soi, setSoi] = useState<Soi>(null);
  const [loi, setLoi] = useState('');
  const [deXuat, setDeXuat] = useState<Array<ThayDoi & { lay: boolean }> | null>(null);
  const [bao, setBao] = useState('');
  const [viKhaoSat, setViKhaoSat] = useState<string[]>([]);
  /** Bản ngay trước lần đổi cuối, để thử thoải mái mà không sợ mất. */
  const [hoan, setHoan] = useState<{ l: LoTrinh; cau: string } | null>(null);
  const [khongLuu, setKhongLuu] = useState(false);
  const [keo, setKeo] = useState<MaBuoc | null>(null);
  const banDo = useRef<HTMLDivElement>(null);
  const truocKeo = useRef<LoTrinh | null>(null);

  useEffect(() => {
    if (!sanSang) return;
    const id = window.requestAnimationFrame(() => {
      const cu = docLoTrinh();
      if (cu) return setL(cu);
      const dau = tuKhaoSat(loTrinhMau(), hs.khaoSat, daHoiNhanh);
      setL(dau.l);
      setViKhaoSat(dau.vi);
    });
    return () => window.cancelAnimationFrame(id);
  }, [sanSang, hs.khaoSat, daHoiNhanh]);

  useEffect(() => {
    if (!hoan) return;
    const id = window.setTimeout(() => setHoan(null), 9000);
    return () => window.clearTimeout(id);
  }, [hoan]);

  const doi = (moi: LoTrinh, cau = '', goc = l) => {
    setL(moi);
    setBao(cau);
    setViKhaoSat([]);
    setHoan(cau ? { l: goc, cau } : null);
    setKhongLuu(!ghiLoTrinh(moi));
  };

  /* Đang xem đề xuất thì con đường và bản vẽ hiện luôn kết quả, chưa lưu gì cho tới khi bấm áp dụng. */
  const xem = useMemo(() => (deXuat ?? []).filter((d) => d.lay).reduce((x, d) => d.lam(x), l), [deXuat, l]);
  const dangXem = deXuat !== null && deXuat.length > 0;
  const moi = useMemo(() => new Set(dangXem ? xem.thu.filter((m) => !l.thu.includes(m)) : []), [dangXem, xem, l]);
  const bot = dangXem ? l.thu.filter((m) => !xem.thu.includes(m)) : [];

  const kh = useMemo(() => lapKeHoach(xem, cay, hs), [xem, cay, hs]);
  const qua = kh.qua;
  const muc = MUC_TIEU[xem.muc];
  const duong = useMemo(() => taoDuong(xem.thu, mocTheoThuTu(xem), `Đích · dựng xong ${MUC_TIEU[xem.muc].ten}`), [xem]);
  const nhac = loiNhac(xem);
  const soNhac = Object.keys(nhac).length;
  /* Cờ "học tiếp" trên đường và thẻ gợi ý phải luôn chỉ cùng một chỗ. */
  /* Nhãn "Học tiếp" trên bản đồ phải nằm ở đúng bước của bài mà thẻ gợi ý đang mời. */
  const toi = useMemo(() => {
    const g = goiYTiep(xem, cay, hs, kh).chinh, nhac = g && nhacViVuong(g.ma, cay, hs, kh, xem.daOn, moiChung(xem, hs)).chinh;
    return (nhac && kh.nha[nhac.ma]) ?? g?.buoc;
  }, [xem, cay, hs, kh]);
  const mocDat = mocDaDat(xem, kh);
  const conTruoc = dangXem ? lapKeHoach(l, cay, hs).con : kh.con;
  const thieu = MA_BUOC.filter((m) => !xem.thu.includes(m));
  const so = (m: MaBuoc) => xem.thu.indexOf(m) + 1;

  const hong = soi?.kieu === 'hong' ? cacHong(xem.muc).find((h) => h.id === soi.id) : undefined;
  const viec = soi?.kieu === 'viec' ? muc.viec[soi.i] : undefined;
  const chiu = hong ? xem.thu.includes(hong.cuu) : false;
  const sang: readonly MaVat[] | null = hong ? hong.di : viec ? viec.di : null;
  const viecThieu = viec ? viec.di.filter((m): m is MaBuoc => m !== 'dichvu' && !xem.thu.includes(m)) : [];

  const chonTo = (t: typeof to) => {
    setTo(t);
    setSoi(null);
    if (t !== 'nho') setDeXuat(null);
  };
  const hoi = (cau: string) => {
    const s = cau.trim();
    if (!s) return;
    setLoi(s);
    setDeXuat(docLoi(s, l).map((d) => ({ ...d, lay: true })));
  };
  const apDung = () => {
    doi(xem, 'Đã đổi lộ trình theo đề xuất.');
    setDeXuat(null);
    setLoi('');
    setTo('kien-truc');
  };

  const batKeo = (m: MaBuoc) => (e: PointerEvent<HTMLElement>) => {
    if (!xep || e.button !== 0 || e.pointerType === 'touch') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    truocKeo.current = l;
    setKeo(m);
  };
  const dangKeo = (e: PointerEvent<HTMLElement>) => {
    if (!keo || !banDo.current) return;
    const r = banDo.current.getBoundingClientRect(), y = ((e.clientY - r.top) / r.width) * RONG;
    let gan = 0;
    duong.tram.forEach((t, i) => { if (Math.abs(t.cy - y) < Math.abs(duong.tram[gan].cy - y)) gan = i; });
    if (l.thu.indexOf(keo) !== gan) doi(chuyen(l, keo, gan), `“${BUOC[keo].ten}” đang ở bước ${gan + 1}.`, truocKeo.current ?? l);
  };
  const thaKeo = () => setKeo(null);

  /** Khai biết một phần là bỏ cả chuỗi bài nền của nó, nên nói ngay số bài đã bỏ và để nút hoàn tác bên cạnh. */
  const doiBiet = (k: MaBiet) => {
    const co = l.biet.includes(k), moi = { ...l, biet: co ? l.biet.filter((x) => x !== k) : [...l.biet, k] };
    const n = Math.abs(lapKeHoach(l, cay, hs).con - lapKeHoach(moi, cay, hs).con);
    doi(moi, n ? (co ? `Đã đưa ${n} bài vào lại lộ trình.` : `Đã bỏ qua ${n} bài vì bạn biết ${DA_BIET[k].ten}.`) : '');
  };

  const tenBai = (ma: string) => TEN_MOC[ma] ?? cay.bai[ma]?.ten ?? ma;

  const baiLe = l.bietBai.filter((ma) => !TEN_MOC[ma]).length;
  const tenBiet = [...l.biet.map((k) => DA_BIET[k].ten), ...l.bietBai.flatMap((ma) => TEN_MOC[ma] ?? []), ...(baiLe ? [`${baiLe} bài`] : [])];

  const nutTram = (m: MaBuoc, t?: Tram) => {
    const daQua = qua.has(m), biet = buocDaBiet(xem).includes(m);
    const lop = [rieng.tram, daQua ? rieng.tramXong : '', m === toi ? rieng.tramToi : '', moi.has(m) ? rieng.tramMoi : '', tam === m ? rieng.tramTam : '', keo === m ? rieng.tramKeo : '', t ? rieng[t.ben] : '', xep ? rieng.tramXep : ''];
    return (
      <button
        type="button"
        className={lop.filter(Boolean).join(' ')}
        data-buoc={m}
        aria-haspopup="dialog"
        aria-label={`Bước ${so(m)}: ${BUOC[m].ten}${biet ? ', đã biết' : daQua ? ', đã xong' : m === toi ? ', học tiếp' : ''}`}
        onClick={() => setMo(m)}
        onPointerDown={batKeo(m)}
        onPointerMove={dangKeo}
        onPointerUp={thaKeo}
        onPointerCancel={thaKeo}
        onPointerEnter={() => setTam(m)}
        onPointerLeave={() => setTam(null)}
      >
        {(m === toi || moi.has(m)) && <i className={rieng.nhan}>{moi.has(m) ? 'Thêm mới' : kh.daHoc + kh.daBiet ? 'Học tiếp' : 'Bắt đầu ở đây'}</i>}
        <b className={rieng.so} aria-hidden="true">{daQua ? '✓' : so(m)}</b>
        <span>{BUOC[m].ten}</span>
      </button>
    );
  };

  const the = (m: MaBuoc) => {
    const b = BUOC[m], i = xem.thu.indexOf(m), n = nhac[m], ds = kh.cuaBuoc[m]!, hoc = ds.filter((x) => kh.tt[x] === 'xong' || kh.tt[x] === 'vung').length;
    return (
      <>
        <button type="button" className={rieng.theVe} onClick={() => setMo(m)} aria-label={`${b.ten}: bạn làm ra ${b.ve}`} aria-haspopup="dialog">
          <HinhBuoc ma={m} className={rieng.hinhNho} />
          <span>
            <small>Bạn làm ra</small>
            {b.ve}
          </span>
        </button>
        {xep ? (
          <div className={rieng.hangNut}>
            <button type="button" disabled={i === 0} onClick={() => doi(chuyen(l, m, i - 1), `“${b.ten}” lên bước ${i}.`)} aria-label={`Đưa ${b.ten} lên trước`}>↑ Trước</button>
            <button type="button" disabled={i === xem.thu.length - 1} onClick={() => doi(chuyen(l, m, i + 1), `“${b.ten}” xuống bước ${i + 2}.`)} aria-label={`Đưa ${b.ten} ra sau`}>↓ Sau</button>
            <button type="button" onClick={() => doi(boBuoc(l, m), `Đã bỏ “${b.ten}”.`)} aria-label={`Bỏ ${b.ten}`}>✕ Bỏ</button>
          </div>
        ) : n ? (
          <p className={rieng.nhac}>{n.chu}</p>
        ) : (
          <div className={rieng.hangNut}>
            {ds.length > 0 ? (
              <button type="button" onClick={() => setMo(m)} aria-haspopup="dialog" aria-label={`${ds.length} bài học của bước ${b.ten}, đã học ${hoc}`}>
                <svg className={styles.sach} viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M2 3c2-1 4-1 6 .6C10 2 12 2 14 3v10c-2-1-4-1-6 .6C6 12 4 12 2 13z" />
                  <path d="M8 3.6v10" />
                </svg>
                {hoc > 0 && `${hoc}/`}{ds.length} bài
              </button>
            ) : (
              <span className={rieng.chua}>Tự làm</span>
            )}
            {b.choi?.[0] && (
              <a href={b.choi[0].href} aria-label={`Quán Mây: ${b.choi[0].ten}`}>
                <svg className={rieng.ly} viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M3 5h9v5q0 4-4.500 4T3 10zM12 6q3 0 2.500 2.500T12 11M5.500 3q1-1 0-2M9 3q1-1 0-2" />
                </svg>
                Quán Mây
              </a>
            )}
          </div>
        )}
      </>
    );
  };

  const moc = (ten: string, dich?: boolean) => (
    <p key={ten} className={`${rieng.mocDoc} ${dich ? rieng.dichDoc : ''} ${(dich ? toi === undefined && xem.thu.length > 0 : mocDat.includes(ten)) ? rieng.mocDat : ''}`}>
      <svg viewBox="0 0 26 34" aria-hidden="true"><path className={rieng.canCo} d="M4 32V2" /><path className={rieng.laCo} d="M5 3h19l-5 7 5 7H5z" /></svg>
      {ten}
    </p>
  );

  const theo = (x: number, y: number, w: number, h: number): CSSProperties => ({
    left: `${((x - w / 2) / RONG) * 100}%`, top: `${((y - h / 2) / duong.cao) * 100}%`, width: `${(w / RONG) * 100}%`, height: `${(h / duong.cao) * 100}%`,
  });
  const daDi = doanDaDi(duong, qua);

  return (
    <div className={rieng.haiPhan}>
      <div className={rieng.phanDuong}>
        <p className={rieng.cau}>
          Mình muốn dựng{' '}
          <select aria-label="Thứ bạn muốn dựng" value={l.muc} onChange={(e) => { setSoi(null); setDeXuat(null); doi(chuan({ ...l, muc: e.target.value as MaMuc })); }}>
            {(Object.keys(MUC_TIEU) as MaMuc[]).map((k) => <option key={k} value={k}>{MUC_TIEU[k].ten}</option>)}
          </select>
          , chạy trên{' '}
          <select aria-label="Chỗ chạy" value={l.cho} onChange={(e) => { setDeXuat(null); doi(chuan({ ...l, cho: e.target.value as MaCho })); }}>
            {(Object.keys(CHO_CHAY) as MaCho[]).map((k) => <option key={k} value={k}>{CHO_CHAY[k].ten}</option>)}
          </select>
          . Mình đã biết{' '}
          <button type="button" className={rieng.choTrong} aria-expanded={moBiet} onClick={() => setMoBiet(!moBiet)}>
            {danhSach(tenBiet) || 'chưa gì cả'}
          </button>
          .
        </p>
        {moBiet && (
          <div className={rieng.cacBiet} role="group" aria-label="Phần bạn đã biết">
            {(Object.keys(DA_BIET) as MaBiet[]).map((k) => (
              <button key={k} type="button" aria-pressed={l.biet.includes(k)} onClick={() => doiBiet(k)}>
                {DA_BIET[k].ten}
              </button>
            ))}
            {/* Bài khai từ khảo sát hay từ nút "mình biết rồi" cũng phải thấy và gỡ được ở đây. */}
            {l.bietBai.map((ma) => (
              <button key={ma} type="button" aria-pressed="true" onClick={() => doi({ ...l, bietBai: l.bietBai.filter((x) => x !== ma) }, `Đã đưa “${tenBai(ma)}” vào lại lộ trình.`)}>
                {tenBai(ma)}
              </button>
            ))}
          </div>
        )}
        <GoiYHoc
          l={xem} cay={cay} hs={hs} kh={kh} viKhaoSat={viKhaoSat} onMo={setMo}
          onBiet={(ma) => doi({ ...l, bietBai: [...l.bietBai, ma] }, `Đã ghi là bạn biết “${cay.bai[ma].ten}”.`)}
          onOn={(n) => doi({ ...l, daOn: [...l.daOn, ...n.cau.map((c) => c.dau)] }, n.kieu === 'on-truoc' ? `Đã ghi là bạn ôn xong “${cay.bai[n.ma].ten}”.` : `Thôi nhắc về “${baiTheoMa(n.ma, cay).ten}”.`)}
          onXong={(m) => doi({ ...l, xong: [...l.xong, m] }, `Đã đánh dấu xong “${BUOC[m].ten}”.`)}
          onThemBuoc={() => setXep(true)}
        />
        <div className={rieng.hangLam}>
          <div className={rieng.tien}>
            <span className={rieng.haiMau} aria-hidden="true">
              <b style={{ width: `${kh.tong ? (100 * kh.daHoc) / kh.tong : 0}%` }} />
              <i style={{ width: `${kh.tong ? (100 * kh.daBiet) / kh.tong : 0}%` }} />
            </span>
            <p>
              Đã học <b>{kh.daHoc}</b>{kh.daBiet > 0 && <>, đã biết <b>{kh.daBiet}</b></>}, còn <b>{kh.con}</b> bài.{' '}
              {kh.con > 0 && (
                <span>
                  Mỗi tuần{' '}
                  <select aria-label="Số bài bạn định học mỗi tuần" value={l.moiTuan} onChange={(e) => doi({ ...l, moiTuan: Number(e.target.value) })}>
                    {MOI_TUAN.map((n) => <option key={n} value={n}>{n} bài</option>)}
                  </select>{' '}
                  thì khoảng <b>{soTuan(kh, xem)} tuần</b>.
                </span>
              )}
            </p>
          </div>
          <button type="button" className={rieng.nutChinh} aria-pressed={to === 'nho'} onClick={() => chonTo(to === 'nho' ? 'kien-truc' : 'nho')}>Nói để chỉnh</button>
          <button type="button" className={rieng.nut} aria-pressed={xep} onClick={() => { setXep(!xep); setDeXuat(null); if (to === 'nho') setTo('kien-truc'); }}>{xep ? 'Xếp xong' : 'Tự xếp'}</button>
        </div>
        {khongLuu && <p className={styles.canhBao}>Trình duyệt không cho lưu, lộ trình này sẽ mất khi đóng trang.</p>}

        {(xep || soNhac > 0) && !dangXem && (
          <div className={rieng.khoXep}>
            {soNhac > 0 && (
              <p>
                {soNhac} bước đang thiếu thứ cần học trước.{' '}
                {Object.values(nhac).some((n) => n?.sua) && <button type="button" onClick={() => doi(xepLai(l), 'Đã xếp lại.')}>Xếp lại giúp mình</button>}
              </p>
            )}
            {xep && (
              <>
                <p>
                  <span className={rieng.chiChuot}>Kéo trạm lên xuống, hoặc dùng nút bên cạnh.</span>
                  <span className={rieng.chiCham}>Dùng nút Trước, Sau, Bỏ ở từng bước.</span>{' '}
                  Bấm để thêm phần chưa chọn:
                </p>
                <div>
                  {thieu.map((m) => (
                    <button key={m} type="button" aria-label={`Thêm ${BUOC[m].ten}`} onClick={() => doi(themBuoc(l, m), `Đã thêm “${BUOC[m].ten}”.`)}>
                      + <span className={rieng.chiChuot}>{BUOC[m].ten}</span><span className={rieng.chiCham}>{BUOC[m].nhan}</span>
                    </button>
                  ))}
                  {daSua(l) && <button type="button" className={rieng.veLai} onClick={() => doi(veGoiY(l), 'Đã về lộ trình gợi ý.')}>Về lộ trình gợi ý</button>}
                </div>
              </>
            )}
          </div>
        )}

        {/* Con đường cho màn rộng */}
        <div ref={banDo} className={rieng.banDo} style={{ aspectRatio: `${RONG} / ${duong.cao}` }}>
          <svg viewBox={`0 0 ${RONG} ${duong.cao}`} aria-hidden="true">
            <g className={styles.net}>
              {duong.tram.flatMap((t, i) => NEN_HANG[i % NEN_HANG.length].map(([hinh, x, y, co]) => (
                <g key={`${i}-${x}`} transform={`translate(${t.ben === 'trai' ? x : RONG - x} ${t.cy + y}) scale(${co})`}>
                  <NetVe hinh={hinh} />
                </g>
              )))}
            </g>
            <g className={styles.duong}>
              <path className={styles.duongBong} d={duong.d} />
              <path className={styles.duongNen} d={duong.d} />
              <path className={styles.duongNet} d={duong.d} />
              {/* Phủ nền đường lên trước để nét đỏ không chồng lên nét đen. */}
              {daDi && <path className={styles.duongNen} d={daDi} />}
              {daDi && <path className={styles.duongDaQua} d={daDi} />}
            </g>
            {duong.tram.map((t) => {
              const x1 = t.ben === 'trai' ? t.cx + TRAM.w / 2 : t.cx - TRAM.w / 2, x2 = t.ben === 'trai' ? t.theX : t.theX + THE.w, g = (x1 + x2) / 2;
              return (
                <g key={t.id}>
                  {[-27, 33].map((dy) => <path key={dy} className={styles.nhanhCham} d={`M${x1} ${t.cy}C${g} ${t.cy} ${g} ${t.cy + dy} ${x2} ${t.cy + dy}`} />)}
                  <circle className={styles.diemToa} cx={x1} cy={t.cy} r="5" />
                </g>
              );
            })}
            {duong.moc.map((m) => (
              <g key={m.ten} className={(m.dich ? toi === undefined && xem.thu.length > 0 : mocDat.includes(m.ten)) ? rieng.mocDat : undefined} transform={`translate(${m.cx - m.w / 2} ${m.cy - 24})`}>
                <rect className={styles.moc} width={m.w} height="48" rx="24" />
                <path className={styles.cotCo} d="M32 38V9" />
                <path className={styles.co} d="M33 10h22l-6 7 6 7H33z" />
                <text className={styles.chuMoc} x={m.w / 2 + 16} y="31">{m.ten}</text>
              </g>
            ))}
          </svg>
          {duong.tram.map((t) => (
            <div key={t.id} className={rieng.choTram} style={theo(t.cx, t.cy, TRAM.w, TRAM.h)}>{nutTram(t.id, t)}</div>
          ))}
          {duong.tram.map((t) => (
            <div key={t.id} className={`${rieng.choThe} ${rieng[`the_${t.ben}`]}`} style={theo(t.theX + THE.w / 2, t.cy, THE.w, THE.h)}>{the(t.id)}</div>
          ))}
        </div>

        {/* Điện thoại: cùng nội dung trên một đường dọc */}
        <ol className={rieng.doc}>
          {xem.thu.map((m, i) => {
            const c = mocTheoThuTu(xem).find((x) => x.sau === i);
            return (
              <li key={m}>
                {nutTram(m)}
                <div className={rieng.theDoc}>{the(m)}</div>
                {c && moc(c.ten)}
              </li>
            );
          })}
          <li>{moc(`Đích · dựng xong ${muc.ten}`, true)}</li>
        </ol>
      </div>

      <aside className={rieng.to} aria-label="Bản vẽ hệ thống của bạn">
        <div className={rieng.dauTo}>
          <h2>{to === 'nho' ? 'Nói để chỉnh lộ trình' : 'Bản vẽ của bạn'}</h2>
          {to === 'nho' ? (
            <button type="button" className={rieng.nutNho} onClick={() => chonTo('kien-truc')}>Về bản vẽ</button>
          ) : (
            <div className={rieng.haiTo} role="group" aria-label="Loại sơ đồ">
              <button type="button" aria-pressed={to === 'kien-truc'} onClick={() => chonTo('kien-truc')}>Kiến trúc</button>
              <button type="button" aria-pressed={to === 'use-case'} onClick={() => chonTo('use-case')}>Use case</button>
            </div>
          )}
        </div>

        {to === 'kien-truc' && (
          <BanVe
            l={xem} qua={qua} toi={toi} so={so} moi={moi} tam={tam} sang={sang} hienThieu={xep}
            yeu={hong && (!chiu || hong.vo) ? hong.yeu : null} cuu={hong && chiu ? hong.cuu : null}
            onMo={(m) => { if (xep && !l.thu.includes(m)) doi(themBuoc(l, m), `Đã thêm “${BUOC[m].ten}”.`); else setMo(m); }}
            onRe={setTam}
          />
        )}
        {to === 'use-case' && <BanUseCase l={xem} onViec={(i) => { setTo('kien-truc'); setSoi({ kieu: 'viec', i }); }} />}

        {to === 'kien-truc' && !hong && !viec && (
          <div className={rieng.thuHong}>
            <b>Thử cho hỏng</b>
            {cacHong(xem.muc).map((h) => (
              <button key={h.id} type="button" onClick={() => setSoi({ kieu: 'hong', id: h.id })}>{h.ten}</button>
            ))}
          </div>
        )}
        {to === 'use-case' && <p className={rieng.chanTo}>Bấm một việc để xem nó đi qua những phần nào của bản vẽ.</p>}
        {hong && (
          <div className={`${rieng.ketQua} ${chiu ? rieng.chiu : rieng.gay}`} role="status">
            <p>
              <b>{hong.ten}: {chiu ? 'chịu được.' : 'gãy.'}</b> {chiu ? hong.chiu : hong.gay}
            </p>
            <div>
              {!chiu && <button type="button" className={rieng.nutChinh} onClick={() => doi(themBuoc(l, hong.cuu), `Đã thêm “${BUOC[hong.cuu].ten}”.`)}>Thêm “{BUOC[hong.cuu].nhan}”</button>}
              <button type="button" className={rieng.nut} onClick={() => setSoi(null)}>{chiu ? 'Thử chuyện khác' : 'Thôi'}</button>
            </div>
          </div>
        )}
        {viec && (
          <div className={rieng.ketQua} role="status">
            <p>
              <b>{viec.ten}</b> đi theo đường màu đỏ.{viecThieu.length > 0 && <> Lộ trình của bạn chưa có: {danhSach(viecThieu.map((m) => BUOC[m].nhan.toLowerCase()))}.</>}
            </p>
            <div>
              <button type="button" className={rieng.nut} onClick={() => chonTo('use-case')}>Chọn việc khác</button>
              <button type="button" className={rieng.nut} onClick={() => setSoi(null)}>Xong</button>
            </div>
          </div>
        )}

        {to === 'nho' && (
          <div className={rieng.nho}>
            <form onSubmit={(e) => { e.preventDefault(); hoi(loi); }}>
              <label htmlFor="lt-loi">Bạn muốn làm gì, đã biết gì, muốn bỏ phần nào?</label>
              <textarea id="lt-loi" rows={3} value={loi} maxLength={400} placeholder="Viết như nhắn cho bạn cùng lớp" onChange={(e) => setLoi(e.target.value)} />
              <button type="submit" className={rieng.nutChinh} disabled={!loi.trim()}>Xem đề xuất</button>
            </form>
            {deXuat === null && (
              <div className={rieng.viDu}>
                <b>Hoặc thử một câu</b>
                {VI_DU.map((c) => <button key={c} type="button" onClick={() => hoi(c)}>{c}</button>)}
              </div>
            )}
            {deXuat !== null && deXuat.length === 0 && <p>Mình chưa tìm thấy gì để đổi từ câu này. Thử nói rõ thứ bạn muốn làm, hoặc bấm “Tự xếp”.</p>}
            {dangXem && (
              <>
                <ul className={rieng.deXuat}>
                  {deXuat.map((d, i) => (
                    <li key={d.id}>
                      <label>
                        <input type="checkbox" checked={d.lay} onChange={() => setDeXuat(deXuat.map((x, j) => (j === i ? { ...x, lay: !x.lay } : x)))} />
                        <span><b>{d.nhan}</b>{d.vi}</span>
                      </label>
                    </li>
                  ))}
                </ul>
                <p className={rieng.tomTat}>
                  {moi.size > 0 && <>Thêm: {danhSach([...moi].map((m) => BUOC[m].ten.toLowerCase()))}. </>}
                  {bot.length > 0 && <>Bớt: {danhSach(bot.map((m) => BUOC[m].ten.toLowerCase()))}. </>}
                  Còn {kh.con} bài phải học{conTruoc !== kh.con && `, trước đó là ${conTruoc}`}.
                </p>
                <div className={rieng.hangLam}>
                  <button type="button" className={rieng.nutChinh} disabled={!deXuat.some((d) => d.lay)} onClick={apDung}>Áp dụng</button>
                  <button type="button" className={rieng.nut} onClick={() => { setDeXuat(null); setLoi(''); }}>Thôi</button>
                </div>
              </>
            )}
            {deXuat !== null && NGON_NGU.test(loi) && <p className={rieng.ghiNho}>Lộ trình này không xoay quanh một ngôn ngữ. Bạn dùng ngôn ngữ nào cũng đi được.</p>}
            <p className={rieng.ghiNho}>Bản này đọc câu của bạn bằng luật có sẵn, chưa gọi AI.</p>
          </div>
        )}
      </aside>

      <p className={rieng.anDi} role="status" aria-live="polite">{bao}</p>

      {/* Đưa ra khỏi tờ giấy: `filter` của tờ giấy làm `position: fixed` bên trong tính theo giấy chứ không theo màn hình. */}
      {mo && createPortal(
        <NganBuoc
          id={mo} l={l} cay={cay} hs={hs} kh={kh} onMo={setMo} onDong={() => setMo(null)}
          onXong={() => { doi({ ...l, xong: l.xong.includes(mo) ? l.xong.filter((x) => x !== mo) : [...l.xong, mo] }, l.xong.includes(mo) ? '' : `Đã đánh dấu xong “${BUOC[mo].ten}”.`); if (!l.xong.includes(mo)) setMo(null); }}
          onBiet={(k) => doi({ ...l, biet: l.biet.includes(k) ? l.biet.filter((x) => x !== k) : [...l.biet, k] })}
          onBo={() => { doi(boBuoc(l, mo), `Đã bỏ “${BUOC[mo].ten}”.`); setMo(null); }}
          onThem={() => doi(themBuoc(l, mo), `Đã thêm “${BUOC[mo].ten}”.`)}
        />,
        document.querySelector('[data-lo-trinh]') ?? document.body,
      )}
      {hoan && createPortal(
        <div className={rieng.hoanTac}>
          <span>{hoan.cau}</span>
          <button type="button" onClick={() => { doi(hoan.l); setBao('Đã hoàn tác.'); }}>Hoàn tác</button>
        </div>,
        document.querySelector('[data-lo-trinh]') ?? document.body,
      )}
    </div>
  );
}
