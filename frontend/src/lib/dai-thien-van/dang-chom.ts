/**
 * HÌNH CHÒM CỦA TỪNG KHOÁ — sinh từ cấu trúc giáo trình, không phải tranh vẽ tay.
 *
 * Mỗi học phần là một SAO; đặt các sao theo hình riêng của khoá để chòm nói được nội dung của nó (bản v5 đã duyệt):
 *   · `song` — Python: một con đường uốn qua các học phần theo thứ tự học;
 *   · `bang` — Database: hai bảng nối nhau bằng một khoá;
 *   · `cay`  — Database Advanced: một cây B+ (gốc 1, nút giữa 3, lá 8);
 *   · `cum`  — Machine Learning: hai cụm điểm của K-means, mỗi cụm có tâm.
 *
 * SỐ SAO LÀ SỐ HỌC PHẦN THẬT (`he.chom.length`) chứ không chép từ bảng của bản mẫu. Ba hình `bang`, `cay`, `cum` ghi
 * cứng 13 / 12 / 6 điểm: giáo trình đổi số học phần thì rơi về `song` (n điểm trên một đường), không vẽ thiếu sao
 * hay thừa sao. `song` là hình duy nhất co giãn theo n nên là chỗ rơi về an toàn.
 *
 * Hàm thuần, không DOM, tất định (gọi hai lần ra cùng kết quả). Trục y hướng LÊN, đơn vị tuỳ ý — chỗ dùng tự đổi
 * sang toạ độ của nó (bìa sách, bầu trời, vũ trụ 3D).
 */

/**
 * Phần của một khoá mà hình chòm cần: `slug` và danh sách học phần. `HeVT` (vũ trụ) khớp sẵn; Tủ sách đưa
 * `{ slug, chom: stages }` mà không phải dựng cả `HeVT`.
 */
export type KhoaCoChom = { slug: string; chom: readonly unknown[] };

export type HinhChom = 'song' | 'bang' | 'cay' | 'cum';
export type Diem2 = readonly [number, number];
/** Cặp chỉ số vào `d`; ở `net`, số thứ hai âm là TÂM CỤM: -1 → `tam[0]`, -2 → `tam[1]`. */
export type Canh = readonly [number, number];

export type DangChom = {
  /** Vị trí từng sao, theo thứ tự học phần. */
  d: readonly Diem2[];
  /** Nét liền nối hai sao. */
  canh: readonly Canh[];
  /** Nét đứt: khoá nối hai bảng, lá nối lá của cây B+, điểm tới tâm cụm. */
  net: readonly Canh[];
  /** Tâm cụm (chỉ hình `cum`). */
  tam: readonly Diem2[];
};

/**
 * Thông số riêng của từng khoá, khoá theo `slug` của `HeVT` (cũng là `slug` của Tủ sách).
 * `huong` = [phương vị, độ cao] của vùng trời, tính bằng độ; `mau` = màu chòm.
 */
export type ThongSoKhoa = { hinh: HinhChom; huong: readonly [number, number]; mau: string };

export const THONG_SO_KHOA: Readonly<Record<string, ThongSoKhoa>> = {
  python: { hinh: 'song', huong: [-62, 42], mau: '#F2C46D' },
  sql: { hinh: 'bang', huong: [-26, 56], mau: '#6FE3D2' },
  'database-advanced': { hinh: 'cay', huong: [30, 31], mau: '#E8A75A' },
  'machine-learning': { hinh: 'cum', huong: [58, 15], mau: '#B79CFF' },
};

/** Số điểm cố định của ba hình không co giãn. */
const SO_DIEM: Readonly<Record<Exclude<HinhChom, 'song'>, number>> = { bang: 13, cay: 12, cum: 6 };

/** Hình thật sự được vẽ cho một khoá: hình khai ở bảng, hoặc `song` khi số học phần không khớp hình ấy. */
export function hinhCua(he: KhoaCoChom): HinhChom {
  const ts = THONG_SO_KHOA[he.slug];
  if (!ts || ts.hinh === 'song') return 'song';
  return he.chom.length === SO_DIEM[ts.hinh] ? ts.hinh : 'song';
}

function dangSong(n: number): DangChom {
  const d: Diem2[] = [];
  const canh: Canh[] = [];
  for (let i = 0; i < n; i += 1) {
    // Một học phần thì đứng giữa đường: i / (n - 1) sẽ chia cho 0.
    const t = n > 1 ? i / (n - 1) : 0.5;
    d.push([-13 + 26 * t, 5.6 * Math.sin(t * 6.9 - 1.1) + ((i % 3) - 1) * 0.5]);
  }
  for (let i = 0; i < n - 1; i += 1) canh.push([i, i + 1]);
  return { d, canh, net: [], tam: [] };
}

function dangBang(): DangChom {
  const T: Diem2[] = [
    [-11.5, 5], [-7.5, 5], [-11.5, 1.3], [-7.5, 1.3], [-11.5, -2.4], [-7.5, -2.4],
    [2.5, 6], [6.8, 6], [2.5, 2.4], [6.8, 2.4], [2.5, -1.2], [6.8, -1.2], [2.5, -4.8],
  ];
  return {
    d: T.map((p): Diem2 => [p[0] + 2.4, p[1] - 0.4]),
    canh: [[0, 1], [2, 3], [4, 5], [0, 2], [2, 4], [1, 3], [3, 5], [6, 7], [8, 9], [10, 11], [6, 8], [8, 10], [10, 12], [7, 9], [9, 11]],
    // khoá nối hai bảng
    net: [[3, 8]],
    tam: [],
  };
}

function dangCay(): DangChom {
  const d: Diem2[] = [[0, 7.2], [-8, 2.6], [0, 2.6], [8, 2.6]];
  for (let i = 0; i < 8; i += 1) d.push([-12.25 + i * 3.5, -3.4]);
  const net: Canh[] = [];
  // các lá nối nhau để quét theo khoảng
  for (let i = 4; i < 11; i += 1) net.push([i, i + 1]);
  return { d, canh: [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [1, 6], [2, 7], [2, 8], [2, 9], [3, 10], [3, 11]], net, tam: [] };
}

function dangCum(): DangChom {
  const P: Diem2[] = [[-9.5, 3.8], [-4.2, 5], [-6.8, -1.6], [3.6, 1.2], [9.4, 2.4], [6.6, -4.8]];
  const giua = (a: Diem2, b: Diem2, c: Diem2): Diem2 => [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
  return {
    d: P,
    canh: [],
    net: [[0, -1], [1, -1], [2, -1], [3, -2], [4, -2], [5, -2]],
    tam: [giua(P[0], P[1], P[2]), giua(P[3], P[4], P[5])],
  };
}

/**
 * Hình chòm của một khoá. Nhận đúng phần của `HeVT` mà nó cần (`slug`, `chom`) để vũ trụ, Tủ sách và trang khoá
 * cùng gọi một nơi mà không phải dựng cả `HeVT`.
 */
export function dangChom(he: KhoaCoChom): DangChom {
  switch (hinhCua(he)) {
    case 'bang':
      return dangBang();
    case 'cay':
      return dangCay();
    case 'cum':
      return dangCum();
    default:
      return dangSong(he.chom.length);
  }
}
