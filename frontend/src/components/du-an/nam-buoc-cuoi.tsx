'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';

import CodeField from '@/components/code-input/CodeField';
import {
  CHI_PHI, CUOI_TUAN, DEM, HAM_DOI, MA_DUNG, NGUONG, SO_BAN, TEN_BAY,
  bang, bayCuaNhanh, doanSai, laiChu, laiMoiDem, maDoi, maNhanh,
} from '@/lib/du-an/nam-buoc';
import { dat, type KetCham5, type PhanVi } from '@/lib/du-an/nam-buoc-cham';
import { duChu, moDuoc, type Chon } from '@/lib/du-an/nam-buoc-tien-do';
import { TRAN_CODE } from '@/lib/du-an/tien-do';
import { withInlineCode } from '@/lib/inline-code';

import type { Prop5 } from './DuAnNamBuocView';
import { BangDon, BayDem, Noi, OLai, OViet, Tiep, useKeo } from './nam-buoc-chung';
import styles from './du-an.module.css';
import n from './du-an-nho.module.css';
import s from './nam-buoc.module.css';

const THAT = laiMoiDem(SO_BAN, DEM.length, CHI_PHI);
const CO_KHACH = new Set(SO_BAN.map((h) => h.dem)).size;
const BO_DEM_VANG = laiMoiDem(SO_BAN, CO_KHACH, CHI_PHI);
const CUOI = laiMoiDem(SO_BAN.filter((h) => CUOI_TUAN.includes(h.dem)), CUOI_TUAN.length, CHI_PHI);

const raChu = (ra: number | null, chu: string) => (ra === null ? chu : laiChu(ra));

function Lech({ lech, nhac }: { lech: PhanVi; nhac: string | null }) {
  return (
    <div className={n.haiBen}>
      <p>Sổ này có {lech.hoaDon.length} đơn, quán mở {lech.soDem} đêm, mỗi đêm tốn {lech.chiPhi} nghìn.</p>
      {lech.hoaDon.length > 0 && <BangDon don={lech.hoaDon} />}
      <dl>
        <div><dt>Phải ra</dt><dd>{laiChu(lech.can)}</dd></div>
        <div data-lech=""><dt>Mã cho ra</dt><dd>{raChu(lech.ra, lech.chu)}</dd></div>
      </dl>
      {nhac && <p>{nhac}</p>}
    </div>
  );
}

const Loi = ({ kq }: { kq: Extract<KetCham5, { loai: 'loi' }> }) => (
  <p className={n.nhac}>{kq.dong ? <b>Dòng {kq.dong}. </b> : null}{withInlineCode(kq.ke)}</p>
);

const nhacLech = (l: PhanVi) => {
  const sai = l.ra === null ? null : doanSai(l.hoaDon, l.soDem, l.chiPhi, l.ra);
  return sai?.length ? `Con số này khớp với cách tính ${sai.map((b) => TEN_BAY[b]).join(' và ')}.` : null;
};

