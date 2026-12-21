'use client';

// HỎI VỀ DỮ LIỆU HỌC CŨ KHÔNG CHỦ (T-03). Trước T-03 dữ liệu học chỉ-ở-máy (mã /ide, mini project, tiến độ khoá
// tĩnh, hàng chờ ôn…) nằm ở khoá không gắn tài khoản. Từ giờ mỗi người có ngăn `:u<sub>` riêng, và KHÁCH không đọc khoá
// cũ (không biết của ai). Người đăng nhập mà máy còn khoá cũ thì được hỏi MỘT lần: có phải của mình không?
//  · Có → chép sang ngăn của họ rồi xoá khoá cũ; KHÔNG ghi đè ngăn đã có dữ liệu (giữ cả hai, nói rõ).
//  · Không → để nguyên (người khác trên máy này có thể nhận), nhớ lựa chọn trong sessionStorage để không hỏi lại trong phiên.
// Gắn ở layout gốc, chỉ hiện khi THẬT CÓ khoá cũ. Không gọi API.
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import { subHienTai } from '@/lib/auth-session';
import { KHOA_BO_QUA_HOI, khoaCuConDu, nhanKhoaCu, type KetQuaNhan } from '@/lib/kho-hoc';

import styles from './hoi-du-lieu-cu.module.css';

/** sessionStorage nhớ theo từng người: đổi tài khoản trong cùng tab thì hỏi lại. */
const khoaBoQua = (sub: string) => `${KHOA_BO_QUA_HOI}:u${sub}`;

function daBoQua(sub: string): boolean {
  try {
    return sessionStorage.getItem(khoaBoQua(sub)) === '1';
  } catch {
    return false;
  }
}

export default function HoiDuLieuCu() {
  const duong = usePathname();
  const [sub, setSub] = useState<string | null>(null);
  const [ketQua, setKetQua] = useState<KetQuaNhan | null>(null);

  // Hoãn setState khỏi thân effect (React 19: `react-hooks/set-state-in-effect`). Chạy lại mỗi lần đổi trang: đăng nhập
  // xong là `router.replace`, layout gốc không dựng lại.
  useEffect(() => {
    const id = setTimeout(() => {
      const s = subHienTai();
      setSub(s !== null && !daBoQua(s) && khoaCuConDu().length > 0 ? s : null);
    }, 0);
    return () => clearTimeout(id);
  }, [duong]);

  if (sub === null && ketQua === null) return null;

  function co() {
    if (sub === null) return;
    setKetQua(nhanKhoaCu(sub));
    setSub(null);
  }
  function khong() {
    if (sub !== null) {
      try {
        sessionStorage.setItem(khoaBoQua(sub), '1');
      } catch {
        /* bị chặn: hỏi lại ở trang sau, không hỏng gì */
      }
    }
    setSub(null);
  }

  if (ketQua !== null) {
    return (
      <div className={styles.hop} role="status" data-hoi-du-lieu-cu="xong">
        <p className={styles.tieuDe}>
          {ketQua.chuyen > 0 ? `Đã chuyển ${ketQua.chuyen} mục sang tài khoản của bạn.` : 'Không có mục nào được chuyển.'}
        </p>
        {ketQua.giuCaHai > 0 && (
          <p className={styles.than}>
            {ketQua.giuCaHai} mục không bị ghi đè vì tài khoản của bạn đã có dữ liệu riêng cho mục đó. Giữ nguyên cả hai.
          </p>
        )}
        <div className={styles.hangNut}>
          <button type="button" className={`${styles.nut} ${styles.nutChinh}`} onClick={() => globalThis.location?.reload()}>
            Xong, tải lại trang
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={styles.hop}
      role="dialog"
      aria-labelledby="hoi-du-lieu-cu-tieu-de"
      data-hoi-du-lieu-cu="hoi"
      onKeyDown={(e) => {
        if (e.key === 'Escape') khong();
      }}
    >
      <p id="hoi-du-lieu-cu-tieu-de" className={styles.tieuDe}>
        Máy này có tiến độ chưa gắn với tài khoản nào. Đây có phải của bạn không?
      </p>
      <p className={styles.than}>
        Chọn &quot;Có&quot; để chuyển vào tài khoản của bạn. Chọn &quot;Không&quot; để để nguyên, không đụng tới.
      </p>
      <div className={styles.hangNut}>
        <button type="button" className={`${styles.nut} ${styles.nutChinh}`} onClick={co}>
          Có, của tôi
        </button>
        <button type="button" className={styles.nut} onClick={khong}>
          Không
        </button>
      </div>
    </div>
  );
}
