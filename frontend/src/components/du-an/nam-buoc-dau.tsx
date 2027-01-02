'use client';

import { useState } from 'react';

import {
  CAU_DAN, CHI_CA, CHI_PHI, DEM, DEM_CA, IT_NHAT_CA, KHO_CA, NGUONG, SO_BAN, TEN_BAY, TOI_DA_CA,
  bang, bayCuaNhanh, canhDuoc, demItNhat, doanSai, donCua, gioChu, laiChu, laiMoiDem, loiGiao, maNhanh, type CauDan,
} from '@/lib/du-an/nam-buoc';
import { moDuoc } from '@/lib/du-an/nam-buoc-tien-do';
import { withInlineCode } from '@/lib/inline-code';

import type { Prop5 } from './DuAnNamBuocView';
import { BayDem, Noi, OLai, OViet, Tiep, useKeo } from './nam-buoc-chung';
import styles from './du-an.module.css';
import n from './du-an-nho.module.css';
import s from './nam-buoc.module.css';

const T2 = SO_BAN.filter((h) => h.dem === 'T2');
const LAI_T2 = laiMoiDem(T2, 1, CHI_PHI);

const keSai = (sai: ReturnType<typeof doanSai>) =>
  sai?.length ? `Số này ra khi ${sai.map((b) => TEN_BAY[b]).join(' và ')}.` : 'Chưa đúng. Tính lại từng đơn, rồi trừ chi phí của mỗi đêm.';

export function BuocHieu({ t, doiViec, viet, tiep }: Prop5) {
  const v = t.viec['tinh-tay'];
  const [ke, setKe] = useState<string | null>(null);
  const ref = useKeo(ke);
  const tra = (x: number) => {
    if (bang(x, LAI_T2)) {
      setKe(null);
      if (!v.xong) doiViec('tinh-tay', { xong: true, luc: Date.now() });
      return;
    }
    if (!v.xong) doiViec('tinh-tay', { truot: v.truot + 1, luc: Date.now() });
    setKe(keSai(doanSai(T2, 1, CHI_PHI, x)));
  };
  return (
    <>
      <Noi ai="Linh">
        <p>Tuần rồi quán mở thử thêm một giờ, từ 22:00 tới 23:00, đủ bảy đêm. Có nên mở luôn không?</p>
        <p>Mỗi đêm mở thêm tốn {CHI_PHI} nghìn tiền công và điện. Lãi trung bình từ {NGUONG} nghìn một đêm trở lên thì mới bõ.</p>
        <p>Sổ còn lẫn vài đơn trước 22:00 và vài đơn khách đã huỷ, tớ chưa kịp dọn.</p>
      </Noi>
      <BayDem />
      <h3 className={s.viec}>Tự tính một đêm trước đã</h3>
      <p className={n.ke}>Đêm thứ Hai, giờ mở thêm đó lãi hay lỗ bao nhiêu? Lãi của một đơn là tiền trừ vốn. Cộng các đơn được tính, rồi trừ {CHI_PHI}.</p>
      {v.xong ? (
        <p className={n.khop}><b>{v.giup ? 'Đêm thứ Hai lỗ 50 nghìn.' : 'Đúng, đêm thứ Hai lỗ 50 nghìn.'}</b> Chỉ một đơn được tính: 60 trừ 20 còn 40, trừ tiếp {CHI_PHI} thành lỗ 50.</p>
      ) : (
        <OLai nhan="Đêm thứ Hai:" nut="Kiểm" onTra={tra} />
      )}
      <div ref={ref} aria-live="polite">
        {!v.xong && ke && <p className={n.nhac}>{ke}</p>}
        {!v.xong && v.truot >= 3 && (
          <p className={n.nut}><button type="button" className={styles.nutPhu} onClick={() => doiViec('tinh-tay', { giup: true, xong: true, luc: Date.now() })}>Xem cách tính</button></p>
        )}
      </div>
      <OViet t={t} c="problem" viet={viet} nhan="Bạn hiểu việc này thế nào?" goi="Ai cần câu trả lời, để quyết định việc gì? Sổ này còn thiếu điều gì?" />
      <Tiep duoc={moDuoc(t) > 1} con={v.xong ? 'Còn phần tự viết ở trên.' : 'Còn đêm thứ Hai chưa tính đúng.'} nhan="Lập kế hoạch" onTiep={tiep} />
    </>
  );
}

