'use client';

// Trang đăng nhập / đăng ký — giao diện "chìa khoá mở cửa Bàn học" của nhánh `test` (DoorAuthView.tsx), nối vào luồng
// đăng nhập THẬT của `main` (lib/auth-session). `test` là bản xem trước (không gọi API), nên ba thứ không chạy được
// KHÔNG mang sang: Google/Facebook (máy chủ production trả 500 — chưa cấu hình), "Ghi nhớ phiên học" (không đổi gì),
// "Quên mật khẩu?" (chưa có chức năng). Thêm lại khi chức năng có thật. Dòng ghi chú về tài khoản khách đã bỏ theo yêu
// cầu 30/11/2026; khách đăng ký vẫn giữ tiến độ (dangKy tự đi /api/auth/upgrade). Cùng đợt đó bỏ chữ thừa của bản
// `test` (huy hiệu, câu mô tả, chữ dài trên tab/nút) — bố cục và màu giữ nguyên.
//
// KHÔNG gọi API khi mở trang: đây là trang CÔNG KHAI, `apiFetch` gặp 401 sẽ tự tạo tài khoản khách (xem 404). Chỉ gọi
// khi người học bấm gửi, và bằng `fetch` trần cho login/register — không bằng `apiFetch`.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState, useSyncExternalStore, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';

import { LofiButton } from '@/components/ui/LofiButton';
import { accessDangLuu } from '@/lib/api';
import { dangKy, dangNhap, dangXuat, emailTuToken, MAT_KHAU_TOI_THIEU, nhanTaiKhoan } from '@/lib/auth-session';

import styles from './auth.module.css';

type Mode = 'login' | 'register';

const CHU = {
  login: { gat: 'Đăng nhập', nut: 'Đăng nhập', hinh: '🔑' },
  register: { gat: 'Đăng ký', nut: 'Tạo tài khoản', hinh: '✨' },
} as const;

// Đọc localStorage mà không qua effect: server luôn thấy `false`, client đọc lại sau hydrate (không lệch HTML).
const khongTheoDoi = () => () => {};
const docEmail = () => emailTuToken(accessDangLuu()) ?? '';
const mayChu = () => '';

type OProps = { nhan: string; hinh: string; phai?: ReactNode } & InputHTMLAttributes<HTMLInputElement>;

function O({ nhan, hinh, phai, ...props }: OProps) {
  const id = useId();
  return (
    <div className={styles.truong}>
      <label htmlFor={id}>{nhan}</label>
      <div className={styles.khungO}>
        <span className={styles.hinhTrai} aria-hidden="true">
          {hinh}
        </span>
        <input id={id} className={styles.oNhap} required {...props} />
        {phai}
      </div>
    </div>
  );
}

function OMatKhau(props: OProps) {
  const [hien, setHien] = useState(false);
  return (
    <O
      {...props}
      type={hien ? 'text' : 'password'}
      phai={
        <button
          type="button"
          className={styles.nutHien}
          aria-label={`${hien ? 'Ẩn' : 'Hiện'} ${props.nhan.toLowerCase()}`}
          onClick={() => setHien((h) => !h)}
        >
          <span aria-hidden="true">{hien ? '👁️' : '🙈'}</span>
        </button>
      }
    />
  );
}

export default function AuthView({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [tab, setTab] = useState<Mode>(mode);
  const dk = tab === 'register';
  const chu = CHU[tab];
  const email = useSyncExternalStore(khongTheoDoi, docEmail, mayChu);
  // Đã có tài khoản thật thì không hiện form: người này cần ĐĂNG XUẤT (đổi tài khoản), không cần đăng nhập thêm.
  const that = email !== '' && !email.endsWith('@guest.local');
  const [loi, setLoi] = useState('');
  const [dangGui, setDangGui] = useState(false);

  // Đổi tab giữ nguyên thứ đã gõ (cùng một form), chỉ đổi địa chỉ — `replaceState` không dựng lại trang.
  function chuyenTab(t: Mode) {
    setTab(t);
    setLoi('');
    window.history.replaceState(null, '', `/${t}`);
  }

  async function guiDi(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (dangGui) return;
    const d = new FormData(e.currentTarget);
    const g = (k: string) => String(d.get(k) ?? '');
    setLoi('');
    setDangGui(true);
    const kq = dk
      ? await dangKy({ ten: g('ten'), dinhDanh: g('dinhDanh'), matKhau: g('matKhau'), nhapLai: g('nhapLai') })
      : await dangNhap(g('dinhDanh'), g('matKhau'));
    if (kq.ok) {
      router.replace('/');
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

  return (
    <main className={styles.cua}>
      <div className={styles.the}>
        <header className={styles.dau}>
          <h1 className={styles.tieuDe}>{that ? 'Bạn đang đăng nhập' : 'Mở cửa vào Bàn học'}</h1>
          {that && (
            <p className={styles.moTa}>
              Tài khoản: <strong>{nhanTaiKhoan(email)}</strong>
            </p>
          )}
        </header>

        {that ? (
          <LofiButton type="button" variant="primary" size="lg" className={styles.nutGui} loading={dangGui} onClick={thoat}>
            {dangGui ? 'Đang thoát…' : 'Đăng xuất'}
          </LofiButton>
        ) : (
          <>
            <div className={styles.gat} role="group" aria-label="Đăng nhập hay đăng ký">
              {(['login', 'register'] as const).map((t) => (
                <button key={t} type="button" aria-pressed={tab === t} onClick={() => chuyenTab(t)}>
                  {CHU[t].gat}
                </button>
              ))}
            </div>

            <form className={styles.form} onSubmit={guiDi} noValidate aria-busy={dangGui}>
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

              <div className={styles.canhBao} role="alert" aria-live="assertive">
                {loi && (
                  <p className={styles.loi}>
                    <span aria-hidden="true">⚠️</span>
                    <span>{loi}</span>
                  </p>
                )}
              </div>

              <LofiButton type="submit" variant="primary" size="lg" className={styles.nutGui} loading={dangGui} rightIcon={chu.hinh}>
                {dangGui ? 'Đang gửi…' : chu.nut}
              </LofiButton>
            </form>
          </>
        )}

        <div className={styles.khach}>
          <Link href="/" className={styles.lienKhach}>
            <span>{that ? 'Về Góc học' : 'Học không cần tài khoản'}</span>
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
