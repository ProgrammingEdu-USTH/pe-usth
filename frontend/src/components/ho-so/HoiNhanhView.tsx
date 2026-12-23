'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';

import { KhoiMa } from '@/components/bat-loi-ai/TheVu';
import { chamCau, chonCau, type BangCauHoi, type KetQuaCau } from '@/lib/ho-so/cau-hoi';
import { cauKe, type TraLoi } from '@/lib/ho-so/thang';
import { keoVaoMan } from '@/lib/keo-vao-man';

import css from './ho-so.module.css';

/** Nhiều câu hơn thế một lượt thì thành bài kiểm tra. Muốn nữa thì màn kết quả có nút hỏi thêm. */
const TOI_DA = 10;

function Bang({ bang }: { bang: BangCauHoi }) {
  return (
    <div className={css.cuon} tabIndex={0} role="region" aria-label={`Bảng ${bang.ten}`}>
      <table className={css.bang}>
        <caption>{bang.ten}</caption>
        <thead><tr>{bang.cot.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
        <tbody>
          {bang.hang.map((h, i) => <tr key={i}>{h.map((o, j) => <td key={j} data-so={typeof o === 'number' || undefined}>{o ?? <em>trống</em>}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export default function HoiNhanhView({ khai, duong, traDau, luot, moRong, onTra, onXong }: {
  khai: readonly string[];
  duong: readonly string[];
  traDau: readonly TraLoi[];
  luot: number;
  /** Hỏi cả phần người học chưa khai. Hết câu cho phần đã khai thì cũng tự mở rộng. */
  moRong: boolean;
  onTra: (t: Omit<TraLoi, 'luc'>) => void;
  onXong: () => void;
}) {
  const [hoiTiep] = useState(() => moRong || !cauKe({ khai, duong, tra: traDau })); // chốt lúc mở, đừng đổi luật giữa chừng
  const [tra, setTra] = useState(traDau);
  const [hoi, setHoi] = useState(() => cauKe({ khai, duong, tra: traDau, hoiTiep }));
  const [so, setSo] = useState(1);
  const [go, setGo] = useState('');
  const [kq, setKq] = useState<KetQuaCau | null>(null);
  const than = useRef<HTMLDivElement>(null);
  const ketQua = useRef<HTMLDivElement>(null);
  const hangNut = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (so === 1) return;
    than.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
    keoVaoMan(than.current, { tuDau: true, canThay: 320 });
  }, [so]);
  useEffect(() => {
    if (kq) keoVaoMan(ketQua.current, { canThay: 400, den: hangNut.current }); // cả nút đi tiếp, không thì trông như hết đường
  }, [kq]);

  if (!hoi) {
    return (
      <>
        <h2 tabIndex={-1}>Hết câu để hỏi</h2>
        <button type="button" className={css.nutChinh} onClick={onXong}>Xem kết quả</button>
      </>
    );
  }

  const cau = chonCau(hoi.moc.ma, hoi.lan, luot);
  const them = (dung: boolean | null) => {
    const t = { id: cau.id, ma: cau.bai, dung };
    const moi = [...tra, { ...t, luc: 0 }]; // thứ tự câu không dựa vào thời điểm; bản lưu có thời điểm thật
    setTra(moi);
    onTra(t);
    return moi;
  };
  const sang = (dsTra: readonly TraLoi[]) => {
    const ke = so < TOI_DA ? cauKe({ khai, duong, tra: dsTra, hoiTiep }) : null;
    if (!ke) return onXong();
    setHoi(ke);
    setSo(so + 1);
    setGo('');
    setKq(null);
  };
  const cham = (e: FormEvent) => {
    e.preventDefault();
    if (kq || !go.trim()) return;
    const k = chamCau(cau, go);
    setKq(k);
    them(k.dung);
  };
  const conNua = kq && so < TOI_DA && cauKe({ khai, duong, tra, hoiTiep });

  return (
    <div ref={than}>
      <h2 tabIndex={-1}><small>{hoi.thang.ten}: {hoi.moc.ten}. Câu {so}{hoi.lan === 1 && ', thử lại phần vừa rồi'}</small>{cau.de}</h2>
      {cau.bang.map((b) => <Bang key={b.ten} bang={b} />)}
      {cau.ma && <KhoiMa ma={cau.ma} nhan={cau.loai === 'sql' ? 'Câu SQL' : 'Đoạn mã Python'} sql={cau.loai === 'sql'} />}
      <form className={css.traLoi} onSubmit={cham}>
        <label htmlFor="tra-loi">Gõ kết quả</label>
        <div>
          <input
            id="tra-loi" className={css.oGo} value={go} onChange={(e) => setGo(e.target.value)} readOnly={kq !== null} maxLength={60}
            autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="done"
          />
          {!kq && <button type="submit" className={css.nutChinh} disabled={!go.trim()}>Trả lời</button>}
        </div>
      </form>
      <div ref={ketQua} role="status">
        {kq && (
          <div className={kq.dung ? css.dung : css.chuaDung}>
            <p><b>{kq.dung ? 'Đúng.' : `Chưa đúng, kết quả là ${cau.dapAn}.`}</b> {kq.vi}</p>
            <p>{cau.giaiThich}</p>
          </div>
        )}
      </div>
      <div ref={hangNut} className={css.hangNut}>
        {kq
          ? <button type="button" className={css.nutChinh} onClick={() => sang(tra)}>{conNua ? 'Câu tiếp' : 'Xem kết quả'}</button>
          : <button type="button" className={css.nutNhe} onClick={() => sang(them(null))}>Mình chưa học phần này</button>}
        {(!kq || conNua) && <button type="button" className={css.nutNhe} onClick={onXong}>Dừng ở đây</button>}
      </div>
    </div>
  );
}