export function BuocKeHoach({ t, doi, viet, tiep }: Prop5) {
  const [don, setDon] = useState<number[]>([]);
  const [soDem, setSoDem] = useState(1);
  const [ke, setKe] = useState<{ tot: boolean; chu: string } | null>(null);
  const ref = useKeo(ke);
  const n0 = Math.max(soDem, demItNhat(don));
  const bam = (i: number) => {
    setKe(null);
    setDon((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i].sort()));
  };
  const them = (x: number) => {
    const cu = donCua(don);
    const sai = doanSai(cu, n0, CHI_CA, x);
    if (!sai || sai.length) return setKe({ tot: false, chu: keSai(sai) });
    if (t.ca.some((c) => c.soDem === n0 && c.don.join() === don.join())) return setKe({ tot: false, chu: 'Bạn đã có ca này rồi. Đổi đơn hoặc đổi số đêm.' });
    doi((y) => ({ ca: [...y.ca, { don, soDem: n0, can: x }] }));
    setDon([]);
    setSoDem(1);
    setKe({ tot: true, chu: 'Tính đúng. Ca thử đã nằm trong danh sách.' });
  };
  return (
    <>
      <p className={n.ke}>Lát nữa trợ lý Nhanh sẽ viết mã. Làm sao biết mã đó đúng? <b>Đặt ca thử ngay bây giờ</b>, khi chưa thấy mã: chọn vài đơn nhỏ, tự tính đáp số bằng tay. Mã nào ra khác đáp số của bạn thì phải xem lại.</p>
      <section className={s.datCa} aria-label="Đặt một ca thử">
        <p><b>Chọn đơn cho ca này</b> (không chọn đơn nào cũng được)</p>
        <div className={s.khoDon}>
          {KHO_CA.map((h, i) => (
            <button key={h.gio} type="button" aria-pressed={don.includes(i)} onClick={() => bam(i)}>
              <b>{h.dem} · {gioChu(h.gio)}</b>
              <span>tiền {h.tien}, vốn {h.von}{h.huy ? ', đã huỷ' : ''}</span>
            </button>
          ))}
        </div>
        <div className={s.hang}>
          <span id="so-dem">Quán mở mấy đêm?</span>
          <span className={s.hai} role="group" aria-labelledby="so-dem">
            {DEM_CA.map((d) => <button key={d} type="button" aria-pressed={n0 === d} disabled={d < demItNhat(don)} onClick={() => { setSoDem(d); setKe(null); }}>{d}</button>)}
          </span>
          <span>Mỗi đêm tốn {CHI_CA} nghìn.</span>
        </div>
        <OLai key={t.ca.length} nhan="Trung bình mỗi đêm phải ra:" nut="Thêm ca" onTra={them} dang={t.ca.length >= TOI_DA_CA} />
        <div ref={ref} aria-live="polite">{ke && <p className={ke.tot ? n.khop : n.nhac}>{ke.chu}</p>}</div>
      </section>
      {t.ca.length > 0 && (
        <ul className={s.dsCa} aria-label="Các ca thử của bạn">
          {t.ca.map((c, i) => {
            const canh = canhDuoc(c);
            return (
              <li key={`${c.don.join()}-${c.soDem}`}>
                <b>{c.don.length ? `${c.don.length} đơn` : 'Không có đơn nào'}, {c.soDem} đêm: {laiChu(c.can)}</b>
                <span>{canh.length ? `Bắt được mã ${canh.map((b) => TEN_BAY[b]).join('; ')}.` : 'Ca này chưa bắt được kiểu sai nào.'}</span>
                <button type="button" aria-label={`Bỏ ca ${i + 1}`} onClick={() => doi((y) => ({ ca: y.ca.filter((_, j) => j !== i) }))}>Bỏ</button>
              </li>
            );
          })}
        </ul>
      )}
      <OViet t={t} c="plan" viet={viet} nhan="Kế hoạch của bạn" goi="Tính gì trước, gì sau? Con số nào sẽ trả lời câu hỏi của Linh?" />
      <Tiep duoc={moDuoc(t) > 2} con={t.ca.length < IT_NHAT_CA ? `Cần ít nhất ${IT_NHAT_CA} ca thử, bạn có ${t.ca.length}.` : 'Còn phần kế hoạch chưa viết.'} nhan="Giao việc cho Nhanh" onTiep={tiep} />
    </>
  );
}

