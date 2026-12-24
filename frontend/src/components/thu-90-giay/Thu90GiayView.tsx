'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

import khung from '@/components/bat-loi-ai/bat-loi-ai.module.css';
import { KhoiMa } from '@/components/bat-loi-ai/TheVu';
import CodeField from '@/components/code-input/CodeField';
import SnowCap from '@/components/snow/SnowCap';
import { withInlineCode } from '@/lib/inline-code';
import { keoVaoMan } from '@/lib/keo-vao-man';
import type { BaiNut } from '@/lib/lo-trinh/tong';
import { mangYeu } from '@/lib/tai-python';
import { baGoiY, CHO_SAI, ghiThu, MA_DE, MA_SAI, SO_BAI, soDoi, type DongSo } from '@/lib/thu-90-giay/hoc-vien-mau';
import { napMayCham, type KetQuaCham, type MayCham } from '@/lib/thu-90-giay/may-cham';

import css from './thu-90-giay.module.css';

const BUOC = ['Chạy mã sai', 'Xem web đổi', 'Sửa rồi chạy lại'];

/** Đầu vào nhỏ nhất của đề này là danh sách một người. Nói ra thành người thì ai chưa biết lập trình cũng hiểu. */
function keChuyen(vao: unknown[]): string | null {
  const [ds] = vao;
  return Array.isArray(ds) && ds.length === 1 ? `Một người tới sau giờ mở cửa ${ds[0]} phút.` : null;
}

/**
 * Màn cho người lạ ở gian trưng bày: chạy mã sai của một học viên mẫu, thấy ba phần của web đổi theo, sửa, thấy chúng trở lại.
 * Python chạy thật; ba gợi ý do đúng hàm của từng phần tính ra. Không lưu, không gọi máy chủ.
 */