export function BuocKiemChung({ t, doi, doiViec, viet, tiep, cham, bai }: Prop5) {
  const v = t.viec.kiem;
  const oRef = useRef<HTMLTextAreaElement>(null);
  const [kq, setKq] = useState<KetCham5 | null>(null);
  const [dang, setDang] = useState(false);
  const [xemMau, setXemMau] = useState(false);
  const ref = useKeo(kq);
  const ma = t.code ?? maNhanh(t.dan);
  const goc = ma.trim() === maNhanh(t.dan).trim();
  const kiem = async () => {
    setDang(true);
    const k = await cham(ma);
    setDang(false);
    setKq(k);
    if (dat(k)) doiViec('kiem', { xong: true, giup: v.giup || xemMau, luc: Date.now() });
    else if (!goc && !v.xong) doiViec('kiem', { truot: v.truot + 1, luc: Date.now() });
  };
  const tot = dat(kq);
  const caHong = kq?.loai === 'xong' ? kq.ca.filter((c) => !c.on).length : 0;
  const noiNhanh = laiMoiDem(SO_BAN, DEM.length, CHI_PHI, bayCuaNhanh(t.dan));
  return (
    <>
      <p className={n.ke}>Nhanh nói mã chạy tốt. Đừng tin vội: chạy ca thử của bạn trước, rồi sửa thẳng trong mã.</p>
      <div className={n.oMa}>
        <CodeField code={ma} fieldRef={oRef} label="Mã Nhanh viết, bạn sửa được" onChange={(m) => { setKq(null); doi((y) => ({ code: m.slice(0, TRAN_CODE), viec: { ...y.viec, kiem: { ...y.viec.kiem, xong: false } } })); }} />
      </div>
      <p className={n.nut}>
        <button type="button" className={tot || v.xong ? styles.nutPhu : styles.nutChay} disabled={dang} onClick={() => void kiem()}>{dang ? 'Đang chạy Python…' : 'Chạy ca thử'}</button>
        {!goc && <button type="button" className={styles.nutPhu} onClick={() => { setKq(null); doi((y) => ({ code: maNhanh(t.dan), viec: { ...y.viec, kiem: { ...y.viec.kiem, xong: false } } })); }}>Lấy lại mã của Nhanh</button>}
      </p>
      <div ref={ref} aria-live="polite" data-kiem={kq ? (tot ? 'dat' : 'chua') : undefined}>
        {kq?.loai === 'loi' && <Loi kq={kq} />}
        {kq?.loai === 'xong' && (
          <>
            <ul className={s.kqCa} aria-label="Kết quả các ca thử của bạn">
              {t.ca.map((c, i) => (
                <li key={`${c.don.join()}-${c.soDem}`} data-on={kq.ca[i]?.on}>
                  <b>{kq.ca[i]?.on ? 'Khớp' : 'Lệch'}</b>
                  <span>{c.don.length ? `${c.don.length} đơn` : 'Không có đơn nào'}, {c.soDem} đêm. Bạn tính {laiChu(c.can)}, mã ra {raChu(kq.ca[i]?.ra ?? null, kq.ca[i]?.chu ?? '')}.</span>
                </li>
              ))}
            </ul>
            {caHong > 0 && <p className={n.nhac}><b>Ca của bạn đã bắt được lỗi.</b> Tìm dòng nào làm con số lệch, sửa rồi chạy lại.</p>}
            {!caHong && kq.lech && (
              <>
                <p className={n.nhac}><b>Ca của bạn đều khớp, nhưng mã vẫn sai.</b> Máy tìm được một sổ mà mã tính lệch:</p>
                <Lech lech={kq.lech} nhac={v.truot ? nhacLech(kq.lech) : null} />
              </>
            )}
            {tot && (
              <div className={s.haiSo}>
                <p><span>Nhanh báo</span><b data-sai="">{laiChu(noiNhanh)}</b></p>
                <p><span>Mã đã kiểm</span><b>{laiChu(kq.that.ra ?? THAT)}</b></p>
                <small>Trung bình mỗi đêm. Linh cần từ {NGUONG} nghìn trở lên. Máy đã thử thêm {kq.so} sổ khác và chưa thấy chỗ lệch.</small>
              </div>
            )}
          </>
        )}
        {!v.xong && v.truot >= 2 && !tot && (
          <div className={n.goiY}>
            <p>Bí ở câu lệnh <code>return</code>? Xem lại bài <Link href={bai.PY14.href}>{bai.PY14.ten}</Link>.</p>
            {xemMau ? <pre>{MA_DUNG}</pre> : <button type="button" className={styles.nutPhu} onClick={() => { setXemMau(true); doiViec('kiem', { giup: true }); }}>Xem một cách viết</button>}
          </div>
        )}
      </div>
      {v.xong && (
        <>
          {!kq && <p className={n.khop}>Mã đã qua mọi ca thử. Lãi thật trung bình {laiChu(THAT)} một đêm, Nhanh báo {laiChu(noiNhanh)}.</p>}
          <BayDem dau="T4" hienLai />
          <OViet t={t} c="aiUse" viet={viet} nhan="Bạn đã dùng trợ lý thế nào?" goi="Bạn dặn gì, nhận được gì, giữ lại gì và đã sửa gì?" />
          <OViet t={t} c="verification" viet={viet} nhan="Bạn kiểm bằng cách nào?" goi="Ca nào làm lộ lỗi? Vì sao bạn tin con số mới?" />
          <fieldset className={s.chonMot}>
            <legend>Trong dự án này bạn có nhờ AI thật không, như ChatGPT hay Gemini?</legend>
            {[true, false].map((x) => (
              <label key={String(x)}><input type="radio" name="ai-that" checked={t.aiThat === x} onChange={() => doi(() => ({ aiThat: x }))} /><span>{x ? 'Có, tôi đã nhờ AI thật' : 'Không, tôi chỉ dùng mã của Nhanh'}</span></label>
            ))}
          </fieldset>
        </>
      )}
      <Tiep duoc={moDuoc(t) > 4} con={v.xong ? 'Còn phần tự viết hoặc câu hỏi về AI ở trên.' : 'Mã chưa qua hết ca thử.'} nhan="Làm chủ kết luận" onTiep={tiep} />
    </>
  );
}

