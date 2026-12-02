// Sinh từ PE-3d/web/src/arena/offline-quiz-bank.json (trang tĩnh không có bundler để import JSON).
const BANK = [
  {
    "name": "Phép cộng",
    "code": "a = 2\nb = 4\nprint(a + b)",
    "output": "6",
    "lesson": "Biến và phép tính"
  },
  {
    "name": "Số dư",
    "code": "print(14 % 5)",
    "output": "4",
    "lesson": "Toán tử"
  },
  {
    "name": "Điều kiện",
    "code": "n = 3\nif n > 5:\n    print(10)\nelse:\n    print(1)",
    "output": "1",
    "lesson": "Điều kiện"
  },
  {
    "name": "Vòng lặp",
    "code": "total = 0\nfor i in range(4):\n    total += i\nprint(total + 2)",
    "output": "8",
    "lesson": "Vòng lặp for"
  },
  {
    "name": "Chỉ số",
    "code": "colors = ['đỏ', 'xanh', 'vàng']\nprint(colors[1])",
    "output": "xanh",
    "lesson": "Danh sách"
  },
  {
    "name": "Độ dài",
    "code": "word = 'sach'\nprint(len(word) - 2)",
    "output": "2",
    "lesson": "Chuỗi"
  },
  {
    "name": "Nối chuỗi",
    "code": "print('PE' + '3D')",
    "output": "PE3D",
    "lesson": "Chuỗi"
  },
  {
    "name": "So sánh",
    "code": "x = 5\nprint(x == 3)",
    "output": "False",
    "lesson": "So sánh"
  }
];
export default BANK;
