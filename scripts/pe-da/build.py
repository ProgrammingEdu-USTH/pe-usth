from __future__ import annotations

import argparse
import ast
import hashlib
import json
import random
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
SOURCE = HERE / 'source' / 'course.json'
PRACTICE = HERE / 'source' / 'practice.json'
TRACES = HERE / 'traces.json'
MCQ_BO_CODE = HERE / 'mcq-bo-code.json'
OUT = HERE / 'out'

COURSE_ID = 'python_advanced'

SO_CAU_MCQ = 3
ANH_URL = '/static/da/'
IMPORTED_AT = '2026-10-24T00:00:00+00:00'

DU_LIEU_DICH = HERE.parent.parent / 'frontend' / 'public' / 'static' / 'da-dulieu'
DU_LIEU_URL = '/static/da-dulieu/'
TEN_FILE_DU_LIEU = re.compile(r'^[a-z0-9_-]+\.csv$')

KHOI_DU_LIEU: dict[str, dict] = {
    'PD13': {
        'danMoc': 'Hai bảng tra của quán',
        'files': ['mon.csv', 'quay.csv'],        'code': (
            "import pandas as pd\n"
            "\n"
            "mon = pd.read_csv('mon.csv')\n"
            "quay = pd.read_csv('quay.csv')\n"
            "print(mon.shape, quay.shape)\n"
            "print(list(mon.columns))\n"
            "print(mon.groupby('nhom')['gia_niem_yet'].mean().astype(int).to_dict())\n"
            "print(quay.loc[0, 'ten'])\n"
        ),
        'expected': (
            "(12, 4) (3, 4)\n"
            "['mon', 'ten_mon', 'nhom', 'gia_niem_yet']\n"
            "{'Bánh': 28500, 'Cà phê': 34571, 'Trà': 40500, 'Đá xay': 49000}\n"
            "Quầy mặt phố"
        ),
    },
    'PD16': {
        'danMoc': 'Bảng danh mục của quán',
        'files': ['mon.csv'],        'code': (
            "import pandas as pd\n"
            "\n"
            "mon = pd.read_csv('mon.csv')\n"
            "don = pd.DataFrame({'mon': ['latte', 'bac-xiu', 'latte', 'tra-dao']})\n"
            "ban = don.merge(mon[['mon', 'ten_mon', 'gia_niem_yet']], on='mon', how='left')\n"
            "print(mon['mon'].is_unique)\n"
            "print(ban['ten_mon'].tolist())\n"
            "print(int(ban['gia_niem_yet'].sum()))\n"
        ),
        'expected': (
            "True\n"
            "['Latte', 'Bạc xỉu', 'Latte', 'Trà đào cam sả']\n"
            "161000"
        ),
    },
    'TH01': {
        'danMoc': 'File thật nằm sẵn',
        'files': ['coffee-sales-cc0.csv'],        'code': (
            "import pandas as pd\n"
            "\n"
            "ban = pd.read_csv('coffee-sales-cc0.csv')\n"
            "print(ban.shape)\n"
            "print(list(ban.columns))\n"
            "print(ban['coffee_name'].nunique(), ban['cash_type'].nunique(),\n"
            "      ban['date'].nunique())\n"
            "print(ban['money'].min(), ban['money'].max(), 'đơn vị: chưa xác định')\n"
        ),
        'expected': (
            "(2623, 5)\n"
            "['date', 'datetime', 'cash_type', 'money', 'coffee_name']\n"
            "8 2 294\n"
            "18.12 40.0 đơn vị: chưa xác định"
        ),
    },
    'TH02': {
        'danMoc': 'xếp hạng hai lần',
        'files': ['coffee-sales-cc0.csv'],        'code': (
            "import pandas as pd\n"
            "\n"
            "ban = pd.read_csv('coffee-sales-cc0.csv')\n"
            "theo_mon = ban.groupby('coffee_name')['money'].sum().round(2)\n"
            "print(theo_mon.sort_values(ascending=False).head(3).to_dict())\n"
            "print(ban['coffee_name'].value_counts().head(3).to_dict())\n"
            "print(round(float(theo_mon.sum()), 2))\n"
        ),
        'expected': (
            "{'Latte': 22001.66, 'Americano with Milk': 19004.54, "
            "'Cappuccino': 13278.06}\n"
            "{'Americano with Milk': 621, 'Latte': 618, 'Cappuccino': 368}\n"
            "83646.1"
        ),
    },
    'TH03': {
        'danMoc': 'tách giờ ra khỏi',
        'files': ['coffee-sales-cc0.csv'],        'code': (
            "import pandas as pd\n"
            "\n"
            "ban = pd.read_csv('coffee-sales-cc0.csv')\n"
            "ban['gio'] = pd.to_datetime(ban['datetime']).dt.hour\n"
            "print(ban['gio'].value_counts().sort_index().head(4).to_dict())\n"
            "dem = ban[ban['coffee_name'] == 'Espresso']['gio'].value_counts()\n"
            "print(sorted(int(g) for g in dem[dem == dem.max()].index), int(dem.max()))\n"
            "print(int(ban['gio'].value_counts().idxmax()),\n"
            "      int(ban['gio'].value_counts().max()))\n"
        ),
        'expected': (
            "{7: 65, 8: 174, 9: 169, 10: 261}\n"
            "[11, 12] 13\n"
            "10 261"
        ),
    },
    'TH04': {
        'danMoc': 'đếm theo kiểu thanh toán',
        'files': ['coffee-sales-cc0.csv'],        'code': (
            "import pandas as pd\n"
            "\n"
            "ban = pd.read_csv('coffee-sales-cc0.csv')\n"
            "print(ban['cash_type'].value_counts().to_dict())\n"
            "bang = ban.pivot_table(index='coffee_name', columns='cash_type',\n"
            "                       values='money', aggfunc='size', fill_value=0)\n"
            "print(bang.loc['Espresso'].to_dict())\n"
            "print(round(100 * bang.loc['Espresso', 'cash']\n"
            "            / bang.loc['Espresso'].sum(), 1))\n"
        ),
        'expected': (
            "{'card': 2534, 'cash': 89}\n"
            "{'card': 92, 'cash': 5}\n"
            "5.2"
        ),
    },
    'TH05': {
        'danMoc': 'PD32 đã dạy',
        'files': ['coffee-sales-cc0.csv'],        'code': (
            "import pandas as pd\n"
            "\n"
            "ban = pd.read_csv('coffee-sales-cc0.csv')\n"
            "ban['thang'] = pd.to_datetime(ban['datetime']).dt.strftime('%Y-%m')\n"
            "bao_cao = ban.groupby('thang').agg(so_don=('money', 'size'),\n"
            "                                   tong_tien=('money', 'sum'))\n"
            "bao_cao['tong_tien'] = bao_cao['tong_tien'].round(2)\n"
            "print(int(bao_cao.loc['2024-10', 'so_don']),\n"
            "      float(bao_cao.loc['2024-10', 'tong_tien']))\n"
            "print(int(bao_cao['so_don'].sum()),\n"
            "      round(float(bao_cao['tong_tien'].sum()), 2))\n"
            "print('đơn vị tiền: chưa xác định')\n"
        ),
        'expected': (
            "426 13891.16\n"
            "2623 83646.1\n"
            "đơn vị tiền: chưa xác định"
        ),
    },
    'TH06': {
        'danMoc': 'ba khoá gom khác nhau',
        'files': ['coffee-sales-cc0.csv'],        'code': (
            "import pandas as pd\n"
            "\n"
            "ban = pd.read_csv('coffee-sales-cc0.csv')\n"
            "tong = float(ban['money'].sum())\n"
            "for cot in ['coffee_name', 'cash_type', 'date']:\n"
            "    nhom = ban.groupby(cot)['money'].sum()\n"
            "    lech = round(abs(float(nhom.sum()) - tong), 6)\n"
            "    print(cot, int(nhom.size), lech, nhom.idxmax())\n"
        ),
        'expected': (
            "coffee_name 8 0.0 Latte\n"
            "cash_type 2 0.0 card\n"
            "date 294 0.0 2024-10-11"
        ),
    },
    'TH07': {
        'danMoc': 'khung mở đầu của dự án',
        'files': ['coffee-sales-cc0.csv'],        'code': (
            "import pandas as pd\n"
            "import matplotlib.pyplot as plt\n"
            "\n"
            "ban = pd.read_csv('coffee-sales-cc0.csv')\n"
            "ban['thang'] = pd.to_datetime(ban['datetime']).dt.strftime('%Y-%m')\n"
            "theo_thang = ban.groupby('thang')['money'].sum().round(2)\n"
            "print(theo_thang.to_dict())\n"
            "\n"
            "fig, ax = plt.subplots(figsize=(7, 3))\n"
            "theo_thang.plot(kind='bar', ax=ax)\n"
            "ax.set_ylabel('Tổng tiền (đơn vị chưa xác định)')\n"
            "ax.set_title('Doanh thu theo tháng — nguồn CC0 1.0')\n"
            "plt.show()\n"
        ),
        'expected': (
            "{'2024-03': 7050.2, '2024-04': 6720.56, '2024-05': 9063.42, "
            "'2024-06': 7758.76, '2024-07': 6915.94, '2024-08': 7613.84, "
            "'2024-09': 9988.64, '2024-10': 13891.16, '2024-11': 8590.54, "
            "'2024-12': 6053.04}"
        ),
    },
}

