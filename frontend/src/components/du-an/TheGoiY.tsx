'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { useHoSo } from '@/components/ho-so/useHoSo';
import type { BaiDuAn } from '@/lib/du-an/bai-du-an';
import { dangODau, goiYDuAn, type DangO } from '@/lib/du-an/goi-y-du-an';
import { chuTuToken, khoMay } from '@/lib/ho-so/kho';
import { phienTrongMay } from '@/lib/so-nguoi-hoc';
import { lanVuong, maDangVuong, type MaVuong } from '@/lib/thu-hong/bai-vuong';

import s from './the-goi-y.module.css';

/** Bảng bài chỉ tải khi có bài đang vướng, vì phần lớn lượt mở không cần tới. Tải hỏng thì coi như không có. */
async function timMaVuong(hoSo: Parameters<typeof lanVuong>[0]): Promise<MaVuong | null> {
  if (!lanVuong(hoSo).length) return null;
  const bang = await import('@/lib/thu-hong/bai-thu.json').then((m) => m.default, () => null);
  return bang && maDangVuong(hoSo, bang, chuTuToken(phienTrongMay().access), khoMay());
}

type Props = {
  bai: BaiDuAn;
  /** Có hàm này thì đoạn mã đang vướng ở bài học được mời trước dự án. */
  onThuMa?: (m: MaVuong) => void;
};

/** MỘT việc mỗi lúc, kèm lý do. Người mới gặp năm lựa chọn cùng lúc thì không biết bắt đầu từ đâu. */
export default function TheGoiY({ bai, onThuMa }: Props) {
  const { hoSo, sanSang } = useHoSo();
  const [dangO, setDangO] = useState<Record<string, DangO> | null>(null);
  const [luot, setLuot] = useState(0);
  const [vuong, setVuong] = useState<MaVuong | null>(null);
  const coThu = Boolean(onThuMa);
  useEffect(() => {
    if (!sanSang) return;
    let song = true;
    /* Biết cả hai rồi mới vẽ, kẻo thẻ dự án hiện ra rồi đổi thành thẻ khác ngay dưới ngón tay. */
    void (coThu ? timMaVuong(hoSo) : Promise.resolve(null)).then((m) => {
      if (!song) return;
      setVuong(m);
      setDangO(dangODau(chuTuToken(phienTrongMay().access), khoMay()));
    });
    return () => { song = false; };
  }, [sanSang, hoSo, coThu]);

  if (!dangO) return null;
  if (vuong && onThuMa) {
    return (
      <section className={s.the} aria-label="Mã đang vướng" data-du-an={`ma-bai-${vuong.ma}`} data-vi={vuong.vi}>
        <p className={s.nhan}>Bài {vuong.no} đang vướng</p>
        <h3>Đem mã bài {vuong.no} ra thử</h3>
        <p className={s.lyDo}>Lần nộp gần nhất ở bài “{vuong.ten}” chưa chạy đúng.</p>
        <p>Máy chọn vài đầu vào dễ lộ chỗ sai. Bạn nói kết quả phải là gì, rồi xem mã của bạn ra gì.</p>
        <p className={s.nut}>
          <button type="button" className={s.chinh} onClick={() => onThuMa(vuong)}>Thử mã này</button>
          <button type="button" className={s.phu} onClick={() => setVuong(null)}>Làm dự án nhỏ</button>
        </p>
      </section>
    );
  }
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
