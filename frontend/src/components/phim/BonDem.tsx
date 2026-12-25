'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { RunResult } from '@/components/python-studio/runner/types';
import { keoVaoMan } from '@/lib/keo-vao-man';
import { giaiThichLoi } from '@/lib/loi-python';
import { demCua, ketCacDem, nhanXet } from '@/lib/phim';
import { doanCua, veCho, veDem } from '@/lib/phim/chu-dem';
import { DOAN_DEM, GIAY_DEM, NHANH_DEM } from '@/lib/phim/nhip';
import type { StudioLesson } from '@/lib/studio-lesson';

import SanKhau from './SanKhau';
import styles from './phim.module.css';

export default function BonDem({
  lesson,
  result,
  code,
  tuViet,
  running,
}: {
  lesson: StudioLesson;
  result: RunResult | null;
  code: string;
  tuViet: boolean;
  running: boolean;
}) {
  const cac = useMemo(() => demCua(lesson), [lesson]);
  const [lan, setLan] = useState<{ ket: RunResult | null; ma: string; so: number; dem: number }>({ ket: null, ma: '', so: 0, dem: 0 });
  if (result !== lan.ket) setLan({ ket: result, ma: code, so: lan.so + 1, dem: 0 });

  const ket = useMemo(
    () => (lan.ket ? ketCacDem(lesson, lan.ma, lan.ket.tests) : { dem: [], hong: null }),
    [lan.ket, lan.ma, lesson],
  );
  const chieu = ket.dem[Math.min(lan.dem, ket.dem.length - 1)];
  const xong = ket.dem.length > 0 && lan.dem >= ket.dem.length;
  const cuoiKhop = ket.dem.length === cac.length && ket.dem.every((d) => d.khop);
  const loiPython = lan.ket?.error ?? ket.hong;

  const hong = Boolean(lan.ket) && !chieu;
  const phu = useCallback(
    (x: CanvasRenderingContext2D, rong: number, t: number) => (chieu ? veDem(x, rong, t, chieu) : veCho(x, rong, hong)),
    [chieu, hong],
  );

  const goc = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!lan.ket) return;
    const hen = setTimeout(() => keoVaoMan(goc.current, { tuDau: true, canThay: 500 }), 80);
    return () => clearTimeout(hen);
  }, [lan.ket, xong]);

  const nho = loiPython && !chieu ? giaiThichLoi(loiPython) : null;
  const loi = running
    ? 'Phần mềm đang chạy dòng của bạn cho từng đêm…'
    : !lan.ket
      ? 'Sửa dòng mã rồi bấm nộp. Phần mềm sẽ chạy dòng đó cho cả bốn đêm.'
      : chieu
        ? xong
          ? nhanXet(ket.dem, cac.length, lan.ket.tests, ket.hong) + (cuoiKhop && tuViet ? ' Dòng này là của bạn viết.' : '')
          : `Đêm ${lan.dem + 1}: bán ${chieu.coc} cốc. Dòng của bạn đang chạy…`
        : nho
          ? `Python dừng lại${nho.dong ? ` ở dòng ${nho.dong}` : ''}: ${nho.cau}`
          : `Phần mềm chưa có con số nào để báo. ${loiPython || 'Xem phần kết quả chạy.'}`;

  return (
    <div ref={goc} className={styles.bonDem} data-da-chay={lan.ket ? '' : undefined}>
      <SanKhau
        khoa={chieu ? `${lan.so}:${Math.min(lan.dem, ket.dem.length - 1)}` : `cho${lan.so}`}
        tep={chieu ? doanCua(chieu) : DOAN_DEM[0]}
        giay={GIAY_DEM}
        ke={DOAN_DEM}
        toc={lan.dem ? NHANH_DEM : 1}
        dungHinh={!chieu}
        nhan={loi}
        phu={phu}
        onHet={() => {
          if (chieu) setLan((x) => (x.dem < ket.dem.length ? { ...x, dem: x.dem + 1 } : x));
        }}
      />
      <p className={styles.loi} role="status">{loi}</p>
      <ol className={styles.cacDem} aria-label="Kết quả từng đêm">
        {cac.map((d, i) => {
          const k = i < lan.dem ? ket.dem[i] : undefined;
          return (
            <li key={d.ten} data-ket={k ? (k.khop ? 'khop' : 'lech') : undefined} title={d.ten}>
              <span>{d.coc} cốc</span>
              <strong>{k ? k.may : '?'}</strong>
              <em>{k ? (k.khop ? '✓ khớp' : `cần ${k.that}`) : `đêm ${i + 1}`}</em>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
