import type { Metadata } from 'next';

import CongNguoiDung from '@/components/auth/CongNguoiDung';

import IdeClient from './IdeClient';

export const metadata: Metadata = {
  title: 'Python IDE – Programming EDU',
  description: 'Viết và chạy thử mã Python ngay trên trang, chạy ngay trong trình duyệt của bạn, không cần cài gì.',
};

export default function IdePage() {
  // T-03: /ide đóng với khách (đăng nhập để dùng). Khoá ở giao diện — Pyodide vẫn là tệp tĩnh công khai.
  return (
    <CongNguoiDung tinhNang="ide" tieuDe="Đăng nhập để dùng Bàn thí nghiệm">
      <IdeClient />
    </CongNguoiDung>
  );
}
