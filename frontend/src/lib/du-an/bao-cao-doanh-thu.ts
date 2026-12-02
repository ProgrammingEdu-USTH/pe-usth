/**
 * MINI PROJECT 1: BÁO CÁO DOANH THU CỦA QUÁN — đề, bộ nối chấm và ca thử.
 *
 * Người học viết MỘT file Python, mỗi chặng thêm một hàm; chặng sau dùng hàm của chặng trước. Chấm bằng chính bộ chạy
 * của bài học (Pyodide trong trình duyệt, `runner/pyodide-runner.ts`): với mỗi chặng, đoạn `noi` (một hàm `solve(data)`
 * gọi hàm của chặng đó) được NỐI vào cuối file của người học rồi chạy từng ca `{name, input, expected}`.
 *
 * GIỚI HẠN PHẢI NÓI RA: đề và ca thử nằm trong trang, nên đây là bài TỰ KIỂM — không phải phép đo mà máy chủ chấm lại
 * được (xem `PHAN_HOI_CHAM`). Kết quả chỉ lưu trên máy người học.
 *
 * Giá trị `expected` KHÔNG viết tay: `e2e/unit/du-an-cham.test.mjs` chạy lời giải mẫu trong Pyodide thật và so từng ca,
 * và dựng các phiên bản làm hỏng lời giải để chứng minh mỗi chặng thật sự bắt được lỗi của nó. Đổi dữ liệu hay đề thì
 * chạy lại bài test đó.
 */
export type CaCham = { name: string; input: Record<string, unknown>; expected: unknown };

export type Chang = {
  id: string;
  ten: string;
  /** Hàm người học viết ở chặng này, kèm chữ ký. */
  ham: string;
  cauChuyen: string;
  /** Có thể dùng `mã` bằng dấu huyền để in đậm mã. */
  deBai: string;
  vidu: string;
  /** Hàm `solve(data)` được nối vào cuối file khi chấm chặng này. */
  noi: string;
  tests: CaCham[];
  goiY: string[];
};

export type DuAnLam = {
  id: string;
  ten: string;
  moTa: string;
  /** Đổi số này khi đổi đề hay ca thử: bản nháp cũ trên máy người học bị bỏ thay vì chạy với đề mới. */
  phienBan: number;
  dataFiles: string[];
  packages: Array<'pandas'>;
  khoiDau: string;
  chang: Chang[];
};

export const PHAN_HOI_CHAM =
  'Chấm ngay trên máy bạn, và các ca thử hiển thị sẵn trong trang, nên đây là bài tự kiểm: không cộng XP, không gửi gì lên máy chủ.';

