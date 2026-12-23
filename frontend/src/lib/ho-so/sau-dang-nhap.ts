/** Vừa vào tài khoản xong thì đi đâu (xem dong-bo.ts). Tải sau, để trang đăng nhập không kéo theo cả đồ thị bài học. */
export const noiDenSauDangNhap = (cungNguoi: boolean): Promise<'/' | '/khao-sat'> =>
  import('./dong-bo.ts').then((m) => m.noiDen(cungNguoi)).catch(() => '/' as const);