export function BuocCungAI({ t, doi, tiep }: Prop5) {
  const [dan, setDan] = useState<CauDan[]>(t.dan);
  const [chep, setChep] = useState('');
  const ref = useKeo(t.lanGiao);
  const giao = () => doi((y) => ({ dan, lanGiao: y.lanGiao + 1, code: maNhanh(dan), viec: { ...y.viec, kiem: { ...y.viec.kiem, xong: false, giup: false, truot: 0 }, doi: { ...y.viec.doi, xong: false, truot: 0 } }, codeDoi: null, boDoi: false }));
  const noi = laiMoiDem(SO_BAN, DEM.length, CHI_PHI, bayCuaNhanh(t.dan));
  const doiY = t.lanGiao > 0 && dan.join() !== t.dan.join();
  return (
    <>
      <p className={n.ke}>AI chỉ biết những gì bạn nói. Chọn các câu cần dặn, bỏ câu không giúp gì cho việc tính.</p>
      <div className={s.cauDan} role="group" aria-label="Những điều cần dặn">
        {CAU_DAN.map((c) => (
          <label key={c.id}>
            <input type="checkbox" checked={dan.includes(c.id)} onChange={(e) => setDan(CAU_DAN.map((x) => x.id).filter((id) => (id === c.id ? e.target.checked : dan.includes(id))))} />
            <span>{withInlineCode(c.cau)}</span>
          </label>
        ))}
      </div>
      <details className={styles.phu}>
        <summary>Xem lời giao việc đầy đủ</summary>
        <pre>{loiGiao(dan)}</pre>
        <p>Muốn thử với AI thật? Chép lời này đi hỏi, rồi dán mã nhận được vào ô mã ở bước sau.</p>
        <p className={n.nut}>
          <button type="button" className={styles.nutPhu} onClick={() => void navigator.clipboard?.writeText(loiGiao(dan)).then(() => setChep('Đã chép.'), () => setChep('Trình duyệt không cho chép. Bôi đen rồi chép tay.'))}>Chép lời giao việc</button>
          <span role="status">{chep}</span>
        </p>
      </details>
      <p className={n.nut}>
        <button type="button" className={t.lanGiao && !doiY ? styles.nutPhu : styles.nutChay} onClick={giao}>{t.lanGiao ? 'Giao lại' : 'Giao việc'}</button>
      </p>
      <div ref={ref} aria-live="polite">
        {t.lanGiao > 0 && !doiY && (
          <>
            <Noi ai="Nhanh">
              <p>Xong rồi! Mã chạy tốt. Giờ mở thêm {laiChu(noi)} mỗi đêm. Quán nên mở luôn nhé!</p>
            </Noi>
            <pre className={s.ma}>{maNhanh(t.dan)}</pre>
            <Tiep duoc con="" nhan="Đem ca thử ra kiểm" onTiep={tiep} />
          </>
        )}
        {doiY && <p className={n.nho}>Bạn vừa đổi lời dặn. Giao lại thì Nhanh viết mã mới, và mã bạn đã sửa ở bước sau sẽ mất.</p>}
      </div>
      <p className={n.nho}>Nhanh là kịch bản nhóm viết sẵn, không phải AI thật. Lỗi trong mã được cài có chủ đích.</p>
    </>
  );
}