export default function Thu90GiayView({ bai }: { bai: Record<string, BaiNut[]> }) {
  const [may, setMay] = useState<MayCham | null>(null);
  const [tai, setTai] = useState<'cho' | 'dang' | 'hong'>('dang');
  const [ma, setMa] = useState(MA_SAI);
  const [dong, setDong] = useState<DongSo | null>(null);
  const [kq, setKq] = useState<KetQuaCham | null>(null);
  const [dangChay, setDangChay] = useState(false);
  const [loi, setLoi] = useState('');
  const [luc, setLuc] = useState(0);
  const oMa = useRef<HTMLTextAreaElement>(null);
  const oKetQua = useRef<HTMLDivElement>(null);
  const oBaCho = useRef<HTMLElement>(null);
  const oDau = useRef<HTMLElement>(null);
  const con = useRef(true);

  const nap = useCallback(async () => {
    setTai('dang');
    try {
      const m = await napMayCham(MA_DE);
      if (!con.current) return m.bo();
      setMay(m);
    } catch {
      if (con.current) setTai('hong');
    }
  }, []);

  useEffect(() => {
    con.current = true;
    const id = window.requestAnimationFrame(() => { if (mangYeu()) setTai('cho'); else void nap(); });
    return () => { con.current = false; window.cancelAnimationFrame(id); };
  }, [nap]);
  useEffect(() => () => may?.bo(), [may]);

  /* Kết quả vừa có thì kéo nó vào màn: trên điện thoại nó nằm dưới ô mã. */
  useEffect(() => { if (kq || loi) keoVaoMan(oKetQua.current, { tuDau: true, canThay: Infinity }); }, [kq, loi]);

  async function chay() {
    if (!may || dangChay) return;
    setDangChay(true);
    setLoi('');
    try {
      const k = await may.cham(ma);
      if (!con.current) return;
      const bayGio = Date.now();
      setKq(k);
      setLuc(bayGio);
      /* Mã chưa chạy được (gõ thiếu dấu) thì chưa nói gì về việc hiểu bài: không ghi, như ở Đấu trường. */
      if (k.loai !== 'khong-chay') setDong((cu) => ghiThu(cu, k.loai === 'dat', bayGio));
    } catch (e) {
      if (con.current) setLoi(e instanceof Error ? e.message : 'Chưa chạy được. Bấm lại lần nữa.');
    } finally {
      if (con.current) setDangChay(false);
    }
  }

  function lamLai() {
    setMa(MA_SAI);
    setDong(null);
    setKq(null);
    setLoi('');
    keoVaoMan(oDau.current, { tuDau: true });
  }

  const truoc = may && baGoiY(null, may.chonDe, bai, luc);
  const nay = may && baGoiY(dong, may.chonDe, bai, luc);
  const vuong = dong?.k === 'chua-duoc';
  const xong = !!dong && !vuong;
  const doi = truoc && nay ? soDoi(truoc, nay) : 0;
  const buoc = xong ? 3 : vuong ? 1 : 0;
  const suaDuoc = ma.includes(CHO_SAI.cu);

  return (
    <main className={khung.trang}>
      <div className={khung.mepGiay}><SnowCap inset={26} /></div>
      <div className={khung.giay}>
        <header ref={oDau} className={khung.dau}>
          <h1>Thử 90 giây</h1>
          <ol className={khung.chang} aria-label="Ba bước">
            {BUOC.map((ten, i) => (
              <li key={ten} aria-current={buoc === i ? 'step' : undefined} data-xong={buoc > i || undefined}>{ten}</li>
            ))}
          </ol>
        </header>

        <div className={`${khung.than} ${css.goc}`}>
          <h2>Làm sai một bài, ba chỗ trên web đổi theo</h2>
          <p className={css.ai}>
            Bạn đang ngồi vào chỗ của một <b>học viên mẫu do nhóm dựng</b>, không phải người thật: đã học {SO_BAI} bài Python, muốn làm việc
            với dữ liệu. Không lưu gì, không gửi gì đi.
          </p>

          <div className={khung.hai}>
            <section aria-labelledby="t90-de">
              <h3 id="t90-de">Bài đang làm: đếm người đi trễ</h3>
              <p>{withInlineCode('`den` là số phút mỗi người tới sau giờ mở cửa. Tới sau hơn 15 phút là trễ. Đếm số người trễ.')}</p>
              {!dong && !kq ? (
                <KhoiMa ma={MA_SAI} nhan="Mã học viên mẫu vừa viết" />
              ) : (
                <div className={khung.khungSua}><CodeField code={ma} onChange={setMa} fieldRef={oMa} label="Mã Python" /></div>
              )}
              <div className={khung.hangNut}>
                <button type="button" className={khung.nutChinh} onClick={may ? chay : nap} disabled={dangChay || (!may && tai === 'dang')}>
                  {dangChay ? 'Đang chạy…' : may ? (dong ? 'Chạy lại' : 'Chạy mã này') : tai === 'dang' ? 'Đang chuẩn bị Python…' : 'Tải Python'}
                </button>
                {vuong && suaDuoc && (
                  <button type="button" className={khung.nutNhe} disabled={dangChay} onClick={() => setMa((m) => m.replace(CHO_SAI.cu, CHO_SAI.moi))}>
                    <span>Sửa giúp: đổi <code>&gt;=</code> thành <code>&gt;</code></span>
                  </button>
                )}
              </div>
              <p className={khung.nho} role="status">
                {kq ? '' : may ? 'Python đã sẵn sàng ngay trong máy này. Ngắt mạng vẫn chạy được, miễn là đừng tải lại trang.'
                  : tai === 'hong' ? 'Chưa tải được Python. Kiểm tra mạng rồi bấm “Tải Python”.'
                    : tai === 'cho' ? 'Mạng đang yếu nên trang chưa tự tải Python (khoảng 6 MB).' : 'Lần đầu cần tải khoảng 6 MB.'}
              </p>

              <div ref={oKetQua} aria-live="polite">
                {loi && <div className={khung.kqHut}><p>{loi}</p></div>}
                {!loi && kq?.loai === 'khong-chay' && may && (() => {
                  const l = may.dienLoi(kq.loi);
                  return (
                    <div className={khung.kqHut}>
                      <p><b>Mã chưa chạy được, nên chưa tính là làm sai.</b></p>
                      {l.goc && <p><code>{l.goc}</code></p>}
                      {l.cau && <p>{withInlineCode(l.cau)}</p>}
                    </div>
                  );
                })()}
                {!loi && kq?.loai === 'sai' && may && (
                  <div className={khung.kqHut}>
                    <p><b>Chưa đúng. Đây là trường hợp nhỏ nhất máy tìm được:</b></p>
                    <p>{keChuyen(kq.ca.vao) ?? <code>{may.de.vao.map((v, i) => `${v.ten} = ${may.hienPy(kq.ca.vao[i])}`).join(', ')}</code>}</p>
                    <dl>
                      <div><dt>Mã đếm ra</dt><dd>{kq.ca.cua.hien ?? kq.ca.cua.loi ?? 'không ra gì'}</dd></div>
                      <div><dt>Đúng phải là</dt><dd>{kq.ca.can.hien ?? kq.ca.can.json}</dd></div>
                    </dl>
                    {kq.vi && <p>{withInlineCode(kq.vi.giang)}</p>}
                    <button type="button" className={`${khung.nutNhe} ${css.chiHep}`} onClick={() => keoVaoMan(oBaCho.current, { tuDau: true, canThay: Infinity })}>
                      Xem {doi} chỗ trên web vừa đổi
                    </button>
                  </div>
                )}
                {!loi && kq?.loai === 'dat' && (
                  <div className={khung.kqTrung}>
                    <p><b>Đúng rồi.</b> Máy thử {kq.daThu} danh sách khác nhau, không thấy danh sách nào làm mã sai.</p>
                    {doi === 0 && <p>Ba gợi ý đã trở lại như trước lúc làm sai.</p>}
                    <div className={khung.hangNut}>
                      <button type="button" className={khung.nutNhe} onClick={lamLai}>Làm lại cho người tiếp theo</button>
                      <Link className={khung.nutNhe} href="/bookshelf">Vào học thật</Link>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section ref={oBaCho} aria-labelledby="t90-web">
              <h3 id="t90-web">{vuong ? `Một lần sai, ${doi} chỗ trên web đổi theo` : 'Web đang mời học viên này làm gì'}</h3>
              <ul className={css.ba}>
                {(nay ?? [{ noi: 'a', ten: 'Góc học' }, { noi: 'b', ten: 'Đấu trường' }, { noi: 'c', ten: 'Kệ cúp' }]).map((o, i) => {
                  const cu = truoc?.[i];
                  const khac = 'viec' in o && !!cu && cu.viec !== o.viec;
                  return (
                    <li key={o.noi} data-doi={khac || undefined}>
                      <span className={css.noi}>{o.ten}{khac && <b>vừa đổi</b>}{xong && !khac && <b data-lai>đã trở lại</b>}</span>
                      {'viec' in o ? (
                        <>
                          {khac && <s><span className={css.an}>Trước đó: </span>{cu.viec}</s>}
                          <strong>{o.viec}</strong>
                          <span>{o.lyDo}</span>
                        </>
                      ) : <span>Đang chuẩn bị…</span>}
                    </li>
                  );
                })}
              </ul>
              {vuong && (
                <button type="button" className={`${khung.nutNhe} ${css.chiHep}`} onClick={() => keoVaoMan(oMa.current?.parentElement ?? null, { tuDau: true })}>
                  Quay lại sửa mã
                </button>
              )}
              <p className={khung.nho}>Ba gợi ý này do chính Góc học, Đấu trường và Kệ cúp tính ra, theo luật viết sẵn, không dùng AI.</p>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
