'use client';

/**
 * Màn "Thử cho hỏng" trong khung kết quả của /ide.
 *
 * Hai bước, luôn theo thứ tự này: (1) điều CHẮC CHẮN xảy ra với mã, mỗi lúc một điều; (2) hết điều chắc chắn thì hỏi người học
 * vài đầu vào, giấu kết quả của mã cho tới khi họ trả lời. Thấy trước kết quả thì ai cũng gật đầu.
 */
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';

import { withInlineCode } from '@/lib/inline-code';
import { keoVaoMan } from '@/lib/keo-vao-man';
import type { MaVuong } from '@/lib/thu-hong/bai-vuong';
import type { CauHoi, PhatHien, ThuXong } from '@/lib/thu-hong/kieu';
import {
  ketQua, noiCauHoi, noiChuaHieu, noiChuaThu, noiDaLam, noiKhongChac, noiKiemLai, noiPhatHien, noiSach, noiTruocKhiHoi, tenDauVao,
} from '@/lib/thu-hong/loi-noi';

import { lechThanhPhatHien, type ThuHong } from './useThuHong';
import s from './thu-hong.module.css';

type Props = {
  thu: ThuHong;
  /** Mã đang ở ô soạn, để biết người học đã sửa gì từ lần thử trước chưa. */
  code: string;
  onSuaDong: (dong: number | null) => void;
  /** Mở "Xem từng bước" với đúng đầu vào này. */
  onXemBuoc: (ma: string, dauVao: string) => void;
  /** Mã đem từ một bài học sang: phải thấy đề thì mới nói được kết quả phải là gì. */
  deBai?: Pick<MaVuong, 'no' | 'de' | 'href'> | null;
};

export default function BaoCao({ thu, code, onSuaDong, onXemBuoc, deBai }: Props) {
  const { trang, hoi } = thu;
  const khungRef = useRef<HTMLDivElement>(null);
  const cho = trang.status === 'xong' ? `${trang.luot}|${hoi.i}|${hoi.ket?.loai ?? ''}` : trang.status;
  useEffect(() => {
    if (cho !== 'dong' && cho !== 'dang') keoVaoMan(khungRef.current, { tuDau: true, canThay: 900 }); // cả khối: điều máy thấy lẫn nút trả lời
  }, [cho]);

  if (trang.status === 'dong') return null;
  if (trang.status === 'dang')
    return <p className={s.nhat} role="status">Máy đang tự nghĩ ra đầu vào và chạy thử…</p>;
  if (trang.status === 'loi')
    return (
      <div ref={khungRef} className={s.khung}>
        <p className={s.tieuDe}>Chưa nạp được Python nên chưa thử được</p>
        <p>Kiểm tra mạng rồi thử lại. Mã của bạn vẫn còn nguyên.</p>
        <p className={s.nut}><button type="button" className={s.chinh} onClick={() => void thu.thu()}>Thử lại</button></p>
      </div>
    );

  const { kq, nguon, phien } = trang;
  if (kq.loai === 'doi') return null;
  const daSua = code !== nguon;
  return (
    <div ref={khungRef} className={s.khung} key={trang.luot} data-thu={kq.loai}>
      {deBai && <p className={s.de}><b>Đề bài {deBai.no}.</b> {deBai.de} <Link href={deBai.href}>Về bài {deBai.no}</Link></p>}
      <KiemLai kq={kq} phien={phien} />
      {kq.loai !== 'xong' ? (
        <ChuaThu kq={kq} onSuaDong={onSuaDong} />
      ) : kq.thay.length ? (
        <MotPhatHien
          p={kq.thay[0]} kq={kq} con={kq.thay.length - 1} daSua={daSua}
          onBo={() => void thu.bo(kq.thay[0], kq)} onSuaDong={onSuaDong} onXemBuoc={onXemBuoc}
        />
      ) : (
        <HoiDap thu={thu} kq={kq} daSua={daSua} onSuaDong={onSuaDong} onXemBuoc={onXemBuoc} />
      )}

      {daSua && (
        <p className={s.nut}>
          <button type="button" className={s.chinh} onClick={() => void thu.thu()}>Mã đã đổi, thử lại</button>
        </p>
      )}
      <DaNoi thu={thu} />
    </div>
  );
}

function KiemLai({ kq, phien }: { kq: ThuHongKq; phien: ThuHong['phien'] }) {
  const con = new Set(kq.loai === 'xong' ? kq.thay.map((p) => p.khoa) : []);
  const dong = (kq.kiemLai ?? [])
    .map((k) => ({ ...k, ca: phien.ca.find((c) => c.khoa === k.khoa) }))
    // Điều người học nói mà mã vẫn chưa khớp thì chính nó là phát hiện đầu tiên ngay bên dưới, không kể hai lần.
    .filter((k) => k.ca && (k.on || (k.ca.loai !== 'vi-du' && !con.has(k.khoa))))
    .slice(0, 4);
  if (!dong.length) return null;
  return (
    <ul className={s.kiemLai}>
      {dong.map((k) => (
        <li key={k.khoa} data-on={k.on}>
          <b>{k.on ? '✓ Đã sửa được: ' : '✕ Chưa được: '}</b>
          {withInlineCode(noiKiemLai(k.ca!, k.on, k.ra))}
        </li>
      ))}
    </ul>
  );
}
type ThuHongKq = Extract<ThuHong['trang'], { status: 'xong' }>['kq'];