VENDORED = {'numpy': 'numpy', 'pandas': 'pandas', 'matplotlib': 'matplotlib',
            'mpl_toolkits': 'matplotlib', 'PIL': None, 'sqlite3': None,
            'zoneinfo': 'tzdata', 'sqlalchemy': 'sqlalchemy'}

WASM_KHONG_CO = {
    'tkinter': 'Tkinter cần hệ cửa sổ của máy',
    'turtle': 'turtle vẽ qua Tk',
    'multiprocessing': 'WASM không fork được tiến trình',
    'subprocess': 'WASM không gọi được chương trình ngoài',
    'curses': 'curses cần terminal thật',
    'socket': 'WASM không mở được socket TCP',
    'threading': 'bản Pyodide này không bật thread thật',
    'signal': 'tín hiệu POSIX không có trong WASM',
    'resource': 'giới hạn tài nguyên POSIX không có trong WASM',
    'pwd': 'tài khoản hệ điều hành không có trong WASM',
    'grp': 'nhóm hệ điều hành không có trong WASM',
    'fcntl': 'khoá file POSIX không có trong WASM',
    'termios': 'terminal thật không có trong WASM',
    'select': 'select trên mô tả file thật không có trong WASM',
    'concurrent': 'concurrent.futures chạy trên thread/process thật',
    'ctypes': 'không nạp được thư viện động của máy',
    'webbrowser': 'không mở được trình duyệt của máy',
}

THUOC_TINH_MAY = {
    'sys.executable': 'sys.executable trong trình duyệt không trỏ tới file thật',
    'sys.prefix': 'sys.prefix trong trình duyệt không phải môi trường của bạn',
    'sys.base_prefix': 'sys.base_prefix trong trình duyệt không phải môi trường của bạn',
}

GOI_AN = [
    (('tz_convert', 'tz_localize', 'ZoneInfo(', 'tz='), 'tzdata'),
]


CHUOI_GOI_THU_VIEN = {
    'openpyxl': 'openpyxl chưa có wheel trong /pyodide/v314.0.7/',
    'xlsxwriter': 'xlsxwriter chưa có wheel trong /pyodide/v314.0.7/',
    'pyarrow': 'pyarrow chưa có wheel trong /pyodide/v314.0.7/',
    'sas7bdat': 'sas7bdat chưa có wheel trong /pyodide/v314.0.7/',
}

THIEU_WHEEL = {
    'seaborn', 'plotly', 'scipy', 'sklearn', 'statsmodels', 'requests',
    'bs4', 'openpyxl', 'xlrd', 'pyarrow', 'dash', 'ipywidgets', 'IPython',
    'h5py',
    'notebook', 'jupyter', 'sas7bdat', 'pandasql', 'psutil', 'PySimpleGUI',
}

GOI_CHAN = {
    'os.fork': 'os.fork không có trong WASM',
    'os.forkpty': 'os.forkpty không có trong WASM',
    'os.system': 'os.system cần shell của máy',
    'os.execv': 'os.exec* cần tiến trình thật',
    'os.execvp': 'os.exec* cần tiến trình thật',
    'os.kill': 'gửi tín hiệu cần tiến trình thật',
    'os.wait': 'chờ tiến trình con cần tiến trình thật',
    'os.waitpid': 'chờ tiến trình con cần tiến trình thật',
    'os.getppid': 'PID trong WASM là số giả, dạy sai thì hại hơn',
    'input': 'input() làm worker đứng im chờ mãi',
}


LECH_PHIEN_BAN = {
}


SO_DO_DOC: dict[tuple[str, int], dict] = {
    ('NP02', 2): {
        'title': 'Một dãy, hai cách đếm — từ đầu và từ cuối',
        'lanes': [
            {
                'label': 'Đếm từ ĐẦU',
                'steps': ['a[1]', 'bỏ qua 1 phần tử tính từ trái', '8'],
                'note': 'Chỉ số dương bắt đầu từ `0`, nên `a[1]` là phần tử THỨ HAI.',
            },
            {
                'label': 'Đếm từ CUỐI',
                'steps': ['a[-1]', 'phần tử đầu tiên tính từ phải', '10'],
                'note': 'Chỉ số âm bắt đầu từ `-1`, không có `-0` — nên `a[-1]` '
                        'là phần tử CUỐI, không phải phần tử kế cuối.',
            },
        ],
    },
    ('NP08', 2): {
        'title': 'Cùng sáu con số, hai hình dạng',
        'lanes': [
            {
                'label': '2 hàng × 3 cột',
                'steps': ['a.reshape(2, 3)', 'sáu số xếp thành 2 hàng', '[[1 2 3] [4 5 6]]'],
                'note': 'Đọc theo HÀNG: lấp đầy hàng thứ nhất rồi mới xuống hàng sau.',
            },
            {
                'label': '3 hàng × 2 cột',
                'steps': ['a.reshape(3, 2)', 'sáu số xếp thành 3 hàng', '[[1 2] [3 4] [5 6]]'],
                'note': 'Vẫn đúng sáu số và đúng thứ tự — chỉ chỗ XUỐNG DÒNG đổi. '
                        'Tích hai số phải bằng 6, nếu không numpy báo lỗi.',
            },
        ],
    },
    ('PY05', 1): {
        'title': 'Thứ tự phép tính — hai cách đọc cùng một dãy số',
        'lanes': [
            {
                'label': 'Không có ngoặc',
                'steps': ['3 * 15 - 5', '45 - 5', '40'],
                'note': 'Nhân chạy trước vì `*` ưu tiên hơn `-`: '
                        'giảm 5 nghìn MỘT lần cho cả hoá đơn.',
            },
            {
                'label': 'Có ngoặc',
                'steps': ['3 * (15 - 5)', '3 * 10', '30'],
                'note': 'Ngoặc chạy trước mọi thứ: '
                        'giảm 5 nghìn cho TỪNG cốc, nên hoá đơn rẻ hơn 10 nghìn.',
            },
            {
                'label': 'Chia thực `/`',
                'steps': ['7 / 2', '3.5'],
                'note': '`/` luôn trả số thực, kể cả khi chia hết — `4 / 2` ra `2.0`.',
            },
            {
                'label': 'Chia lấy thương `//`',
                'steps': ['7 // 2', '3'],
                'note': '`//` làm tròn XUỐNG, nên `-7 // 2` ra `-4` chứ không phải `-3`.',
            },
        ],
    },
}


