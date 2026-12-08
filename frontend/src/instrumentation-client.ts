// Chạy một lần khi trang tải ở trình duyệt. Chỉ bật đo lường nếu tài khoản này đã đồng ý trước đó (xem lib/do-luong.ts).
import { doLuong } from '@/lib/do-luong';

doLuong.khoiDongTuMay();
