'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import { PyodideRunner } from '@/components/python-studio/runner/pyodide-runner';
import SnowCap from '@/components/snow/SnowCap';
import type { BaiDuAn } from '@/lib/du-an/bai-du-an';
import { DU_AN_NAM_BUOC, HAM, HAM_DOI, TEN_BUOC_5 } from '@/lib/du-an/nam-buoc';
import { chuongTrinhCham, docCham, type KetCham5 } from '@/lib/du-an/nam-buoc-cham';
import { MOI, docTienDo5, ghiTienDo5, moDuoc, type TenChu, type TenViec, type TienDo5, type Viec } from '@/lib/du-an/nam-buoc-tien-do';
import { chuTuToken, khoMay, type Chu } from '@/lib/ho-so/kho';
import { phienTrongMay } from '@/lib/so-nguoi-hoc';

import HoSoDuAnView from './HoSoDuAnView';
import { BuocCungAI, BuocHieu, BuocKeHoach } from './nam-buoc-dau';
import { BuocKiemChung, BuocLamChu } from './nam-buoc-cuoi';
import styles from './du-an.module.css';
import n from './du-an-nho.module.css';
import s from './nam-buoc.module.css';
import '@/components/dai-thien-van/phong-chu.css';

export type Cham = (ma: string, doi?: boolean) => Promise<KetCham5>;
export type Prop5 = {
  t: TienDo5;
  doi: (sua: (t: TienDo5) => Partial<TienDo5>) => void;
  doiViec: (v: TenViec, them: Partial<Viec>) => void;
  viet: (c: TenChu, chu: string) => void;
  tiep: () => void;
  cham: Cham;
  bai: BaiDuAn;
};

export default function DuAnNamBuocView({ bai }: { bai: BaiDuAn }) {
  const [t, setT] = useState<TienDo5>(MOI);
  const [sanSang, setSanSang] = useState(false);
  const [khongLuu, setKhongLuu] = useState(false);
  const chu = useRef<Chu>(null);
  const moiNhat = useRef<TienDo5>(MOI);
  const runner = useRef<PyodideRunner | null>(null);
  const dauRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      chu.current = chuTuToken(phienTrongMay().access);
      moiNhat.current = docTienDo5(chu.current, khoMay());
      setT(moiNhat.current);
      setSanSang(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const canPython = sanSang && t.buoc >= 3 && t.buoc <= 5;
  useEffect(() => {
    if (!canPython) return;
    const r = new PyodideRunner();
    runner.current = r;
    r.prewarm([]);
    return () => {
      r.dispose();
      runner.current = null;
    };
  }, [canPython]);

  const doi = useCallback((sua: (truoc: TienDo5) => Partial<TienDo5>) => {
    moiNhat.current = { ...moiNhat.current, ...sua(moiNhat.current) };
    setT(moiNhat.current);
    setKhongLuu(!ghiTienDo5(moiNhat.current, chu.current, khoMay()));
  }, []);
  const doiViec = useCallback((v: TenViec, them: Partial<Viec>) => doi((x) => ({ viec: { ...x.viec, [v]: { ...x.viec[v], ...them } } })), [doi]);
  const viet = useCallback((c: TenChu, moi: string) => doi((x) => ({ chu: { ...x.chu, [c]: moi } })), [doi]);

  const cham: Cham = useCallback(async (ma, laDoi = false) => {
    const r = runner.current;
    const kq = await r?.run({ code: chuongTrinhCham(ma, { ca: laDoi ? [] : moiNhat.current.ca, doi: laDoi }), tests: [], forbid: [], files: [], dataFiles: [], stdin: [], packages: [] });
    const k = kq && !kq.error ? docCham(kq.output, laDoi ? HAM_DOI : HAM) : null;
    return k ?? { loai: 'loi', dong: null, ke: kq?.error?.includes('5 giây') ? 'Mã chạy quá 5 giây. Xem lại vòng lặp có dừng được không.' : 'Chưa chạy được Python. Kiểm tra mạng rồi bấm lại. Bài của bạn vẫn còn nguyên.' };
  }, []);

  const sang = (b: TienDo5['buoc']) => {
    doi(() => ({ buoc: b }));
    window.requestAnimationFrame(() => {
      dauRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    });
  };
  const tiep = () => sang(Math.min(moDuoc(moiNhat.current), t.buoc + 1) as TienDo5['buoc']);
  const lamLai = () => {
    if (!window.confirm('Làm lại từ đầu? Mọi thứ bạn đã viết trong dự án này sẽ mất.')) return;
    doi(() => MOI);
    sang(1);
  };

  const mo = moDuoc(t);
  const prop: Prop5 = { t, doi, doiViec, viet, tiep, cham, bai };
  return (
    <div className={styles.khung} data-tv-surface="2" data-phong-dem="" data-lo-trinh="">
      <main className={styles.trang}>
        <div className={`${styles.mepGiay} ${s.vua}`}><SnowCap inset={26} /></div>
        <div className={`${styles.giay} ${s.vua}`} data-buoc={sanSang ? t.buoc : undefined}>
          <header className={n.dau}>
            <Link className={styles.ve} href="/ide">← Về Bàn thí nghiệm</Link>
            <h1>{DU_AN_NAM_BUOC.ten}</h1>
          </header>
          <ol className={s.thang} aria-label="Năm bước">
            {TEN_BUOC_5.map((ten, i) => {
              const so = (i + 1) as TienDo5['buoc'];
              return (
                <li key={ten}>
                  <button type="button" disabled={!sanSang || so > mo} aria-current={t.buoc === so ? 'step' : undefined} data-xong={so < mo || undefined} onClick={() => sang(so)}>
                    <b>{so}</b><span>{ten}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <h2 ref={dauRef} tabIndex={-1} className={n.buoc}>
            <small>{t.buoc === 6 ? 'Đã đi hết năm bước' : `Bước ${t.buoc} trên 5`}</small>
            {t.buoc === 6 ? 'Hồ sơ dự án của bạn' : TEN_BUOC_5[t.buoc - 1]}
          </h2>
          {khongLuu && <p className={styles.canhBao} role="status">Trình duyệt đang chặn lưu: bài sẽ mất khi tải lại trang.</p>}
          {sanSang && t.buoc === 1 && <BuocHieu {...prop} />}
          {sanSang && t.buoc === 2 && <BuocKeHoach {...prop} />}
          {sanSang && t.buoc === 3 && <BuocCungAI {...prop} />}
          {sanSang && t.buoc === 4 && <BuocKiemChung {...prop} />}
          {sanSang && t.buoc === 5 && <BuocLamChu {...prop} />}
          {sanSang && t.buoc === 6 && <HoSoDuAnView t={t} onLamLai={lamLai} />}
        </div>
      </main>
    </div>
  );
}
