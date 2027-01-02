'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';

import { disposeIdeRunner, runInBrowser, warmIdeRunner } from '@/lib/ide-runner';
import {
  DONG_1,
  DONG_SAU,
  KHOA_DA_CHAO,
  lamSachTen,
  maChay,
  SU_KIEN_BAT_DEN,
  TEN_DAI_NHAT,
  TEN_MAC_DINH,
  THUOC_TINH_CHAO,
  type BaiDau,
} from '@/lib/man-chao';

import styles from './man-chao.module.css';

const DUONG = { dangNhap: '/login', dangKy: '/register', khaoSat: '/khao-sat' } as const;

type Buoc = 'cho' | 'tai' | 'chay' | 'xong' | 'loi';

const NHAN_NUT: Record<Buoc, string> = {
  cho: 'Chạy',
  tai: 'Đang tải Python…',
  chay: 'Đang chạy…',
  xong: 'Chạy lại',
  loi: 'Thử lại',
};

const goc = () => document.documentElement;

const nhoDaChao = () => {
  try {
    localStorage.setItem(KHOA_DA_CHAO, '1');
  } catch {
  }
};

const batDen = () => {
  if (goc().getAttribute(THUOC_TINH_CHAO) === 'toi') goc().setAttribute(THUOC_TINH_CHAO, 'sang');
  window.dispatchEvent(new Event(SU_KIEN_BAT_DEN));
};

export default function ManChao({ bai }: { bai: BaiDau[] }) {
  const [ten, setTen] = useState(TEN_MAC_DINH);
  const [buoc, setBuoc] = useState<Buoc>('cho');
  const [ketQua, setKetQua] = useState('');
  const [mo, setMo] = useState(true);
  const tiepRef = useRef<HTMLAnchorElement>(null);

  const chaoRef = useRef<string | null>(null);
  useEffect(() => {
    chaoRef.current ??= goc().getAttribute(THUOC_TINH_CHAO);
    if (chaoRef.current) goc().setAttribute(THUOC_TINH_CHAO, chaoRef.current);
    return () => {
      disposeIdeRunner();
      goc().removeAttribute(THUOC_TINH_CHAO);
    };
  }, []);

  useEffect(() => {
    const phong = document.querySelector<HTMLElement>('[data-tv-surface]');
    if (phong) phong.inert = mo && goc().hasAttribute(THUOC_TINH_CHAO);
  }, [mo]);

  useEffect(() => {
    if (buoc === 'xong') tiepRef.current?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }, [buoc]);

  const chay = async (e: FormEvent) => {
    e.preventDefault();
    if (buoc === 'tai' || buoc === 'chay') return;
    setBuoc('tai');
    setKetQua('');
    try {
      const kq = await runInBrowser(maChay(ten), () => setBuoc('chay'));
      if (kq.exitCode !== 0) throw new Error(kq.stderr);
      setKetQua(kq.stdout.trimEnd());
      setBuoc('xong');
      batDen();
    } catch {
      setBuoc('loi');
    }
  };

  const vaoPhong = () => {
    nhoDaChao();
    batDen();
    goc().removeAttribute(THUOC_TINH_CHAO);
    setMo(false);
  };

  if (!mo) return null;
  const ban = buoc === 'tai' || buoc === 'chay';
  const daXong = buoc === 'xong' && bai.length > 0;

  return (
    <section className={styles.man} aria-labelledby="chao-tieu-de">
      <header className={styles.dau}>
        <p>
          <b>Programming EDU</b>
          <span>Học lập trình bằng cách tự chạy code</span>
        </p>
        <nav aria-label="Tài khoản">
          <a href={DUONG.dangNhap}>Đăng nhập</a>
          <a href={DUONG.dangKy}>Tạo tài khoản</a>
        </nav>
      </header>

      <div className={styles.cot}>
        <h1 id="chao-tieu-de">Viết dòng code đầu tiên của bạn</h1>
        <p className={styles.dan}>
          Chưa biết gì về lập trình cũng làm được. Đổi chữ trong ngoặc kép thành tên bạn, bấm Chạy, rồi nhìn căn phòng.
        </p>

        <form className={styles.may} onSubmit={chay}>
          <div className={styles.ma} translate="no">
            <label className={styles.dong}>
              <span className={styles.an}>Tên của bạn</span>
              <span aria-hidden="true">ten = </span>
              <span className={styles.chuoi} aria-hidden="true">{DONG_1[0].slice(-1)}</span>
              <input
                className={styles.oTen}
                value={ten}
                style={{ width: `${Math.max(ten.length, 3) + 0.15}ch` }}
                maxLength={TEN_DAI_NHAT}
                autoComplete="off"
                autoCapitalize="words"
                spellCheck={false}
                onFocus={(e) => {
                  warmIdeRunner();
                  if (ten === TEN_MAC_DINH) e.currentTarget.select();
                }}
                onChange={(e) => setTen(lamSachTen(e.currentTarget.value))}
              />
              <span className={styles.chuoi} aria-hidden="true">{DONG_1[1]}</span>
            </label>
            {DONG_SAU.map((d) => (
              <div key={d} className={styles.dong}>
                {d.split(/("[^"]*")/).map((m, i) => (
                  <span key={i} className={m.startsWith('"') ? styles.chuoi : undefined}>{m}</span>
                ))}
              </div>
            ))}
          </div>

          <div className={styles.chan}>
            <button type="submit" className={styles.chay} aria-disabled={ban}>
              {!ban && (
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12.5-7.5z" /></svg>
              )}
              {NHAN_NUT[buoc]}
            </button>
            <span>
              {buoc === 'xong'
                ? 'Thử đổi sang một tên khác rồi chạy lại.'
                : 'Không cần cài gì, không cần tài khoản. Lần đầu tải khoảng 6 MB.'}
            </span>
          </div>

          <div className={styles.ra} role="status">
            {buoc === 'xong' && (
              <>
                <pre>{ketQua}</pre>
                <p>Đèn sáng rồi. Bạn vừa chạy một chương trình Python thật, ngay trên máy mình.</p>
              </>
            )}
            {buoc === 'loi' && (
              <p>Chưa tải được Python. Kiểm tra mạng rồi bấm Thử lại, hoặc vào bài 1 ở dưới.</p>
            )}
          </div>
        </form>

        {daXong && (
          <a ref={tiepRef} className={styles.tiep} href={bai[0].href} onClick={nhoDaChao}>
            <b>Vào bài 1</b>
            <span>{bai[0].title} · {bai[0].minutes} phút</span>
          </a>
        )}

        <div className={styles.giay}>
          <h2>{daXong ? 'Sau bài 1' : 'Ba bài đầu tiên'}</h2>
          <ol>
            {bai.slice(daXong ? 1 : 0).map((b) => (
              <li key={b.no}>
                <a href={b.href} onClick={nhoDaChao}>
                  <b>{b.no}</b>
                  <span>{b.title}</span>
                  <small>{b.minutes} phút</small>
                </a>
              </li>
            ))}
          </ol>
          <p>Học thử ba bài này không cần tài khoản. Tạo tài khoản khi bạn muốn giữ tiến độ.</p>
        </div>

        <div className={styles.khac}>
          <a href={DUONG.khaoSat} onClick={nhoDaChao}>Đã biết lập trình? Tìm chỗ bắt đầu</a>
          <button type="button" onClick={vaoPhong}>Vào thẳng góc học</button>
        </div>
      </div>
    </section>
  );
}
