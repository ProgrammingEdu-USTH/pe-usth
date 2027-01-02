'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

import { DEM, SO_BAN, TEN_DEM, gioChu, laiMoiDem, CHI_PHI, laiChu, soChu, type Dem, type HoaDon } from '@/lib/du-an/nam-buoc';
import { IT_NHAT_CHU, TRAN_CHU, duChu, type TenChu, type TienDo5 } from '@/lib/du-an/nam-buoc-tien-do';
import { withInlineCode } from '@/lib/inline-code';
import { keoVaoMan } from '@/lib/keo-vao-man';
import { useVaiTro } from '@/lib/use-vai-tro';

import styles from './du-an.module.css';
import n from './du-an-nho.module.css';
import s from './nam-buoc.module.css';

export function useKeo(dau: unknown) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (dau) keoVaoMan(ref.current, { canThay: 200 });
  }, [dau]);
  return ref;
}

export function Noi({ ai, children }: { ai: 'Linh' | 'Nhanh'; children: ReactNode }) {
  return (
    <div className={s.noi} data-ai={ai}>
      <b aria-hidden="true">{ai[0]}</b>
      <div><strong>{ai}</strong>{children}</div>
    </div>
  );
}

const loaiDon = (h: HoaDon) => (h.huy ? 'huy' : h.gio < 2200 ? 'som' : 'tinh');

export function BangDon({ don }: { don: readonly HoaDon[] }) {
  return (
    <table className={s.don}>
      <thead><tr><th>Đêm</th><th>Giờ</th><th>Tiền</th><th>Vốn</th><th>Huỷ</th></tr></thead>
      <tbody>
        {don.map((h) => (
          <tr key={`${h.dem}-${h.gio}-${h.tien}`} data-huy={h.huy || undefined}>
            <td>{h.dem}</td><td>{gioChu(h.gio)}</td><td>{h.tien}</td><td>{h.von}</td><td>{h.huy ? 'có' : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function BayDem({ dau = 'T2', hienLai = false }: { dau?: Dem; hienLai?: boolean }) {
  const [dem, setDem] = useState<Dem>(dau);
  const cua = SO_BAN.filter((h) => h.dem === dem);
  return (
    <section className={s.so} aria-label="Sổ bán hàng bảy đêm mở thử">
      <div className={s.bayDem}>
        {DEM.map((d) => {
          const don = SO_BAN.filter((h) => h.dem === d);
          const lai = laiMoiDem(don, 1, CHI_PHI);
          return (
            <button key={d} type="button" aria-pressed={d === dem} aria-label={`${TEN_DEM[d]}, ${don.length} đơn${hienLai ? `, ${laiChu(lai)}` : ''}`} onClick={() => setDem(d)}>
              <span className={s.chong} aria-hidden="true">
                {don.map((h) => <i key={h.gio} data-loai={loaiDon(h)} style={{ height: 6 + h.tien / 7 }} />)}
              </span>
              <b>{d}</b>
              {hienLai && <em data-lo={lai < 0 || undefined}>{lai < 0 ? '−' : lai > 0 ? '+' : ''}{soChu(lai)}</em>}
            </button>
          );
        })}
      </div>
      <p className={s.tenDem}>{TEN_DEM[dem]}</p>
      {cua.length ? <BangDon don={cua} /> : <p className={s.vang}>Mưa cả tối, quán vẫn mở nhưng không có khách nào.</p>}
      <p className={n.nho}>Tiền và vốn tính bằng nghìn đồng. Bấm một đêm để xem đơn của đêm đó. Quán và số liệu do nhóm Programming EDU dựng.</p>
    </section>
  );
}

export function OLai({ nhan, nut, onTra, dang }: { nhan: string; nut: string; onTra: (x: number) => void; dang?: boolean }) {
  const [lo, setLo] = useState(false);
  const [chu, setChu] = useState('');
  const [nhac, setNhac] = useState(false);
  return (
    <form
      className={s.oLai}
      onSubmit={(e) => {
        e.preventDefault();
        const so = /^\d{1,6}([.,]\d{1,3})?$/.test(chu.trim()) ? Number(chu.trim().replace(',', '.')) : null;
        setNhac(so === null);
        if (so !== null) onTra(lo ? -so : so);
      }}
    >
      <fieldset>
        <legend>{nhan}</legend>
        <span className={s.hai}>
          {[false, true].map((x) => <button key={String(x)} type="button" aria-pressed={lo === x} onClick={() => setLo(x)}>{x ? 'Lỗ' : 'Lãi'}</button>)}
        </span>
        <input className={n.oSo} aria-label={`${nhan} Số nghìn đồng`} inputMode="decimal" autoComplete="off" enterKeyHint="go" value={chu} onChange={(e) => setChu(e.target.value)} />
        <span>nghìn</span>
        <button type="submit" className={styles.nutChay} disabled={dang}>{nut}</button>
      </fieldset>
      {nhac && <p className={n.nhac} role="status">Gõ một số không âm, ví dụ 35. Quán mất tiền thì bấm Lỗ.</p>}
    </form>
  );
}

export function OViet({ t, c, viet, nhan, goi }: { t: TienDo5; c: TenChu; viet: (c: TenChu, chu: string) => void; nhan: string; goi: string }) {
  const chu = t.chu[c];
  const laKhach = useVaiTro() === 'khach';
  return (
    <label className={s.viet}>
      <b>{nhan}</b>
      <span>{withInlineCode(goi)}</span>
      <textarea className={s.khungViet} rows={3} maxLength={TRAN_CHU} value={chu} onChange={(e) => viet(c, e.target.value)} />
      <small>{duChu(chu) ? `${laKhach ? 'Chưa đăng nhập nên không được lưu.' : 'Đã lưu trên máy này.'} Phần này do người chấm đọc, máy không chấm.` : `Viết ít nhất ${IT_NHAT_CHU} ký tự.`}</small>
    </label>
  );
}

export function Tiep({ duoc, con, nhan, onTiep }: { duoc: boolean; con: string; nhan: string; onTiep: () => void }) {
  return (
    <p className={`${n.nut} ${s.tiep}`}>
      <button type="button" className={styles.nutChay} disabled={!duoc} onClick={onTiep}>{nhan}</button>
      {!duoc && <span>{con}</span>}
    </p>
  );
}