const CAC_CHON: readonly { id: Chon; nhan: string }[] = [
  { id: 'mo', nhan: 'Mở thêm giờ cả bảy đêm' },
  { id: 'cuoi-tuan', nhan: 'Chỉ mở thứ Sáu, thứ Bảy, Chủ nhật' },
  { id: 'khong', nhan: 'Không mở thêm giờ' },
];

export function BuocLamChu({ t, doi, doiViec, viet, tiep, cham }: Prop5) {
  const vang = t.viec['dem-vang'];
  const vDoi = t.viec.doi;
  const [keVang, setKeVang] = useState<string | null>(null);
  const [kq, setKq] = useState<KetCham5 | null>(null);
  const [dang, setDang] = useState(false);
  const oRef = useRef<HTMLTextAreaElement>(null);
  const refVang = useKeo(keVang);
  const refDoi = useKeo(kq);
  const maBan = t.codeDoi ?? maDoi(t.code ?? '');
  const quaDoi = vDoi.xong || t.boDoi;
  const kiem = async () => {
    setDang(true);
    const k = await cham(maBan, true);
    setDang(false);
    setKq(k);
    if (dat(k)) doi((y) => ({ codeDoi: maBan, boDoi: false, viec: { ...y.viec, doi: { ...y.viec.doi, xong: true, luc: Date.now() } } }));
    else if (!vDoi.xong) doiViec('doi', { truot: vDoi.truot + 1, luc: Date.now() });
  };
  return (
    <>
      <Noi ai="Linh">
        <p>Thứ Tư mưa to, chẳng ai ra đường. Tớ bỏ đêm đó ra, chỉ chia cho {CO_KHACH} đêm có khách được không?</p>
      </Noi>
      <p className={n.ke}>Bảy đêm lãi trung bình {laiChu(THAT).replace('lãi ', '')}. Vẫn sổ ấy, nếu chia cho {CO_KHACH} thì mỗi đêm ra bao nhiêu? Tổng tiền trừ vốn của cả tuần là 840.</p>
      {vang.xong ? (
        <p className={n.khop}><b>Mỗi đêm {laiChu(BO_DEM_VANG)}, vừa chạm mốc {NGUONG} của Linh.</b> Cùng một sổ mà đổi cách chia là đổi luôn câu trả lời. Đêm mưa vẫn tốn tiền công, nên bỏ hay giữ thì bạn phải nói rõ lý do.</p>
      ) : (
        <OLai
          nhan={`Chia cho ${CO_KHACH} đêm:`}
          nut="Kiểm"
          onTra={(x) => {
            const dung = bang(x, BO_DEM_VANG);
            doiViec('dem-vang', dung ? { xong: true, luc: Date.now() } : { truot: vang.truot + 1, luc: Date.now() });
            setKeVang(dung ? null : bang(x, 840 / CO_KHACH) ? `Còn thiếu một bước: trừ ${CHI_PHI} tiền công và điện của mỗi đêm.` : `Chưa đúng. Lấy 840 chia ${CO_KHACH}, rồi trừ ${CHI_PHI}.`);
          }}
        />
      )}
      <div ref={refVang} aria-live="polite">{!vang.xong && keVang && <p className={n.nhac}>{keVang}</p>}</div>

      {vang.xong && (
        <>
          <Noi ai="Linh">
            <p>Thế nếu chỉ mở thêm vào thứ Sáu, thứ Bảy và Chủ nhật thì sao? Sửa mã giúp tớ nhé.</p>
          </Noi>
          <p className={n.ke}>{withInlineCode(`Lần này không có trợ lý và không có gợi ý. Sửa hàm \`${HAM_DOI}\` để chỉ tính đơn của ba đêm \`"T6"\`, \`"T7"\`, \`"CN"\`. Lúc này \`so_dem\` là số đêm cuối tuần quán mở.`)}</p>
          <div className={n.oMa}>
            <CodeField code={maBan} fieldRef={oRef} label={`Mã hàm ${HAM_DOI}`} onChange={(m) => { setKq(null); doi((y) => ({ codeDoi: m.slice(0, TRAN_CODE), viec: { ...y.viec, doi: { ...y.viec.doi, xong: false } } })); }} />
          </div>
          <p className={n.nut}>
            <button type="button" className={quaDoi ? styles.nutPhu : styles.nutChay} disabled={dang} onClick={() => void kiem()}>{dang ? 'Đang chạy Python…' : 'Chạy thử'}</button>
            {!quaDoi && vDoi.truot > 0 && <button type="button" className={styles.nutPhu} onClick={() => doi(() => ({ boDoi: true }))}>Để sau, ghi là chưa làm được</button>}
          </p>
          <div ref={refDoi} aria-live="polite" data-doi={kq ? (dat(kq) ? 'dat' : 'chua') : undefined}>
            {kq?.loai === 'loi' && <Loi kq={kq} />}
            {kq?.loai === 'xong' && !dat(kq) && kq.lech && (<><p className={n.nhac}>Chưa đúng. Ở sổ này mã tính lệch:</p><Lech lech={kq.lech} nhac={null} /></>)}
            {vDoi.xong && <p className={n.khop}><b>Đúng rồi.</b> Chỉ mở ba đêm cuối tuần thì {laiChu(CUOI)} mỗi đêm.</p>}
            {!vDoi.xong && t.boDoi && <p className={n.nho}>Hồ sơ sẽ ghi phần này là chưa đạt. Bạn quay lại sửa lúc nào cũng được.</p>}
          </div>
        </>
      )}

      {vang.xong && quaDoi && (
        <>
          <fieldset className={s.chonMot}>
            <legend>Bạn khuyên Linh thế nào?</legend>
            {CAC_CHON.map((c) => (
              <label key={c.id}><input type="radio" name="ket-luan" checked={t.chon === c.id} onChange={() => doi(() => ({ chon: c.id }))} /><span>{c.nhan}</span></label>
            ))}
          </fieldset>
          <OViet t={t} c="answer" viet={viet} nhan="Lời khuyên và lý do" goi="Nêu con số bạn dựa vào. Sổ mới có một tuần, vậy điều gì có thể làm lời khuyên này sai?" />
          <label className={s.ky}>
            <input type="checkbox" checked={t.ky} onChange={(e) => doi(() => ({ ky: e.target.checked }))} />
            <span>Tôi giải thích được từng dòng mã đã nộp và chịu trách nhiệm về lời khuyên này, kể cả phần có trợ lý giúp.</span>
          </label>
        </>
      )}
      <Tiep duoc={moDuoc(t) > 5} con={!vang.xong ? 'Còn câu hỏi về đêm thứ Tư.' : !quaDoi ? 'Còn phần sửa mã cho cuối tuần.' : !t.chon || !duChu(t.chu.answer) ? 'Còn lời khuyên chưa viết xong.' : 'Còn ô nhận trách nhiệm.'} nhan="Xem hồ sơ dự án" onTiep={tiep} />
    </>
  );
}