MODULE_DAU_TIEN_CO_VET = 2


def nap_vet() -> dict[str, dict]:
    if not TRACES.is_file():
        return {}
    return json.loads(TRACES.read_text(encoding='utf-8')).get('lessons') or {}


def modules_cua(code: str) -> tuple[set[str], set[str], bool]:
    try:
        cay = ast.parse(code)
    except SyntaxError:
        return set(), set(), True
    mods: set[str] = set()
    goi: set[str] = set()
    for nut in ast.walk(cay):
        if isinstance(nut, ast.Import):
            for a in nut.names:
                mods.add(a.name.split('.')[0])
        elif isinstance(nut, ast.ImportFrom):
            if nut.level == 0 and nut.module:
                mods.add(nut.module.split('.')[0])
        elif isinstance(nut, ast.Call):
            ten = ten_cua_goi(nut.func)
            if ten in GOI_CHAN:
                goi.add(ten)
    return mods, goi, False


def ten_cua_goi(nut: ast.expr) -> str:
    if isinstance(nut, ast.Name):
        return nut.id
    if isinstance(nut, ast.Attribute) and isinstance(nut.value, ast.Name):
        return f'{nut.value.id}.{nut.attr}'
    return ''


DUOC_MO_PHONG = {'threading', 'subprocess', 'multiprocessing', 'concurrent',
                 'signal', 'select', 'queue'}


LY_DO_NGUOI_HOC = {
    'WASM không gọi được chương trình ngoài': 'trình duyệt không chạy được chương trình bên ngoài (như lệnh của hệ điều hành)',
    'WASM không fork được tiến trình': 'trình duyệt không tạo được tiến trình mới',
}


def ly_do_cho_nguoi_hoc(ly_do: str) -> str:
    if ly_do in LY_DO_NGUOI_HOC:
        return LY_DO_NGUOI_HOC[ly_do]
    m = re.match(r'^(\S+) chưa có wheel trong /pyodide/\S+$', ly_do)
    if m:
        return f'{m.group(1)} chưa được cài sẵn trong trình duyệt của khoá này'
    return ly_do.replace('WASM', 'trình duyệt')


def phan_loai_khoi(code: str, cho_mo_phong: bool = False) -> tuple[bool, str]:
    mods, goi, loi_cu_phap = modules_cua(code)
    if loi_cu_phap:
        return False, 'đoạn Python không phân tích được cú pháp — cần xem lại nội dung'
    for m in sorted(mods):
        if m in WASM_KHONG_CO:
            if cho_mo_phong and m in DUOC_MO_PHONG:
                continue
            return False, WASM_KHONG_CO[m]
        if m in THIEU_WHEEL:
            return False, f'{m} chưa có wheel trong /pyodide/v314.0.7/'
    if goi:
        return False, GOI_CHAN[sorted(goi)[0]]
    for ten, ly_do in THUOC_TINH_MAY.items():
        if ten in code:
            return False, ly_do
    for ten, ly_do in CHUOI_GOI_THU_VIEN.items():
        if f'"{ten}"' in code or f"'{ten}'" in code:
            return False, ly_do
    if 'fixtures/' in code:
        return False, 'bài đọc file mẫu trong fixtures/ của gói gốc'
    return True, ''


NOI_DE_CODE = '\n\n'

_DINH_DANH = re.compile(r'[A-Za-z_][A-Za-z_0-9]{2,}')
_TU_CHI_VAO_CODE = re.compile(
    r'code|đoạn|lệnh|biến|ở trên|bên trên|dưới đây|in ra|print|đầu ra|output'
    r'|dòng (?:cuối|đầu|thứ|số|\d)'
)


def mcq_bo_code() -> dict[str, str]:
    if not MCQ_BO_CODE.is_file():
        return {}
    return dict(json.loads(MCQ_BO_CODE.read_text(encoding='utf-8')).get('cau') or {})


def code_khong_lien_quan(de: str, code: str) -> bool:
    a = {t.lower() for t in _DINH_DANH.findall(de)}
    if len(a) < 2:
        return False
    if a & {t.lower() for t in _DINH_DANH.findall(code)}:
        return False
    return _TU_CHI_VAO_CODE.search(de.lower()) is None


SEED_TRON = 'pe-da/mcq/v1'


def _so_cua(text: str) -> float | None:
    t = (text or '').strip().replace('_', '')
    try:
        return float(t)
    except ValueError:
        return None


def la_day_so(texts: list[str]) -> bool:
    return bool(texts) and all(_so_cua(t) is not None for t in texts)


def _vi_tri_dich(rng: random.Random, so_cau: int, so_lua_chon: int,
                 da_chiem: list[int]) -> list[int]:
    chi_tieu: list[int] = []
    for i in range(so_cau):
        chi_tieu.append(i % so_lua_chon)
    if so_cau % so_lua_chon:
        vt = list(range(so_lua_chon))
        rng.shuffle(vt)
        chi_tieu = chi_tieu[:so_cau - so_cau % so_lua_chon] + vt[:so_cau % so_lua_chon]
    con = Counter(chi_tieu)
    for p in da_chiem:
        if con.get(p):
            con[p] -= 1
    tui = [p for p in range(so_lua_chon) for _ in range(con.get(p, 0))]
    can = so_cau - len(da_chiem)
    while len(tui) < can:
        dem = Counter(da_chiem) + Counter(tui)
        tui.append(min(range(so_lua_chon), key=lambda p: (dem.get(p, 0), p)))
    rng.shuffle(tui)
    return tui[:can]


