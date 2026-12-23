'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';

import { docDauVao, nhuPython } from '@/lib/bat-loi-ai/dau-vao';
import { deSau, deTruoc, ketQuaDe, maPhieu, tinhDiem, type BaiLam, type CauTraLoi, type Diem } from '@/lib/bat-loi-ai/phieu';
import { cauCuaDe, type VuViec } from '@/lib/bat-loi-ai/vu-viec';

import css from './bat-loi-ai.module.css';
import { KhoiMa } from './TheVu';

function loiNhanXet(vu: VuViec, t: CauTraLoi): { dat: boolean; chu: string } {
  if (!vu.coLoi) {
    return t.chon === 'dung'
      ? { dat: true, chu: 'Bạn nói dùng được. Đúng, đoạn này không có lỗi.' }
      : { dat: false, chu: 'Bạn nói có lỗi, nhưng đoạn này đúng.' };
  }
  if (t.chon === 'dung') return { dat: false, chu: 'Bạn nói dùng được, nhưng đoạn này có lỗi.' };
  if (t.kq === 'chung-minh') return { dat: true, chu: 'Bạn bắt được lỗi và chứng minh bằng một ca cụ thể.' };
  if (t.kq === 'cho') return { dat: false, chu: 'Bạn nói có lỗi. Ca của bạn chưa chạy thử được.' };
  return { dat: false, chu: t.vao === null ? 'Bạn nghi đúng, nhưng chưa đưa ra ca nào.' : 'Bạn nghi đúng, nhưng ca bạn đưa ra chưa làm mã sai.' };
}

function MotCau({ vu, t }: { vu: VuViec; t: CauTraLoi }) {
  const nx = loiNhanXet(vu, t);
  const doc = t.vao === null ? null : docDauVao(t.vao, vu.thamSo);
  return (
    <details className={css.cau}>
      <summary>
        <i className={nx.dat ? css.soXong : css.so} aria-hidden="true">{nx.dat ? '✓' : '✗'}</i>
        <span><b>{vu.ten}</b>{nx.chu}</span>
      </summary>
      <div>
        <p>{vu.yeuCau}</p>
        <KhoiMa ma={vu.maAI} nhan={`Đoạn mã AI viết: ${vu.ten}`} />
        {doc?.ok && <p>Ca của bạn: <code>{vu.ham}({nhuPython(doc.giaTri)})</code></p>}
        {vu.caHong !== undefined && t.kq !== 'chung-minh' && <p>Một ca làm nó sai: <code>{vu.ham}({nhuPython(vu.caHong)})</code></p>}
        <p>{vu.giang}</p>
      </div>
    </details>
  );
}

function Cot({ ten, d }: { ten: string; d: Diem }) {
  const dong: [string, number][] = [
    ['Lỗi bạn chứng minh được', d.batDuoc],
    ['Mã sai mà bạn tin dùng', d.tinNham],
    ['Mã đúng mà bạn nghi oan', d.nghiOan],
  ];
  return (
    <div className={css.cot}>
      <h3>{ten}</h3>
      <dl>{dong.map(([nhan, so]) => <div key={nhan}><dt>{nhan}</dt><dd>{so}<small>/2</small></dd></div>)}</dl>
    </div>
  );
}

/** Kết luận chỉ nói điều bốn câu đo cho thấy; không gọi đó là trình độ. */
function ketLuan(t: Diem, s: Diem, giua: boolean): string {
  if (s.batDuoc > t.batDuoc) return `${giua ? 'Sau khi luyện' : 'Lần đo hai'}, bạn bắt được ${s.batDuoc} trên 2 lỗi, trước đó là ${t.batDuoc}.`;
  if (s.batDuoc === 2) return 'Cả hai lần bạn đều bắt được đủ hai lỗi.';
  if (s.batDuoc < t.batDuoc) return `Lần sau bạn bắt được ${s.batDuoc} trên 2 lỗi, ít hơn lần đầu. Xem lại từng câu bên dưới nhé.`;
  return `Cả hai lần bạn bắt được ${s.batDuoc} trên 2 lỗi. Xem lại từng câu bên dưới để biết chỗ lọt.`;
}

