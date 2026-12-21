'use client';

// CỔNG KHÁCH (T-03): chỉ dựng `children` cho tài khoản đã đăng nhập; khách thấy lời mời đăng nhập, và `children` KHÔNG
// được dựng (nên không tải Pyodide, không đọc/ghi kho dữ liệu học, không gọi API). Vai trò đọc ở client, nên máy chủ
// và lượt hydrate đầu render `null`: một khung trống ngắn thay vì chớp nội dung sai. Đây là KHOÁ Ở GIAO DIỆN
// (xem `lib/quyen-khach.ts`).
import { useSyncExternalStore, type ReactNode } from 'react';

import { vaiTro } from '@/lib/auth-session';
import type { TinhNang } from '@/lib/quyen-khach';

import LoiMoiDangNhap from './LoiMoiDangNhap';

/** Đổi vai trò giữa chừng (tab khác đăng nhập/đăng xuất) làm trang tải lại — xem `storage` ở `lib/api.ts`; ở đây chỉ cần đọc. */
const theoDoi = (xong: () => void) => {
  window.addEventListener('storage', xong);
  return () => window.removeEventListener('storage', xong);
};
const docVaiTro = () => vaiTro();
const mayChu = () => null;

export default function CongNguoiDung({
  tinhNang,
  tieuDe,
  children,
}: {
  tinhNang: TinhNang;
  tieuDe?: string;
  children: ReactNode;
}) {
  const vt = useSyncExternalStore(theoDoi, docVaiTro, mayChu);
  if (vt === null) return null;
  if (vt === 'khach') {
    return (
      <main style={{ minHeight: '60dvh', display: 'grid', placeItems: 'center' }}>
        <LoiMoiDangNhap tinhNang={tinhNang} tieuDe={tieuDe} />
      </main>
    );
  }
  return <>{children}</>;
}
