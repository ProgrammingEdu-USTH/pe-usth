'use client';

// Trang đăng nhập / đăng ký — giao diện "chìa khoá mở cửa Bàn học" của nhánh `test` (DoorAuthView.tsx), nối vào luồng
// đăng nhập THẬT của `main` (lib/auth-session). Đã bỏ theo yêu cầu 30/11/2026: dòng ghi chú tài khoản khách và chữ thừa
// của bản `test` (huy hiệu, câu mô tả, chữ dài trên tab/nút). Từ T-03 (21/12/2026) không còn tài khoản khách để nâng
// cấp: đăng ký luôn đi /auth/register. `?next=<đường nội bộ>` đưa người học về đúng chỗ họ bị mời đăng nhập.
// 01/12/2026 nối nốt ba thứ của `test`: "Ghi nhớ phiên học", "Quên mật khẩu?", Google/Facebook. Chúng CHỈ hiện khi máy
// chủ báo đã bật (GET /api/auth/providers) — chưa cấu hình khoá thì không có nút chết.
//
// Mở trang chỉ gọi MỘT lời `providers`, bằng `fetch` trần không token: đây là trang CÔNG KHAI, `apiFetch` gặp 401 sẽ
// từng tự tạo tài khoản khách (xem 404; nay không còn, nhưng trang công khai vẫn không gọi API ngoài `providers`).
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

import tv from './auth-thien-van.module.css';
import styles from './auth.module.css';
import { CanhBao, O, OMatKhau } from './truong-nhap';

type Mode = 'login' | 'register';

const CHU = {
  login: { gat: 'Đăng nhập', nut: 'Đăng nhập', hinh: '🔑' },
  register: { gat: 'Đăng ký', nut: 'Tạo tài khoản', hinh: '✨' },
} as const;

// Đọc localStorage / địa chỉ mà không qua effect: server luôn thấy rỗng, client đọc lại sau hydrate (không lệch HTML).
const khongTheoDoi = () => () => {};
const docEmail = () => emailTuToken(accessDangLuu()) ?? '';
const docLyDo = () => {
  const q = new URLSearchParams(window.location.search);
  return q.has('error') || q.has('reason') ? (q.get('reason') ?? 'khac') : '';
};
const mayChu = () => '';
const docLaNguoiDung = () => vaiTro(accessDangLuu()) === 'nguoi-dung';
const mayChuBool = () => false;
/** Giữ `?next=` khi đổi tab / thay địa chỉ bằng `replaceState`, để đăng nhập xong vẫn về đúng chỗ. */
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
  // Đã có tài khoản thật thì không hiện form: người này cần ĐĂNG XUẤT (đổi tài khoản), không cần đăng nhập thêm.
  const that = useSyncExternalStore(khongTheoDoi, docLaNguoiDung, mayChuBool);
  const [cong, setCong] = useState(CONG_TAT);
  const [loi, setLoi] = useState('');
  const [xong, setXong] = useState('');
  const [dangGui, setDangGui] = useState(false);
  const [nhoPhien, setNhoPhien] = useState(true);
  const [quen, setQuen] = useState(false);
  const loiHien = loi || (lyDo ? (LY_DO_MANG_XA_HOI[lyDo] ?? LY_DO_MANG_XA_HOI.khac) : '');

  useEffect(() => {
    let song = true;
    void congDangBat().then((c) => {
      if (song) setCong(c);
    });
    return () => {
      song = false;
    };
  }, []);

  // Đổi tab giữ nguyên thứ đã gõ (cùng một form), chỉ đổi địa chỉ — `replaceState` không dựng lại trang.
  function chuyenTab(t: Mode) {
    window.history.replaceState(null, '', `/${t}${giuNext()}`);
    setTab(t);
    setQuen(false);
    setLoi('');
    setXong('');
  }

  function moQuen(mo: boolean) {
    window.history.replaceState(null, '', `/login${giuNext()}`);
    setQuen(mo);
    setLoi('');
    setXong('');
  }

  async function guiDi(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (dangGui) return;
    const d = new FormData(e.currentTarget);
    const g = (k: string) => String(d.get(k) ?? '');
    const quayLai = docDiaChiQuayLai(window.location.search) ?? '/';
    window.history.replaceState(null, '', `/${tab}${giuNext()}`); // câu lỗi mạng xã hội trên địa chỉ đã xem xong
    setLoi('');
    setXong('');
    setDangGui(true);
    if (quen) {
      const kq = await quenMatKhau(g('email'));
      if (kq.ok) setXong(kq.loi);
      else setLoi(kq.loi);
      setDangGui(false);
      return;
    }
    const kq = dk
      ? await dangKy({ ten: g('ten'), dinhDanh: g('dinhDanh'), matKhau: g('matKhau'), nhapLai: g('nhapLai') })
      : await dangNhap(g('dinhDanh'), g('matKhau'), nhoPhien);
    if (kq.ok) {
      // `next` đã qua `diaChiQuayLaiAnToan` (chỉ đường nội bộ). Đích KHÁC '/' có thể là trang tĩnh ngoài App Router
      // (Quán Mây `/quan-may#ep4`, máy tính Góc học): điều hướng cứng, vì `router.replace` chỉ biết route của Next
      // và trang tĩnh còn cần nạp lại để đọc phiên mới.
      if (quayLai === '/') router.replace('/');
      else window.location.assign(quayLai);
      return;
    }
    setLoi(kq.loi);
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
      <div className={`${styles.the} ${tv.the}`}>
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
            <O nhan="Email đã đăng ký" hinh="✉️" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} />
            <CanhBao loi={loiHien} xong={xong} />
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

            <form key="chinh" className={styles.form} onSubmit={guiDi} noValidate aria-busy={dangGui}>
              {dk && <O nhan="Họ và tên" hinh="👤" name="ten" type="text" autoComplete="name" maxLength={100} placeholder="ví dụ: Nguyễn Văn A" />}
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
              />
              <OMatKhau
                nhan="Mật khẩu"
                hinh="🔒"
                name="matKhau"
                autoComplete={dk ? 'new-password' : 'current-password'}
                minLength={dk ? MAT_KHAU_TOI_THIEU : undefined}
                placeholder={dk ? `Tối thiểu ${MAT_KHAU_TOI_THIEU} ký tự` : undefined}
              />
              {dk && <OMatKhau nhan="Xác nhận mật khẩu" hinh="🔑" name="nhapLai" autoComplete="new-password" />}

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

              <CanhBao loi={loiHien} />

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

// Hai giao diện gọi nơi đến bằng hai tên. Cả hai chữ cùng nằm trong HTML, CSS ẩn một (không nháy sau hydrate;
// `display: none` thì trình đọc màn hình cũng bỏ qua).
function ChuTheoNen({ lofi, dai }: { lofi: string; dai: string }) {
  return (
    <>
      <span className={tv.chiLofi}>{lofi}</span>
      <span className={tv.chiDai}>{dai}</span>
    </>
  );
}

// Biểu trưng lấy nguyên từ DoorAuthView của `test`.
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