def tron_vi_tri_dap_an(ma_bai: str, cau: list[dict]) -> list[dict]:
    rng = random.Random(f'{SEED_TRON}/{ma_bai}')
    sap: dict[int, list[dict]] = {}
    da_chiem: list[int] = []
    so_lua_chon = max((len(q.get('options') or []) for q in cau), default=0)
    for i, q in enumerate(cau):
        op = list(q.get('options') or [])
        texts = [o.get('text') or '' for o in op]
        trung_chu = len(set(texts)) != len(texts)
        if not (trung_chu or la_day_so(texts)):
            continue
        if not trung_chu:
            op.sort(key=lambda o: _so_cua(o.get('text') or '') or 0.0)
        sap[i] = op
        da_chiem.append(next((j for j, o in enumerate(op)
                              if o.get('id') == q.get('correctOption')), 0))
    con = [i for i in range(len(cau)) if i not in sap]
    tui = _vi_tri_dich(rng, len(cau), so_lua_chon or 1, da_chiem) if con else []
    ra: list[dict] = []
    for i, q in enumerate(cau):
        if i in sap:
            ra.append({**q, 'options': sap[i]})
            continue
        op = list(q.get('options') or [])
        dung = next((j for j, o in enumerate(op)
                     if o.get('id') == q.get('correctOption')), None)
        if dung is None or len(op) < 2:
            ra.append(q)
            continue
        nhieu = [o for j, o in enumerate(op) if j != dung]
        rng.shuffle(nhieu)
        dich = min(tui.pop() if tui else 0, len(op) - 1)
        moi = nhieu[:dich] + [op[dung]] + nhieu[dich:]
        ra.append({**q, 'options': moi})
    return ra


def cau_trac_nghiem(mcq: dict, ma_bai: str = '', so_cau: int = SO_CAU_MCQ) -> list[dict]:
    chon = [q for q in [mcq] + list(mcq.get('variants') or [])[:so_cau - 1]
            if len(q.get('options') or []) >= 2
            and q.get('correctOption') in {o.get('id') for o in (q.get('options') or [])}]
    chon = tron_vi_tri_dap_an(ma_bai, chon)
    ra: list[dict] = []
    de_cua_bai = [(x.get('prompt') or '').rstrip() for x in chon]
    bo_code_khai = mcq_bo_code()
    for q in chon:
        lua_chon = q.get('options') or []
        dung = q.get('correctOption')
        de = (q.get('prompt') or '').rstrip()
        code = (q.get('code') or '').strip()
        if code and not ((q.get('id') in bo_code_khai or code_khong_lien_quan(de, code))
                         and de_cua_bai.count(de) == 1):
            de = f'{de}{NOI_DE_CODE}{code}'
        ra.append({
            'question': de,
            'options': [
                {'text': o.get('text') or '',
                 **({'detail': o['feedback']} if o.get('feedback') else {}),
                 **({'correct': True} if o.get('id') == dung else {})}
                for o in lua_chon
            ],
            **({'explanation': q['explanation']} if q.get('explanation') else {}),
        })
    return ra


IO_MAX_KY_TU = 320

TIEU_DE_BAI_TAP_THAY = {'Tự viết và chạy trong terminal': 'Tự viết rồi chạy Python'}

CAU_GOI_Y_CU = 'Bạn có thể mở một file riêng và gọi plt.show() khi muốn xem hình.'
CAU_GOI_Y_MOI = 'Muốn xem hình thì mở Bàn thí nghiệm (/ide) và gọi `plt.show()` ở đó.'


def vi_du_io(bai_tap: dict, hop_dong: dict) -> tuple[list[dict] | None, str]:
    ca = next((c for c in bai_tap.get('tests') or []
               if 'input' in c and 'expected' in c), None)
    if ca is None:
        return None, 'ca chấm đầu không mang input/expected (hợp đồng biểu thức)'

    if hop_dong.get('mode') == 'script':
        nhan_vao = f"{hop_dong.get('inputVariable') or 'data'} ="
        nhan_ra = f"{hop_dong.get('resultVariable') or 'result'} ="
    else:
        nhan_vao, nhan_ra = 'data =', 'trả về'
    if nhan_vao == nhan_ra:
        return None, f'inputVariable và resultVariable trùng tên ({nhan_vao})'

    vao, ra = repr(ca['input']), repr(ca['expected'])
    if max(len(vao), len(ra)) > IO_MAX_KY_TU:
        return None, (f'giá trị ví dụ dài {max(len(vao), len(ra))} ký tự, '
                      f'quá trần {IO_MAX_KY_TU}')
    return [{'label': nhan_vao, 'value': vao},
            {'label': nhan_ra, 'value': ra}], ''


def bai_tap_cua(bai_tap: dict, mode: str = 'pyodide',
                ly_do_doc: str = '',
                code_doc: tuple[str, ...] = ()) -> tuple[dict | None, str]:
    loi_giai = bai_tap.get('referenceSolution') or ''
    chay, ly_do = phan_loai_khoi(loi_giai, cho_mo_phong=True)
    if not chay:
        return None, ly_do
    khung = bai_tap.get('starter') or ''
    chay_khung, ly_do_khung = phan_loai_khoi(khung, cho_mo_phong=True)
    if not chay_khung:
        return None, ly_do_khung

    hop_dong = {k: bai_tap[k] for k in
                ('mode', 'inputVariable', 'resultVariable', 'returnType')
                if bai_tap.get(k)}
    vi_du, ly_do_io = vi_du_io(bai_tap, hop_dong)
    ra: dict = {
        'task': {
            'title': (TIEU_DE_BAI_TAP_THAY.get(bai_tap.get('title'), bai_tap.get('title'))
                      or 'Thử thách độc lập'),
            'body': bai_tap.get('prompt') or '',
            **({'io': vi_du} if vi_du else {}),
        },
        'starterCode': khung if khung.endswith('\n') else khung + '\n',
        'solutionCode': loi_giai,
        'tests': [
            ({'name': t['name'], 'call': t['call'], 'expect': t['expect']}
             if 'call' in t else
             {'name': t['name'], 'input': t.get('input'),
              'expected': t.get('expected')})
            for t in bai_tap.get('tests') or []
        ],
    }
    if hop_dong:
        ra['contract'] = hop_dong
    if ly_do_io:
        ra['_ly_do_io'] = ly_do_io
    goi_y = [g for g in bai_tap.get('hints') or [] if g]
    goi_y = [g.replace(CAU_GOI_Y_CU, CAU_GOI_Y_MOI) for g in goi_y]
    if goi_y:
        ra['hints'] = [{'title': f'Gợi ý {i + 1}', 'body': g}
                       for i, g in enumerate(goi_y)]
    goi = goi_can_tai([loi_giai, khung, *code_doc])
    if goi:
        ra['packages'] = goi
    if mode != 'pyodide' and ly_do_doc:
        ra['env'] = (f'Bài tập dưới đây chấm được ngay trong trình duyệt. Nhưng code '
                     f'trong phần bài đọc thì không: {ly_do_cho_nguoi_hoc(ly_do_doc)}. Muốn chạy lại các '
                     f'đoạn đó thì mở Python trên máy.')
    return ra, ''


def goi_can_tai(codes: list[str]) -> list[str]:
    can: set[str] = set()
    for code in codes:
        mods, _, _ = modules_cua(code)
        for m in mods:
            ten = VENDORED.get(m)
            if ten:
                can.add(ten)
        for dau_hieu, goi in GOI_AN:
            if any(d in code for d in dau_hieu):
                can.add(goi)
    return sorted(can)


