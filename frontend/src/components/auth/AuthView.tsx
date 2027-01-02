'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';

import '@/components/dai-thien-van/phong-chu.css';
import { LofiButton } from '@/components/ui/LofiButton';
import { accessDangLuu } from '@/lib/api';
import {
  CONG_TAT,
  congDangBat,
  dangKy,
  dangNhap,
  dangXuat,
  diaChiMangXaHoi,
  emailTuToken,
  LY_DO_MANG_XA_HOI,
  MAT_KHAU_TOI_THIEU,
  nhanTaiKhoan,
  quenMatKhau,
  vaiTro,
} from '@/lib/auth-session';
import { docDiaChiQuayLai } from '@/lib/quyen-khach';

import { noiDenSauDangNhap } from '@/lib/ho-so/sau-dang-nhap';

import tv from './auth-thien-van.module.css';
import SnowButton from '@/components/snow/SnowButton';
import SnowCap from '@/components/snow/SnowCap';
import SnowLayer from '@/components/snow/SnowLayer';
import styles from './auth.module.css';
import { CanhBao, denChoSai, KHONG_LOI, O, OMatKhau, sangOKe } from './truong-nhap';

type Mode = 'login' | 'register';

const CHU = {
  login: { gat: 'Đăng nhập', nut: 'Đăng nhập', hinh: '🔑' },
  register: { gat: 'Đăng ký', nut: 'Tạo tài khoản', hinh: '✨' },
} as const;

const CHO_LAU = 'Máy chủ đang bận hoặc vừa thức dậy, có thể mất tới một phút. Bạn cứ chờ, không cần bấm lại hay tải lại trang.';

const khongTheoDoi = () => () => {};
const docEmail = () => emailTuToken(accessDangLuu()) ?? '';
const docLyDo = () => {
  const q = new URLSearchParams(window.location.search);
  return q.has('error') || q.has('reason') ? (q.get('reason') ?? 'khac') : '';
};
const mayChu = () => '';
const docLaNguoiDung = () => vaiTro(accessDangLuu()) === 'nguoi-dung';
const mayChuBool = () => false;
const giuNext = () => {
  const n = docDiaChiQuayLai(window.location.search);
  return n ? `?next=${encodeURIComponent(n)}` : '';
};

