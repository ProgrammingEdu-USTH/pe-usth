'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { useHoSo } from '@/components/ho-so/useHoSo';
import type { BaiDuAn } from '@/lib/du-an/bai-du-an';
import { dangODau, goiYDuAn, type DangO } from '@/lib/du-an/goi-y-du-an';
import { chuTuToken, khoMay } from '@/lib/ho-so/kho';
import { phienTrongMay } from '@/lib/so-nguoi-hoc';

import s from './the-goi-y.module.css';

/** MỘT dự án mỗi lúc, kèm lý do. Người mới gặp năm lựa chọn cùng lúc thì không biết bắt đầu từ đâu. */
export default function TheGoiY({ bai }: { bai: BaiDuAn }) {
  const { hoSo, sanSang } = useHoSo();
  const [dangO, setDangO] = useState<Record<string, DangO> | null>(null);
  const [luot, setLuot] = useState(0);
  useEffect(() => {
    if (!sanSang) return;
    const id = window.requestAnimationFrame(() => setDangO(dangODau(chuTuToken(phienTrongMay().access), khoMay())));
    return () => window.cancelAnimationFrame(id);
  }, [sanSang, hoSo]);

  if (!dangO) return null;
  const ds = goiYDuAn(hoSo, dangO, (ma) => bai[ma]?.ten ?? ma);
  if (!ds.length) return <p className={s.het}>Bạn đã làm hết các dự án ở đây.</p>;
  const g = ds[luot % ds.length];
  const hoc = g.hocTruoc ? bai[g.hocTruoc] : null;
  return (
    <section className={s.the} aria-label="Dự án gợi ý" data-du-an={g.id} data-vi={g.vi.join(' ') || undefined}>
      <p className={s.nhan}>{g.dangDo ? 'Dự án đang làm dở' : 'Dự án gợi ý'} <span>khoảng {g.phut} phút</span></p>
      <h3>{g.ten}</h3>
      <p>{g.sanPham}.</p>
      <p className={s.lyDo}>{g.lyDo}</p>
      <p className={s.nut}>
        <Link className={s.chinh} href={`/du-an/${g.id}`}>{g.dangDo ? 'Làm tiếp' : 'Bắt đầu'}</Link>
        {ds.length > 1 && <button type="button" className={s.phu} onClick={() => setLuot(luot + 1)}>Dự án khác</button>}
      </p>
      {hoc && !g.dangDo && <p className={s.hoc}>Muốn sửa được mã thì học trước: <Link href={hoc.href}>{hoc.ten}</Link></p>}
    </section>
  );
}
