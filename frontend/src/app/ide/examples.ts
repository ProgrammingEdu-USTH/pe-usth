/**
 * Đoạn mã mở sẵn để thử. Xếp từ dễ tới khó cho người mới: mỗi đoạn chạy được ngay và có một chỗ đáng sửa.
 *
 * Trước 22/12/2026 danh sách này là các bài thử giới hạn của sandbox ("Ăn RAM", "In vô hạn"), viết cho người dựng trang.
 * Hai đoạn cuối giữ lại phần có ích cho người học: thử nút Dừng, và đọc một thông báo lỗi.
 */
export type IdeExample = { id: string; label: string; code: string };

const lines = (...rows: string[]) => `${rows.join('\n')}\n`;

export const IDE_EXAMPLES: IdeExample[] = [
  {
    id: 'bien',
    label: 'Biến và phép tính',
    code: lines(
      'gia = 25000',
      'so_ly = 3',
      'tong = gia * so_ly',
      'print("Tổng tiền:", tong)',
    ),
  },
  {
    id: 'if',
    label: 'Rẽ nhánh với if',
    code: lines(
      'diem = 7.5',
      '',
      'if diem >= 8:',
      '    print("Giỏi")',
      'elif diem >= 6.5:',
      '    print("Khá")',
      'else:',
      '    print("Cần ôn thêm")',
    ),
  },
  {
    id: 'for',
    label: 'Vòng lặp for',
    code: lines(
      'for i in range(1, 6):',
      '    print("*" * i)',
    ),
  },
  {
    id: 'list',
    label: 'Danh sách và trung bình',
    code: lines(
      'diem = [8, 6.5, 9, 7]',
      '',
      'print("Cao nhất:", max(diem))',
      'print("Trung bình:", sum(diem) / len(diem))',
    ),
  },
  {
    id: 'ham',
    label: 'Viết một hàm',
    code: lines(
      'def la_so_chan(n):',
      '    return n % 2 == 0',
      '',
      '',
      'for n in range(1, 6):',
      '    print(n, la_so_chan(n))',
    ),
  },
  {
    id: 'loi',
    label: 'Đọc một thông báo lỗi',
    code: lines(
      'ten = "Mai"',
      'print("Chào", tenn)',
    ),
  },
  {
    id: 'loop',
    label: 'Vòng lặp vô hạn (thử nút Dừng)',
    code: lines(
      'while True:',
      '    pass',
    ),
  },
];

export const DEFAULT_CODE = lines(
  '# Chia tiền trà sữa cho cả nhóm.',
  'tong_tien = 120000',
  'so_ban = 4',
  '',
  'moi_ban = tong_tien / so_ban',
  'print("Mỗi bạn trả", moi_ban, "đồng")',
);
