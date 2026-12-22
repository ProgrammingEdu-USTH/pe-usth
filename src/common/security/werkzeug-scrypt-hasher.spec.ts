import * as crypto from 'crypto';
import { WerkzeugScryptHasher } from './werkzeug-scrypt-hasher';

// Bọc scrypt THẬT để đếm số lượt đang chạy cùng lúc; kết quả băm giữ nguyên.
const dem = { dang: 0, dinh: 0 };
jest.mock('crypto', () => {
  const that = jest.requireActual<typeof crypto>('crypto');
  return {
    ...that,
    scrypt: (
      mk: string,
      muoi: string,
      dai: number,
      chon: crypto.ScryptOptions,
      xong: (e: Error | null, k: Buffer) => void,
    ) => {
      dem.dang++;
      dem.dinh = Math.max(dem.dinh, dem.dang);
      that.scrypt(mk, muoi, dai, chon, (e, k) => {
        dem.dang--;
        xong(e, k);
      });
    },
  };
});

describe('WerkzeugScryptHasher', () => {
  it('cả lớp đăng nhập và đăng ký cùng lúc: mỗi lúc chỉ băm MỘT mật khẩu, kết quả vẫn đúng', async () => {
    const luu = await WerkzeugScryptHasher.encode('mat-khau');
    expect(luu).toMatch(/^scrypt:32768:8:1\$/); // Django cũ còn đọc định dạng này
    dem.dinh = 0;
    const kq = await Promise.all([
      WerkzeugScryptHasher.verify('mat-khau', luu),
      WerkzeugScryptHasher.verify('sai', luu),
      WerkzeugScryptHasher.verify('mat-khau', luu),
      WerkzeugScryptHasher.encode('khac').then((h) =>
        WerkzeugScryptHasher.verify('khac', h),
      ),
    ]);
    expect(kq).toEqual([true, false, true, true]);
    expect(dem.dinh).toBe(1);
  });
});
