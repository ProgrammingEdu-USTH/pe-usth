// Sinh từ PE-3d/web/src/arena/offline-problems.json (trang tĩnh không có bundler để import JSON).
const PROBLEMS = [
  {
    "id": "practice-add",
    "title": "Cộng hai số",
    "topic": "Biến và toán tử",
    "difficulty": "easy",
    "durationSec": 300,
    "statement": "Trả về tổng của hai số nguyên a và b.",
    "signature": "def solve(a, b):",
    "starterCode": "def solve(a, b):\n    pass\n",
    "publicTests": [
      {
        "args": [
          2,
          3
        ],
        "expected": 5
      },
      {
        "args": [
          0,
          8
        ],
        "expected": 8
      },
      {
        "args": [
          -2,
          3
        ],
        "expected": 1
      }
    ],
    "hiddenTests": [
      {
        "args": [
          -5,
          -4
        ],
        "expected": -9
      },
      {
        "args": [
          0,
          0
        ],
        "expected": 0
      },
      {
        "args": [
          14,
          -20
        ],
        "expected": -6
      }
    ],
    "perTestMs": 2000
  },
  {
    "id": "practice-is-even",
    "title": "Số chẵn hay lẻ?",
    "topic": "Điều kiện",
    "difficulty": "easy",
    "durationSec": 300,
    "statement": "Trả True nếu n là số chẵn, ngược lại trả False.",
    "signature": "def solve(n):",
    "starterCode": "def solve(n):\n    pass\n",
    "publicTests": [
      {
        "args": [
          4
        ],
        "expected": true
      },
      {
        "args": [
          3
        ],
        "expected": false
      },
      {
        "args": [
          0
        ],
        "expected": true
      }
    ],
    "hiddenTests": [
      {
        "args": [
          -2
        ],
        "expected": true
      },
      {
        "args": [
          -7
        ],
        "expected": false
      },
      {
        "args": [
          101
        ],
        "expected": false
      }
    ],
    "perTestMs": 2000
  },
  {
    "id": "practice-count-positive",
    "title": "Đếm số dương",
    "topic": "Vòng lặp",
    "difficulty": "easy",
    "durationSec": 300,
    "statement": "Đếm số phần tử lớn hơn 0 trong danh sách nums.",
    "signature": "def solve(nums):",
    "starterCode": "def solve(nums):\n    pass\n",
    "publicTests": [
      {
        "args": [
          [
            1,
            -4,
            7
          ]
        ],
        "expected": 2
      },
      {
        "args": [
          [
            0,
            -1
          ]
        ],
        "expected": 0
      },
      {
        "args": [
          []
        ],
        "expected": 0
      }
    ],
    "hiddenTests": [
      {
        "args": [
          [
            2,
            2,
            2
          ]
        ],
        "expected": 3
      },
      {
        "args": [
          [
            -1,
            -3
          ]
        ],
        "expected": 0
      },
      {
        "args": [
          [
            1,
            0,
            1
          ]
        ],
        "expected": 2
      }
    ],
    "perTestMs": 2000
  },
  {
    "id": "practice-count-letter",
    "title": "Đếm ký tự",
    "topic": "Chuỗi",
    "difficulty": "easy",
    "durationSec": 300,
    "statement": "Đếm số lần ký tự letter xuất hiện trong text. Phân biệt chữ hoa và thường.",
    "signature": "def solve(text, letter):",
    "starterCode": "def solve(text, letter):\n    pass\n",
    "publicTests": [
      {
        "args": [
          "banana",
          "a"
        ],
        "expected": 3
      },
      {
        "args": [
          "Python",
          "p"
        ],
        "expected": 0
      },
      {
        "args": [
          "",
          "x"
        ],
        "expected": 0
      }
    ],
    "hiddenTests": [
      {
        "args": [
          "aaaa",
          "a"
        ],
        "expected": 4
      },
      {
        "args": [
          "A a A",
          "A"
        ],
        "expected": 2
      },
      {
        "args": [
          "123",
          "4"
        ],
        "expected": 0
      }
    ],
    "perTestMs": 2000
  },
  {
    "id": "practice-double-list",
    "title": "Gấp đôi các phần tử",
    "topic": "Danh sách",
    "difficulty": "easy",
    "durationSec": 300,
    "statement": "Trả về danh sách mới với mỗi số nguyên trong nums nhân 2. Giữ nguyên thứ tự.",
    "signature": "def solve(nums):",
    "starterCode": "def solve(nums):\n    pass\n",
    "publicTests": [
      {
        "args": [
          [
            1,
            2,
            3
          ]
        ],
        "expected": [
          2,
          4,
          6
        ]
      },
      {
        "args": [
          []
        ],
        "expected": []
      },
      {
        "args": [
          [
            -1,
            0
          ]
        ],
        "expected": [
          -2,
          0
        ]
      }
    ],
    "hiddenTests": [
      {
        "args": [
          [
            4,
            4
          ]
        ],
        "expected": [
          8,
          8
        ]
      },
      {
        "args": [
          [
            -2,
            3,
            -4
          ]
        ],
        "expected": [
          -4,
          6,
          -8
        ]
      },
      {
        "args": [
          [
            0
          ]
        ],
        "expected": [
          0
        ]
      }
    ],
    "perTestMs": 2000
  }
];
export default PROBLEMS;
