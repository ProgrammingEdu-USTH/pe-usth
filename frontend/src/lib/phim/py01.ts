import { GIAY, type Nhip } from './nhip.ts';

export type Loi = { tu: number; ai: 'Linh' | 'Nhanh' | ''; cau: string };
export type Sang = { tu: number; dong: number; chu?: string };
export type Canh = {
  id: Nhip;
  ten: string;
  giay: number;
  ma: string[];
  sang: Sang[];
  loi: Loi[];
  hoi?: { cau: string; chon: { chu: string; dap: string }[]; dung: number };
};

const luc = (id: Nhip, giay: number) => giay / GIAY[id];

export const CANH: Canh[] = [
  {
    id: 'mo-man',
    ten: 'Đêm khai trương',
    giay: GIAY['mo-man'],
    ma: [],
    sang: [],
    loi: [
      { tu: 0, ai: '', cau: 'Quán Mây mở cửa ngày đầu. Buổi sáng bán 12 cốc, buổi chiều bán 9 cốc.' },
      { tu: luc('mo-man', 7.85), ai: 'Linh', cau: 'Cả ngày mình bán được mấy cốc nhỉ? Nhờ máy tính cộng giúp xem.' },
    ],
  },
  {
    id: 'cong',
    ten: 'Dồn hai khay làm một',
    giay: GIAY.cong,
    ma: ['print(12 + 9)'],
    sang: [
      { tu: 0, dong: 0, chu: '12 + 9' },
      { tu: luc('cong', 4.1), dong: 0, chu: 'print' },
    ],
    loi: [
      { tu: 0, ai: '', cau: 'Python làm phần trong ngoặc trước: 12 cộng 9 thành 21.' },
      { tu: luc('cong', 4.1), ai: '', cau: 'Sau đó `print` mới đưa con số 21 lên màn hình.' },
    ],
  },
  {
    id: 'cat',
    ten: 'Cất số vào hộp có tên',
    giay: GIAY.cat,
    ma: ['morning = 12', 'afternoon = 9', 'cups = morning + afternoon'],
    sang: [
      { tu: luc('cat', 1.5), dong: 0 },
      { tu: luc('cat', 4.7), dong: 1 },
      { tu: luc('cat', 7.9), dong: 2, chu: 'morning + afternoon' },
      { tu: luc('cat', 10.7), dong: 2, chu: 'cups =' },
    ],
    loi: [
      { tu: 0, ai: 'Linh', cau: 'Mai còn cần mấy số này. Mình cất chúng vào hộp, dán tên lên.' },
      { tu: luc('cat', 3.4), ai: '', cau: 'Dấu `=` cất số bên phải vào cái tên bên trái.' },
      { tu: luc('cat', 7.9), ai: '', cau: 'Tính `morning + afternoon` là chép số ra cộng. Hai hộp cũ vẫn còn nguyên số.' },
      { tu: luc('cat', 12.7), ai: '', cau: 'Màn hình vẫn trống: cất vào hộp thì không in ra gì.' },
    ],
  },
  {
    id: 'nhanh',
    ten: 'Nhanh viết phần mềm',
    giay: GIAY.nhanh,
    ma: ['cups = 21', 'revenue = 315'],
    sang: [
      { tu: luc('nhanh', 0.5), dong: 0 },
      { tu: luc('nhanh', 9.1), dong: 1 },
    ],
    loi: [
      { tu: 0, ai: 'Linh', cau: 'Mỗi cốc 15 nghìn. Đổi hết ra tiền thì trong ngăn kéo có bao nhiêu?' },
      { tu: luc('nhanh', 8.05), ai: 'Nhanh', cau: '315 nghìn! Để tôi ghi luôn vào phần mềm của quán.' },
      { tu: luc('nhanh', 11.65), ai: 'Nhanh', cau: 'Chạy được!' },
    ],
  },
  {
    id: 'dem-hai',
    ten: 'Đêm thứ hai trời mưa',
    giay: GIAY['dem-hai'],
    ma: ['cups = 8', 'revenue = 315'],
    sang: [{ tu: 0, dong: 0 }],
    loi: [{ tu: 0, ai: '', cau: 'Đêm sau trời mưa, bán 8 cốc. Phần mềm chiếu hộp `revenue` lên màn hình.' }],
    hoi: {
      cau: 'Màn hình báo bao nhiêu?',
      dung: 1,
      chon: [
        { chu: '120 nghìn', dap: 'Ngăn kéo đúng là có 120 nghìn, nhưng màn hình vẫn báo 315.' },
        { chu: '315 nghìn', dap: 'Đúng vậy, màn hình vẫn báo 315.' },
        { chu: '8 nghìn', dap: '8 nằm trong hộp cups. Màn hình chiếu hộp revenue, và hộp đó vẫn là 315.' },
      ],
    },
  },
  {
    id: 'lo-ra',
    ten: 'Máy báo một đằng, ngăn kéo một nẻo',
    giay: GIAY['lo-ra'],
    ma: ['cups = 8', 'revenue = 315'],
    sang: [{ tu: 0, dong: 1 }],
    loi: [
      { tu: 0, ai: '', cau: 'Dòng `revenue = 315` chạy, không hề ngó tới hộp `cups`.' },
      { tu: luc('lo-ra', 3.75), ai: 'Linh', cau: 'Tám cốc, mỗi cốc 15 nghìn. Mình đếm được 120 nghìn thôi.' },
      { tu: luc('lo-ra', 7.7), ai: 'Linh', cau: 'Dòng này chỉ đúng một đêm. Bạn viết lại giúp mình để đêm nào cũng đúng nhé?' },
    ],
  },
];

export const PY01 = {
  ma: 'PY01',
  canh: CANH,
  boMan: ['s1-read-0', 's1-read-2'],
  maDau: 'revenue = 315\n',
  de: {
    ten: 'Viết lại dòng của Nhanh',
    than: 'Số cốc mỗi đêm nằm sẵn trong hộp `cups`, mỗi cốc 15 nghìn. Viết lại dòng `revenue`, tính bằng nghìn đồng, để đêm nào phần mềm cũng báo đúng số tiền trong ngăn kéo.',
  },
  goiY: [
    { title: 'Gợi ý 1', body: 'Đêm đầu 21 cốc ra 315, đêm mưa 8 cốc ra 120. Số cốc đổi mỗi đêm, còn giá một cốc thì không.' },
    { title: 'Gợi ý 2', body: 'Bên trái dấu = giữ nguyên `revenue`. Bên phải là một phép nhân, trong đó có tên của hộp đựng số cốc.' },
  ],
} as const;