export const BAO_CAO_DOANH_THU: DuAnLam = {
  id: 'bao-cao-doanh-thu',
  ten: 'Báo cáo doanh thu của quán',
  moTa: 'Sáu chặng nối nhau trên bảng bán hàng thật của một quán (2623 dòng): làm sạch, tổng theo món, giờ cao điểm, theo tháng, tỉ lệ trả thẻ, rồi gộp thành báo cáo tự đối chiếu.',
  phienBan: 1,
  dataFiles: ['coffee-sales-cc0.csv'],
  packages: ['pandas'],
  khoiDau: "import pandas as pd\n\nTEN_FILE = 'coffee-sales-cc0.csv'  # file bán hàng nằm sẵn cạnh chương trình\n\n\ndef doc_bang():\n    \"\"\"Chặng 1. Đọc TEN_FILE, thêm cột 'gio' (giờ 0-23) và 'thang' (dạng '2024-03')\n    lấy từ cột datetime, rồi trả về bảng.\"\"\"\n    pass\n\n\ndef doanh_thu_theo_mon(ban):\n    \"\"\"Chặng 2. Trả về dict: tên món -> tổng cột money của món đó, làm tròn 2 chữ số.\"\"\"\n    pass\n\n\ndef gio_cao_diem(ban, mon):\n    \"\"\"Chặng 3. Trả về {'gio': [các giờ cùng đông nhất, tăng dần], 'so_luot': số lượt}.\"\"\"\n    pass\n\n\ndef doanh_thu_theo_thang(ban):\n    \"\"\"Chặng 4. Trả về dict: 'YYYY-MM' -> tổng money của tháng đó, làm tròn 2 chữ số.\"\"\"\n    pass\n\n\ndef ti_le_the(ban, thang=None):\n    \"\"\"Chặng 5. Tỉ lệ doanh thu trả bằng thẻ (cash_type == 'card'), làm tròn 4 chữ số.\n    Có thang thì chỉ tính tháng đó.\"\"\"\n    pass\n\n\ndef bao_cao():\n    \"\"\"Chặng 6. Gộp mọi thứ ở trên thành một dict báo cáo (xem đề).\"\"\"\n    pass\n",
  chang: [
  {
    "id": "doc-bang",
    "ten": "Mở sổ bán hàng",
    "ham": "doc_bang()",
    "cauChuyen": "Chủ quán gửi file bán hàng cả mùa. Việc đầu tiên là mở nó ra và thêm hai cột mà mọi báo cáo sau đều cần.",
    "deBai": "Viết `doc_bang()`: đọc `TEN_FILE` bằng pandas, thêm cột `gio` (giờ trong ngày, số nguyên 0–23) và cột `thang` (chuỗi dạng `2024-03`), cả hai lấy từ cột `datetime`, rồi trả về bảng. Mọi chặng sau đều bắt đầu từ bảng này.",
    "vidu": "ban['gio'].iloc[0] → 10    ban['thang'].iloc[0] → '2024-03'",
    "goiY": [
      "`pd.to_datetime(ban[\"datetime\"])` đổi chữ thành thời gian; sau đó dùng `.dt.hour` và `.dt.strftime(\"%Y-%m\")`.",
      "Nhớ `return ban` ở cuối hàm."
    ],
    "noi": "def solve(data):\n    ban = doc_bang()\n    if data['kieu'] == 'khung':\n        return {'so_hang': int(len(ban)), 'cot': sorted(ban.columns)}\n    if data['kieu'] == 'gio':\n        return {'nho_nhat': int(ban['gio'].min()), 'lon_nhat': int(ban['gio'].max()), 'tong': int(ban['gio'].sum())}\n    return {'cac_thang': sorted(set(ban['thang']))}\n",
    "tests": [
      {
        "name": "đủ dòng và đủ cột",
        "input": {
          "kieu": "khung"
        },
        "expected": {
          "cot": [
            "cash_type",
            "coffee_name",
            "date",
            "datetime",
            "gio",
            "money",
            "thang"
          ],
          "so_hang": 2623
        }
      },
      {
        "name": "cột giờ nằm trong ngày",
        "input": {
          "kieu": "gio"
        },
        "expected": {
          "lon_nhat": 22,
          "nho_nhat": 7,
          "tong": 37422
        }
      },
      {
        "name": "cột tháng",
        "input": {
          "kieu": "thang"
        },
        "expected": {
          "cac_thang": [
            "2024-03",
            "2024-04",
            "2024-05",
            "2024-06",
            "2024-07",
            "2024-08",
            "2024-09",
            "2024-10",
            "2024-11",
            "2024-12"
          ]
        }
      }
    ]
  },
  {
    "id": "theo-mon",
    "ten": "Món nào mang tiền về",
    "ham": "doanh_thu_theo_mon(ban)",
    "cauChuyen": "Chủ quán muốn biết món nào đem về nhiều tiền nhất để quyết định nhập hàng.",
    "deBai": "Viết `doanh_thu_theo_mon(ban)`: trả về dict tên món → tổng cột `money` của món đó, làm tròn hai chữ số thập phân. Chặng này dùng `doc_bang()` của chặng 1.",
    "vidu": "{'Latte': 22001.66, 'Americano': 8546.3, …}",
    "goiY": [
      "`ban.groupby(\"coffee_name\")[\"money\"].sum()` cho tổng theo món.",
      "Đổi từng giá trị sang `float` rồi `round(..., 2)`; dùng dict comprehension qua `.items()`."
    ],
    "noi": "def solve(data):\n    r = doanh_thu_theo_mon(doc_bang())\n    if 'mon' in data:\n        return {m: r[m] for m in data['mon']}\n    return {'so_mon': len(r), 'tong': round(sum(r.values()), 2)}\n",
    "tests": [
      {
        "name": "hai món bán chạy",
        "input": {
          "mon": [
            "Latte",
            "Americano"
          ]
        },
        "expected": {
          "Americano": 8546.3,
          "Latte": 22001.66
        }
      },
      {
        "name": "hai món còn lại",
        "input": {
          "mon": [
            "Cocoa",
            "Espresso"
          ]
        },
        "expected": {
          "Cocoa": 4959.12,
          "Espresso": 2035.06
        }
      },
      {
        "name": "đủ mọi món và tổng",
        "input": {
          "tat_ca": true
        },
        "expected": {
          "so_mon": 8,
          "tong": 83646.1
        }
      }
    ]
  },
  {
    "id": "gio-cao-diem",
    "ten": "Giờ cao điểm của một món",
    "ham": "gio_cao_diem(ban, mon)",
    "cauChuyen": "Quầy muốn biết mỗi món đông khách vào giờ nào để chuẩn bị trước.",
    "deBai": "Viết `gio_cao_diem(ban, mon)`: đếm số lượt mua của món đó theo cột `gio`, rồi trả về dict `{'gio': [...], 'so_luot': n}` với `so_luot` là con số cao nhất và `gio` là danh sách các giờ cùng đạt con số đó, xếp tăng dần. Có món có hai giờ bằng nhau.",
    "vidu": "gio_cao_diem(ban, 'Espresso') → {'gio': [11, 12], 'so_luot': 13}",
    "goiY": [
      "`ban.loc[ban[\"coffee_name\"] == mon, \"gio\"].value_counts()` đếm lượt theo giờ.",
      "Lấy `dem.max()` rồi giữ mọi giờ có `dem == dinh`; đổi sang `int` và `sorted`."
    ],
    "noi": "def solve(data):\n    return gio_cao_diem(doc_bang(), data['mon'])\n",
    "tests": [
      {
        "name": "một đỉnh duy nhất",
        "input": {
          "mon": "Latte"
        },
        "expected": {
          "gio": [
            10
          ],
          "so_luot": 73
        }
      },
      {
        "name": "hai giờ bằng nhau",
        "input": {
          "mon": "Espresso"
        },
        "expected": {
          "gio": [
            11,
            12
          ],
          "so_luot": 13
        }
      },
      {
        "name": "hai giờ không liền nhau",
        "input": {
          "mon": "Hot Chocolate"
        },
        "expected": {
          "gio": [
            19,
            21
          ],
          "so_luot": 25
        }
      }
    ]
  },
  {
    "id": "theo-thang",
    "ten": "Doanh thu từng tháng",
    "ham": "doanh_thu_theo_thang(ban)",
    "cauChuyen": "Tới lúc nhìn theo thời gian: tháng nào quán đông nhất?",
    "deBai": "Viết `doanh_thu_theo_thang(ban)`: trả về dict `'YYYY-MM'` → tổng `money` của tháng đó, làm tròn hai chữ số. Dữ liệu chạy từ 2024-03 đến 2024-12.",
    "vidu": "{'2024-03': 7050.2, '2024-04': 6720.56, …}",
    "goiY": [
      "Cùng khuôn với chặng 2, nhưng gom theo cột `thang`."
    ],
    "noi": "def solve(data):\n    r = doanh_thu_theo_thang(doc_bang())\n    if 'thang' in data:\n        return {t: r[t] for t in data['thang']}\n    return {'so_thang': len(r), 'tong': round(sum(r.values()), 2)}\n",
    "tests": [
      {
        "name": "hai tháng",
        "input": {
          "thang": [
            "2024-03",
            "2024-04"
          ]
        },
        "expected": {
          "2024-03": 7050.2,
          "2024-04": 6720.56
        }
      },
      {
        "name": "tháng cao điểm và tháng cuối",
        "input": {
          "thang": [
            "2024-10",
            "2024-12"
          ]
        },
        "expected": {
          "2024-10": 13891.16,
          "2024-12": 6053.04
        }
      },
      {
        "name": "đủ mọi tháng và tổng",
        "input": {
          "tat_ca": true
        },
        "expected": {
          "so_thang": 10,
          "tong": 83646.1
        }
      }
    ]
  },
  {
    "id": "ti-le-the",
    "ten": "Khách trả bằng thẻ",
    "ham": "ti_le_the(ban, thang=None)",
    "cauChuyen": "Ngân hàng hỏi quán: bao nhiêu phần doanh thu đi qua máy quẹt thẻ?",
    "deBai": "Viết `ti_le_the(ban, thang=None)`: trả về tỉ lệ doanh thu (cột `money`) của các lượt `cash_type == 'card'` trên tổng doanh thu, làm tròn bốn chữ số. Nếu có `thang` thì chỉ tính các dòng của tháng đó.",
    "vidu": "ti_le_the(ban) → 0.9619    ti_le_the(ban, '2024-03') → 0.8376",
    "goiY": [
      "Lọc `ban = ban[ban[\"thang\"] == thang]` khi `thang` khác `None`.",
      "Tử số là `ban.loc[ban[\"cash_type\"] == \"card\", \"money\"].sum()`."
    ],
    "noi": "def solve(data):\n    return ti_le_the(doc_bang(), data.get('thang'))\n",
    "tests": [
      {
        "name": "cả bảng",
        "input": {},
        "expected": 0.9619
      },
      {
        "name": "tháng đầu",
        "input": {
          "thang": "2024-03"
        },
        "expected": 0.8376
      },
      {
        "name": "tháng đông khách nhất",
        "input": {
          "thang": "2024-10"
        },
        "expected": 1
      }
    ]
  },
  {
    "id": "bao-cao",
    "ten": "Gộp thành báo cáo",
    "ham": "bao_cao()",
    "cauChuyen": "Chốt dự án: một hàm trả về cả trang báo cáo, và tự kiểm tra rằng các con số khớp nhau.",
    "deBai": "Viết `bao_cao()`: dùng lại các hàm ở trên (đừng chép lại cách tính) và trả về dict sáu khoá: `tong` (tổng doanh thu, 2 chữ số), `mon_cao_nhat` (tên món), `thang_cao_nhat` (dạng `2024-10`), `gio_cao_diem` (danh sách giờ cả quán đông nhất, tăng dần), `ti_le_the` và `khop`. `khop` là `True` khi tổng các món và tổng các tháng đều bằng `tong` (lệch không quá 0.05 vì làm tròn). Cách chấm có một ca cố ý làm lệch tổng các tháng: nếu `bao_cao()` tính `khop` thật từ `doanh_thu_theo_thang`, ca đó phải ra `False`.",
    "vidu": "{'tong': 83646.1, 'mon_cao_nhat': 'Latte', …, 'khop': True}",
    "goiY": [
      "Gọi `doc_bang()` một lần rồi truyền `ban` cho các hàm khác.",
      "`max(theo_mon, key=theo_mon.get)` cho món có tổng cao nhất.",
      "`khop` phải tính từ `sum(theo_mon.values())` và `sum(theo_thang.values())`, không được ghi cứng `True`."
    ],
    "noi": "def solve(data):\n    global doanh_thu_theo_thang\n    if data['kieu'] == 'that':\n        return bao_cao()\n    goc = doanh_thu_theo_thang\n    doanh_thu_theo_thang = lambda ban: {k: v + 1 for k, v in goc(ban).items()}\n    try:\n        return {'khop': bao_cao()['khop']}\n    finally:\n        doanh_thu_theo_thang = goc\n",
    "tests": [
      {
        "name": "báo cáo đủ sáu số",
        "input": {
          "kieu": "that"
        },
        "expected": {
          "gio_cao_diem": [
            10
          ],
          "khop": true,
          "mon_cao_nhat": "Latte",
          "thang_cao_nhat": "2024-10",
          "ti_le_the": 0.9619,
          "tong": 83646.1
        }
      },
      {
        "name": "đối chiếu bắt được lệch",
        "input": {
          "kieu": "lech"
        },
        "expected": {
          "khop": false
        }
      }
    ]
  }
],
};

export const DU_AN_LAM: Record<string, DuAnLam> = { [BAO_CAO_DOANH_THU.id]: BAO_CAO_DOANH_THU };