type PropPhatHien = Pick<Props, 'onSuaDong' | 'onXemBuoc'> & {
  p: PhatHien;
  kq: ThuXong;
  con: number;
  daSua: boolean;
  onBo: () => void;
};
export function MotPhatHien({ p, kq, con, daSua, onBo, onSuaDong, onXemBuoc }: PropPhatHien) {
  const noi = noiPhatHien(p, kq.dich);
  const [chon, setChon] = useState(false);
  const dong = p.ra.loai !== 'ra' ? p.ra.dong : null;
  const doiChieu = p.loai === 'loi' || p.loai === 'lau' || p.loai === 'quen-tra';
  return (
    <>
      {p.loai !== 'vi-du' && <p className={s.nhat}>{withInlineCode(noiDaLam(kq))}</p>}
      <h3 className={s.tieuDe}>{withInlineCode(noi.tieuDe)}</h3>
      {doiChieu && <DoiChieu p={p} />}
      <p>{withInlineCode(noi.ke)}</p>

      {daSua ? null : chon ? (
        <p className={s.xong} role="status">Sửa mã xong, máy sẽ thử lại đúng đầu vào này trước.</p>
      ) : (
        <div className={s.hoi} role="group" aria-label="Bạn trả lời máy">
          <p><b>{noi.hoi}</b></p>
          <p className={s.nut}>
            <button type="button" className={s.chinh} onClick={() => { setChon(true); onSuaDong(dong); }}>{noi.sua}</button>
            <button type="button" className={s.phu} onClick={onBo}>{withInlineCode(noi.bo)}</button>
          </p>
        </div>
      )}

      {kq.dich !== 'nhap' && p.loai !== 'nho' && <XemBuoc p={p} onXemBuoc={onXemBuoc} />}
      {con > 0 && <p className={s.nhat}>Còn {con} chỗ khác. Xong chỗ này máy sẽ chỉ tiếp.</p>}
    </>
  );
}

const XemBuoc = ({ p, onXemBuoc }: { p: Pick<PhatHien, 'maXem' | 'goi' | 'vao'>; onXemBuoc: Props['onXemBuoc'] }) => (
  <p>
    <button type="button" className={s.chu} onClick={() => onXemBuoc(p.maXem, tenDauVao(p))}>Xem từng bước với đầu vào này</button>
  </p>
);

/** Hai đầu vào gần nhau, một ổn một hỏng: chỗ khác nhau giữa chúng chính là nguyên nhân. */
function DoiChieu({ p }: { p: PhatHien }) {
  return (
    <dl className={s.doiChieu}>
      {p.chayDuoc && (
        <div data-on="true">
          <dt><code>{tenDauVao(p.chayDuoc)}</code></dt>
          <dd>{ketQua(p.chayDuoc.ra)}</dd>
        </div>
      )}
      <div data-on="false">
        <dt><code>{tenDauVao(p)}</code></dt>
        <dd>{ketQua(p.ra)}</dd>
      </div>
    </dl>
  );
}

function HoiDap({ thu, kq, daSua, onSuaDong, onXemBuoc }: Omit<Props, 'code'> & { kq: ThuXong; daSua: boolean }) {
  const { hoi } = thu;
  const cau = kq.hoi[hoi.i];
  if (!cau) return <Sach thu={thu} kq={kq} />;
  if (hoi.ket?.loai === 'lech')
    return (
      <MotPhatHien
        p={lechThanhPhatHien(cau, hoi.ket.mong)} kq={kq} con={0} daSua={daSua}
        onBo={() => thu.sangCau(cau)} onSuaDong={onSuaDong} onXemBuoc={onXemBuoc}
      />
    );
  if (daSua) return null; // câu hỏi là về bản mã cũ
  if (hoi.ket?.loai === 'khong-chac') {
    const noi = noiKhongChac(cau);
    return (
      <>
        <h3 className={s.tieuDe}>{withInlineCode(noi.tieuDe)}</h3>
        <p>{noi.ke}</p>
        <p className={s.nut}>
          <button type="button" className={s.chinh} onClick={() => thu.sangCau()}>Hợp lý, tiếp đi</button>
          <button type="button" className={s.phu} onClick={() => onSuaDong(null)}>Không, để mình sửa mã</button>
        </p>
        {kq.dich !== 'nhap' && <XemBuoc p={cau} onXemBuoc={onXemBuoc} />}
      </>
    );
  }
  return (
    <>
      {hoi.truoc
        ? <p className={s.khop} role="status"><b aria-hidden="true">✓</b> {withInlineCode(hoi.truoc)}</p>
        : hoi.i === 0 && <p className={s.nhat}>{withInlineCode(noiTruocKhiHoi(kq))}</p>}
      <TraLoi key={cau.args} cau={cau} thu={thu} thuTu={kq.hoi.length > 1 ? `Câu ${hoi.i + 1} trên ${kq.hoi.length}` : ''} />
    </>
  );
}

