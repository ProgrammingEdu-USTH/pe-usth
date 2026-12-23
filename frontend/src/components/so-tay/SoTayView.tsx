'use client';

import { useEffect, useMemo, useState } from 'react';

import SnowLayer from '@/components/snow/SnowLayer';
import { baiKeChung } from '@/lib/ho-so/buoc-tiep';
import { khoaBai, type HoSo } from '@/lib/ho-so/kieu';
import { chonDe, PYTHON_NEN, xemKyNang, type DeLa, type KyNang } from '@/lib/ky-nang/ky-nang';
import { chuMuc, chuTiep, dongSo, tuLamDuoc, type TenMuc } from '@/lib/ky-nang/so-tay';

import { useHoSo } from '../ho-so/useHoSo';
import DayDen, { type BaiDen } from './DayDen';
import css from './so-tay.module.css';

/** Thẻ <a> thường, không phải Link: CSS của Góc học khoá cuộn cả trang và ở lại khi bấm Quay lại (như màn khảo sát). */
const ON_LAI = '/#practice';

type Props = { bai: readonly BaiDen[]; de: readonly DeLa[]; ten: TenMuc };

/**
 * /so-tay: hai điều không bao giờ gộp thành một con số. Dây đèn là bài đã đi qua, cuốn sổ là việc đã tự viết mã làm được.
 * Mọi thứ đọc từ hồ sơ chung và tính bằng `lib/ky-nang`; màn này không ghi gì.
 */
export default function SoTayView({ bai, de, ten }: Props) {
  const { hoSo, sanSang, tienDo, docLai } = useHoSo();
  const [bang, setBang] = useState<typeof import('@/lib/ho-so/ten-bai') | null>(null);
  const [luc, setLuc] = useState(0);

  useEffect(() => {
    let song = true;
    void import('@/lib/ho-so/ten-bai').then((m) => { if (song) { setBang(m); setLuc(Date.now()); } });
    /* Giải xong một đề rồi bấm Quay lại: trình duyệt trả đúng trang cũ, nên phải đọc lại sổ. */
    const quayVe = (e: PageTransitionEvent) => { if (e.persisted) { docLai(); setLuc(Date.now()); } };
    window.addEventListener('pageshow', quayVe);
    return () => { song = false; window.removeEventListener('pageshow', quayVe); };
  }, [docLai]);

  const xong = useMemo(() => new Set(bai.filter((b) => hoSo.bai[khoaBai('python_advanced', b.ma)]?.xong).map((b) => b.ma)), [bai, hoSo]);
  const viec = useMemo(() => PYTHON_NEN.map((k) => ({ k, t: xemKyNang(k, hoSo) })), [hoSo]);
  const duoc = viec.filter((x) => tuLamDuoc(x.t.muc)).length;
  const san = sanSang && bang !== null && (tienDo !== 'cho' || xong.size > 0);
  const tiep = bang && san ? baiKeChung(hoSo, bang.tenBai) : null;
  const baiTiep = tiep?.bai ? bang!.thongTinBai(tiep.bai) : null;
  const biet = tienDo === 'xong';

  return (
    <main className={css.trang} data-so-tay="">
      <div className={css.nen} aria-hidden="true" data-nen-phong="">
        <SnowLayer from={1000} avoid={`.${css.dau}, .${css.muc}`} />
      </div>
      <div className={css.trong}>
        <header className={css.dau} data-gon={tienDo === 'hong' || undefined}>
          <h1>{!san ? 'Đang mở sổ của bạn…' : tieuDe(xong.size, bai.length, duoc, biet)}</h1>
          {san && (
            <>
              <p data-vi={tiep?.vi.join(' ') || undefined}>{loiDan(xong.size, duoc, biet, tiep?.lyDo ?? '')}</p>
              {baiTiep && biet && (
                <a className={css.chinh} href={baiTiep.href}>
                  {tiep!.loai === 'on-lai' || tiep!.loai === 'quay-lai' ? 'Quay lại' : xong.size ? 'Học tiếp' : 'Vào'} bài {baiTiep.no}: {baiTiep.ten}
                </a>
              )}
            </>
          )}
        </header>

        <section className={css.duong} aria-labelledby="st-duong">
          <div className={css.muc}>
            <h2 id="st-duong">Bài đã đi qua</h2>
            <p>Python nền tảng. Đèn sáng là đã học xong bài, chưa nói gì về việc làm được.</p>
          </div>
          {tienDo === 'hong' ? (
            <p className={css.hong} role="status">Chưa đọc được danh sách bài đã học từ máy chủ. Bài đã học vẫn được giữ; tải lại trang sau ít phút.</p>
          ) : (
            <DayDen bai={bai} xong={xong} ke={san && biet && tiep?.bai?.khoa === 'python_advanced' ? tiep.bai.ma : null} />
          )}
        </section>

        <section className={css.so} aria-labelledby="st-viec">
          <div className={css.mucSo}>
            <h2 id="st-viec">Việc bạn tự làm được</h2>
            <p>Sổ chỉ ghi khi mã bạn viết chạy đúng ở một đề ngoài bài học. Viết theo cách nào cũng được.</p>
          </div>
          <div className={css.hai}>
            {[0, viec.length / 2].map((dau) => (
              <ul key={dau}>
                {viec.slice(dau, dau + viec.length / 2).map(({ k, t }) => (
                  <Viec key={k.id} k={k} t={t} hoSo={hoSo} de={de} ten={ten} bai={bai} luc={luc} biet={biet} />
                ))}
              </ul>
            ))}
          </div>
          <p className={css.chan}>
            Bấm vào từng việc để xem vì sao sổ ghi như vậy.<br />
            <a href={ON_LAI}>Ôn lại bài đã xong</a> <a href="/cup">Xem kệ cúp</a>
          </p>
        </section>
      </div>
    </main>
  );
}

