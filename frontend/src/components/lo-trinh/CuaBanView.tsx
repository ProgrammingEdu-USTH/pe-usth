'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';

import {
  BUOC, CHO_CHAY, DA_BIET, MA_BUOC, MOI_TUAN, MUC_TIEU, boBuoc, buocDaBiet, cacHong, chuan, chuyen, daSua, docLoTrinh, ghiLoTrinh, loTrinhMau,
  loiNhac, mocTheoThuTu, themBuoc, veGoiY, xepLai,
  type LoTrinh, type MaBiet, type MaBuoc, type MaCho, type MaHong, type MaMuc, type MaVat,
} from '@/lib/lo-trinh/cua-ban';
import { docLoi, type ThayDoi } from '@/lib/lo-trinh/doc-loi';
import { baiTheoMa, nhacViVuong } from '@/lib/lo-trinh/vuong';
import { TEN_MOC, goiYTiep, lapKeHoach, mocDaDat, moiChung, soTuan, tuKhaoSat, type CayBai } from '@/lib/lo-trinh/ke-hoach';
import { hoSoDeGoiY } from '@/lib/ho-so/goi-y';
import type { HoSo } from '@/lib/ho-so/kieu';

import BanVe, { BanUseCase, DUONG_CHINH, HinhKhoi } from './BanVe';
import GoiYHoc from './GoiYHoc';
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
/** Chuyện gì xảy ra ở từng phần khi một yêu cầu đi qua, từ điện thoại tới kho dữ liệu. */
const QUA_DAY: Partial<Record<MaBuoc, string>> = {
  vitri: 'Điện thoại gói thứ bạn vừa bấm thành một yêu cầu rồi gửi đi.',
  quyen: 'Cổng hỏi: ai gửi, có được làm việc này không? Không thì trả về ngay từ đây.',
  nhieumay: 'Ngã rẽ chọn một máy đang rảnh. Máy nào cũng làm được như nhau.',
  api: 'Máy chủ kiểm tra yêu cầu rồi chạy mã lệnh để biết cần đọc hay ghi gì.',
  hoi: 'Máy chủ viết một câu hỏi cho kho: đọc dòng nào, ghi dòng nào.',
  dulieu: 'Kho ghi lại, báo đã xong. Câu trả lời đi ngược đường cũ về điện thoại.',
};
const MAN_RONG = '(min-width: 1180px) and (pointer: fine)';
const nghe = (goi: () => void) => {
  const m = window.matchMedia(MAN_RONG);
  m.addEventListener('change', goi);
  return () => m.removeEventListener('change', goi);
};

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
  const [to, setTo] = useState<'kien-truc' | 'use-case'>('kien-truc');
  /** Tờ "Nói để chỉnh" đang mở ở cột trái. */
  const [noi, setNoi] = useState(false);
  const [soi, setSoi] = useState<Soi>(null);
  /** Yêu cầu gửi thử đang ở chặng thứ mấy; null là chưa gửi. */
  const [don, setDon] = useState<number | null>(null);
  const [loi, setLoi] = useState('');
  const [deXuat, setDeXuat] = useState<Array<ThayDoi & { lay: boolean }> | null>(null);
  const [bao, setBao] = useState('');
  const [viKhaoSat, setViKhaoSat] = useState<string[]>([]);
  /** Bản ngay trước lần đổi cuối, để thử thoải mái mà không sợ mất. */
  const [hoan, setHoan] = useState<{ l: LoTrinh; cau: string } | null>(null);
  const [khongLuu, setKhongLuu] = useState(false);
  const [keo, setKeo] = useState<MaBuoc | null>(null);
  const rong = useSyncExternalStore(nghe, () => window.matchMedia(MAN_RONG).matches, () => false);
  const banDo = useRef<HTMLOListElement>(null);
  const thuTu = useRef<HTMLElement>(null);
  const ghim = useRef<HTMLElement>(null);
  const daKeo = useRef(false);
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

  /* Đang xem đề xuất thì bản vẽ và thứ tự học hiện luôn kết quả, chưa lưu gì cho tới khi bấm áp dụng. */
  const xem = useMemo(() => (deXuat ?? []).filter((d) => d.lay).reduce((x, d) => d.lam(x), l), [deXuat, l]);
  const dangXem = deXuat !== null && deXuat.length > 0;
  const moi = useMemo(() => new Set(dangXem ? xem.thu.filter((m) => !l.thu.includes(m)) : []), [dangXem, xem, l]);
  const bot = dangXem ? l.thu.filter((m) => !xem.thu.includes(m)) : [];

  const kh = useMemo(() => lapKeHoach(xem, cay, hs), [xem, cay, hs]);
  const qua = kh.qua;
  const muc = MUC_TIEU[xem.muc];
  const nhac = loiNhac(xem);
  const soNhac = Object.keys(nhac).length;
  /* Nhãn "Học tiếp" và sợi chỉ đỏ phải nằm ở đúng bước của bài mà thẻ gợi ý đang mời. */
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

  /** Các phần một yêu cầu đi qua, theo đúng lộ trình đang có. */
  const chang = DUONG_CHINH.filter((m) => xem.thu.includes(m));
  const dung = don === null ? undefined : chang[Math.min(don, chang.length - 1)];

  const chonTo = (t: typeof to) => {
    setTo(t);
    setSoi(null);
    setDon(null);
  };
  const moNoi = (co: boolean) => {
    setNoi(co);
    setMo(null);
    setDeXuat(null);
  };
  const batXep = (co: boolean) => {
    setXep(co);
    if (!co) return;
    moNoi(false);
    const em = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.requestAnimationFrame(() => thuTu.current?.scrollIntoView({ block: 'start', behavior: em ? 'auto' : 'smooth' }));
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
    setNoi(false);
  };

  const batKeo = (m: MaBuoc) => (e: PointerEvent<HTMLElement>) => {
    daKeo.current = false;
    if (!xep || e.button !== 0 || e.pointerType === 'touch') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    truocKeo.current = l;
    setKeo(m);
  };
  const dangKeo = (e: PointerEvent<HTMLElement>) => {
    if (!keo || !banDo.current) return;
    const the = [...banDo.current.querySelectorAll<HTMLElement>('[data-the]')].find((x) => {
      const r = x.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    const dich = the ? l.thu.indexOf(the.dataset.the as MaBuoc) : -1;
    if (dich < 0 || dich === l.thu.indexOf(keo)) return;
    daKeo.current = true;
    doi(chuyen(l, keo, dich), `“${BUOC[keo].ten}” đang ở bước ${dich + 1}.`, truocKeo.current ?? l);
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

  const demBai = (m: MaBuoc) => {
    const ds = kh.cuaBuoc[m] ?? [];
    return { tong: ds.length, xong: ds.filter((x) => kh.tt[x] === 'xong' || kh.tt[x] === 'vung').length };
  };

  const the = (m: MaBuoc) => {
    const b = BUOC[m], i = xem.thu.indexOf(m), n = nhac[m], { xong, tong } = demBai(m);
    const daQua = qua.has(m), biet = buocDaBiet(xem).includes(m), nhan = moi.has(m) ? 'Thêm mới' : m === toi ? (kh.daHoc + kh.daBiet ? 'Học tiếp' : 'Bắt đầu ở đây') : '';
    const lop = [rieng.the, daQua ? rieng.theXong : '', m === toi ? rieng.theToi : '', moi.has(m) ? rieng.theMoi : '', tam === m ? rieng.theTam : '', keo === m ? rieng.theKeo : '', xep ? rieng.theXep : ''];
    return (
      <li
        key={m}
        className={lop.filter(Boolean).join(' ')}
        data-the={m}
        onPointerEnter={() => setTam(m)}
        onPointerLeave={() => setTam(null)}
      >
        <i className={rieng.ghim} aria-hidden="true" />
        {nhan && <i className={rieng.nhan}>{nhan}</i>}
        <button
          type="button"
          className={rieng.tenThe}
          data-buoc={m}
          aria-haspopup={rong ? undefined : 'dialog'}
          aria-label={`Bước ${so(m)}: ${b.ten}${biet ? ', đã biết' : daQua ? ', đã xong' : m === toi ? ', học tiếp' : ''}`}
          onClick={() => { if (!daKeo.current) setMo(m); daKeo.current = false; }}
          onPointerDown={batKeo(m)}
          onPointerMove={dangKeo}
          onPointerUp={thaKeo}
          onPointerCancel={thaKeo}
        >
          <b className={rieng.so} aria-hidden="true">{daQua ? '✓' : so(m)}</b>
          <span>{b.ten}</span>
        </button>
        <div className={rieng.ruotThe}>
          <HinhKhoi ma={m} phan={daQua ? 1 : tong ? xong / tong : 0} />
          <p><small>Bạn làm ra</small>{b.ve}</p>
        </div>
        {xep ? (
          <div className={rieng.hangNut}>
            <button type="button" disabled={i === 0} onClick={() => doi(chuyen(l, m, i - 1), `“${b.ten}” lên bước ${i}.`)} aria-label={`Đưa ${b.ten} lên trước`}>← Trước</button>
            <button type="button" disabled={i === xem.thu.length - 1} onClick={() => doi(chuyen(l, m, i + 1), `“${b.ten}” xuống bước ${i + 2}.`)} aria-label={`Đưa ${b.ten} ra sau`}>Sau →</button>
            <button type="button" onClick={() => doi(boBuoc(l, m), `Đã bỏ “${b.ten}”.`)} aria-label={`Bỏ ${b.ten}`}>✕ Bỏ</button>
          </div>
        ) : n ? (
          <p className={rieng.nhac}>{n.chu}</p>
        ) : (
          <p className={rieng.chanThe}>
            <span>{tong ? `${xong}/${tong} bài` : 'Tự làm, chưa có bài'}</span>
            {b.choi?.[0] && <a href={b.choi[0].href} aria-label={`Quán Mây: ${b.choi[0].ten}`}>Chơi ở Quán Mây</a>}
          </p>
        )}
      </li>
    );
  };

  const moc = (ten: string, dat: boolean) => (
    <li key={ten} className={`${rieng.moc} ${dat ? rieng.mocDat : ''}`}>
      <i className={rieng.ghim} aria-hidden="true" />
      <svg viewBox="0 0 26 34" aria-hidden="true"><path className={rieng.canCo} d="M4 32V2" /><path className={rieng.laCo} d="M5 3h19l-5 7 5 7H5z" /></svg>
      <span>{ten}</span>
    </li>
  );

  const goc = () => document.querySelector('[data-lo-trinh]') ?? document.body;
  const nganBuoc = (taiCho: boolean) => mo && (
    <NganBuoc
      id={mo} l={l} cay={cay} hs={hs} kh={kh} taiCho={taiCho} onMo={setMo} onDong={() => setMo(null)}
      onXong={() => { doi({ ...l, xong: l.xong.includes(mo) ? l.xong.filter((x) => x !== mo) : [...l.xong, mo] }, l.xong.includes(mo) ? '' : `Đã đánh dấu xong “${BUOC[mo].ten}”.`); if (!l.xong.includes(mo)) setMo(null); }}
      onBiet={(k) => doi({ ...l, biet: l.biet.includes(k) ? l.biet.filter((x) => x !== k) : [...l.biet, k] })}
      onBo={() => { doi(boBuoc(l, mo), `Đã bỏ “${BUOC[mo].ten}”.`); setMo(null); }}
      onThem={() => doi(themBuoc(l, mo), `Đã thêm “${BUOC[mo].ten}”.`)}
    />
  );
  const banVe = {
    l: xem, qua, toi, so, bai: demBai, moi, tam, sang, don: dung ?? null,
    yeu: hong && (!chiu || hong.vo) ? hong.yeu : null, cuu: hong && chiu ? hong.cuu : null,
    onMo: (m: MaBuoc) => { if (xep && !l.thu.includes(m)) doi(themBuoc(l, m), `Đã thêm “${BUOC[m].ten}”.`); else setMo(m); },
    onRe: setTam,
  };

  return (
    <>
      <p className={rieng.cau}>
        Mình muốn dựng{' '}
        <select aria-label="Thứ bạn muốn dựng" value={l.muc} onChange={(e) => { setSoi(null); setDon(null); setDeXuat(null); doi(chuan({ ...l, muc: e.target.value as MaMuc })); }}>
          {(Object.keys(MUC_TIEU) as MaMuc[]).map((k) => <option key={k} value={k}>{MUC_TIEU[k].ten}</option>)}
        </select>
        , chạy trên{' '}
        <select aria-label="Chỗ chạy" value={l.cho} onChange={(e) => { setDeXuat(null); doi(chuan({ ...l, cho: e.target.value as MaCho })); }}>
          {(Object.keys(CHO_CHAY) as MaCho[]).map((k) => <option key={k} value={k}>{CHO_CHAY[k].ten}</option>)}
        </select>
        . Đã biết{' '}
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

      <div className={rieng.cot}>
        {rong && mo ? nganBuoc(true) : noi ? (
          <section className={rieng.toNoi} aria-labelledby="lt-noi">
            <i className={rieng.ghim} aria-hidden="true" />
            <div className={rieng.dauNoi}>
              <h2 id="lt-noi">Nói để chỉnh</h2>
              <button type="button" className={rieng.nutNho} onClick={() => moNoi(false)}>Đóng</button>
            </div>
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
                <p>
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
          </section>
        ) : (
          <>
            <div className={rieng.toTiep}>
              <i ref={ghim} className={rieng.ghim} aria-hidden="true" />
              <GoiYHoc
                l={xem} cay={cay} hs={hs} kh={kh} viKhaoSat={viKhaoSat} onMo={setMo}
                onBiet={(ma) => doi({ ...l, bietBai: [...l.bietBai, ma] }, `Đã ghi là bạn biết “${cay.bai[ma].ten}”.`)}
                onOn={(n) => doi({ ...l, daOn: [...l.daOn, ...n.cau.map((c) => c.dau)] }, n.kieu === 'on-truoc' ? `Đã ghi là bạn ôn xong “${cay.bai[n.ma].ten}”.` : `Thôi nhắc về “${baiTheoMa(n.ma, cay).ten}”.`)}
                onXong={(m) => doi({ ...l, xong: [...l.xong, m] }, `Đã đánh dấu xong “${BUOC[m].ten}”.`)}
                onThemBuoc={() => batXep(true)}
              />
            </div>
            <div className={rieng.toDem}>
              <i className={rieng.ghim} aria-hidden="true" />
              <p>Đã đi qua <b>{kh.daHoc}</b> trong <b>{kh.tong}</b> bài{kh.daBiet > 0 && <>, khai đã biết <b>{kh.daBiet}</b></>}</p>
              <span className={rieng.haiMau} aria-hidden="true">
                <b style={{ width: `${kh.tong ? (100 * kh.daHoc) / kh.tong : 0}%` }} />
                <i style={{ width: `${kh.tong ? (100 * kh.daBiet) / kh.tong : 0}%` }} />
              </span>
              {kh.con > 0 && (
                <p>
                  Mỗi tuần{' '}
                  <select aria-label="Số bài bạn định học mỗi tuần" value={l.moiTuan} onChange={(e) => doi({ ...l, moiTuan: Number(e.target.value) })}>
                    {MOI_TUAN.map((n) => <option key={n} value={n}>{n} bài</option>)}
                  </select>{' '}
                  thì khoảng <b>{soTuan(kh, xem)} tuần</b>
                </p>
              )}
            </div>
            <div className={rieng.toDoi}>
              <i className={rieng.ghim} aria-hidden="true" />
              <b>Chưa hợp với bạn?</b>
              <div>
                <button type="button" onClick={() => { batXep(false); moNoi(true); }}>Nói để chỉnh</button>
                <button type="button" aria-pressed={xep} onClick={() => batXep(!xep)}>{xep ? 'Xếp xong' : 'Tự xếp'}</button>
                <Link href={hs.khaoSat ? '/khao-sat#ket-qua' : '/khao-sat'}>{hs.khaoSat ? 'Xem khảo sát' : 'Làm khảo sát'}</Link>
              </div>
            </div>
          </>
        )}
        {khongLuu && <p className={styles.canhBao}>Trình duyệt không cho lưu, lộ trình này sẽ mất khi đóng trang.</p>}
      </div>

      <section className={rieng.to} aria-label="Bản vẽ hệ thống của bạn">
        <i className={`${rieng.ghim} ${rieng.ghimTrai}`} aria-hidden="true" />
        <i className={`${rieng.ghim} ${rieng.ghimPhai}`} aria-hidden="true" />
        {to === 'kien-truc' ? (
          <>
            <BanVe {...banVe} ghim={rong && !mo && !noi ? ghim : undefined} phong={rong ? mo : null} />
            <BanVe {...banVe} doc phong={null} />
          </>
        ) : (
          <BanUseCase l={xem} onViec={(i) => { setTo('kien-truc'); setSoi({ kieu: 'viec', i }); }} />
        )}

        <div className={rieng.chanTo}>
          {hong ? (
            <div className={`${rieng.ketQua} ${chiu ? rieng.chiu : rieng.gay}`} role="status">
              <p>
                <b>{hong.ten}: {chiu ? 'chịu được.' : 'gãy.'}</b> {chiu ? hong.chiu : hong.gay}
              </p>
              <div>
                {!chiu && <button type="button" className={rieng.nutChinh} onClick={() => doi(themBuoc(l, hong.cuu), `Đã thêm “${BUOC[hong.cuu].ten}”.`)}>Thêm “{BUOC[hong.cuu].nhan}”</button>}
                <button type="button" className={rieng.nut} onClick={() => setSoi(null)}>{chiu ? 'Thử chuyện khác' : 'Thôi'}</button>
              </div>
            </div>
          ) : viec ? (
            <div className={rieng.ketQua} role="status">
              <p>
                <b>{viec.ten}</b> đi theo đường màu đỏ.{viecThieu.length > 0 && <> Lộ trình của bạn chưa có: {danhSach(viecThieu.map((m) => BUOC[m].nhan.toLowerCase()))}.</>}
              </p>
              <div>
                <button type="button" className={rieng.nut} onClick={() => chonTo('use-case')}>Chọn việc khác</button>
                <button type="button" className={rieng.nut} onClick={() => setSoi(null)}>Xong</button>
              </div>
            </div>
          ) : dung && don !== null ? (
            <div className={rieng.ketQua}>
              <p role="status">
                <b>Chặng {don + 1}/{chang.length}, {BUOC[dung].nhan.toLowerCase()}:</b> {QUA_DAY[dung]}{!qua.has(dung) && ' Bạn chưa học xong phần này nên hình còn nét đứt.'}
              </p>
              <div>
                {don < chang.length - 1 && <button type="button" className={rieng.nutChinh} onClick={() => setDon(don + 1)}>Đi tiếp</button>}
                <button type="button" className={rieng.nut} onClick={() => setDon(null)}>{don < chang.length - 1 ? 'Thôi' : 'Xong'}</button>
              </div>
            </div>
          ) : to === 'use-case' ? (
            <p>Bấm một việc để xem nó đi qua những phần nào của bản vẽ.</p>
          ) : (
            <div className={rieng.thuHong}>
              {chang.length > 1 && <button type="button" className={rieng.nutGui} onClick={() => setDon(0)}>Gửi thử một yêu cầu</button>}
              <b>Thử cho hỏng:</b>
              {cacHong(xem.muc).map((h) => (
                <button key={h.id} type="button" onClick={() => { setMo(null); setSoi({ kieu: 'hong', id: h.id }); }}>{h.ten}</button>
              ))}
            </div>
          )}
          <div className={rieng.haiTo} role="group" aria-label="Loại sơ đồ">
            <button type="button" aria-pressed={to === 'kien-truc'} onClick={() => chonTo('kien-truc')}>Kiến trúc</button>
            <button type="button" aria-pressed={to === 'use-case'} onClick={() => chonTo('use-case')}>Use case</button>
          </div>
        </div>
      </section>

      <section ref={thuTu} className={rieng.thuTu} aria-labelledby="lt-thu-tu">
        <div className={rieng.dauThuTu}>
          <h2 id="lt-thu-tu">Thứ tự học</h2>
          <button type="button" className={rieng.nut} aria-pressed={xep} onClick={() => batXep(!xep)}>{xep ? 'Xếp xong' : 'Tự xếp lại'}</button>
        </div>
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
                  <span className={rieng.chiChuot}>Kéo tên bước sang chỗ mới, hoặc dùng nút trên từng thẻ.</span>
                  <span className={rieng.chiCham}>Dùng nút Trước, Sau, Bỏ ở từng thẻ.</span>{' '}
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
        <ol ref={banDo} className={rieng.cacThe}>
          {xem.thu.flatMap((m, i) => {
            const c = mocTheoThuTu(xem).find((x) => x.sau === i);
            return [the(m), ...(c ? [moc(c.ten, mocDat.includes(c.ten))] : [])];
          })}
          {moc(`Đích · dựng xong ${muc.ten}`, toi === undefined && xem.thu.length > 0)}
        </ol>
      </section>

      <p className={rieng.anDi} role="status" aria-live="polite">{bao}</p>

      {/* Đưa ra khỏi bảng: tổ tiên có `filter` hay `transform` làm `position: fixed` tính theo nó chứ không theo màn hình. */}
      {mo && !rong && createPortal(nganBuoc(false), goc())}
      {hoan && createPortal(
        <div className={rieng.hoanTac}>
          <span>{hoan.cau}</span>
          <button type="button" onClick={() => { doi(hoan.l); setBao('Đã hoàn tác.'); }}>Hoàn tác</button>
        </div>,
        goc(),
      )}
    </>
  );
}