LOAI_BIEU_DO = [
    ('.relplot(', 'Lưới biểu đồ điểm, mỗi ô một nhóm'),
    ('.catplot(', 'Lưới biểu đồ theo nhóm, mỗi ô một nhóm'),
    ('.errorbar(', 'Biểu đồ đường kèm thanh sai số'),
    ('.countplot(', 'Biểu đồ cột đếm số hàng mỗi nhóm'),
    ('.stripplot(', 'Biểu đồ điểm theo nhóm'),
    ('.regplot(', 'Biểu đồ điểm phân tán kèm đường hồi quy'),
    ('.scatterplot(', 'Biểu đồ điểm phân tán'),
    ('.lineplot(', 'Biểu đồ đường'),
    ('.histplot(', 'Biểu đồ phân phối'),
    ('.contourf(', 'Bản đồ đường đồng mức tô màu'),
    ('.contour(', 'Bản đồ đường đồng mức'),
    ('.quiver(', 'Biểu đồ vector'),
    ('.streamplot(', 'Biểu đồ đường dòng'),
    ('.ecdfplot(', 'Biểu đồ hàm phân phối tích luỹ'),
    ('.kdeplot(', 'Biểu đồ mật độ'),
    ('.arrow(', 'Hình mũi tên trên hệ trục'),
    ('.barh(', 'Biểu đồ cột ngang'),
    ('.bar(', 'Biểu đồ cột'),
    ('.scatter(', 'Biểu đồ điểm phân tán'),
    ('.hist(', 'Biểu đồ phân phối'),
    ('.boxplot(', 'Biểu đồ hộp'),
    ('.pie(', 'Biểu đồ tròn'),
    ('.imshow(', 'Bản đồ nhiệt'),
    ('.plot(', 'Biểu đồ đường'),
]

_NHAN = re.compile(r'(?<![\w.])(xlabel|ylabel|title)\s*=\s*[\'"]([^\'"]+)')
_TIEU_DE_HAM = re.compile(r'\.set_title\(\s*r?[\'"]([^\'"]+)')
_NHAN_LUOI = re.compile(r'\.set_axis_labels\(\s*[\'"]([^\'"]+)[\'"]\s*,\s*[\'"]([^\'"]+)')
_CHU_TREN_HINH = re.compile(
    r'\.annotate\(\s*r?[\'"]([^\'"]+)|\.text\(\s*[^,]+,\s*[^,]+,\s*r?[\'"]([^\'"]+)')


def alt_cua_hinh(code: str, ten_file: str) -> str:
    loai = next((ten for dau, ten in LOAI_BIEU_DO if dau in code), None)
    nhan = {k: v.strip() for k, v in _NHAN.findall(code)}
    if 'title' not in nhan:
        m = _TIEU_DE_HAM.search(code)
        if m:
            nhan['title'] = m.group(1).strip()
    if 'xlabel' not in nhan:
        m = _NHAN_LUOI.search(code)
        if m:
            nhan['xlabel'], nhan['ylabel'] = m.group(1).strip(), m.group(2).strip()
    if not loai or not nhan:
        return f'Biểu đồ do đoạn code trên vẽ ra ({ten_file})'
    phan = [loai]
    if nhan.get('title'):
        phan.append(f'tiêu đề "{nhan["title"]}"')
    if nhan.get('xlabel'):
        phan.append(f'trục ngang "{nhan["xlabel"]}"')
    if nhan.get('ylabel'):
        phan.append(f'trục dọc "{nhan["ylabel"]}"')
    chu = [a or b for a, b in _CHU_TREN_HINH.findall(code)]
    if chu:
        phan.append('chú thích trên hình: ' + ', '.join(f'"{c.strip()}"' for c in chu))
    return ', '.join(phan) + '.'


def chia_man(reading: list[dict]) -> list[list[dict]]:
    man: list[list[dict]] = []
    hien_tai: list[dict] = []
    da_co_code = False
    for khoi in reading:
        if khoi['type'] == 'paragraph' and da_co_code and len(hien_tai) >= 2:
            man.append(hien_tai)
            hien_tai = []
            da_co_code = False
        hien_tai.append(khoi)
        if khoi['type'] == 'code':
            da_co_code = True
    if hien_tai:
        if len(hien_tai) == 1 and man:
            man[-1].extend(hien_tai)
        else:
            man.append(hien_tai)
    return man


def code_hoc_vien(khoi: dict) -> tuple[str, str | None]:
    code = khoi.get('displayCode') or khoi['code']
    ket_qua = khoi.get('displayExpected', khoi.get('expected'))
    return code, ket_qua


def la_lenh_terminal(khoi: dict) -> bool:
    return khoi.get('kind') == 'terminal' or 'manual' in (
        khoi.get('mode'), khoi.get('displayMode'))


def khoi_doc(khoi: dict, thu_duoc: dict[int, bool] | None = None,
             so_do: dict[int, dict] | None = None,
             vet: dict[int, dict] | None = None) -> list[dict]:
    if khoi['type'] == 'paragraph':
        return [{'type': 'paragraph', 'text': khoi['text']}]
    if khoi['type'] == 'table':
        return [{'type': 'table', 'headers': khoi['headers'], 'rows': khoi['rows']}]
    if khoi['type'] != 'code':
        raise ValueError(f'khối lạ: {khoi["type"]}')

    code, ket_qua = code_hoc_vien(khoi)
    loai = 'terminal' if la_lenh_terminal(khoi) else 'code'
    ra: dict = {'type': loai, 'code': code}
    if ket_qua is not None:
        ra['expected'] = ket_qua
    if loai == 'code' and thu_duoc is not None and thu_duoc.get(id(khoi)):
        ra['tryIt'] = True
    v = (vet or {}).get(id(khoi))
    if loai == 'code' and v:
        ra['trace'] = v
    khoi_ra = [ra]
    hinh = khoi.get('figure')
    if hinh and hinh.lower().endswith('.png'):
        ten = hinh.split('/')[-1]
        khoi_ra.append({'type': 'figure', 'src': f'{ANH_URL}{ten}',
                        'alt': alt_cua_hinh(khoi.get('code') or '', ten)})
    sd = (so_do or {}).get(id(khoi))
    if sd:
        khoi_ra.append({'type': 'diagram', 'title': sd['title'],
                        'lanes': [dict(l) for l in sd['lanes']]})
    return khoi_ra


def bam_code(chay_duoc: list[str]) -> str:
    return hashlib.sha256(noi_code(chay_duoc).encode('utf-8')).hexdigest()[:16]