function tieuDe(xong: number, tong: number, duoc: number, biet: boolean): string {
  if (!biet) return duoc ? `Bạn đã tự làm được ${duoc} việc.` : 'Sổ của bạn đây.';
  if (!xong && !duoc) return 'Chào bạn. Bắt đầu từ một bài ngắn thôi.';
  return `Bạn đã đi qua ${xong} trên ${tong} bài${duoc ? ` và tự làm được ${duoc} việc` : ''}.`;
}

function loiDan(xong: number, duoc: number, biet: boolean, lyDo: string): string {
  if (!biet) return 'Phần sổ bên dưới đọc từ máy này nên vẫn xem được.';
  if (!xong && !duoc) return 'Sổ bên dưới còn trắng. Nó sẽ tự ghi khi mã của bạn chạy đúng.';
  return duoc ? lyDo : `${lyDo} Sổ chưa ghi việc nào vì bạn chưa giải đề nào ngoài bài học, và cũng không cần vội.`;
}

function Viec({ k, t, hoSo, de, ten, bai, luc, biet }: {
  k: KyNang; t: ReturnType<typeof xemKyNang>; hoSo: HoSo; de: readonly DeLa[]; ten: TenMuc; bai: readonly BaiDen[]; luc: number; biet: boolean;
}) {
  const [mo, setMo] = useState(false);
  const id = `st-${k.id}`;
  const thu = mo && t.muc !== 'nho-lau' ? chonDe(k, t, hoSo, de) : null;
  return (
    <li data-muc={t.muc}>
      <button type="button" className={css.hang} aria-expanded={mo} aria-controls={id} onClick={() => setMo(!mo)}>
        <b><i>{k.ten}</i></b>
        {/* Không đọc được bài đã học thì không được nói "chưa tới". */}
        <span>{t.muc === 'chua-toi' && !biet ? 'Chưa ghi' : chuMuc(t, hoSo)}</span>
      </button>
      <div id={id} className={css.ct} hidden={!mo}>
        {mo && (
          <>
            <ul>
              {dongSo(t, hoSo, ten).map((d) => (
                <li key={d.vi} data-vi={d.vi} data-dam={d.dam || undefined}>{d.href ? <a href={d.href}>{d.chu}</a> : d.chu}</li>
              ))}
              {biet && t.xong > 0 && <li>Đã đi qua {t.xong} trên {t.tong} bài của phần này.</li>}
            </ul>
            <p>{chuTiep(t, luc)}</p>
            {thu?.loai === 'cho-bai' && biet && <p>Có đề để thử khi bạn học xong bài {bai.find((b) => b.ma === thu.ma)?.no}.</p>}
            {(thu?.loai === 'thu' || thu?.loai === 'lam-tiep') && (
              <a className={css.thu} href={ten[`dau-truong:viet/${thu.de.ma}`].href}>{thu.loai === 'thu' ? 'Giải thử' : 'Làm tiếp'} “{thu.de.ten}”</a>
            )}
          </>
        )}
      </div>
    </li>
  );
}