export default function AuthView({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [tab, setTab] = useState<Mode>(mode);
  const dk = tab === 'register';
  const chu = CHU[tab];
  const email = useSyncExternalStore(khongTheoDoi, docEmail, mayChu);
  const lyDo = useSyncExternalStore(khongTheoDoi, docLyDo, mayChu);
  const that = useSyncExternalStore(khongTheoDoi, docLaNguoiDung, mayChuBool);
  const [cong, setCong] = useState(CONG_TAT);
  const [loi, setLoi] = useState(KHONG_LOI);
  const [xong, setXong] = useState('');
  const [dangGui, setDangGui] = useState(false);
  const [choLau, setChoLau] = useState(false);
  const [nhoPhien, setNhoPhien] = useState(true);
  const [quen, setQuen] = useState(false);
  const loiO = (o: string) => (loi.o === o ? loi.chu : undefined);
  const loiHien = loi.chu ? (loi.o ? '' : loi.chu) : (lyDo ? (LY_DO_MANG_XA_HOI[lyDo] ?? LY_DO_MANG_XA_HOI.khac) : '');

  useEffect(() => {
    let song = true;
    void congDangBat().then((c) => {
      if (song) setCong(c);
    });
    return () => {
      song = false;
    };
  }, []);

  useEffect(() => {
    if (!dangGui) return;
    const hen = setTimeout(() => setChoLau(true), 6000);
    return () => {
      clearTimeout(hen);
      setChoLau(false);
    };
  }, [dangGui]);
  const cho = choLau ? CHO_LAU : '';

  function chuyenTab(t: Mode) {
    window.history.replaceState(null, '', `/${t}${giuNext()}`);
    setTab(t);
    setQuen(false);
    setLoi(KHONG_LOI);
    setXong('');
  }

  function moQuen(mo: boolean) {
    window.history.replaceState(null, '', `/login${giuNext()}`);
    setQuen(mo);
    setLoi(KHONG_LOI);
    setXong('');
  }

  function baoLoi(form: HTMLFormElement, { loi: chuLoi, o }: { loi: string; o?: string }) {
    setLoi({ chu: chuLoi, o });
    denChoSai(form, o);
  }

  async function guiDi(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (dangGui) return;
    const form = e.currentTarget;
    const d = new FormData(form);
    const g = (k: string) => String(d.get(k) ?? '');
    const quayLai = docDiaChiQuayLai(window.location.search) ?? '/';
    window.history.replaceState(null, '', `/${tab}${giuNext()}`);
    setLoi(KHONG_LOI);
    setXong('');
    setDangGui(true);
    if (quen) {
      const kq = await quenMatKhau(g('email'));
      if (kq.ok) setXong(kq.loi);
      else baoLoi(form, kq);
      setDangGui(false);
      return;
    }
    const kq = dk
      ? await dangKy({ ten: g('ten'), dinhDanh: g('dinhDanh'), matKhau: g('matKhau'), nhapLai: g('nhapLai') })
      : await dangNhap(g('dinhDanh'), g('matKhau'), nhoPhien);
    if (kq.ok) {
      const noiDen = await noiDenSauDangNhap(dk);
      if (quayLai === '/') router.replace(noiDen);
      else window.location.assign(quayLai);
      return;
    }
    baoLoi(form, kq);
    setDangGui(false);
  }

  async function thoat() {
    setDangGui(true);
    await dangXuat();
    router.replace('/');
  }

  const coMangXaHoi = cong.google || cong.facebook;

  return (
    <main className={`${styles.cua} ${tv.cua}`} data-tv-surface="2">
      <SnowLayer amount={1.4} size={1.3} />
      <SnowButton corner />
      <div className={`${styles.the} ${tv.the}`} data-tuyet-bot-kinh="">
        <SnowCap inset={10} height={24} />
        <header className={styles.dau}>
          <h1 className={styles.tieuDe}>
            {that ? 'Bạn đang đăng nhập' : quen ? 'Quên mật khẩu' : <ChuTheoNen lofi="Mở cửa vào Bàn học" dai="Mở cửa Đài thiên văn" />}
          </h1>
          {that && (
            <p className={styles.moTa}>
              Tài khoản: <strong>{nhanTaiKhoan(email)}</strong>
            </p>
          )}
        </header>

        {that ? (
          <LofiButton type="button" variant="primary" size="lg" className={`${styles.nutGui} ${tv.nutChinh}`} loading={dangGui} onClick={thoat}>
            {dangGui ? 'Đang thoát…' : 'Đăng xuất'}
          </LofiButton>
        ) : quen ? (
          <form key="quen" className={styles.form} onSubmit={guiDi} noValidate aria-busy={dangGui}>
            <O nhan="Email đã đăng ký" hinh="✉️" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} enterKeyHint="send" loi={loiO('email')} />
            <CanhBao loi={loiHien} xong={xong} cho={cho} />
            <LofiButton type="submit" variant="primary" size="lg" className={`${styles.nutGui} ${tv.nutChinh}`} loading={dangGui}>
              {dangGui ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}
            </LofiButton>
            <button type="button" className={`${styles.nutChu} ${tv.nutPhu}`} onClick={() => moQuen(false)}>
              ← Quay lại đăng nhập
            </button>
          </form>
        ) : (
          <>
            <div className={styles.gat} role="group" aria-label="Đăng nhập hay đăng ký">
              {(['login', 'register'] as const).map((t) => (
                <button key={t} type="button" aria-pressed={tab === t} onClick={() => chuyenTab(t)}>
                  {CHU[t].gat}
                </button>
              ))}
            </div>

            <form key="chinh" className={styles.form} onSubmit={guiDi} onKeyDown={sangOKe} noValidate aria-busy={dangGui}>
              {dk && <O nhan="Họ và tên" hinh="👤" name="ten" type="text" autoComplete="name" maxLength={100} placeholder="ví dụ: Nguyễn Văn A" enterKeyHint="next" loi={loiO('ten')} />}
              <O
                nhan="Email hoặc số điện thoại"
                hinh="✉️"
                name="dinhDanh"
                type="text"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="tenban@example.com"
                enterKeyHint="next"
                loi={loiO('dinhDanh')}
              />
              <OMatKhau
                nhan="Mật khẩu"
                hinh="🔒"
                name="matKhau"
                autoComplete={dk ? 'new-password' : 'current-password'}
                minLength={dk ? MAT_KHAU_TOI_THIEU : undefined}
                placeholder={dk ? `Tối thiểu ${MAT_KHAU_TOI_THIEU} ký tự` : undefined}
                enterKeyHint={dk ? 'next' : 'go'}
                loi={loiO('matKhau')}
              />
              {dk && <OMatKhau nhan="Xác nhận mật khẩu" hinh="🔑" name="nhapLai" autoComplete="new-password" enterKeyHint="go" loi={loiO('nhapLai')} />}

              {!dk && (cong.ghiNho || cong.quenMatKhau) && (
                <div className={styles.hangPhu}>
                  {cong.ghiNho && (
                    <label className={styles.ghiNho}>
                      <input type="checkbox" checked={nhoPhien} onChange={(e) => setNhoPhien(e.target.checked)} />
                      <span>Ghi nhớ phiên học</span>
                    </label>
                  )}
                  {cong.quenMatKhau && (
                    <button type="button" className={`${styles.nutChu} ${tv.nutPhu}`} onClick={() => moQuen(true)}>
                      Quên mật khẩu?
                    </button>
                  )}
                </div>
              )}

              <CanhBao loi={loiHien} cho={cho} />

              <LofiButton type="submit" variant="primary" size="lg" className={`${styles.nutGui} ${tv.nutChinh}`} loading={dangGui} rightIcon={<span className={tv.chiLofi}>{chu.hinh}</span>}>
                {dangGui ? 'Đang gửi…' : chu.nut}
              </LofiButton>
            </form>

            {coMangXaHoi && (
              <>
                <div className={`${styles.ngan} ${tv.ngan}`}>hoặc</div>
                <div className={styles.mangXaHoi}>
                  {cong.google && (
                    <a className={`${styles.nutMang} ${tv.nutMang}`} href={diaChiMangXaHoi('google')}>
                      <HinhGoogle />
                      <span>Google</span>
                    </a>
                  )}
                  {cong.facebook && (
                    <a className={`${styles.nutMang} ${tv.nutMang}`} href={diaChiMangXaHoi('facebook')}>
                      <HinhFacebook />
                      <span>Facebook</span>
                    </a>
                  )}
                </div>
              </>
            )}
          </>
        )}

        <div className={`${styles.khach} ${tv.khach}`}>
          <Link href="/" className={styles.lienKhach}>
            <span>{that ? <ChuTheoNen lofi="Về Góc học" dai="Về Đài thiên văn" /> : 'Học không cần tài khoản'}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </main>
  );
}

function ChuTheoNen({ lofi, dai }: { lofi: string; dai: string }) {
  return (
    <>
      <span className={tv.chiLofi}>{lofi}</span>
      <span className={tv.chiDai}>{dai}</span>
    </>
  );
}

function HinhGoogle() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.8 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.4 8.9 5 12 5z" />
      <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.7-.2-2.3H12v4.6h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.9z" />
      <path fill="#FBBC05" d="M5.3 14.7c-.2-.7-.4-1.5-.4-2.7 0-1.1.2-1.9.4-2.7L1.6 6.4C.6 8.3 0 10.5 0 12c0 1.6.6 3.7 1.6 5.6l3.7-2.9z" />
      <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.4-6.7-5.3L1.6 16c1.9 3.8 5.8 7 10.4 7z" />
    </svg>
  );
}

function HinhFacebook() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="#1877F2" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}
