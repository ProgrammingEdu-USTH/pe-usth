'use client';

import { useState } from 'react';

import { DU_AN_NAM_BUOC, TIEU_CHI, type TieuChi } from '@/lib/du-an/nam-buoc';
import { NOI_KET_QUA, taoHoSo, tenTep, type HoSoDuAn } from '@/lib/du-an/nam-buoc-ho-so';
import type { TienDo5 } from '@/lib/du-an/nam-buoc-tien-do';

import styles from './du-an.module.css';
import n from './du-an-nho.module.css';
import s from './nam-buoc.module.css';

const banViet = (h: HoSoDuAn): Record<TieuChi, readonly (readonly [string, string])[]> => ({
  hieu: [['Hiểu vấn đề', h.baiNop.steps.problem]],
  'ke-hoach': [['Kế hoạch', h.baiNop.steps.plan]],
  'san-pham': [],
  'kiem-chung': [['Dùng trợ lý thế nào', h.baiNop.steps.aiUse], ['Đã kiểm thế nào', h.baiNop.steps.verification]],
  'trach-nhiem': [['Lời khuyên', h.baiNop.answer]],
});

export default function HoSoDuAnView({ t, onLamLai }: { t: TienDo5; onLamLai: () => void }) {
  const [luc] = useState(() => new Date());
  const [bao, setBao] = useState('');
  const h = taoHoSo(t, luc);
  const chu = banViet(h);
  const tai = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(h, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = tenTep(luc);
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBao('Đã tải tệp hồ sơ về máy.');
  };
  return (
    <>
      <p className={`${n.ke} ${s.khongIn}`}>Đưa hồ sơ này cho người chấm. Máy chỉ kiểm được phần tính toán, còn phần bạn viết thì cần người đọc và cho điểm.</p>
      <p className={`${n.nut} ${s.khongIn}`}>
        <button type="button" className={styles.nutChay} onClick={() => window.print()}>In hoặc lưu PDF</button>
        <button type="button" className={styles.nutPhu} onClick={tai}>Tải tệp hồ sơ</button>
        <span role="status">{bao}</span>
      </p>
      <section className={s.hoSo} aria-label="Hồ sơ dự án">
        <h3>{DU_AN_NAM_BUOC.ten}</h3>
        <p className={s.chiIn}>Họ tên: ………………………………………………  Lớp: …………………………</p>
        <p className={n.nho}>Lập ngày {luc.toLocaleDateString('vi-VN')}. {h.baiNop.aiUsed ? 'Người làm khai có nhờ AI thật.' : 'Người làm khai không nhờ AI thật, chỉ dùng mã từ trợ lý kịch bản tên Nhanh.'}</p>
        {TIEU_CHI.map((c) => (
          <article key={c.id}>
            <header><h4>{c.ten}</h4><span>…… / 20</span></header>
            <p className={n.nho}>{c.moTa}</p>
            <ul>
              {h.mayKiem.filter((m) => m.tieuChi === c.id).map((m) => (
                <li key={m.viec} data-kq={m.ketQua}><b>{NOI_KET_QUA[m.ketQua]}</b><span>{m.viec}.</span></li>
              ))}
            </ul>
            {chu[c.id].map(([ten, viet]) => <blockquote key={ten}><b>{ten}</b>{viet}</blockquote>)}
            {c.id === 'san-pham' && <pre className={s.ma}>{h.baiNop.code}</pre>}
          </article>
        ))}
        <p className={n.nho}>Dòng có chữ Đạt là do trình duyệt của người làm tự kiểm, chỉ để tham khảo.</p>
      </section>
      <p className={`${n.nho} ${s.khongIn}`}>Hồ sơ chỉ nằm trên máy này và không ghi tên bạn. Tệp tải về dùng để nộp vào lớp học có nhận hồ sơ của PE.</p>
      <p className={`${n.nut} ${s.khongIn}`}><button type="button" className={styles.nutPhu} onClick={onLamLai}>Làm lại từ đầu</button></p>
    </>
  );
}