export default function PhieuView({ bai, onLamLai, onNguoiKhac }: { bai: BaiLam; onLamLai: () => void; onNguoiKhac: () => void }) {
  const [daChep, setDaChep] = useState<'' | 'roi' | 'tay'>('');
  const oMa = useRef<HTMLElement>(null);
  const ma = maPhieu(bai);
  const giua = bai.nhom === 'giua';
  const t = tinhDiem(ketQuaDe(bai, deTruoc(bai))), s = tinhDiem(ketQuaDe(bai, deSau(bai)));

  const chep = async () => {
    try {
      await navigator.clipboard.writeText(ma);
      setDaChep('roi');
    } catch {
      /* Trình duyệt trong ứng dụng nhắn tin hay chặn chép: bôi đen sẵn để người học tự chép. */
      const v = document.createRange();
      v.selectNodeContents(oMa.current!);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(v);
      setDaChep('tay');
    }
  };

  return (
    <div className={css.phieu}>
      <h2 tabIndex={-1}>Phiếu của bạn</h2>
      <p className={css.ketLuan}>{ketLuan(t, s, giua)}</p>
      <div className={css.haiCot}>
        <Cot ten={giua ? 'Trước khi luyện' : 'Đo lần một'} d={t} />
        <Cot ten={giua ? 'Sau khi luyện' : 'Đo lần hai'} d={s} />
      </div>
      {!giua && <p className={css.nho}>Máy bốc thăm bạn vào nhóm đo hai lần rồi mới luyện. Nhờ nhóm này mới biết phần luyện có tác dụng hay chỉ là quen tay.</p>}

      <section className={css.khungMa} aria-label="Mã phiếu">
        <h3>Mã phiếu</h3>
        <p>{bai.lop === '0' ? 'Nếu bạn làm trong một buổi thử, gửi mã này cho người tổ chức.' : `Gửi mã này cho người tổ chức buổi ${bai.lop}.`}</p>
        <code ref={oMa} className={css.maPhieu}>{ma}</code>
        <button type="button" className={css.nutChinh} onClick={() => void chep()}>{daChep === 'roi' ? 'Đã chép ✓' : 'Chép mã'}</button>
        <p className={css.nho} role="status">
          {daChep === 'tay' ? 'Trình duyệt không cho chép tự động. Mã đã được bôi đen, bạn chép tay nhé.' : ''}
        </p>
        <details className={css.gap}>
          <summary>Mã này chứa gì?</summary>
          <p>
            Kết quả từng câu, số phút mỗi phần, mã buổi, nhóm và đề bạn bốc trúng, các câu trả lời bạn bấm chọn, và năm ký tự ngẫu nhiên để không đếm trùng.
            Không có tên, email, đầu vào bạn gõ hay mã bạn viết. Trang này không gửi gì đi: người tổ chức chỉ có mã khi bạn đưa.
          </p>
        </details>
      </section>

      {([['Từng câu của lần đo một', deTruoc(bai)], ['Từng câu của lần đo hai', deSau(bai)]] as const).map(([ten, de]) => (
        <section key={de} className={css.dsCau} aria-label={ten}>
          <h3>{ten}</h3>
          {cauCuaDe(de).map((vu) => bai.cau[vu.id] && <MotCau key={vu.id} vu={vu} t={bai.cau[vu.id]} />)}
        </section>
      ))}

      <div className={css.hangNut}>
        <Link className={css.nutChinh} href="/bookshelf/python">Học Python từ đầu</Link>
        <button type="button" className={css.nutNhe} onClick={onLamLai}>Làm lại</button>
        <button type="button" className={css.nutNhe} onClick={onNguoiKhac}>Người khác làm trên máy này</button>
      </div>
    </div>
  );
}