def vet_cua_bai(ma_bai: str, module_so: int, khoi_code: list[dict],
                phan_loai: list[tuple[bool, str]], chay_duoc: list[str],
                vet_bai: dict | None,
                bo_qua: set[int] | None = None) -> tuple[dict[int, dict], dict]:
    bo_qua = bo_qua or set()
    du = [i for i, (ok, _) in enumerate(phan_loai) if ok and i not in bo_qua]
    co_quyen = module_so >= MODULE_DAU_TIEN_CO_VET and bool(du)
    bao_cao: dict = {'can': len(du) if co_quyen else 0, 'co': 0, 'bo': 0, 'loi': []}
    if not co_quyen:
        if vet_bai:
            bao_cao['loi'].append(
                f'{ma_bai}: traces.json có mục nhưng bài này không được có vết '
                f'(module {module_so}, {len(du)} khối chạy được) — mục mồ côi')
        return {}, bao_cao
    if not vet_bai:
        bao_cao['loi'].append(
            f'{ma_bai}: {len(du)} khối đủ điều kiện nhưng traces.json không có '
            f'mục nào — chạy `py scripts/pe-da/gen_traces.py`')
        return {}, bao_cao
    if vet_bai.get('codeHash') != bam_code(chay_duoc):
        bao_cao['loi'].append(
            f'{ma_bai}: code của bài đã đổi sau khi sinh vết (codeHash lệch) — '
            f'chạy `py scripts/pe-da/gen_traces.py --only={ma_bai}`')
        return {}, bao_cao
    khoi = vet_bai.get('blocks') or {}
    if set(khoi) != {str(i) for i in du}:
        bao_cao['loi'].append(
            f'{ma_bai}: traces.json khai các khối {sorted(khoi)} nhưng khối đủ '
            f'điều kiện là {[str(i) for i in du]} — lệch chỉ số khối')
        return {}, bao_cao
    ra: dict[int, dict] = {}
    for i in du:
        m = khoi[str(i)]
        if 'skip' in m:
            bao_cao['bo'] += 1
            continue
        if not m.get('predict') or not m.get('rows'):
            bao_cao['loi'].append(
                f'{ma_bai}: vết của khối {i} thiếu câu dự đoán hoặc thiếu dòng '
                f'bảng — xem gen_traces.py, nó phải BỎ QUA thay vì phát vết rỗng')
            continue
        ra[id(khoi_code[i])] = m
        bao_cao['co'] += 1
    return ra, bao_cao


def phut_cua(reading: list[dict], so_cau: int, so_mcq: int = 0) -> int:
    tu = sum(len(k['text'].split()) for k in reading if k['type'] == 'paragraph')
    dong_code = sum(len(k['code'].splitlines()) for k in reading if k['type'] == 'code')
    phut = tu / 160 + dong_code / 6 + so_cau * 1.5 + so_mcq
    return max(6, min(30, round(phut)))


def xp_cua(phut: int) -> int:
    return max(8, min(25, round(phut * 0.6)))


def nguon_cua(bai: dict) -> str:
    phan = []
    for ref in bai.get('sourceRefs') or []:
        trang = ref.get('pages') or []
        if trang:
            phan.append(f'{ref["document"]} tr. {gon_trang(trang)}')
        else:
            phan.append(ref['document'])
    if not phan and bai.get('sourcePages'):
        phan.append(f'All_slide_one_file.pdf tr. {gon_trang(bai["sourcePages"])}')
    for s in bai.get('sources') or []:
        phan.append(s['title'])
    return '; '.join(phan)


def gon_trang(trang: list[int]) -> str:
    trang = sorted(set(trang))
    doan, dau, truoc = [], None, None
    for t in trang + [None]:
        if dau is None:
            dau = truoc = t
            continue
        if t == (truoc or 0) + 1:
            truoc = t
            continue
        doan.append(str(dau) if dau == truoc else f'{dau}-{truoc}')
        dau = truoc = t
    return ', '.join(doan)


def cau_luyen(bai: dict) -> list[dict]:
    ra = []
    for d in (bai.get('drills') or []) + (bai.get('reviewExercises') or []):
        muc = {'prompt': d['prompt'], 'answer': d['answer']}
        if d.get('answerCode'):
            muc['answerCode'] = d['answerCode']
        if d.get('answerExpected') is not None:
            muc['answerExpected'] = d['answerExpected']
        ra.append(muc)
    return ra


def dung_bai(bai: dict, thu_tu: int, module_so: int, module_ten: str,
             ten_theo_id: dict[str, str], bai_tap: dict | None = None,
             mcq: dict | None = None, vet_bai: dict | None = None) -> dict:
    reading = bai['reading']
    khai_du_lieu = KHOI_DU_LIEU.get(bai['id'])
    can_du_lieu: set[int] = set()
    if khai_du_lieu:
        cuoi = reading[-1] if reading else {}
        moc = khai_du_lieu['danMoc']
        if cuoi.get('type') != 'paragraph' or moc not in (cuoi.get('text') or ''):
            print(f'LỖI: {bai["id"]} khai KHOI_DU_LIEU nhưng khối CUỐI của '
                  f'`reading` trong gói nguồn không chứa mốc {moc!r}. Đoạn dẫn ấy '
                  'đã chuyển sang gói nguồn (08/11/2026) để bộ văn phong nhìn '
                  'thấy nó — xoá hoặc viết lại mà quên sửa `danMoc` thì người học '
                  'mất câu giải thích vì sao bài này đọc file thật.')
            raise SystemExit(1)
        khoi_moi = {'type': 'code', 'code': khai_du_lieu['code'],
                    'expected': khai_du_lieu['expected']}
        can_du_lieu.add(id(khoi_moi))
        reading = reading + [khoi_moi]
    man = chia_man(reading)
    luyen = cau_luyen(bai)
    trac_nghiem = cau_trac_nghiem(mcq, bai['id']) if mcq else []
    phut = phut_cua(reading, len(luyen), len(trac_nghiem))

    ma_bai = bai['id']
    khoi_code = [k for k in reading
                 if k['type'] == 'code' and not la_lenh_terminal(k)]
    codes = [code_hoc_vien(k)[0] for k in khoi_code]
    so_lenh_terminal = sum(1 for k in reading
                           if k['type'] == 'code' and la_lenh_terminal(k))
    phan_loai = []
    for i, c in enumerate(codes):
        lech = LECH_PHIEN_BAN.get((ma_bai, i))
        phan_loai.append((False, lech) if lech else phan_loai_khoi(c))
    chay_duoc = [c for c, (ok, _) in zip(codes, phan_loai) if ok]
    chan = [(i, ly_do) for i, (ok, ly_do) in enumerate(phan_loai) if not ok]
    chi_so_du_lieu = [i for i, k in enumerate(khoi_code) if id(k) in can_du_lieu]

    if not codes:
        mode = 'local'
        ly_do_bai = ('bài này là các lệnh gõ trong terminal'
                     if so_lenh_terminal else 'bài không có đoạn code nào để chạy')
    elif not chan:
        mode = 'pyodide'
        ly_do_bai = ''
    elif chay_duoc:
        mode = 'mixed'
        ly_do_bai = chan[0][1]
    else:
        mode = 'local'
        ly_do_bai = chan[0][1]

    ma = bai['id']
    tieu_de = f'{ma} · {bai["title"]}'
    phu_de = f'{bai["level"]} · M{module_so} · {phut} phút'

    dau_du_lieu = min(chi_so_du_lieu) if chi_so_du_lieu else len(khoi_code)
    thu_duoc = {id(k): ok and i < dau_du_lieu
                for i, (k, (ok, _)) in enumerate(zip(khoi_code, phan_loai))}
    so_do = {id(k): SO_DO_DOC[(ma_bai, i)]
             for i, k in enumerate(khoi_code) if (ma_bai, i) in SO_DO_DOC}
    chay_duoc_vet = [c for i, (c, (ok, _)) in enumerate(zip(codes, phan_loai))
                     if ok and i not in set(chi_so_du_lieu)]
    vet, vet_bao_cao = vet_cua_bai(ma_bai, module_so, khoi_code, phan_loai,
                                   chay_duoc_vet, vet_bai, set(chi_so_du_lieu))
    step_1: dict = {
        'read': [[r for k in lat for r in khoi_doc(k, thu_duoc, so_do, vet)]
                 for lat in man],
    }
    truoc = [ten_theo_id[b] for b in bai.get('before') or [] if b in ten_theo_id]
    step_1['context'] = {
        'level': bai['level'],
        'prereq': ', '.join(truoc) if truoc else 'Bắt đầu tại đây',
    }

    noi_dung: dict = {
        'schema': 'studio-lesson/v2',
        'title': tieu_de,
        'subtitle': phu_de,
        'source': {
            'kind': 'python-da',
            'filename': f'course.json#{ma}',
            'parser': 'pe-da/build',
            'importedAt': IMPORTED_AT,
            'slides': nguon_cua(bai),
        },
        'step_1': step_1,
    }
    if trac_nghiem or luyen:
        noi_dung['step_2'] = {}
        if trac_nghiem:
            noi_dung['step_2']['mcq'] = trac_nghiem
        if luyen:
            noi_dung['step_2']['practice'] = luyen
    ly_do_bt = ''
    if bai_tap:
        s4, ly_do_bt = bai_tap_cua(bai_tap, mode, ly_do_bai, tuple(chay_duoc))
        if s4:
            noi_dung['step_4'] = s4
    if 'step_4' not in noi_dung:
        noi_dung['step_4'] = dung_sandbox(mode, ly_do_bai, chay_duoc, chan)

    if khai_du_lieu:
        noi_dung['step_4']['dataFiles'] = list(khai_du_lieu['files'])

    return {
        'lesson_code': ma,
        'sort_order': thu_tu,
        'module': module_ten,
        'title': tieu_de,
        'subtitle': phu_de,
        'estimated_minutes': phut,
        'xp_reward': xp_cua(phut),
        'content_json': noi_dung,
        '_mode': mode,
        '_blocked': [{'block': i, 'reason': r} for i, r in chan],
        **({'_du_lieu': {'files': list(khai_du_lieu['files']),
                         'blocks': chi_so_du_lieu}} if khai_du_lieu else {}),
        '_so_mcq': len(trac_nghiem),
        '_bai_tap': ('cham' if noi_dung['step_4'].get('tests')
                     else (f'khong: {ly_do_bt}' if ly_do_bt else 'khong co')),
        '_vet': vet_bao_cao,
    }