/** Người học nói kết quả PHẢI là gì. Đó là lần đầu họ viết một phép kiểm mà không cần biết tên nó. */
function TraLoi({ cau, thu, thuTu }: { cau: CauHoi; thu: ThuHong; thuTu: string }) {
  const { hoi } = thu;
  const noi = noiCauHoi(cau);
  const [go, setGo] = useState('');
  const [khac, setKhac] = useState(false);
  const id = useId();
  const bam = cau.chon && !khac;
  const gui = (e: FormEvent) => {
    e.preventDefault();
    if (go.trim()) void thu.traLoi(cau, go);
  };
  return (
    <form className={s.hoi} onSubmit={gui} aria-labelledby={`${id}-c`}>
      {thuTu && <p className={s.nhat}>{thuTu}</p>}
      <h3 id={`${id}-c`} className={s.tieuDe}>{withInlineCode(noi.cau)}</h3>
      {noi.chuY && <p>{noi.chuY}</p>}
      {bam ? (
        <p className={s.nut}>
          {cau.chon!.map((c) => (
            <button key={c} type="button" className={s.lua} disabled={hoi.dang} onClick={() => void thu.traLoi(cau, c)}>{c}</button>
          ))}
          {cau.chon!.join() !== 'True,False' && (
            <button type="button" className={s.phu} disabled={hoi.dang} onClick={() => setKhac(true)}>Kết quả khác</button>
          )}
        </p>
      ) : (
        <div className={s.go}>
          <input
            className={s.oTraLoi}
            value={go}
            onChange={(e) => setGo(e.target.value)}
            aria-labelledby={`${id}-c`}
            aria-describedby={`${id}-g`}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            autoFocus={khac || hoi.i > 0}
          />
          <button type="submit" className={s.chinh} disabled={hoi.dang || !go.trim()}>Trả lời</button>
          <small id={`${id}-g`} role="status" data-hong={hoi.ket !== null}>
            {hoi.ket?.loai === 'chua-hieu' ? withInlineCode(noiChuaHieu(cau))
              : hoi.ket?.loai === 'hong' ? 'Chưa chạy được đầu vào này. Bấm Trả lời lần nữa.' : noi.goiY}
          </small>
        </div>
      )}
      <p><button type="button" className={s.chu} disabled={hoi.dang} onClick={() => thu.khongChac(cau)}>Mình không chắc</button></p>
    </form>
  );
}

function Sach({ thu, kq }: { thu: ThuHong; kq: ThuXong }) {
  const { viDu } = thu.phien;
  const noi = noiSach(kq, viDu.length);
  return (
    <>
      <h3 className={s.tieuDe} role="status">{noi.tieuDe}</h3>
      {viDu.length > 0 && (
        <ul className={s.daKhop} aria-label="Những điều bạn đã nói">
          {viDu.map((v) => <li key={`${v.ten}|${v.vao}`}><code>{v.dauVao}</code> <span aria-hidden="true">→</span> <code>{v.ra}</code></li>)}
        </ul>
      )}
      <p>{noi.ke}</p>
      {kq.suaDauVao && (
        <p className={s.nhat}>
          Để ý: {withInlineCode(`\`${kq.suaDauVao.goi}\``)} làm thay đổi luôn dữ liệu đưa vào, từ{' '}
          <code>{kq.suaDauVao.truoc.join(', ')}</code> thành <code>{kq.suaDauVao.sau.join(', ')}</code>.
        </p>
      )}
      {kq.ngauNhien
        ? <p className={s.nhat}>Mã có dùng số ngẫu nhiên hoặc giờ giấc, mỗi lần chạy một khác, nên máy không hỏi được kết quả phải là gì.</p>
        : kq.hoi.length > 0 && <p className={s.nut}><button type="button" className={s.phu} onClick={() => void thu.hoiThem()}>Hỏi mình thêm</button></p>}
    </>
  );
}

function ChuaThu({ kq, onSuaDong }: { kq: Exclude<ThuHongKq, { loai: 'xong' | 'doi' }>; onSuaDong: Props['onSuaDong'] }) {
  const noi = noiChuaThu(kq);
  return (
    <>
      <h3 className={s.tieuDe}>{withInlineCode(noi.tieuDe)}</h3>
      <p>{withInlineCode(noi.ke)}</p>
      {noi.dong ? <p className={s.nut}><button type="button" className={s.chinh} onClick={() => onSuaDong(noi.dong!)}>Tới dòng {noi.dong}</button></p> : null}
    </>
  );
}

function DaNoi({ thu }: { thu: ThuHong }) {
  if (!thu.daNoi.length) return null;
  return (
    <div className={s.daNoi}>
      <p>Bạn đã nói với máy:</p>
      <ul>
        {thu.daNoi.map((d, i) => (
          <li key={d}>
            <span>{withInlineCode(d)}</span>
            <button type="button" className={s.chu} onClick={() => void thu.rut(i)} aria-label={`Bỏ điều này: ${d.replaceAll('`', '')}`}>Bỏ</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
