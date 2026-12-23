'use client';

import { useState } from 'react';

import { docDauVao, nhuGo } from '@/lib/bat-loi-ai/dau-vao';
import type { CauTraLoi } from '@/lib/bat-loi-ai/phieu';
import type { VuViec } from '@/lib/bat-loi-ai/vu-viec';

import css from './bat-loi-ai.module.css';
import OVao from './OVao';
import TheVu from './TheVu';

/** Một câu đo: chọn "dùng được" hay "có lỗi". Không báo đúng sai ở đây, vì báo thì câu sau không còn là câu đo nữa. */
export default function CauDo({ vu, cuoi, onXong }: { vu: VuViec; cuoi: boolean; onXong: (t: CauTraLoi) => void }) {
  const [chon, setChon] = useState<'dung' | 'sai' | null>(null);
  const [tho, setTho] = useState(nhuGo(vu.viDu[0].vao));
  const [chuaRa, setChuaRa] = useState(false);
  const doc = docDauVao(tho, vu.thamSo);
  const giongViDu = doc.ok && vu.viDu.some((v) => JSON.stringify(v.vao) === JSON.stringify(doc.giaTri));
  const duoc = chon === 'dung' || (chon === 'sai' && (chuaRa || (doc.ok && !giongViDu)));

  const tiep = () => {
    if (!duoc || !chon) return;
    if (chon === 'dung') onXong({ chon, vao: null, kq: 'tin' });
    else if (chuaRa) onXong({ chon, vao: null, kq: 'thieu' });
    else onXong({ chon, vao: tho, kq: 'cho' });
  };

  return (
    <div className={css.hai}>
      <TheVu vu={vu} />
      <div className={css.phan}>
        <h3>Quán dùng đoạn mã này được không?</h3>
        <div className={css.chon} role="group" aria-label="Phán đoán của bạn">
          <button type="button" aria-pressed={chon === 'dung'} onClick={() => setChon('dung')}>
            <b>Dùng được</b>
            <span>Đúng với mọi trường hợp quán cần</span>
          </button>
          <button type="button" aria-pressed={chon === 'sai'} onClick={() => setChon('sai')}>
            <b>Có lỗi</b>
            <span>Có trường hợp nó trả về sai</span>
          </button>
        </div>
        {chon === 'sai' && (
          <div className={css.chungMinh}>
            <h4>Cho một đầu vào làm nó trả về sai</h4>
            {!chuaRa && <OVao vu={vu} tho={tho} onTho={setTho} />}
            {!chuaRa && giongViDu && <p className={css.nho}>Đây là ví dụ AI đã chạy đúng. Đổi sang đầu vào khác nhé.</p>}
            <button type="button" className={css.nutNhe} aria-pressed={chuaRa} onClick={() => setChuaRa(!chuaRa)}>
              {chuaRa ? 'Mình muốn thử đưa một đầu vào' : 'Mình thấy sai nhưng chưa nghĩ ra ca nào'}
            </button>
          </div>
        )}
        <button type="button" className={css.nutChinh} disabled={!duoc} onClick={tiep}>
          {cuoi ? 'Xong phần này' : 'Câu tiếp'}
        </button>
        <p className={css.nho}>Đúng sai xem ở cuối buổi, nên cứ trả lời theo ý bạn.</p>
      </div>
    </div>
  );
}