def dung_sandbox(mode: str, ly_do: str, chay_duoc: list[str],
                 chan: list[tuple[int, str]]) -> dict:
    if mode == 'local':
        return {
            'task': {
                'title': 'Chạy trên máy của bạn',
                'body': f'Bài này không chạy được trong trình duyệt: {ly_do_cho_nguoi_hoc(ly_do)}. '
                        'Mở Python trên máy rồi gõ lại các đoạn code ở trên.',
            },
            'procedure': [
                'Mở terminal tại thư mục làm việc của bạn.',
                'Tạo môi trường: py -m venv .venv',
                'Cài thư viện bài cần: .venv\\Scripts\\python -m pip install <tên gói>',
                'Lưu đoạn code vào một file .py rồi chạy: .venv\\Scripts\\python ten_file.py',
            ],
        }

    than = ('Ô này chạy Python ngay trong trình duyệt. Code của bài đã có sẵn — '
            'sửa số liệu, thêm print() rồi chạy lại để xem kết quả đổi thế nào.')
    if mode == 'mixed':
        than += (f' {len(chan)} đoạn trong bài không chạy được ở đây ({ly_do_cho_nguoi_hoc(chan[0][1])}) '
                 'nên không nằm trong ô này.')
    ra: dict = {
        'task': {'title': 'Chạy thử', 'body': than},
        'starterCode': noi_code(chay_duoc),
    }
    goi = goi_can_tai(chay_duoc)
    if goi:
        ra['packages'] = goi
    if mode == 'mixed':
        ra['env'] = f'{len(chan)} đoạn phải chạy bằng Python trên máy: {ly_do_cho_nguoi_hoc(chan[0][1])}.'
    return ra


def noi_code(codes: list[str]) -> str:
    if len(codes) == 1:
        return codes[0].rstrip() + '\n'
    phan = []
    for i, code in enumerate(codes, 1):
        phan.append(f'# ── Đoạn {i} ──\n{code.rstrip()}')
    return '\n\n'.join(phan) + '\n'


ANH_NGUON = Path('C:/Users/sonkh/Downloads/python-da-share/python-da/visuals')
ANH_DICH = HERE.parent.parent / 'frontend' / 'public' / 'static' / 'da'


