export const noiDenSauDangNhap = (cungNguoi: boolean): Promise<'/' | '/khao-sat'> =>
  import('./dong-bo.ts').then((m) => m.noiDen(cungNguoi)).catch(() => '/' as const);