def chep_anh(can: set[str]) -> tuple[int, list[str]]:
    if not ANH_NGUON.is_dir():
        co_san = {p.name for p in ANH_DICH.glob('*.png')} if ANH_DICH.is_dir() else set()
        return len(can & co_san), sorted(can - co_san)
    ANH_DICH.mkdir(parents=True, exist_ok=True)
    for cu in ANH_DICH.iterdir():
        if cu.name not in can:
            cu.unlink()
    chep, thieu = 0, []
    for ten in sorted(can):
        if not ten.lower().endswith('.png'):
            thieu.append(f'{ten} (không phải PNG — xem chú thích ở khoi_doc)')
            continue
        nguon = ANH_NGUON / ten
        if nguon.is_file():
            (ANH_DICH / ten).write_bytes(nguon.read_bytes())
            chep += 1
        else:
            thieu.append(ten)
    return chep, thieu


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--check', action='store_true', help='chỉ kiểm, không ghi file')
    args = ap.parse_args()

    du_lieu = json.loads(SOURCE.read_text(encoding='utf-8'))
    bai_theo_id = {b['id']: b for b in du_lieu['lessons']}
    bai_tap_theo_ma: dict[str, dict] = {}
    mcq_theo_ma: dict[str, dict] = {}
    if PRACTICE.is_file():
        for l in json.loads(PRACTICE.read_text(encoding='utf-8'))['lessons']:
            if l.get('exercises'):
                bai_tap_theo_ma[l['id']] = l['exercises'][-1]
            for a in l.get('mcq') or []:
                mcq_theo_ma[l['id']] = a
                break
    ten_theo_id = {b['id']: f'{b["id"]} · {b["title"]}' for b in du_lieu['lessons']}
    vet_theo_ma = nap_vet()

    bai_ra: list[dict] = []
    modules: list[dict] = []
    thu_tu = 0
    for so, nhom in enumerate(du_lieu['groups'], 1):
        ten_module = f'M{so} · {nhom["title"]}'
        trong_module = []
        for ma in nhom['ids']:
            thu_tu += 1
            b = dung_bai(bai_theo_id[ma], thu_tu, so, ten_module, ten_theo_id,
                         bai_tap_theo_ma.get(ma), mcq_theo_ma.get(ma),
                         vet_theo_ma.get(ma))
            bai_ra.append(b)
            trong_module.append(b['title'])
        modules.append({'title': ten_module, 'lessons': trong_module})

    so_do_phat = sum(1 for b in bai_ra
                     for lat in b['content_json']['step_1']['read']
                     for k in lat if k['type'] == 'diagram')
    if so_do_phat != len(SO_DO_DOC):
        print(f'LỖI: SO_DO_DOC khai {len(SO_DO_DOC)} sơ đồ nhưng phát ra '
              f'{so_do_phat} — có khoá không trúng khối code nào '
              f'(mã bài sai, hoặc chỉ số khối lệch).')
        return 1

    co_ca_cham = [b for b in bai_ra if b['content_json']['step_4'].get('tests')]
    co_vi_du = [b for b in co_ca_cham
                if (b['content_json']['step_4'].get('task') or {}).get('io')]
    khong_ly_do = []
    for b in co_ca_cham:
        if b in co_vi_du:
            continue
        ly_do = b['content_json']['step_4'].get('_ly_do_io')
        if ly_do:
            print(f'  ô ví dụ bỏ qua: {b["lesson_code"]} — {ly_do}')
        else:
            khong_ly_do.append(b['lesson_code'])
    if khong_ly_do:
        print(f'LỖI: {len(khong_ly_do)} bài có ca chấm nhưng KHÔNG có ô ví dụ '
              f'đầu vào/đầu ra và cũng không nói được vì sao: '
              f'{sorted(khong_ly_do)} — `vi_du_io` đang hỏng.')
        return 1
    for b in bai_ra:
        b['content_json']['step_4'].pop('_ly_do_io', None)
    for b in co_vi_du:
        vd = b['content_json']['step_4']['task']['io']
        nhan = [r['label'] for r in vd]
        if len(set(nhan)) != len(nhan):
            print(f'LỖI: {b["lesson_code"]}: task.io có nhãn trùng {nhan}')
            return 1

    phat_du_lieu = {b['lesson_code']: b['content_json']['step_4'].get('dataFiles')
                    for b in bai_ra if b['content_json']['step_4'].get('dataFiles')}
    if set(phat_du_lieu) != set(KHOI_DU_LIEU):
        print(f'LỖI: KHOI_DU_LIEU khai {sorted(KHOI_DU_LIEU)} nhưng bản dựng '
              f'phát khai báo file cho {sorted(phat_du_lieu)} — mã bài sai.')
        return 1
    for ma_bai, ten_files in sorted(phat_du_lieu.items()):
        for ten in ten_files:
            if not TEN_FILE_DU_LIEU.match(ten):
                print(f'LỖI: {ma_bai} khai file dữ liệu "{ten}" — tên phải khớp '
                      f'{TEN_FILE_DU_LIEU.pattern} (tên trơn, chữ thường, .csv).')
                return 1
            if not (DU_LIEU_DICH / ten).is_file():
                print(f'LỖI: {ma_bai} khai file dữ liệu "{ten}" nhưng '
                      f'{DU_LIEU_DICH / ten} không có — worker sẽ nhận 404 '
                      f'({DU_LIEU_URL}{ten}).')
                return 1

    loi_vet = [m for b in bai_ra for m in b['_vet']['loi']]
    vet_can = sum(b['_vet']['can'] for b in bai_ra)
    vet_bo = sum(b['_vet']['bo'] for b in bai_ra)
    vet_co = sum(b['_vet']['co'] for b in bai_ra)
    vet_phat = sum(1 for b in bai_ra
                   for lat in b['content_json']['step_1']['read']
                   for k in lat if k.get('trace'))
    mo_ta_vet = (f'bảng từng bước: {vet_co} vết / {vet_can} khối đủ điều kiện '
                 f'({vet_bo} khối khâu sinh bỏ qua)')
    print(mo_ta_vet)
    if loi_vet or vet_phat != vet_co or vet_co + vet_bo != vet_can:
        for m in loi_vet[:20]:
            print(f'LỖI: {m}', file=sys.stderr)
        if len(loi_vet) > 20:
            print(f'… và {len(loi_vet) - 20} lỗi nữa', file=sys.stderr)
        if vet_phat != vet_co:
            print(f'LỖI: đếm được {vet_co} vết nhưng phát ra {vet_phat} khối có '
                  f'`trace` — bản đồ id() lệch', file=sys.stderr)
        if vet_co + vet_bo != vet_can:
            print(f'LỖI: {vet_co} + {vet_bo} ≠ {vet_can} khối đủ điều kiện',
                  file=sys.stderr)
        return 1

    tong_phut = sum(b['estimated_minutes'] for b in bai_ra)
    dem_mode: dict[str, int] = {}
    for b in bai_ra:
        dem_mode[b['_mode']] = dem_mode.get(b['_mode'], 0) + 1

    print(f'{len(bai_ra)} bài · {len(modules)} module · '
          f'{tong_phut} phút ≈ {tong_phut / 60:.1f} giờ')
    print('chạy được:', ', '.join(f'{k}={v}' for k, v in sorted(dem_mode.items())))
    print('màn đọc:', sum(len(b['content_json']['step_1']['read']) for b in bai_ra),
          '· câu luyện tập:',
          sum(len(b['content_json'].get('step_2', {}).get('practice', [])) for b in bai_ra))

    if args.check:
        return 0

    OUT.mkdir(exist_ok=True)
    (OUT / 'lessons').mkdir(exist_ok=True)
    for cu in (OUT / 'lessons').glob('*.json'):
        cu.unlink()
    for b in bai_ra:
        ten = f'{b["sort_order"]:03d}-{b["lesson_code"]}.json'
        (OUT / 'lessons' / ten).write_text(
            json.dumps(b, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

    (OUT / 'lessons.json').write_text(
        json.dumps({'course_id': COURSE_ID, 'lessons': bai_ra},
                   ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

    giao_trinh = {
        'requirements': [
            'Học bằng cách đọc lời giảng, đọc code kèm kết quả rồi tự chạy lại và sửa',
            'Không cần biết Python trước: bài PY01 bắt đầu từ một phép cộng',
            f'{dem_mode.get("pyodide", 0)} bài chạy được ngay trong trình duyệt; '
            f'{dem_mode.get("local", 0) + dem_mode.get("mixed", 0)} bài cần Python 3.12 trên máy '
            '(Tkinter, tiến trình, đa luồng, seaborn, plotly)',
            'Bài numpy/pandas/matplotlib tải thêm thư viện ở lần mở đầu tiên (vài MB)',
        ],
        'skills': [
            'Python nền tảng: biến, điều kiện, vòng lặp, collection, hàm và file',
            'NumPy: array, shape, index, slice, phép toán theo phần tử và theo trục',
            'pandas: đọc dữ liệu, chọn lọc, nhóm, nối bảng và quy trình phân tích',
            'Trực quan hoá: Matplotlib, seaborn, Plotly và dashboard',
            'OOP, module, lưu trữ dữ liệu và sqlite3',
            'Hệ điều hành: tiến trình, đa luồng, multiprocessing và shell',
            'Tkinter: từ form nhỏ tới màn hình nhận đơn tại quầy',
            'Thực hành: nhận một bộ số liệu của người khác, kiểm giấy phép và '
            'đơn vị, đối chiếu rồi giao báo cáo',
        ],
        'modules': modules,
    }
    (OUT / 'curriculum-python-advanced.json').write_text(
        json.dumps(giao_trinh, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    can_anh = {k['src'].rsplit('/', 1)[-1]
               for b in bai_ra for lat in b['content_json']['step_1']['read']
               for k in lat if k['type'] == 'figure'}
    chep, thieu = chep_anh(can_anh)
    print(f'ảnh: {chep}/{len(can_anh)} chép sang {ANH_DICH}')
    if thieu:
        print('THIẾU ảnh (bài sẽ trỏ vào hình không có):', ', '.join(thieu), file=sys.stderr)

    print(f'✓ ghi vào {OUT}')
    return 1 if thieu else 0


if __name__ == '__main__':
    sys.exit(main())
