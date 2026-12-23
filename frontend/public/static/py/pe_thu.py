# "Thử cho hỏng": tự tìm một đầu vào NHỎ NHẤT làm đoạn mã trước mặt hỏng, rồi đưa đúng đầu vào đó cho người học.
#
# Chạy trong worker của /ide (Pyodide), không máy chủ, không AI. Chỉ dùng thư viện chuẩn.
#
# VÌ SAO KHÔNG PHẢI "MÁY BIẾT MÃ ĐÚNG HAY SAI". Không ai suy ra được ý định từ mã. Bộ này chỉ báo những chuyện nó đo được:
#   loi        mã ném lỗi với đầu vào này, trong khi chạy được với đầu vào khác cùng loại
#   lau        mã chạy mãi không xong
#   quen-tra   hàm trả giá trị ở nhánh này mà không trả gì ở nhánh kia
#   nho        gọi hai lần cùng một đầu vào ra hai kết quả (list mặc định dùng chung, biến toàn cục)
#   khac       lệch với bản mẫu (chỉ trong dự án nhỏ, nơi có bản mẫu)
#   vi-du      kết quả khác điều người học đã nói
#
# Không thấy chuyện nào thì máy HỎI (trường `hoi`): "theo bạn, qua_mon(5) phải ra gì?". Người học nói thế nào là đúng, máy chọn
# CHỖ ĐÁNG HỎI: nó sửa thử từng chi tiết nhỏ trong chính đoạn mã (> thành >=, 5 thành 6, bỏ một dòng) rồi lấy đầu vào nào tách
# được nhiều bản sửa thử nhất. Xem phần "chọn câu hỏi".
# Câu chữ cho người học nằm ở src/lib/thu-hong/loi-noi.ts; ở đây chỉ trả dữ liệu.
#
# Ba kiểu chương trình người mới hay viết đều thử được: có hàm · hỏi bằng input() · chỉ có vài biến gán sẵn ở đầu.
#
# VÌ SAO ĐẾM BƯỚC BẰNG CÁCH CHÈN VÀO CÂY CÚ PHÁP: Pyodide không có signal.setitimer, và worker đang chạy thì không nghe được
# thông điệp nào, nên một `while True` trong lượt thử thứ 40 sẽ giết cả 39 lượt trước. Lời gọi đếm nằm ở DÒNG ĐẦU thân vòng
# lặp, ngoài mọi `try` của người học, nên `except:` trần không nuốt được nó; chỗ nào nuốt được (try bọc cả vòng lặp) thì cờ
# `qua` vẫn còn sau khi hàm trả về. Hai thứ bộ đếm bó tay: một lời gọi C không bao giờ xong (`sum(itertools.count())`) và một
# phép nhân số khổng lồ. Vì thế trước MỖI lượt, `_pe_bao_` báo ra ngoài đang thử gì; trang tự cắt worker và vẫn nói được đầu vào.
import ast
import builtins
import contextlib
import copy
import io
import itertools
import json
import math
import random
import re
import sys
import time
from collections import Counter

BUOC_MOI_LUOT = 20000
GIAY_MOI_LUOT = 0.5
GIAY_TIM = 2.2
GIAY_THU_GON = 0.6
GIAY_HOI = 1.0
GIAY_TONG = 5
SO_LUOT = 400
TEP = 'main.py'
_SO = ('int', 'so')
_GOI_NGOAI = {'js', 'pyodide', 'pyodide_js', 'urllib', 'requests', 'http', 'socket', 'httpx', 'aiohttp', 'subprocess', 'threading',
              'multiprocessing', 'tkinter', 'turtle', 'pygame'}

_BAT_DINH = {'random', 'time', 'datetime', 'secrets', 'uuid', 'os', 'numpy.random'}
_HAM_GOC = vars(builtins)
_GOC = dict(_HAM_GOC)
HET_BO_NHO = 0


def _pe_bao_(_):
    """ide.worker.js thay bằng hàm gửi đầu vào sắp thử ra trang."""


def ngoai_ten(cay):
    ra = set()
    for n in ast.walk(cay):
        if isinstance(n, ast.Import):
            ra |= {a.name for a in n.names}
        elif isinstance(n, ast.ImportFrom):
            ra.add(n.module or '')
        elif isinstance(n, ast.Attribute) and n.attr == 'random':
            ra.add('numpy.random')
    return ra


class _QuaBuoc(BaseException):
    """Kế thừa BaseException để `except Exception` của người học không bắt nhầm."""


class _HetNhap(BaseException):
    pass


# ---------------------------------------------------------------- chèn bộ đếm

class _ChenDem(ast.NodeTransformer):
    def _goi(self, nut):
        return ast.copy_location(ast.Call(ast.Name('_pe_buoc_', ast.Load()), [], []), nut)

    def _vong(self, nut):
        self.generic_visit(nut)
        nut.body.insert(0, ast.copy_location(ast.Expr(self._goi(nut)), nut))
        return nut

    visit_For = visit_While = visit_AsyncFor = _vong

    def _ham(self, nut):
        self.generic_visit(nut)
        cho = 1 if ast.get_docstring(nut, clean=False) is not None else 0
        nut.body.insert(cho, ast.copy_location(ast.Expr(self._goi(nut)), nut))
        return nut

    visit_FunctionDef = visit_AsyncFunctionDef = _ham

    def _cat(self, nut):
        return ast.copy_location(ast.Expr(ast.copy_location(ast.Call(ast.Name('_pe_cat_', ast.Load()), [], []), nut)), nut)

    def visit_ExceptHandler(self, nut):
        self.generic_visit(nut)
        nut.body.insert(0, self._cat(nut.body[0]))
        return nut

    def visit_Try(self, nut):
        self.generic_visit(nut)
        if nut.finalbody:
            nut.finalbody.insert(0, self._cat(nut.finalbody[0]))
        return nut

    visit_TryStar = visit_Try

    def visit_comprehension(self, nut):
        self.generic_visit(nut)
        nut.ifs.insert(0, self._goi(nut.target))
        return nut


# ---------------------------------------------------------------- suy kiểu đầu vào

_CHUOI_M = set('upper lower strip split startswith endswith isdigit isalpha replace join title capitalize find isupper '
               'islower isspace isalnum swapcase lstrip rstrip casefold zfill splitlines isnumeric encode ljust rjust center '
               'partition rfind'.split())
_LIST_M = set('append sort extend insert remove reverse'.split())
_DICT_M = set('items keys values get setdefault'.split())
_SET_M = set('add union intersection difference issubset issuperset discard'.split())
_SO_F = set('range abs round pow divmod chr bin hex'.split())
_LAP_F = set('enumerate list set tuple reversed zip any all map filter iter'.split())
_TEN_CHUOI = set('s st text chuoi cau tu word ten name van_ban email ho_ten ky_tu mat_khau password chu xau url ma'.split())
_TEN_LIST = set('ds lst arr nums numbers list_ mang day diem_so values items data danh_sach xs a_list scores'.split())
_CHU_DON = set('c ch char ky_tu chu kt'.split())


def _gop(a, b):
    """Gộp hai kiểu thấy ở hai chỗ. 'gi' = chưa biết."""
    if a == b or b == 'gi':
        return a
    if a == 'gi':
        return b
    if a in _SO and b in _SO:
        return 'so'
    if isinstance(a, list) and isinstance(b, list) and {a[0], b[0]} == {'dict', 'ban_ghi'}:
        # Lời gọi mẫu cho thấy một dict, còn thân hàm đọc đúng vài khoá viết sẵn: đó là bản ghi, thiếu khoá là đưa sai chứ không phải mã hỏng.
        d, r = (a, b) if a[0] == 'dict' else (b, a)
        return ['ban_ghi', {k: _gop(x, d[2]) for k, x in r[1].items()}]
    if isinstance(a, list) and isinstance(b, list) and a[0] == b[0]:
        if a[0] in ('list', 'set'):
            return [a[0], _gop(a[1], b[1])]
        if a[0] == 'dict':
            return ['dict', _gop(a[1], b[1]), _gop(a[2], b[2])]
        if a[0] == 'tuple' and len(a[1]) == len(b[1]):
            return ['tuple', [_gop(x, y) for x, y in zip(a[1], b[1])]]
        if a[0] == 'ban_ghi':
            return ['ban_ghi', {k: _gop(a[1].get(k, 'gi'), b[1].get(k, 'gi')) for k in {**a[1], **b[1]}}]
    return a


def _kieu_gt(v):
    """Kiểu của một giá trị có thật (lời gọi mẫu, biến gán sẵn, giá trị mặc định)."""
    if isinstance(v, bool):
        return 'bool'
    if isinstance(v, int):
        return 'int'
    if isinstance(v, float):
        return 'so'
    if isinstance(v, str):
        return 'str'
    if isinstance(v, (list, set, frozenset)):
        k = 'gi'
        for x in v:
            k = _gop(k, _kieu_gt(x))
        return ['list' if isinstance(v, list) else 'set', k]
    if isinstance(v, tuple):
        return ['tuple', [_kieu_gt(x) for x in v]]
    if isinstance(v, dict):
        if v and all(isinstance(x, str) for x in v) and len({str(_kieu_gt(x)) for x in v.values()}) > 1:
            return ['ban_ghi', {k: _kieu_gt(x) for k, x in v.items()}]
        a = b = 'gi'
        for k, x in v.items():
            a, b = _gop(a, _kieu_gt(k)), _gop(b, _kieu_gt(x))
        return ['dict', a, b]
    return 'gi'


def _hang(nut, cha=None):
    """Giá trị nếu nút là một hằng viết sẵn, không thì None (bọc trong tuple để phân biệt với hằng None)."""
    try:
        return (ast.literal_eval(nut),)
    except (ValueError, TypeError, SyntaxError, MemoryError, RecursionError):
        return None


class _Suy:
    def __init__(self, cay):
        self.cay = cay
        self.cha = {con: nut for nut in ast.walk(cay) for con in ast.iter_child_nodes(nut)}
        self.ham = {n.name: n for n in cay.body if isinstance(n, ast.FunctionDef)}
        self.gan_dau = {}
        for n in cay.body:
            if isinstance(n, ast.Assign) and len(n.targets) == 1 and isinstance(n.targets[0], ast.Name):
                h = _hang(n.value)
                if h:
                    self.gan_dau.setdefault(n.targets[0].id, h[0])

    def tham_so(self, ham):
        """[(tên, kiểu, giá trị mẫu)] cho các tham số bắt buộc và các tham số có mặc định đơn giản."""
        a = ham.args
        ten = [x for x in a.posonlyargs + a.args]
        md = [None] * (len(ten) - len(a.defaults)) + list(a.defaults)
        mau = self._loi_goi(ham.name, len(ten))
        ra = []
        for i, (x, d) in enumerate(zip(ten, md)):
            k = self._chu_thich(x.annotation)
            for m in mau.get(i, []):
                k = _gop(k, _kieu_gt(m))
            if d is not None:
                h = _hang(d)
                if h and h[0] is not None:
                    k = _gop(k, _kieu_gt(h[0]))
            k = _gop(k, self.tu_dung(ham, x.arg, set()))
            if k == 'gi':
                k = _doan_ten(x.arg)
            ra.append({'ten': x.arg, 'kieu': _lap_day(k, x.arg), 'mau': mau.get(i, []), 'mac_dinh': d is not None})
        return ra

    def _loi_goi(self, ten, n):
        ra = {}
        for g in ast.walk(self.cay):
            if isinstance(g, ast.Call) and isinstance(g.func, ast.Name) and g.func.id == ten:
                for i, a in enumerate(g.args[:n]):
                    h = _hang(a)
                    if not h and isinstance(a, ast.Name) and a.id in self.gan_dau:
                        h = (self.gan_dau[a.id],)
                    if h:
                        ra.setdefault(i, []).append(h[0])
        return ra

    def loi_goi_du(self, ten):
        ra = []
        for g in ast.walk(self.cay):
            if isinstance(g, ast.Call) and isinstance(g.func, ast.Name) and g.func.id == ten and not g.keywords:
                h = [_hang(a) or ((self.gan_dau[a.id],) if isinstance(a, ast.Name) and a.id in self.gan_dau else None) for a in g.args]
                if h and all(h):
                    ra.append([x[0] for x in h])
        return ra

    def _chu_thich(self, nut):
        if nut is None:
            return 'gi'
        if isinstance(nut, ast.Constant) and isinstance(nut.value, str):
            try:
                nut = ast.parse(nut.value, mode='eval').body
            except SyntaxError:
                return 'gi'
        if isinstance(nut, ast.Name):
            return {'int': 'int', 'float': 'so', 'str': 'str', 'bool': 'bool', 'list': ['list', 'gi'], 'dict': ['dict', 'gi', 'gi'],
                    'set': ['set', 'gi'], 'List': ['list', 'gi'], 'Dict': ['dict', 'gi', 'gi']}.get(nut.id, 'gi')
        if isinstance(nut, ast.Subscript) and isinstance(nut.value, ast.Name):
            t = nut.value.id.lower()
            trong = nut.slice.elts if isinstance(nut.slice, ast.Tuple) else [nut.slice]
            if t in ('list', 'sequence', 'iterable'):
                return ['list', self._chu_thich(trong[0])]
            if t == 'set':
                return ['set', self._chu_thich(trong[0])]
            if t == 'dict' and len(trong) == 2:
                return ['dict', self._chu_thich(trong[0]), self._chu_thich(trong[1])]
            if t == 'tuple':
                return ['tuple', [self._chu_thich(x) for x in trong]]
        return 'gi'

    def tu_dung(self, vung, ten, da):
        """Kiểu của tham số `ten`, đọc từ CÁCH nó được dùng trong `vung`."""
        if (id(vung), ten) in da or len(da) > 12:
            return 'gi'
        da = da | {(id(vung), ten)}
        return self._doc(vung, lambda n: isinstance(n, ast.Name) and n.id == ten, ten, da, 0)

    def _doc(self, vung, khop, ten, da, sau):
        if sau > 3:
            return 'gi'
        cha, phieu, khoa = self.cha, Counter(), {}
        ptu_ten, ptu_nut, cap, dkhoa = set(), [], [], []
        lam_tron = False
        cung = set()  # biến khác giữ cùng một vật: b = sorted(ds), b = ds[1:]
        nut_vung = [n for n in ast.walk(vung)]

        def la(n):
            return khop(n) or (isinstance(n, ast.Name) and n.id in cung)

        def boc(n):  # sorted(X), list(X), X[1:], X.copy() vẫn là "X" về mặt phần tử
            if la(n):
                return True
            if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in ('sorted', 'list', 'reversed', 'set') and n.args:
                return boc(n.args[0])
            if isinstance(n, ast.Subscript) and isinstance(n.slice, ast.Slice):
                return boc(n.value)
            return isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute) and n.func.attr == 'copy' and boc(n.func.value)

        for n in nut_vung:
            if isinstance(n, ast.Assign) and len(n.targets) == 1 and isinstance(n.targets[0], ast.Name) and not la(n.value) and boc(n.value):
                cung.add(n.targets[0].id)

        def lap(iter_, dich):
            if boc(iter_):
                phieu['lap'] += 1
                if isinstance(dich, ast.Name):
                    ptu_ten.add(dich.id)
                elif isinstance(dich, ast.Tuple) and all(isinstance(e, ast.Name) for e in dich.elts):
                    cap.append([e.id for e in dich.elts])
            elif isinstance(iter_, ast.Call) and isinstance(iter_.func, ast.Name) and iter_.func.id == 'enumerate' and iter_.args \
                    and boc(iter_.args[0]) and isinstance(dich, ast.Tuple) and len(dich.elts) == 2:
                lap(iter_.args[0], dich.elts[1])
            elif isinstance(iter_, ast.Call) and isinstance(iter_.func, ast.Attribute) and boc(iter_.func.value):
                if iter_.func.attr == 'items' and isinstance(dich, ast.Tuple) and len(dich.elts) == 2 \
                        and all(isinstance(e, ast.Name) for e in dich.elts):
                    dkhoa.append([e.id for e in dich.elts])
                elif iter_.func.attr == 'values' and isinstance(dich, ast.Name):
                    dkhoa.append([None, dich.id])

        for n in nut_vung:
            if isinstance(n, (ast.For, ast.comprehension)):
                lap(n.iter, n.target)
            if isinstance(n, ast.Assign) and len(n.targets) == 1 and isinstance(n.targets[0], ast.Name) \
                    and isinstance(n.value, ast.Subscript) and la(n.value.value) and not isinstance(n.value.slice, ast.Slice) \
                    and not (isinstance(n.value.slice, ast.Constant) and isinstance(n.value.slice.value, str)):
                ptu_ten.add(n.targets[0].id)
            if not la(n):
                continue
            p = cha.get(n)
            if isinstance(p, ast.Attribute):
                m = p.attr
                phieu['str' if m in _CHUOI_M else 'list' if m in _LIST_M else 'dict' if m in _DICT_M else 'set' if m in _SET_M else '?'] += 3
            elif isinstance(p, ast.Call) and n in p.args:
                f = p.func
                if isinstance(f, ast.Name):
                    if f.id in ('sum', 'max', 'min', 'sorted') and len(p.args) == 1:
                        phieu['lap'] += 2
                        if f.id == 'sum':
                            phieu['lapso'] += 1
                    elif f.id in ('max', 'min'):
                        phieu['int'] += 1
                    elif f.id == 'len':
                        phieu['dai'] += 1
                    elif f.id in _SO_F:
                        phieu['so' if f.id in ('abs', 'round') else 'int'] += 2
                    elif f.id == 'ord':
                        phieu['str'] += 2
                    elif f.id == 'isinstance' and len(p.args) == 2:
                        k = self._chu_thich(p.args[1])
                        if k != 'gi':
                            return k
                    elif f.id in _LAP_F:
                        phieu['lap'] += 1
                    elif f.id in self.ham and isinstance(n, ast.Name):
                        g = self.ham[f.id]
                        i = p.args.index(n)
                        if i < len(g.args.args):
                            k = self.tu_dung(g, g.args.args[i].arg, da)
                            if k != 'gi':
                                return k
                elif isinstance(f, ast.Attribute):
                    if f.attr == 'join':
                        phieu['lapchu'] += 2
                    elif isinstance(f.value, ast.Name) and f.value.id == 'math':
                        phieu['so'] += 2
            elif isinstance(p, ast.Subscript) and p.value is n:
                if isinstance(p.slice, ast.Constant) and isinstance(p.slice.value, str):
                    khoa.setdefault(p.slice.value, []).append(p)
                else:
                    phieu['day'] += 1
                    if not isinstance(p.slice, ast.Slice):
                        ptu_nut.append(p)
            elif isinstance(p, ast.BinOp):
                kia = p.right if p.left is n else p.left
                h = _hang(kia)
                chuoi = (h and isinstance(h[0], str)) or isinstance(kia, ast.JoinedStr)
                if isinstance(p.op, ast.Add) and not chuoi:  # kq + t + ", ": dấu phẩy nằm ở phép cộng bên ngoài
                    dinh = p
                    while isinstance(cha.get(dinh), ast.BinOp) and isinstance(cha[dinh].op, ast.Add):
                        dinh = cha[dinh]
                    ve = [dinh]
                    while ve:
                        x = ve.pop()
                        if isinstance(x, ast.BinOp) and isinstance(x.op, ast.Add):
                            ve += [x.left, x.right]
                        elif isinstance(x, ast.JoinedStr) or isinstance(getattr(x, 'value', None), str) or (
                                isinstance(x, ast.Name) and x is not n and self._dich_cong(vung, x) == 'str'):
                            chuoi = True
                if chuoi:
                    if isinstance(p.op, ast.Mult):
                        phieu['int'] += 2
                    elif isinstance(p.op, ast.Add):
                        phieu['str'] += 2
                elif isinstance(p.op, (ast.Mod, ast.FloorDiv)):
                    phieu['int'] += 2
                elif h and isinstance(h[0], (int, float)):
                    phieu['so' if isinstance(h[0], float) or isinstance(p.op, ast.Div) else 'int'] += 2
                elif isinstance(p.op, (ast.Div, ast.Pow, ast.Sub, ast.Mult)):
                    phieu['so' if isinstance(p.op, ast.Div) else 'int'] += 1
            elif isinstance(p, ast.UnaryOp) and isinstance(p.op, ast.USub):
                phieu['int'] += 1
            elif isinstance(p, ast.AugAssign) and p.value is n:
                k = self._dich_cong(vung, p.target)
                if k:
                    phieu[k] += 2
            elif isinstance(p, ast.Compare):
                ve = [p.left] + p.comparators
                i = ve.index(n)
                for j in (i - 1, i + 1):
                    if not 0 <= j < len(ve):
                        continue
                    op = p.ops[min(i, j)]
                    h = _hang(ve[j])
                    if isinstance(op, (ast.In, ast.NotIn)):
                        if i > j:
                            phieu['lap'] += 1
                            if h and isinstance(h[0], str):
                                phieu['trong_chu'] += 1
                        elif h and isinstance(h[0], str):
                            phieu['str'] += 2
                            lam_tron = True
                        elif h and isinstance(h[0], (list, tuple, set)) and h[0]:
                            phieu[str(_kieu_gt(next(iter(h[0]))))] += 2
                    elif h and h[0] is not None:
                        k = _kieu_gt(h[0])
                        if k in ('int', 'so', 'str', 'bool'):
                            phieu[k] += 2
                            if k == 'str' and len(h[0]) == 1:
                                lam_tron = True
                        elif isinstance(k, list):
                            phieu['lap'] += 1
            elif isinstance(p, ast.FormattedValue) and p.format_spec is not None:
                spec = ''.join(str(x.value) for x in p.format_spec.values if isinstance(x, ast.Constant))
                if spec[-1:] in ('f', 'd', ',', '%'):
                    phieu['so' if spec[-1:] != 'd' else 'int'] += 1

        def con(ten_con, nut=()):
            ten_con = {t for t in ten_con if t}
            ds = set(map(id, nut))
            return self._doc(vung, lambda x: (isinstance(x, ast.Name) and x.id in ten_con) or id(x) in ds,
                             next(iter(ten_con), ''), da, sau + 1)

        self._mot_chu = lam_tron
        if khoa and phieu['dict'] == 0:
            return ['ban_ghi', {k: con((), v) for k, v in khoa.items()}]
        if dkhoa or phieu['dict'] > phieu['str']:
            k = v = 'gi'
            for a, b in dkhoa:
                k, v = _gop(k, con({a}) if a else 'gi'), _gop(v, con({b}))
            return ['dict', k, v]
        if phieu['str'] and phieu['str'] >= phieu['int'] + phieu['so']:
            return 'str'
        if phieu['set'] > phieu['list']:
            return ['set', 'gi']
        chua = phieu['lap'] + phieu['list'] + phieu['day'] + phieu['lapso'] + phieu['lapchu']
        if chua or (phieu['dai'] and not phieu['int'] and not phieu['so']):
            if cap:
                return ['list', ['tuple', [con({t}) for t in cap[0]]]]
            self._mot_chu = False
            k = con(ptu_ten, ptu_nut) if ptu_ten or ptu_nut else 'gi'
            mot_chu, self._mot_chu = self._mot_chu, False
            if phieu['lapchu']:
                k = 'str'
            goc = ten.lower().rstrip('0123456789')
            if phieu['list'] == 0 and (mot_chu or phieu['trong_chu'] or ptu_ten & _CHU_DON or (k in ('gi', 'str') and goc in _TEN_CHUOI)):
                return 'str'
            if k == 'gi' and phieu['lapso']:
                k = 'so'
            return ['list', k]
        if phieu['int'] or phieu['so']:
            return 'so' if phieu['so'] and phieu['so'] >= phieu['int'] else 'int'
        return 'bool' if phieu['bool'] else 'gi'

    def _dich_cong(self, vung, dich):
        """`tong += x`: x cùng loại với giá trị đầu của `tong`."""
        if not isinstance(dich, ast.Name):
            return 'int'
        for n in ast.walk(vung):
            if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == dich.id for t in n.targets):
                h = _hang(n.value)
                if h:
                    k = _kieu_gt(h[0])
                    return k if isinstance(k, str) else 'lap'
        return 'int'


def _doan_ten(ten):
    goc = ten.lower().rstrip('0123456789')
    if goc in _TEN_CHUOI or goc.startswith(('chuoi', 'ten_', 'cau_', 'ho_')):
        return 'str'
    if goc in _TEN_LIST or goc.startswith(('ds_', 'danh_sach', 'list_', 'mang_', 'day_')):
        return ['list', 'gi']
    return 'gi'


def _lap_day(k, ten='', sau=0):
    """Chỗ còn chưa biết thì lấy số nguyên: đó là thứ người mới dùng nhiều nhất, và sai thì vòng dò kiểu bên dưới sửa lại."""
    if k == 'gi':
        return 'gi' if sau == 0 else 'int'
    if isinstance(k, str):
        return k
    if k[0] in ('list', 'set'):
        return [k[0], _lap_day(k[1], '', sau + 1)]
    if k[0] == 'dict':
        return ['dict', 'str' if k[1] == 'gi' else _lap_day(k[1], '', sau + 1), _lap_day(k[2], '', sau + 1)]
    if k[0] == 'tuple':
        return ['tuple', [_lap_day(x, '', sau + 1) for x in k[1]]]
    return ['ban_ghi', {a: _lap_day(b, '', sau + 1) for a, b in k[1].items()}]


# ---------------------------------------------------------------- sinh đầu vào

class _Kho:
    """Hằng số nhặt từ chính đoạn mã. `if diem >= 8` thì 7, 8, 9 là ba chỗ đáng thử nhất."""

    def __init__(self, cay):
        so, chu, goc = [], [], []
        for n in ast.walk(cay):
            if isinstance(n, ast.Constant):
                v = n.value
                if isinstance(v, bool):
                    continue
                if isinstance(v, (int, float)) and abs(v) <= 10 ** 9:  # 300.000 đồng là một mốc rất thường gặp
                    so += [v, v - 1, v + 1]
                    goc.append(v)
                elif isinstance(v, str) and 0 < len(v) <= 12 and '\n' not in v:
                    if not isinstance(getattr(n, '_cha', None), ast.JoinedStr):
                        chu.append(v)
        self.so = list(dict.fromkeys(so))[:24]
        self.ss = list(dict.fromkeys(x.value for n in ast.walk(cay) if isinstance(n, ast.Compare) for x in ast.walk(n)  # mốc nằm trong phép so sánh
                                     if isinstance(x, ast.Constant) and _so(x.value)))
        self.goc = list(dict.fromkeys(goc))[:12]  # đúng những số đứng trong mã, không kèm hai số cạnh nó
        self.lon = [x for x in self.goc if x >= 2 and float(x).is_integer()][:5]  # 60 và 12 đứng cùng một hàm thì 720 phút là một mốc
        self.nguyen = [int(x) for x in self.so if float(x).is_integer()][:24]
        self.chu = list(dict.fromkeys(chu))[:12]
        self.ky_tu = list(dict.fromkeys(''.join(self.chu)))[:12]
        # NHÃN: chữ đứng trong phép so sánh hoặc làm khoá từ điển ("T7", "keo", "K"). Chúng là một tập đóng, đổi thì đổi sang nhãn khác chứ không bẻ chữ.
        nhan = [x.value for n in ast.walk(cay) if isinstance(n, (ast.Compare, ast.BoolOp)) for x in ast.walk(n) if isinstance(x, ast.Constant)]
        nhan += [k.value for n in ast.walk(cay) if isinstance(n, ast.Dict) for k in n.keys if isinstance(k, ast.Constant)]
        self.nhan = [x for x in dict.fromkeys(nhan) if isinstance(x, str) and 0 < len(x) <= 12 and x.strip() == x and any(c.isalnum() for c in x)][:10]
        chia = [n.right.value for n in ast.walk(cay) if isinstance(n, ast.BinOp) and isinstance(n.op, ast.Mod) and isinstance(n.right, ast.Constant) and type(n.right.value) is int]
        self.boi = [math.lcm(a, b) for a, b in zip(chia, chia[1:]) if a != b and 1 < a < 1000 and 1 < b < 1000 and math.lcm(a, b) not in (a, b)][:2]
        self.xoay_chu = any(isinstance(n, ast.Name) and n.id in ('ord', 'chr') for n in ast.walk(cay))
        self.tu = []  # các chữ có trong ví dụ người học viết; _Tim điền
        self.ghi = set()  # tham số đọc theo VỊ TRÍ (nay[1], hoặc a, b = x): thêm bớt ô là phá hình dạng của nó
        for n in ast.walk(cay):
            if isinstance(n, ast.Subscript) and isinstance(n.value, ast.Name) and isinstance(n.slice, ast.Constant) and type(n.slice.value) is int and n.slice.value > 0:
                self.ghi.add(n.value.id)
            elif isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Tuple) and isinstance(n.value, ast.Name):
                self.ghi.add(n.value.id)


def _bien(k, kho, sau=0):
    """Các giá trị ở rìa, từ nhỏ tới lớn. Người mới quên đúng những chỗ này."""
    if k == 'int':
        return list(dict.fromkeys([0, 1, -1, 2, 3, 5, 10, -5, 4, 7, 100] + (kho.nguyen if sau < 2 else [])))
    if k == 'so':
        return list(dict.fromkeys([0, 1, -1, 2.5, 3, 0.5, 10, -2.5, 100] + (kho.so if sau < 2 else [])))
    if k == 'bool':
        return [False, True]
    if k == 'str':
        return list(dict.fromkeys(['', 'a', 'A', ' ', 'ab', 'aa', 'ba', 'aba', 'a b', ' a', 'Ab', '1', '12', 'a1', 'Mai', 'xin chào']
                                  + (kho.chu + kho.ky_tu if sau < 2 else [])))
    if k == 'gi':
        return [0, 1, 2]
    if k[0] in ('list', 'set'):
        e = _bien(k[1], kho, sau + 1)
        x, y, z = (e + e + e)[1], (e + e + e)[3 % len(e)], (e + e + e)[4 % len(e)]
        ds = [[]] + [[v] for v in e[:9]] + [[x, x], [x, y], [y, x], [x, y, z], [z, y, x], [y, x, z], [x, x, y], [x, y, x], [e[0], x]]
        if _la_bang(k):
            ds = [d for d in ds if _hop_kieu(d, k)]
        return ds if k[0] == 'list' else [set(d) for d in ds if _bam(d)]
    if k[0] == 'dict':
        ks = [v for v in _bien(k[1], kho, sau + 1) if v != ''][:4] or ['a']
        vs = _bien(k[2], kho, sau + 1)
        return [{}] + [{ks[0]: v} for v in vs[:6]] + [dict(zip(ks, vs[i:i + 3])) for i in range(0, min(6, len(vs)))]
    if k[0] == 'tuple':
        cot = [_bien(x, kho, sau + 1) for x in k[1]]
        goc = [c[min(1, len(c) - 1)] for c in cot]
        ra = [tuple(goc)]
        for i, c in enumerate(cot):
            ra += [tuple(goc[:i] + [v] + goc[i + 1:]) for v in c[:7]]
        return ra
    cot = {a: _bien(b, kho, sau + 1) for a, b in k[1].items()}
    goc = {a: c[min(1, len(c) - 1)] for a, c in cot.items()}
    return [dict(goc)] + [{**goc, a: v} for a, c in cot.items() for v in c[:7]]


_CHU_THUONG = ['An', 'Hà Nội', 'xin chào bạn', 'level', 'An An', 'banana', 'abc123', 'HOA', 'An  Bình']
_LIST_THUONG = [[3, 1, 2], [5, 5, 8], [2, 9, 9], [4, 4], [10, 2, 8, 2], [1, 2, 3], [9, 7], [-3, 4], [6]]


def _tu_mau(m):
    """Đổi nhẹ chính đầu vào người học đã viết: hình dạng quen, họ khỏi phải đọc lại từ đầu."""
    if isinstance(m, str) and 1 < len(m) <= 12:
        return [m[len(m) // 2:] + m[:len(m) // 2], m[1:], m.upper(), m + m[-1]]
    if isinstance(m, list) and m and len(m) <= 4:
        return [m[::-1], m + [m[0]], m[1:], m[:1]]
    if isinstance(m, int) and not isinstance(m, bool) and 0 < m < 100:
        return [m + 1, m - 1]
    if isinstance(m, float):
        return [round(m + .5, 1), int(m) + .5]
    return []


def _thuong(k, kho, mau=()):
    """Đầu vào mà một người bình thường sẽ gõ. Rìa bắt lỗi giỏi, nhưng câu hỏi cuối nên là một ca đời thường người học hình dung ngay."""
    if k in ('int', 'so'):
        moc = [m for m in list(mau) + kho.goc if _so(m) and abs(m) >= 10]
        gan = [x for m in moc[:6] for x in (m * 2, m // 2, m // 10 * 10 + 5 if m < 100 else m + 10 ** (len(str(int(abs(m)))) - 1))]
        to = [m for m in mau if _so(m)] or kho.ss
        nho = [] if to and min(map(abs, to)) >= 1000 else [4, 6, 7, 12, 15, 25, 40, 60, 99]
        return list(dict.fromkeys(nho + [int(x) for x in gan] + [a * b for a, b in zip(kho.lon, kho.lon[1:]) if a * b <= 10 ** 6]
                                  + [x for m in list(mau)[:3] for x in _tu_mau(m)]))
    if k == 'str':
        return _CHU_THUONG + [x for m in list(mau)[:3] for x in _tu_mau(m)]
    if k[0] in ('list', 'set') and k[1] in ('int', 'so', 'gi'):
        ds = [list(d) for d in _LIST_THUONG] + [x for m in list(mau)[:3] for x in _tu_mau(m)]
        ds += [d for m in kho.goc[:3] if _so(m) and 1 < m < 10 ** 6 and float(m).is_integer() for d in ([m, m + 1], [m - 1, m, m + 1])]
        return ds if k[0] == 'list' else [set(d) for d in ds]
    if k[0] in ('list', 'set') and k[1] == 'str':
        ds = [['An', 'Bình', 'An'], ['Chi', 'An', 'Bình'], ['hoa', 'Hoa'], ['An'], ['a', 'bb', 'ccc']]
        return ds if k[0] == 'list' else [set(d) for d in ds]
    if k[0] == 'dict' and k[2] in ('int', 'so', 'gi') and k[1] == 'str':
        return [{'An': 8, 'Bình': 5}, {'An': 3}, {'An': 7, 'Bình': 7, 'Chi': 9}]
    return []


_KHUC = re.compile(r'\d+|[^\W\d_]+|\s+|[^\w\s]|_')


def _co_khuon(v):
    """'9:30', '7h30', 'Mưa - Hà', 'bai.mp3': chữ có khuôn. Bẻ từng ký tự là ra một thứ không ai gõ, chỉ được thay từng khúc."""
    k = _KHUC.findall(v)
    return len(k) > 1 and (any(not c.isalnum() and not c.isspace() for c in k) or len({c.isdigit() for c in k if not c.isspace()}) > 1)


def _sua_khuon(v, kho):
    k = _KHUC.findall(v)
    ra = []
    for i, c in enumerate(k):
        def dat(ten, moi):
            ra.append((ten, ''.join(k[:i] + [moi] + k[i + 1:])))
        if c.isdigit():
            dat('dài thêm chữ số' if len(c) == 1 else 'bớt chữ số', '10' if len(c) == 1 else c[-1] if i == 0 else '05')
            dat('+1', str(int(c) + 1).zfill(len(c)))
            if i and len(c) > 1:
                dat('00', '0' * len(c))
        elif c.isalpha() and len(c) > 1:
            khac = [x for t in kho.tu for x in _KHUC.findall(t) if x.isalpha() and len(x) > 1 and x.lower() != c.lower()]
            ra += [('từ khác', ''.join(k[:i] + [x] + k[i + 1:])) for x in khac[:2]]
    if len(k) > 2 or k[-1].isdigit():
        ra.insert(1, ('bỏ khúc cuối', ''.join(k[:-1]).rstrip()))
    return ra + [('HOA', v.upper()) if v != v.upper() else ('thường', v.lower())]


def _sua_o(v, kho, sau=0, ghi=False):
    """Đổi nhẹ MỘT giá trị người học đã viết: (tên cách đổi, giá trị mới). Mỗi cách là một cái bẫy quen của người mới."""
    if isinstance(v, bool):
        return [('ngược', not v)]
    if isinstance(v, (int, float)):
        a = abs(v)
        moc = [(t, x) for m in kho.goc if (a / 6 <= abs(m) <= a * 6 or a < 20 and 0 < m <= 60) and (isinstance(v, float) or float(m).is_integer())
               for t, x in (('mốc', m), ('mốc+', m + 1), ('mốc-', m - 1))]
        if isinstance(v, float):
            return moc[::3] + [('nửa', int(v) + .5), ('nửa', round(v + .5, 1)), ('tròn', int(v)), ('0', 0)] + moc
        buoc = 1  # 150000 nhích 10000, 12400 nhích 100
        while a >= 1000 and a % (buoc * 10) == 0:
            buoc *= 10
        return [('cả hai', x) for x in kho.boi] + moc[::3] + [('+1', v + buoc), ('-1', v - buoc), ('0', 0), ('x2', v * 2), ('/2', v // 2),
                                                             ('+nửa', v + a // 2 // buoc * buoc if a >= 1000 else v + 5)] + moc
    if isinstance(v, str):
        tu = v.split(' ')
        if v in kho.nhan:  # đổi sang nhãn khác, rồi một nhãn mã không nhắc tới
            la = re.sub(r'\d+', lambda m: str(int(m[0]) - 1), v)
            la = [la] if la not in kho.nhan and la != v else [t for t in kho.tu if t not in kho.nhan][:1]
            return [('nhãn', x) for x in kho.nhan if x != v and x.isupper() == v.isupper()][:6] + [('nhãn lạ', x) for x in la] + [('HOA', v.upper() if v != v.upper() else v.lower())]
        if _co_khuon(v):
            return _sua_khuon(v, kho)
        if sau and len(v) > 1:  # một từ nằm trong danh sách: thay bằng từ khác, không bẻ chữ
            khac = [t for t in kho.tu if t != v and not _co_khuon(t)]
            return [('trùng', t) for t in khac[:2]] + [('HOA', v.upper()) if v != v.upper() else ('thường', v.lower()), ('rỗng', '')]
        ra = [('xoay', v[len(v) // 2:] + v[:len(v) // 2]), ('đảo', v[::-1]), ('lặp cuối', v + v[-1:]), ('bỏ đầu', v[1:]), ('bỏ cuối', v[:-1]),
              ('HOA', v.upper()), ('thường', v.lower()), ('một', v[:1]), ('rỗng', '')]
        if len(tu) > 1:
            ra = [('hai cách', v.replace(' ', '  ', 1)), ('bỏ từ đầu', ' '.join(tu[1:])), ('đảo từ', ' '.join(tu[::-1])), ('một từ', tu[0]), ('HOA', v.upper()),
                  ('Hoa đầu', v.title()), ('lặp từ', ' '.join(tu + tu[:1])), ('cách cuối', v + ' '), ('rỗng', '')]
        elif v.isalpha() and len(v) > 2 and not v.isupper():
            ra[2:2] = [('hai từ', v + ' ' + v)]
        if len(tu) == 1 and len(v) > 1:
            ra[2:2] = [('đầu về cuối', v + v[0]), ('lặp chữ', v[0] * 2 + v[2:])]
        if kho.xoay_chu:
            ra.insert(0, ('cuối bảng chữ cái', 'xyz'))
        return ra + [('hai chữ số', v[:i + 1] + v[i:]) for i, c in enumerate(v) if c.isdigit()][:2]
    if isinstance(v, (list, tuple)):
        T, n = type(v), len(v)
        if not n:
            return []
        v = list(v)
        if ghi:  # đọc theo vị trí: chỉ đổi từng ô
            return [('ô ' + t, T(v[:i] + [y] + v[i + 1:])) for i in range(min(n, 4)) for t, y in _sua_o(v[i], kho, sau + 1)[:5]]
        hang = n and all(isinstance(x, (list, tuple)) and len(x) == len(v[0]) for x in v)
        ra = [('một', v[:1]), ('đảo', v[::-1]), ('lặp cuối', v + v[-1:]), ('lặp đầu', v[:1] + v), ('đầu về cuối', v + v[:1])]
        try:
            if n > 1:
                lon, nho = max(v), min(v)
                ra += [('hai đỉnh', [lon if i == (v.index(lon) + 1) % n else x for i, x in enumerate(v)]), ('tăng', sorted(v)), ('giảm', sorted(v, reverse=True)),
                       ('hai đáy', [nho if i == (v.index(nho) + 1) % n else x for i, x in enumerate(v)]), ('đỉnh cuối', [x for x in v if x != lon] + [lon])]
        except TypeError:
            pass
        if n > 1 and hang:  # bản ghi: cho hai bản ghi bằng nhau ở từng cột, rồi đổi chéo từng cột
            for c in range(len(v[0])):
                x, y = list(v[0]), list(v[1])
                x[c], y[c] = y[c], x[c]
                ra.insert(1, ('chéo cột', [type(v[0])(x), type(v[1])(y)] + v[2:]))
                ra.append(('hoà cột', [v[0]] + [type(v[1])(list(v[1][:c]) + [v[0][c]] + list(v[1][c + 1:]))] + v[2:]))
        ra += [('bỏ đầu', v[1:]), ('bỏ cuối', v[:-1]), ('đổi hai đầu', v[1:2] + v[:1] + v[2:]), ('rỗng', [])]
        o = [[('ô ' + t, v[:i] + [y] + v[i + 1:]) for t, y in _sua_o(v[i], kho, sau + 1, hang)[:12 if hang else 4 if sau else 6]] for i in range(min(n, 3))] if sau < 2 else []
        ra += [g[i] for i in range(max(map(len, o), default=0)) for g in o if i < len(g)]
        if n > 1 and isinstance(v[0], str) and isinstance(v[1], str) and v[0] and len(v[1]) > 1 and v[0].isalpha() and v[0] not in kho.nhan:
            ra.insert(4, ('cùng chữ đầu', v[:1] + [v[0][0] + v[1][1:]] + v[2:]))
        if n > 1 and all(x in kho.nhan or isinstance(x, str) and len(x) < 3 for x in v):  # nhãn lặp lại nhiều lần: A, A, 7
            ra += [('nhãn lặp', [x] * min(n, 2) + v[-1:]) for x in kho.nhan[:3]]
        if all(map(_so, v)):
            ra += [('âm', [-abs(x) for x in v]), ('toàn 0', [0] * min(n, 3))]
        return [(t, T(x)) for t, x in ra]
    if isinstance(v, dict) and v:
        ks, vs = list(v), list(v.values())
        ra = [('một', {ks[0]: vs[0]}), ('bằng nhau hết', {k: vs[0] for k in ks})]
        try:
            ra.append(('hai đỉnh', {k: max(vs) if i == (vs.index(max(vs)) + 1) % len(vs) else x for i, (k, x) in enumerate(v.items())}))
        except TypeError:
            pass
        ra += [('ô ' + t, {**v, k: y}) for k in ks[:3] for t, y in _sua_o(v[k], kho, sau + 1)[:5]] if sau < 2 else []
        if all(map(_so, vs)):
            ra += [('ô 0', {**v, ks[0]: 0}), ('âm', {k: -abs(x) for k, x in v.items()})]
        return ra + [('bỏ đầu', {k: x for k, x in v.items() if k != ks[0]}), ('rỗng', {})]
    return []


def _dang_chu(v):
    return tuple('9' if c.isdigit() else 'a' if c.isalpha() else ' ' if c.isspace() else c for c in _KHUC.findall(v))


class _Hinh:
    """Hình dạng một tham số, đọc từ ví dụ người học viết: bản ghi mấy ô, chữ theo khuôn nào, ô nào là số ô nào là chữ. Đưa sai
    hình thì mã báo lỗi là phải, và câu hỏi về nó là câu hỏi vô nghĩa. Không có gì đặc biệt thì `chat` là False và mọi thứ đều qua."""

    def __init__(self, mau, kieu, ghi):
        self.mau = mau
        self.dai = len(mau[0]) if mau and ghi and all(isinstance(m, (list, tuple)) for m in mau) and len({len(m) for m in mau}) == 1 else None
        self.trong = [x for m in mau if isinstance(m, (list, tuple)) for x in m]
        self.dai_trong = len(self.trong[0]) if self.trong and all(isinstance(x, (list, tuple)) for x in self.trong) and len({len(x) for x in self.trong}) == 1 else None
        la = [x for m in mau for x in _la(m) if isinstance(x, str) and x]
        self.khuon = {_dang_chu(x) for x in la} if la and all(map(_co_khuon, la)) and len({_dang_chu(x) for x in la}) <= 2 else None
        self.tron = any(not _that_kieu(m, kieu) for m in mau)
        self.chat = bool(self.dai or self.dai_trong and len({type(y) for x in self.trong for y in x}) > 1 or self.khuon or self.tron)

    def hop(self, v):
        if self.dai is not None and (not isinstance(v, (list, tuple)) or len(v) != self.dai):
            return False
        if self.dai_trong is not None and (not isinstance(v, (list, tuple)) or any(not isinstance(x, (list, tuple)) or len(x) != self.dai_trong for x in v)):
            return False
        if self.khuon:
            return all(any(d == k or d and d == k[:-1] for k in self.khuon) for d in (_dang_chu(x) for x in _la(v) if isinstance(x, str)))
        return True


def _that_kieu(v, k):
    """Giá trị thật có đúng kiểu đã đoán không. ['Hà Nội', 2, 'Huế', 1] không phải list chữ."""
    if isinstance(k, str):
        return {'int': type(v) is int, 'so': _so(v), 'str': isinstance(v, str), 'bool': isinstance(v, bool)}.get(k, True)
    if k[0] in ('list', 'set'):
        return isinstance(v, (list, set, tuple)) and all(_that_kieu(x, k[1]) for x in v)
    if k[0] == 'dict':
        return isinstance(v, dict) and all(_that_kieu(x, k[2]) for x in v.values())
    return True


def _sua_cap(a):
    """Đổi nhẹ QUAN HỆ giữa các ô: hai số bằng nhau, chia hết, đổi chỗ, món có hay không có trong danh sách."""
    ra = []
    for i, x in enumerate(a):
        for j, y in enumerate(a):
            if i == j:
                continue

            def dat(ten, *cap):
                b = list(a)
                for o, v in cap:
                    b[o] = v
                ra.append((ten, b))
            if _so(x) and _so(y):
                dat('bằng nhau', (j, x))
                if y and x > y > 0 and x % y:
                    dat('chia hết', (i, x // y * y))
                    dat('chia hết', (i, (x // y + 1) * y))
                if i < j:
                    dat('đổi chỗ', (i, y), (j, x))
            elif type(x) is type(y) and i < j and isinstance(x, (list, dict, str, tuple)):
                dat('đổi chỗ', (i, y), (j, x))
                dat('bằng nhau', (j, x))
                if isinstance(x, dict) and isinstance(y, dict):
                    dat('gộp', (j, {**x, **y}))
                    chung = [k for k in x if k in y]
                    if len(chung) > 1 and all(_so(z[k]) for z in (x, y) for k in chung):  # món đầu đủ, món sau thiếu, và ngược lại
                        dat('đủ đầu thiếu sau', (j, {**y, chung[0]: max(x[chung[0]], y[chung[0]]), chung[-1]: 0}))
                        dat('thiếu đầu đủ sau', (j, {**y, chung[0]: 0, chung[-1]: max(x[chung[-1]], y[chung[-1]])}))
                    if chung:
                        dat('thiếu khoá', (j, {k: v for k, v in y.items() if k != chung[-1]}))
                elif isinstance(x, (list, tuple)) and len(x) == len(y) > 1 and all(map(_so, list(x) + list(y))):  # hai ngày, hai giờ: khác nhau đúng ở ô cuối
                    T = type(y)
                    for lech in (-1, 0, 1):
                        dat('hoà tới ô cuối', (j, T(list(y[:1]) + list(x[1:-1]) + [x[-1] + lech])))
                elif isinstance(x, str) and len(x) > 1 and len(x) == len(y) and x.isalpha() and y.isalpha():
                    dat('cùng bộ chữ', (i, x + x[0]), (j, x[::-1] + x[1]))
            if isinstance(x, (list, tuple, str)) and x and type(y) is int and 0 < y <= len(x) + 1:
                for t, v in (('hơn độ dài', len(x) + 1), ('bằng độ dài', len(x)), ('hơn độ dài', len(x) * 2 + 1)):
                    dat(t, (j, v))
            if isinstance(x, dict) and x and isinstance(y, list) and isinstance(next(iter(x)), str) and all(isinstance(v, str) for v in y):
                dat('có món lạ', (j, y + ['kem' if 'kem' not in x else 'Minh']))
            if isinstance(x, (list, tuple, dict)) and not isinstance(y, (list, tuple, dict)):
                ds = [v for v in x if type(v) is type(y)]
                for t, v in [('phần tử cuối', v) for v in ds[-1:]] + [('phần tử', v) for v in ds[:3]]:
                    dat(t, (j, v))
                if ds and _so(y):
                    dat('hơn hết', (j, max(ds) + 1))
                    dat('kém hết', (j, min(ds) - 1))
                if isinstance(y, str) and ds:
                    dat('vắng', (j, 'Minh'))
                    dat('đổi hoa', (j, y.upper() if y != y.upper() else y.lower()))
                    if isinstance(x, dict) and _so(x.get(y)):
                        dat('có mà bằng 0', (i, {**x, y: 0}))
                elif ds and isinstance(x, list) and y in x:
                    dat('có hai', (i, x + [y]))
            if isinstance(x, str) and isinstance(y, str) and x and y:
                tu = [t for t in x.replace(',', ' ').split() if t]
                for t, v in [('từ đầu', tu[:1]), ('từ cuối', tu[-1:]), ('khúc từ', [t[:2] for t in tu[:1] if len(t) > 2]), ('đổi hoa', [y.upper()]),
                             ('đổi hoa', [y.title()]), ('khúc từ', [y[:len(y) // 2] or y])]:
                    for v in v:
                        dat(t, (j, v))
    return ra


def _la_bang(k):
    """List các list số là một BẢNG: hàng dài ngắn khác nhau gần như luôn là đưa sai, báo ra chỉ gây nhiễu."""
    return k[0] == 'list' and isinstance(k[1], list) and k[1][0] == 'list' and k[1][1] in _SO


def _bam(ds):
    try:
        set(ds)
        return True
    except TypeError:
        return False


def _ngau(k, kho, rng, co, sau=0):
    if k == 'int':
        return rng.choice(kho.nguyen) if kho.nguyen and rng.random() < .25 else rng.randint(-co, co * 3)
    if k == 'so':
        r = rng.random()
        return rng.choice(kho.so) if kho.so and r < .25 else rng.randint(-co, co * 3) if r < .6 else rng.randint(-co * 10, co * 30) / 10
    if k == 'bool':
        return rng.random() < .5
    if k == 'str':
        if kho.chu and rng.random() < .15:
            return rng.choice(kho.chu)
        abc = 'abcABa b1' + ''.join(kho.ky_tu)
        return ''.join(rng.choice(abc) for _ in range(rng.randint(0, co)))
    if k == 'gi':
        return rng.randint(0, co)
    if k[0] in ('list', 'set'):
        n = rng.randint(0, co if sau == 0 else min(co, 4))
        if _la_bang(k):
            m = rng.randint(1, 4)
            return [[_ngau(k[1][1], kho, rng, co, sau + 2) for _ in range(m)] for _ in range(min(n, 5))]
        ds = [_ngau(k[1], kho, rng, co, sau + 1) for _ in range(n)]
        if ds and rng.random() < .3:
            ds.append(copy.deepcopy(rng.choice(ds)))
        return ds if k[0] == 'list' else set(ds) if _bam(ds) else set()
    if k[0] == 'dict':
        return {(_ngau(k[1], kho, rng, 3, sau + 1) or 'a'): _ngau(k[2], kho, rng, co, sau + 1) for _ in range(rng.randint(0, min(co, 5)))}
    if k[0] == 'tuple':
        return tuple(_ngau(x, kho, rng, co, sau + 1) for x in k[1])
    return {a: _ngau(b, kho, rng, co, sau + 1) for a, b in k[1].items()}


# ---------------------------------------------------------------- thu gọn

def _do(v):
    """Độ lớn để so hai đầu vào: nhỏ hơn thì dễ đọc hơn. Có thứ tự toàn phần nên thu gọn luôn dừng."""
    if isinstance(v, bool):
        return int(v)
    if isinstance(v, int):
        return min(abs(v), 10 ** 9) * 2 + (v < 0)
    if isinstance(v, float):
        return min(abs(v), 10 ** 9) * 2 + (v < 0) + (0 if v.is_integer() else 3.5)
    if isinstance(v, str):
        return sum(4 if c == 'a' else 5 if c.isalnum() else 6 for c in v)
    if isinstance(v, dict):
        return sum(20 + _do(a) + _do(b) for a, b in v.items())
    if isinstance(v, (list, tuple, set)):
        return sum(20 + _do(x) for x in v)
    return 0


def _nho_hon(v):
    if isinstance(v, bool):
        if v:
            yield False
    elif isinstance(v, int):
        for x in (0, 1, -v if v < 0 else None, int(v / 2), v - 1 if v > 0 else v + 1):
            if x is not None:
                yield x
    elif isinstance(v, float):
        yield from (0, 1, int(v), -v if v < 0 else v, round(v / 2, 1))
    elif isinstance(v, str):
        n = len(v)
        for c in (n // 2, n // 4, 1):
            if c > 0:
                for i in range(0, n, c):
                    yield v[:i] + v[i + c:]
        for i, c in enumerate(v):
            for d in 'a', c.lower():
                if c != d:
                    yield v[:i] + d + v[i + 1:]
    elif isinstance(v, (list, tuple)):
        T = type(v)
        n = len(v)
        if T is list:
            for c in (n // 2, n // 4, 1):
                if c > 0:
                    for i in range(0, n, c):
                        yield v[:i] + v[i + c:]
        for i, x in enumerate(v):
            for y in _nho_hon(x):
                yield T(list(v[:i]) + [y] + list(v[i + 1:]))
    elif isinstance(v, set):
        for x in list(v):
            yield v - {x}
    elif isinstance(v, dict):
        for k in list(v):
            yield {a: b for a, b in v.items() if a != k}
        for k, x in v.items():
            for y in _nho_hon(x):
                yield {**v, k: y}


def _hop_kieu(v, k):
    """Thu gọn không được làm mất hình dạng: bản ghi thiếu khoá là một lỗi KHÁC, không phải đầu vào nhỏ hơn."""
    if isinstance(k, str):
        return True
    if k[0] in ('list', 'set'):
        return all(_hop_kieu(x, k[1]) for x in v) and (not _la_bang(k) or len({len(x) for x in v}) < 2)
    if k[0] == 'dict':
        return all(_hop_kieu(x, k[2]) for x in v.values())
    if k[0] == 'tuple':
        return len(v) == len(k[1]) and all(_hop_kieu(x, y) for x, y in zip(v, k[1]))
    return set(v) == set(k[1]) and all(_hop_kieu(v[a], b) for a, b in k[1].items())


# ---------------------------------------------------------------- so sánh và viết ra chữ

def _bang(a, b, sau=0):
    if isinstance(a, bool) != isinstance(b, bool) or (a is None) != (b is None):
        return False
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        if a == b:
            return True
        try:
            return (math.isnan(a) and math.isnan(b)) or math.isclose(a, b, rel_tol=1e-9, abs_tol=1e-9)
        except (OverflowError, ValueError):
            return False
    if sau < 6 and type(a) is type(b):
        if isinstance(a, (list, tuple)):
            return len(a) == len(b) and all(_bang(x, y, sau + 1) for x, y in zip(a, b))
        if isinstance(a, dict):
            return a.keys() == b.keys() and all(_bang(a[k], b[k], sau + 1) for k in a)
    try:
        r = a == b
        return bool(r.all()) if hasattr(r, 'all') else bool(r)
    except Exception:
        return repr(a) == repr(b)


def _viet(v, dai=160):
    try:
        s = repr(v)
    except Exception:
        s = '<' + type(v).__name__ + '>'
    return s if len(s) <= dai else s[:dai - 1] + '…'


# ---------------------------------------------------------------- một đoạn mã đem ra thử

class _KetQua:
    __slots__ = ('loai', 'gt', 'in_ra', 'ten_loi', 'nhan', 'dong', 'sau', 'nhap')

    def __init__(self, loai, gt=None, in_ra='', ten_loi='', nhan='', dong=None, sau=None, nhap=None):
        self.loai, self.gt, self.in_ra, self.ten_loi, self.nhan = loai, gt, in_ra, ten_loi, nhan
        self.dong, self.sau, self.nhap = dong, sau, nhap

    @property
    def ra(self):
        """Thứ người học coi là "kết quả": giá trị trả về; hàm chỉ in thì là phần in ra; hàm sửa tại chỗ thì là đầu vào sau khi gọi."""
        return self.gt if self.gt is not None else ('in', self.in_ra) if self.in_ra else self.gt


class _BoNho(io.StringIO):
    def write(self, s):
        if self.tell() > 20000:
            raise _QuaBuoc('in')
        return super().write(s)


class _Ma:
    """Một chương trình đã dịch, chạy được nhiều lần, mỗi lần một không gian tên MỚI."""

    def __init__(self, nguon, chi_khai_bao):
        self.cay = ast.parse(nguon, TEP)
        self.suy = _Suy(self.cay)
        self.nguon = nguon
        self.dong_raise = {n.lineno for n in ast.walk(self.cay) if isinstance(n, ast.Raise)}
        self.dong_chan = set()  # assert đứng ngay đầu hàm: người viết đang nói rõ đầu vào nào không nhận
        for h in ast.walk(self.cay):
            if isinstance(h, ast.FunctionDef):
                for s in h.body:
                    if isinstance(s, ast.Assert):
                        self.dong_chan.add(s.lineno)
                    elif not (isinstance(s, ast.Expr) and isinstance(s.value, ast.Constant)):
                        break
        self.buoc = 0
        self.han = 0.0
        self.giay, self.toi_da = GIAY_MOI_LUOT, BUOC_MOI_LUOT
        self.qua = False
        self.ngau = ngoai_ten(self.cay) & _BAT_DINH
        self.cho_nhap = self._cho_nhap()
        self.day_du = self._dich(self.cay.body)
        self.khai_bao = self._dich([n for n in self.cay.body if self._la_khai_bao(n)]) if chi_khai_bao else self.day_du
        self.chi_khai_bao = chi_khai_bao

    @staticmethod
    def _la_khai_bao(n):
        if isinstance(n, (ast.Import, ast.ImportFrom, ast.FunctionDef, ast.ClassDef)):
            return True
        if isinstance(n, (ast.Assign, ast.AnnAssign)):
            return not any(isinstance(x, ast.Call) and isinstance(x.func, ast.Name) and x.func.id == 'input' for x in ast.walk(n))
        return False

    @staticmethod
    def _dich(than):
        m = _ChenDem().visit(ast.Module(copy.deepcopy(than), []))
        ast.fix_missing_locations(m)
        return compile(m, TEP, 'exec')

    def _dem(self, gio=time.perf_counter):  # `gio` giữ hàm gốc: mã người học đổi time.perf_counter thì bộ đếm vẫn chạy
        self.buoc += 1
        # Xem giờ ở MỌI bước: `x = x * x` chỉ cần ba chục vòng là một phép nhân đã mất hàng giây.
        if self.buoc > self.toi_da or gio() > self.han:
            self.qua = True
            raise _QuaBuoc('buoc')
        return True

    @staticmethod
    def _cat():
        """Đầu mỗi `except`/`finally`: cắt chuỗi "trong lúc xử lý lỗi này lại có lỗi khác". Đệ quy trong `except:` nối được chuỗi dài
        hàng nghìn mắt, và lúc Python dọn chuỗi đó thì tràn ngăn xếp của trình duyệt, sập cả bộ chạy."""
        e = sys.exc_info()[1]
        if e is not None:
            e.__context__ = None

    def _cho_nhap(self):
        """Mỗi input() mong gì: đọc từ thứ bọc quanh nó."""
        ra, cha = {}, self.suy.cha
        for n in ast.walk(self.cay):
            if not (isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == 'input'):
                continue
            k, p, so = 'chu', cha.get(n), None
            while p is not None and not isinstance(p, ast.stmt):
                if isinstance(p, ast.Call) and isinstance(p.func, ast.Name) and p.func.id in ('int', 'float'):
                    k = {'chu': 'int' if p.func.id == 'int' else 'so'}.get(k, k)
                elif isinstance(p, ast.Attribute) and p.attr == 'split':
                    k = 'nhieu_chu'
                elif isinstance(p, ast.Call) and isinstance(p.func, ast.Name) and p.func.id == 'map' and k == 'nhieu_chu' and p.args:
                    k = {'int': 'nhieu_int', 'float': 'nhieu_so'}.get(getattr(p.args[0], 'id', ''), k)
                elif isinstance(p, ast.ListComp) and k == 'nhieu_chu' and isinstance(p.elt, ast.Call):
                    k = {'int': 'nhieu_int', 'float': 'nhieu_so'}.get(getattr(p.elt.func, 'id', ''), k)
                p = cha.get(p)
            if isinstance(p, ast.Assign) and isinstance(p.targets[0], ast.Tuple):
                so = len(p.targets[0].elts)
            elif k == 'chu' and isinstance(p, ast.Assign) and isinstance(p.targets[0], ast.Name):
                for g in ast.walk(self.cay):  # x = input(); n = int(x)
                    if isinstance(g, ast.Call) and isinstance(g.func, ast.Name) and g.func.id in ('int', 'float') and g.args \
                            and isinstance(g.args[0], ast.Name) and g.args[0].id == p.targets[0].id:
                        k = 'int' if g.func.id == 'int' else 'so'
            ra[n.lineno] = (k, so)
        return ra

    def moi(self, khong_gian=None, thay=None, nhap=None):
        g = {'__name__': '__main__', '__builtins__': builtins, '_pe_buoc_': self._dem, '_pe_cat_': self._cat}
        g['input'] = nhap or self._cam_nhap
        return g

    @staticmethod
    def _cam_nhap(*_):
        raise _HetNhap()

    def _bao(self, viec, gian=None):
        """Chạy `viec`, đổi mọi kết cục thành _KetQua. Không để thứ gì của người học lọt ra ngoài."""
        t0 = time.perf_counter()
        self.buoc, self.han, self.qua = 0, t0 + self.giay, False
        ra = _BoNho()
        random.seed(20261223)

        def sach():
            try:
                return viec()
            finally:
                if _HAM_GOC != _GOC:  # `builtins.len = ...` trong mã người học mà để nguyên là hỏng luôn cả bộ thử
                    _HAM_GOC.update(_GOC)
                    for t in [t for t in _HAM_GOC if t not in _GOC]:
                        del _HAM_GOC[t]
                sys.setrecursionlimit(1000)
        try:
            with contextlib.redirect_stdout(ra), contextlib.redirect_stderr(io.StringIO()):
                gt = sach()
            if self.qua or time.perf_counter() - t0 > 2 * GIAY_MOI_LUOT:
                return _KetQua('lau', in_ra=ra.getvalue()[:200], ten_loi='buoc')
            return _KetQua('ra', gt, ra.getvalue())
        except _QuaBuoc as e:
            return _KetQua('lau', in_ra=ra.getvalue()[:200], ten_loi='in' if e.args == ('in',) else 'buoc', dong=self._dong(e))
        except _HetNhap:
            return _KetQua('het-nhap')
        except SystemExit:  # người viết tự dừng chương trình: không phải lỗi, mà cũng không phải một kết quả
            return _KetQua('tu-choi', in_ra=ra.getvalue()[:200], ten_loi='SystemExit')
        except KeyboardInterrupt:
            raise
        except (MemoryError, SystemError) as e:  # Pyodide báo hết bộ nhớ lúc nối chuỗi bằng SystemError
            global HET_BO_NHO
            HET_BO_NHO += 1
            return _KetQua('lau', in_ra=ra.getvalue()[:200], ten_loi='bo-nho', dong=self._dong(e))
        except BaseException as e:
            if self.qua:
                return _KetQua('lau', in_ra=ra.getvalue()[:200], ten_loi='buoc', dong=self._dong(e))
            d = self._dong(e)
            tu_choi = (d in self.dong_raise and not isinstance(e, NotImplementedError)) or (isinstance(e, AssertionError) and d in self.dong_chan)
            return _KetQua('tu-choi' if tu_choi else 'loi', in_ra=ra.getvalue()[:200], ten_loi=type(e).__name__, nhan=str(e)[:200], dong=d)

    @staticmethod
    def _dong(e):
        d, t = None, e.__traceback__
        while t is not None:
            if t.tb_frame.f_code.co_filename == TEP:
                d = t.tb_lineno
            t = t.tb_next
        return d


class _HamThu:
    """Đích là một hàm. Mỗi đầu vào là một list đối số."""

    kieu_dich = 'ham'

    def __init__(self, ma, ten):
        self.ma, self.ten = ma, ten
        self.nut = ma.suy.ham[ten]
        self.ts = ma.suy.tham_so(self.nut)
        self._gian = None
        self._nang = False

    def _khong_gian(self):
        if self._nang:
            return self._gian
        t = time.perf_counter()
        g = self.ma.moi()
        exec(self.ma.khai_bao, g)
        if time.perf_counter() - t > .004:  # nạp lại 320 lần thì hết giờ; dùng chung rồi xác nhận lại bằng bản mới
            self._nang, self._gian = True, g
        return g

    def chay(self, args, moi=False):
        a = copy.deepcopy(args)
        _pe_bao_(self.goi(args))

        def viec():
            if moi:
                self._nang = False
            return self._khong_gian()[self.ten](*a)
        r = self.ma._bao(viec)
        r.sau = a
        return r

    def chay_hai_lan(self, args):
        """Hai lượt trong CÙNG một không gian tên."""
        def viec():
            g = self.ma.moi()
            exec(self.ma.khai_bao, g)
            f = g[self.ten]
            mot = copy.deepcopy(f(*copy.deepcopy(args)))
            random.seed(20261223)
            return (mot, f(*copy.deepcopy(args)))
        return self.ma._bao(viec)

    def goi(self, args):
        return self.ten + '(' + ', '.join(_viet(a, 400) for a in args) + ')'

    def mau_du(self):
        return [a for a in self.ma.suy.loi_goi_du(self.ten)]

    def ma_xem(self, args):
        """Giữ nguyên số dòng: phần chạy thử ở ngoài hàm thành dòng trống, rồi gọi hàm với đầu vào vừa tìm được ở dòng cuối."""
        dong = self.ma.nguon.split('\n')
        for n in self.ma.cay.body:
            if not self.ma._la_khai_bao(n):
                for i in range(n.lineno - 1, n.end_lineno):
                    dong[i] = ''
        return '\n'.join(dong).rstrip() + '\n\n' + self.goi(args) + '\n'


class _KichBan:
    """Đích là cả chương trình: đầu vào là các biến gán sẵn ở đầu, hoặc các dòng gõ cho input()."""

    ten = None

    def __init__(self, ma, bien):
        self.ma, self.bien = ma, bien
        self.kieu_dich = 'bien' if bien else 'nhap'
        self.ts = bien or []
        self._dich = None

    def chay(self, args, moi=False):
        if self.kieu_dich == 'nhap':
            return self._chay_nhap(args)
        thay = {t['ten']: copy.deepcopy(v) for t, v in zip(self.ts, args)}
        _pe_bao_(', '.join(t['ten'] + ' = ' + _viet(v, 400) for t, v in zip(self.ts, args)))
        g = self.ma.moi()
        g['_pe_dv_'] = thay
        r = self.ma._bao(lambda: exec(self.dich(), g))
        r.sau = args
        return r

    def dich(self):
        """Cả bài, với mỗi dòng gán đầu vào đọc từ `_pe_dv_` thay cho giá trị viết sẵn."""
        if self._dich is None:
            ten, than = {t['ten'] for t in self.ts}, []
            for n in self.ma.cay.body:
                if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name) and n.targets[0].id in ten:
                    n = ast.copy_location(ast.Assign(n.targets, ast.copy_location(
                        ast.Subscript(ast.Name('_pe_dv_', ast.Load()), ast.Constant(n.targets[0].id), ast.Load()), n)), n)
                than.append(n)
            self._dich = self.ma._dich(than)
        return self._dich

    def _chay_nhap(self, args):
        dung, ds = [], list(args)

        def nhap(_=''):  # lời nhắc không phải kết quả: ghi nó ra thì "Nhập số 1:" làm câu trả lời "1" thành khớp
            if len(dung) >= 40:
                raise _HetNhap()
            if len(dung) < len(ds):
                v = ds[len(dung)]
            else:
                v = self.sinh_dong(sys._getframe(1).f_lineno, len(dung))
            dung.append(v)
            _pe_bao_(' ⏎ '.join(dung))
            return v
        r = self.ma._bao(lambda: exec(self.ma.day_du, self.ma.moi(nhap=nhap)))
        r.nhap = dung
        return r

    def sinh_dong(self, dong, i):
        return self._sinh(dong, i)

    def goi(self, args):
        return None

    def mau_du(self):
        return [[t['mau'][0] for t in self.ts]] if self.kieu_dich == 'bien' else []

    def ma_xem(self, args):
        if self.kieu_dich == 'nhap':
            return self.ma.nguon
        dong, gt = self.ma.nguon.split('\n'), dict(zip((t['ten'] for t in self.ts), args))
        for n in self.ma.cay.body:
            if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name) and n.targets[0].id in gt and n.col_offset == 0:
                for i in range(n.lineno, n.end_lineno):
                    dong[i] = ''
                dong[n.lineno - 1] = n.targets[0].id + ' = ' + _viet(gt.pop(n.targets[0].id), 2000)
        return '\n'.join(dong)


# ---------------------------------------------------------------- điều gần như luôn đúng

def _day(v):
    return isinstance(v, list) and v and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in v)


def _so(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def _dem(ds):
    try:
        return Counter(ds)
    except TypeError:
        return Counter(map(repr, ds))


# (đầu vào x, kết quả y, f chạy lại chính hàm đó) -> đúng / gãy / None = không áp dụng được.
_DIEU = [
    lambda x, y, f: any(_bang(y, e) for e in x) if _day(x) and _so(y) else None,
    lambda x, y, f: min(x) - 1e-9 <= y <= max(x) + 1e-9 if _day(x) and _so(y) else None,
    lambda x, y, f: _qua(f, x[::-1], y) if isinstance(x, list) and len(x) > 1 and x != x[::-1] and not isinstance(y, list) else None,
    lambda x, y, f: _dem(x) == _dem(y) if isinstance(x, list) and isinstance(y, list) and x else None,
    lambda x, y, f: not (_dem(y) - _dem(x)) if isinstance(x, list) and isinstance(y, list) and y else None,
    lambda x, y, f: all(a <= b for a, b in zip(y, y[1:])) if isinstance(x, list) and _day(y) and len(y) > 1 else None,
    lambda x, y, f: len(_dem(y)) == len(y) if isinstance(x, list) and isinstance(y, list) and len(y) > 1 else None,
    lambda x, y, f: _qua(f, x[::-1], y) if isinstance(x, str) and x != x[::-1] and (_so(y) or isinstance(y, bool)) else None,
    lambda x, y, f: _qua(f, y, y) if type(x) is type(y) and isinstance(x, (str, list)) and not _bang(x, y) else None,
    lambda x, y, f: _qua(f, y, x) if type(x) is type(y) and isinstance(x, (str, list)) and not _bang(x, y) else None,
]


def _qua(f, x, y):
    r = f(x)
    return None if r is None else _bang(r[0], y)


# ---------------------------------------------------------------- cuộc tìm

_GIA_DINH = [
    ('khong-rong', lambda v: hasattr(v, '__len__') and len(v) > 0),
    ('khong-am', lambda v: _so(v) and v >= 0),
    ('khac-0', lambda v: _so(v) and v != 0),
    ('ptu-khong-am', lambda v: isinstance(v, list) and all(_so(x) and x >= 0 for x in v)),
    ('ptu-khac-0', lambda v: isinstance(v, list) and all(_so(x) and x != 0 for x in v)),
    ('ptu-khong-rong', lambda v: isinstance(v, list) and all(hasattr(x, '__len__') and len(x) > 0 for x in v)),
    ('tu-2', lambda v: isinstance(v, (list, str)) and len(v) >= 2),
    ('khong-trung', lambda v: isinstance(v, (list, str)) and len(_dem(v)) == len(v)),
]
_GD = dict(_GIA_DINH)


class _Tim:
    def __init__(self, dich, tuy, dich2=None):
        self.d, self.d2, self.tuy = dich, dich2, tuy
        self.kho = _Kho(ast.Module(dich.ma.cay.body + (dich2.ma.cay.body if dich2 else []), []))  # mốc của đề nằm trong bản mẫu
        self.rng = random.Random(tuy.get('hat', 7))
        self.t0 = time.perf_counter()
        self.xong = []       # [(args, _KetQua)] của các lượt chạy được
        self.hong = {}       # khoá -> [args nhỏ nhất, _KetQua, số lần, các args cùng hỏng]
        self.dem = Counter()
        self.gan = {}        # hàng xóm của ví dụ người học viết -> thứ tự
        self.gd = {(g['ten'], g['dieu']) for g in tuy.get('giaDinh', [])}

    # -- đầu vào ------------------------------------------------
    def nhan(self, args):
        for t, v in zip(self.d.ts, args):
            for ten, dieu in self.gd:
                if ten == t['ten'] and dieu in _GD and not _GD[dieu](v):
                    return False
        return True

    def dau_vao(self):
        ts, kho, rng = self.d.ts, self.kho, self.rng
        mau = [a for a in self.d.mau_du() if len(a) == len(ts)][:3]
        kho.tu = list(dict.fromkeys(x for a in mau for v in a for x in _la(v) if isinstance(x, str) and x))[:12]
        self.hinh = [_Hinh(t['mau'], t['kieu'], t['ten'] in kho.ghi) for t in ts]
        o_nhan = [i for i, t in enumerate(ts) if t['mau'] and all(isinstance(m, str) and m in kho.nhan for m in t['mau'])]

        def quanh(i, m):
            return _sua_o(m, kho, 0, self.hinh[i].dai is not None)
        cot, thuong = [], []
        for i, t in enumerate(ts):
            if i in o_nhan:
                cot.append(list(t['mau']) + [x for _, x in _sua_o(t['mau'][0], kho)])
                thuong.append(kho.nhan)
            else:
                cot.append([v for v in list(t['mau']) + _bien(t['kieu'], kho) if not self.hinh[i].chat or self.hinh[i].hop(v) and not self.hinh[i].tron] or list(t['mau']))
                thuong.append([] if self.hinh[i].chat else _thuong(t['kieu'], kho, t['mau']))
        self.thuong = [{_viet(v, 2000) for v in list(t['mau']) + list(th)} for t, th in zip(ts, thuong)]
        # Trước hết là hàng xóm của chính ví dụ người học viết: đúng hình dạng, đúng cỡ số, họ đọc là hình dung ra ngay.
        self.gan = {}
        nhom = []
        for so, a in enumerate(mau):
            cung = [quanh(i, v) for i, v in enumerate(a)]
            nhom.append((so, [('gốc', a)] + [(c[n][0], a[:i] + [c[n][1]] + a[i + 1:]) for n in range(max(map(len, cung), default=0)) for i, c in enumerate(cung) if n < len(c)]))
            nhom.append((so, _sua_cap(a)))
        if len(o_nhan) == 2 and mau:  # hai ô đều là nhãn (kéo, búa, bao): có mấy cặp đâu, thử hết
            i, j = o_nhan
            nhom.append((9, [('cặp nhãn', [x if n == i else y if n == j else v for n, v in enumerate(mau[0])]) for x in kho.nhan[:5] for y in kho.nhan[:5] if x != y]))
        for n in range(max((len(g) for _, g in nhom), default=0)):
            for so, g in nhom:
                if n < len(g) and len(self.gan) < 190 and all(h.hop(v) for h, v in zip(self.hinh, g[n][1])):
                    self.gan.setdefault(_viet(g[n][1], 2000), (n, g[n][0], so))
                    yield copy.deepcopy(g[n][1])
        if len(cot) == 1:
            for v in cot[0] + list(thuong[0]):
                yield [v]
        else:
            goc = [t['mau'][0] if t['mau'] else c[min(1, len(c) - 1)] for t, c in zip(ts, cot)]
            yield list(goc)
            for do in range(max(map(len, cot))):
                for i, c in enumerate(cot):
                    if do < len(c):
                        yield goc[:i] + [c[do]] + goc[i + 1:]
            for i, t in enumerate(ts):  # ô đúng/sai chỉ có hai giá trị: ghép cả hai với từng mốc ở ô khác
                if t['kieu'] == 'bool':
                    for j, c in enumerate(cot):
                        for v in [x for x in c if j != i and _so(x) and x in kho.so][:12]:
                            for d in (True, False):
                                yield [d if n == i else v if n == j else g for n, g in enumerate(goc)]
            for i in range(60):
                yield [rng.choice(th if i % 2 and th else c[:8]) for c, th in zip(cot, thuong)]
            for i, th in enumerate(thuong):  # chương trình có biến sẵn: câu hỏi chỉ được đổi một biến
                for v in list(th)[:12]:
                    yield goc[:i] + [v] + goc[i + 1:]
        for i in range(10000):
            co = 2 + i % 7
            a = []
            for j, t in enumerate(ts):
                if j in o_nhan:
                    a.append(rng.choice(cot[j]))
                elif self.hinh[j].chat:  # đi vài bước từ ví dụ, mỗi bước đổi một chỗ: lạ mà vẫn đúng hình
                    v = rng.choice(t['mau'])
                    for _ in range(rng.randint(1, 3)):
                        v = rng.choice(quanh(j, v) or [('', v)])[1]
                    a.append(v if self.hinh[j].hop(v) else rng.choice(t['mau']))
                else:
                    a.append(_ngau(t['kieu'], kho, rng, co))
            if ts and rng.random() < .2:  # biến đổi nhẹ một lời gọi có sẵn của người học
                j = rng.randrange(len(ts))
                if ts[j]['mau'] and not self.hinh[j].chat and j not in o_nhan:
                    n = [x for x in _nho_hon(rng.choice(ts[j]['mau'])) if _hop_kieu(x, ts[j]['kieu'])]
                    if n:
                        a[j] = rng.choice(n)
            yield a

    @staticmethod
    def gt(args):
        return args

    def tu_nhien(self, args):
        """Phần giống đầu vào đời thường: 1 là mọi ô đều là thứ một người bình thường sẽ gõ."""
        return 1 if _viet(args, 2000) in self.gan else sum(_viet(v, 2000) in th for v, th in zip(args, self.thuong)) / max(1, len(args))

    # -- chạy ---------------------------------------------------
    def ghi(self, args, r):
        self.dem['luot'] += 1
        if r.loai == 'ra':
            self.xong.append((args, r))
            return None
        if r.loai in ('tu-choi', 'het-nhap'):
            self.dem[r.loai] += 1
            return None
        khoa = (r.loai, r.ten_loi, r.dong)
        h = self.hong.setdefault(khoa, [args, r, 0, []])
        if self._do(args) < self._do(h[0]):
            h[0], h[1] = args, r
        h[2] += 1
        if len(h[3]) < 60:
            h[3].append(args)
        return khoa

    @staticmethod
    def _do(args):
        return sum(_do(a) for a in args)

    def quet(self):
        han = self.t0 + GIAY_TIM
        da, cham, bn = set(), 0, HET_BO_NHO
        for args in self.dau_vao():
            if self.dem['luot'] >= self.tuy.get('soLuot', SO_LUOT) or time.perf_counter() > han or cham >= 4 or HET_BO_NHO > bn + 1:
                break
            k = _viet(args, 2000)
            self.dem['sinh'] += 1
            if self.dem['sinh'] > 4000:
                break
            if k in da or not self.nhan(args):
                continue
            da.add(k)
            if self.d2 and self.d2.chay(args).loai != 'ra':
                continue  # ngoài đề bài: bản mẫu từ chối. Không đếm, không thì "320 lần thử" là một con số bịa
            r = self.d.chay(args)
            self.ghi(args, r)
            cham += r.loai == 'lau'  # mỗi lượt chạy mãi tốn cả một hạn giờ: bốn lượt là đủ kết luận

    def gon(self, args, dung):
        """Thu gọn tham lam: còn giữ được `dung` thì lấy bản nhỏ hơn."""
        han = time.perf_counter() + GIAY_THU_GON
        kieu = [t['kieu'] for t in self.d.ts]
        giu = set()
        if self.d.kieu_dich == 'bien':
            # Cả chương trình thì "nhỏ" nghĩa là ít khác bản người học viết: chỉ đổi đúng biến gây ra chuyện.
            for i, t in enumerate(self.d.ts):
                b = args[:i] + [t['mau'][0]] + args[i + 1:]
                if dung(b):
                    args = b
                    giu.add(i)
        doi = True
        while doi and time.perf_counter() < han:
            doi = False
            for i in range(len(args)):
                if i in giu:
                    continue
                for y in _nho_hon(args[i]):
                    if time.perf_counter() > han:
                        break
                    if _do(y) >= _do(args[i]) or not _hop_kieu(y, kieu[i]):
                        continue
                    b = args[:i] + [y] + args[i + 1:]
                    if self.nhan(b) and dung(b):
                        args, doi = b, True
                        break
        return args

    # -- kết luận ----------------------------------------------
    def tim_vi_du(self):
        for v in self.tuy.get('viDu', []):
            args = _doc_args(v['vao'])
            if v.get('ten') != self.d.ten or args is None or (self.d.kieu_dich == 'bien' and len(args) != len(self.d.ts)):
                continue
            r = self.d.chay(list(args))
            if _khop(v['ra'], r) is False:
                yield self.muc('vi-du', list(args), r, mong=v['ra'].strip())

    def tim_khac(self):
        if self.d2 is None:
            return
        def lech(a):
            s = self.d2.chay(a)
            if s.loai != 'ra':
                return False
            r = self.d.chay(a)
            return r.loai != 'ra' or not _bang(r.ra, s.ra)
        ung = [(a, r) for a, r in self.xong] + [(h[0], h[1]) for h in self.hong.values()]
        ung.sort(key=lambda c: self._do(c[0]))
        han = time.perf_counter() + GIAY_TIM
        hong = []
        for a, _ in ung:
            if time.perf_counter() > han or len(hong) >= 40:
                break
            self.dem['so'] += 1
            if lech(a):
                hong.append(a)
                han = min(han, time.perf_counter() + 0.4)  # đã có câu trả lời; chạy thêm chút chỉ để biết giả định nào giải thích được nó
        if hong:
            a = self.gon(hong[0], lech)
            r, s = self.d.chay(a), self.d2.chay(a)
            yield self.muc('khac', a, r, hong=hong, dat=lambda b, _: not lech(b), kia=_ra(s))

    def tim_loi(self):
        tot = len(self.xong)
        def xa(kv):  # lỗi lộ ra ngay sát ví dụ của người học thì nói trước
            return min((self.gan[v][0] for v in (_viet(b, 2000) for b in kv[1][3]) if v in self.gan), default=999), self._do(kv[1][0])
        for khoa, (a, r, lan, hong) in sorted(self.hong.items(), key=xa):
            def cung(b, khoa=khoa):
                s = self.d.chay(b)
                return (s.loai, s.ten_loi, s.dong) == khoa
            t = time.perf_counter()
            # Có đầu vào hỏng nằm sát ví dụ của người học thì đưa chính nó: [{'trà': 15}, ['kem']] dễ tin hơn [{}, ['']] dù dài hơn.
            sat = [b for b in hong if _viet(b, 2000) in self.gan and len(_viet(b, 2000)) <= 76]
            if sat:
                a = min(sat, key=lambda b: self.gan[_viet(b, 2000)][0])
            elif khoa[0] == 'loi' or (cung(a) and time.perf_counter() - t < .04):
                a = self.gon(a, cung)
            r = self.d.chay(a, moi=True) if self.d.kieu_dich == 'ham' else self.d.chay(a)
            if r.loai not in ('loi', 'lau'):
                continue
            yield self.muc(r.loai, a, r, hong=hong, lan=lan, moiDauVao=tot == 0)

    def tim_quen_tra(self):
        if self.d.kieu_dich != 'ham':
            return
        ve = [n for n in ast.walk(self.d.nut) if isinstance(n, ast.Return)]
        if not any(n.value is not None and _hang(n.value) != (None,) for n in ve) or any(n.value is None or _hang(n.value) == (None,) for n in ve):
            return
        # `kho.get(ma, None)`: người viết nói thẳng None là một kết quả, không phải quên.
        if any(isinstance(n, ast.Call) and any(_hang(x) == (None,) for x in n.args) for n in ast.walk(self.d.nut)):
            return
        trong = [(a, r) for a, r in self.xong if r.gt is None]
        co = [r for _, r in self.xong if r.gt is not None]
        if not trong or not co:
            return
        trong.sort(key=lambda c: self._do(c[0]))
        def khong(b):
            s = self.d.chay(b)
            return s.loai == 'ra' and s.gt is None
        a = self.gon(trong[0][0], khong)
        yield self.muc('quen-tra', a, self.d.chay(a), hong=[c[0] for c in trong], lan=len(trong))

    def tim_nho(self):
        if self.d.kieu_dich != 'ham':
            return
        if self.d.ma.ngau - {'random'}:  # giờ giấc, số bí mật: hai lượt khác nhau là đúng việc của nó
            return

        def lech(b):
            s = self.d.chay_hai_lan(b)
            return s.loai == 'ra' and s.gt is not None and not _bang(s.gt[0], s.gt[1])
        can = sum(not t['mac_dinh'] for t in self.d.ts)
        for a, _ in sorted(self.xong, key=lambda c: self._do(c[0]))[:25]:
            # `def them(mon, gio=[])` chỉ lộ ra khi người gọi BỎ TRỐNG gio: đưa đủ đối số thì list mặc định không được đụng tới.
            for b in ([a[:can]] if can < len(a) else []) + [a]:
                if lech(b):
                    b = self.gon(b, lech)
                    s = self.d.chay_hai_lan(b).gt
                    yield self.muc('nho', b, self.d.chay(b), lan1=_viet(s[0]), lan2=_viet(s[1]))
                    return

    def gan_nhu_luon(self):
        """Đầu vào làm gãy một điều đúng ở gần như mọi lượt khác ("kết quả là một số trong danh sách"). Không đem ra phán, chỉ là chỗ đáng hỏi."""
        if self.d.kieu_dich != 'ham' or len(self.d.ts) != 1 or len(self.xong) < 30:
            return []
        han, mau = time.perf_counter() + 0.5, self.xong[:160]

        def f(x):
            r = self.d.chay([x])
            return (r.ra,) if r.loai == 'ra' else None

        # Hàm gần như lúc nào cũng trả cùng một giá trị thì phép nào cũng "gần đúng": chỉ xét các lượt có giá trị hiếm.
        nhat, bao = Counter(_viet(r.ra) for _, r in mau).most_common(1)[0]
        lech = bao / len(mau) > .6
        ung = []
        for kiem in _DIEU:
            dung, gay = 0, []
            for a, r in mau:
                if time.perf_counter() > han:
                    break
                try:
                    k = kiem(a[0], r.ra, f)
                except Exception:
                    k = None
                if k is None or (lech and k and _viet(r.ra) == nhat):
                    continue
                dung += bool(k)
                if not k:
                    gay.append(a)
            if gay and dung + len(gay) >= 20 and len(gay) / (dung + len(gay)) <= .22:
                ung.append((len(gay) / (dung + len(gay)), len(ung), gay))
        return min(ung)[2] if ung else []

    # -- viết ra -----------------------------------------------
    def muc(self, loai, a, r, dat=None, hong=(), **them):
        """`dat(b, s)`: đầu vào b có thuộc phía "ổn" không. Người học hiểu nhanh nhất khi thấy hai đầu vào gần nhau, một ổn một hỏng."""
        chay_duoc, goc = None, self._do(a)
        dau = []
        if self.d.kieu_dich == 'bien':  # bản người học viết là đầu vào "ổn" quen mắt nhất
            b = [t['mau'][0] for t in self.d.ts]
            dau = [(b, self.d.chay(b))]
            dau = [c for c in dau if c[1].loai == 'ra']
        for b, s in dau + sorted(self.xong, key=lambda c: (abs(self._do(c[0]) - goc) + (4 if '-' in _viet(c[0]) and '-' not in _viet(a) else 0), self._do(c[0]))):
            if (s.gt is not None or s.in_ra or self.d.kieu_dich != 'ham') and b != a and (dat is None or dat(b, s)):
                chay_duoc = {'vao': self.vao(b), 'goi': self.d.goi(b), 'ra': _ra(s)}
                break
        # Giả định chỉ đáng mời khi nó GIẢI THÍCH được lỗi: gần như mọi đầu vào hỏng đều vi phạm nó, và còn đủ đầu vào khác để thử tiếp.
        gd = []
        for i, (t, v) in enumerate(zip(self.d.ts, a)) if len(hong) else ():
            for dieu, ok in _GIA_DINH:
                if ok(v) or sum(ok(b[i]) for b, _ in self.xong[:200]) < max(3, .2 * min(200, len(self.xong))):
                    continue
                if sum(not ok(b[i]) for b in hong) >= .9 * len(hong):
                    gd.append({'ten': t['ten'], 'dieu': dieu})
                    break
        return {'loai': loai, 'khoa': self.khoa(loai, r) + ('|' + _viet(a, 200) if loai == 'vi-du' else ''), 'vao': self.vao(a), 'goi': self.d.goi(a), 'ra': _ra(r),
                'chayDuoc': chay_duoc, 'giaDinh': gd, 'args': _viet(a, 2000), 'maXem': self.d.ma_xem(a), **them}

    def cau(self, a, r):
        """Một câu hỏi. `ra` là kết quả của mã: trang giữ kín cho tới khi người học trả lời."""
        return {'ten': self.d.ten, 'vao': self.vao(a), 'goi': self.d.goi(a), 'args': _viet(a, 2000), 'ra': _ra(r), 'maXem': self.d.ma_xem(a),
                'chon': self.lua_chon(), 'in': r.gt is None}

    def lua_chon(self):
        """Kết quả chỉ có vài nhãn cố định thì cho bấm chọn. Kể cả nhãn chưa lần nào ra: đó có khi chính là chỗ hỏng."""
        ds = [r.ra for _, r in self.xong]
        if all(isinstance(x, bool) for x in ds):
            return ['True', 'False']
        if self.d.kieu_dich == 'ham' and len(ds) >= 8 and all(isinstance(x, str) for x in ds):
            co = {n.value.value for n in ast.walk(self.d.nut) if isinstance(n, ast.Return) and isinstance(n.value, ast.Constant) and isinstance(n.value.value, str)}
            nhan = list(dict.fromkeys([x for x in sorted(co)] + ds))
            if co and len(nhan) <= 5 and all(0 < len(x) <= 24 for x in nhan):
                return nhan
        return None

    def khoa(self, loai, r):
        """Tên của một phát hiện, sống qua lần sửa ở chỗ khác: lấy CHỮ của dòng hỏng chứ không lấy số dòng."""
        dong = self.d.ma.nguon.split('\n')[r.dong - 1].strip() if r.dong else ''
        return '|'.join([self.d.ten or '', loai, r.ten_loi, dong if loai in ('loi', 'lau') else ''])

    def bo(self, muc):
        return muc['khoa'] in self.tuy.get('boQua', [])

    def vao(self, a):
        if self.d.kieu_dich == 'bien':
            return [{'ten': t['ten'], 'gt': _viet(v, 400), 'doi': not _bang(v, t['mau'][0])} for t, v in zip(self.d.ts, a)]
        return [{'ten': t['ten'], 'gt': _viet(v, 400)} for t, v in zip(self.d.ts, a)]


def _doc_args(chu):
    try:
        return list(ast.literal_eval(chu))
    except (ValueError, SyntaxError, TypeError, MemoryError, RecursionError):
        return None


def _do_kieu(dich):
    """Tham số chưa đoán được kiểu: thử vài kiểu, giữ kiểu chạy được nhiều nhất."""
    mo = [t for t in dich.ts if t['kieu'] in ('gi', ['list', 'gi'])]
    if not mo:
        return
    moi = ['int', ['list', 'int'], 'str', ['list', 'str'], ['dict', 'str', 'int']]
    kho = _Kho(ast.parse(''))
    for t in mo:
        diem = []
        thu = moi if t['kieu'] == 'gi' else [['list', 'int'], ['list', 'str']]
        for k in thu:
            t['kieu'] = k
            n = 0
            for v in _bien(k, kho)[1:6]:
                r = dich.chay([v if u is t else (u['mau'] or _bien('int' if u['kieu'] == 'gi' else u['kieu'], kho)[1:2])[0] for u in dich.ts])
                n += r.loai in ('ra', 'tu-choi')
            diem.append(n)
        t['kieu'] = thu[diem.index(max(diem))]
        t['doan'] = True


def _chon(ma, ten):
    """Hàm nào đem thử, theo thứ tự. Hàm bị hàm khác gọi thì để ngoài: người viết đã chặn đầu vào ở hàm gọi nó, thử thẳng vào là hỏi oan."""
    ung = [h for h in ma.suy.ham.values() if (h.args.args or h.args.posonlyargs) and not h.name.startswith('_')
           and not any(isinstance(x, (ast.Yield, ast.YieldFrom)) or isinstance(x, ast.Call) and isinstance(x.func, ast.Name) and x.func.id == 'input'
                       for x in ast.walk(h)) and not h.args.kwonlyargs]
    ten_ung = [h.name for h in ung]
    if ten in ten_ung:
        return [ten], ten_ung
    trong = {x.func.id for h in ma.suy.ham.values() for x in ast.walk(h)
             if isinstance(x, ast.Call) and isinstance(x.func, ast.Name) and x.func.id != h.name}
    return ([n for n in ten_ung if n not in trong] or ten_ung)[::-1][:5], ten_ung


def _bien_dau(ma):
    """Biến gán sẵn ở đầu chương trình mà cả bài coi là dữ liệu: không ai gán lại, không phải biến đếm, không phải hằng VIẾT HOA."""
    doi, dung = Counter(), set()
    for n in ast.walk(ma.cay):
        if isinstance(n, ast.Name):
            if isinstance(n.ctx, ast.Store):
                doi[n.id] += 1
            else:
                dung.add(n.id)
        elif isinstance(n, ast.AugAssign) and isinstance(n.target, ast.Name):
            doi[n.target.id] += 2
        elif isinstance(n, ast.Attribute) and isinstance(n.value, ast.Name) and n.attr in (_LIST_M | {'pop', 'clear', 'update', 'add'}):
            doi[n.value.id] += 2
        elif isinstance(n, ast.Subscript) and isinstance(n.ctx, ast.Store) and isinstance(n.value, ast.Name):
            doi[n.value.id] += 2
    ra = []
    for ten, v in ma.suy.gan_dau.items():
        if doi[ten] == 1 and ten in dung and not ten.isupper() and v is not None:
            ra.append({'ten': ten, 'kieu': _lap_day(_kieu_gt(v)), 'mau': [v], 'mac_dinh': False})
    return ra[:6]


class _TimNhap(_Tim):
    """Chương trình hỏi bằng input(): đầu vào là các dòng gõ, và chương trình tự quyết nó hỏi mấy dòng."""

    def quet(self):
        d, kho, rng = self.d, self.kho, self.rng
        han = self.t0 + GIAY_TIM
        sang = {'int': 'int', 'so': 'so', 'chu': 'str'}

        def dong(so_dong, i):
            k, n = d.ma.cho_nhap.get(so_dong, ('chu', None))
            if k.startswith('nhieu_'):
                con = sang[k[6:]]
                m = n if n else rng.choice([1, 2, 3, 3])
                return ' '.join(str(self._mot(con, i)).replace(' ', '') or 'a' for _ in range(m))
            return str(self._mot(sang[k], i))
        d._sinh = dong
        for self.vong in range(self.tuy.get('soLuot', SO_LUOT)):
            if time.perf_counter() > han or self.dem['lau'] >= 4:
                break
            r = d.chay([])
            self.dem['lau'] += r.loai == 'lau'
            self.ghi(r.nhap or [], r)

    def _mot(self, k, i):
        b = _bien(k, self.kho)
        if self.vong < len(b) and i == self.vong % 2:
            return b[self.vong]
        if self.vong < len(b):
            return b[(self.vong + i) % len(b)]
        if self.rng.random() < .4:
            return self.rng.choice([v for v in _thuong(k, self.kho) if not (isinstance(v, str) and '  ' in v)])
        return _ngau(k, self.kho, self.rng, 3 + self.vong % 6) if i < 12 else self.rng.choice(b)

    def tu_nhien(self, args):
        th = {str(v) for k in ('int', 'so', 'str') for v in _thuong(k, self.kho)}
        return sum(x in th for x in args) / max(1, len(args))

    @staticmethod
    def gt(args):
        ra = []
        for x in args:
            try:
                ra.append(int(x))
            except ValueError:
                try:
                    ra.append(float(x))
                except ValueError:
                    ra.append(x)
        return ra

    def gon(self, args, dung):
        han = time.perf_counter() + GIAY_THU_GON
        self.d._sinh = lambda dong, i: '1' if self.d.ma.cho_nhap.get(dong, ('chu', None))[0] != 'chu' else 'a'
        doi = True
        while doi and time.perf_counter() < han:
            doi = False
            for i, s in enumerate(args):
                for y in self._dong_nho(s):
                    b = args[:i] + [y] + args[i + 1:]
                    if dung(b):
                        args, doi = (self.d.chay(b).nhap or b), True
                        break
                if doi or time.perf_counter() > han:
                    break
        return args

    @staticmethod
    def _dong_nho(s):
        for kieu in (int, float):
            try:
                v = kieu(s)
            except ValueError:
                continue
            if str(v) == s:
                yield from (str(y) for y in _nho_hon(v) if _do(y) < _do(v))
                return
        if ' ' in s.strip():
            return
        yield from (y for y in _nho_hon(s) if _do(y) < _do(s))

    def vao(self, a):
        return [{'ten': None, 'gt': str(x)} for x in a]

    def tim_quen_tra(self):
        return iter(())

    tim_nho = tim_quen_tra


# ---------------------------------------------------------------- đọc câu trả lời của người học

_DUNG = {'true', 'đúng', 'dung', 'có', 'co', 'yes'}
_SAI = {'false', 'sai', 'không', 'khong', 'no'}
_TRONG = {'none', 'không có gì', 'khong co gi', 'không trả về gì', 'không in gì', ''}


def _cac_so(chu):
    """Các cách đọc một con số người Việt gõ: "1,33" là 1.33 · "82.000" là 82000 (hoặc 82.0) · "40 000 đồng" là 40000."""
    c = re.sub(r'\s*(đồng|vnđ|vnd|đ|k?m|%)$', '', chu.strip().lower()).replace(' ', '').replace('_', '')
    ra = []
    if re.fullmatch(r'[-+]?\d{1,3}([.,]\d{3})+', c):
        ra.append(int(re.sub('[.,]', '', c)))
    if re.fullmatch(r'[-+]?(\d+([.,]\d*)?|[.,]\d+)(e[-+]?\d+)?', c):
        ra.append(float(c.replace(',', '.')) if re.search('[.,e]', c) else int(c))
    return ra


def _giong(v, g, sau=0):
    """Kết quả thật `v` có khớp điều người học gõ `g` không. Số lẻ thì so tới đúng số chữ số họ gõ: 1.33 khớp 1.3333."""
    if _so(v) and _so(g):
        if _bang(v, g):
            return True
        if not isinstance(v, float) or not math.isfinite(v):
            return False
        le = len(repr(g).partition('.')[2]) if isinstance(g, float) and not g.is_integer() else 0
        if le == 0:
            return abs(v) >= 100 and round(v) == g
        return abs(round(v, le) - g) < 1e-9 or (le > 1 and abs(math.trunc(v * 10 ** le) / 10 ** le - g) < 1e-9)
    if isinstance(v, (set, frozenset)) and isinstance(g, (list, tuple, set)):
        return len(v) == len(g) and _bam(g) and v == set(g)
    if isinstance(v, (list, tuple)) and isinstance(g, (list, tuple)) and sau < 6:
        return len(v) == len(g) and all(_giong(x, y, sau + 1) for x, y in zip(v, g))
    if isinstance(v, dict) and isinstance(g, dict) and sau < 6:
        return v.keys() == g.keys() and all(_giong(v[k], g[k], sau + 1) for k in v)
    return _bang(v, g)


def _khop(chu, r):
    """True / False / None = máy chưa hiểu câu trả lời (gõ chữ ở chỗ cần số). Không bao giờ chê mã đúng chỉ vì cách gõ."""
    chu = chu.strip()
    thuong = chu.lower()
    if r.loai != 'ra':
        return False
    v = r.gt
    if v is None:
        if not r.in_ra.strip():
            return thuong in _TRONG
        so = re.findall(r'-?\d[\d.,]*\d|-?\d', chu)
        co = [float(x) for x in re.findall(r'-?\d+(?:\.\d+)?', r.in_ra)]
        if so:  # "Mỗi bạn trả 40000.0 đồng": người học gõ 40000 hay gõ cả câu đều được
            return all(any(_giong(b, a) for a in _cac_so(x) for b in co) for x in so)
        gon = ' '.join(thuong.strip('"\'').split())
        return bool(gon) and gon in ' '.join(r.in_ra.lower().split())
    if isinstance(v, str):
        h = _doc_hang(chu)
        return h[0] == v if h and isinstance(h[0], str) else chu == v.strip()
    if thuong in _TRONG:
        return False
    if isinstance(v, bool):
        return v is True if thuong in _DUNG else v is False if thuong in _SAI else None
    if _so(v):
        so = _cac_so(chu)
        return any(_giong(v, x) for x in so) if so else False if thuong in _DUNG | _SAI else None
    h = _doc_hang(chu) or _doc_hang('[' + chu + ']')
    if not h:
        return None
    if isinstance(v, (list, tuple, set)) and not isinstance(h[0], (list, tuple, set)):
        h = ([h[0]],)
    return _giong(v, h[0])


def _doc_hang(chu):
    try:
        return (ast.literal_eval(chu),)
    except (ValueError, SyntaxError, TypeError, MemoryError, RecursionError):
        return None


# ---------------------------------------------------------------- chọn câu hỏi
#
# Máy không biết thế nào là đúng, người học biết. Việc của máy là chọn CHỖ ĐÁNG HỎI. Cách chọn: sửa thử từng chi tiết nhỏ trong
# chính đoạn mã, chạy cả bản gốc lẫn các bản sửa thử, rồi lấy đầu vào nào làm nhiều bản sửa thử ra kết quả khác nhất. Với
# `return diem > 5`, bản `>=` và bản `> 4` chỉ khác bản gốc ở đúng diem = 5, nên câu hỏi rơi vào đúng số 5.
# Ý tưởng cũ (kiểm thử đột biến, 1978; GuardRails, 2023, dùng nó để hỏi lập trình viên về mã Copilot gợi ý).

HOI_TOI_DA = 3
_DOI_SANH = {ast.Lt: ast.LtE, ast.LtE: ast.Lt, ast.Gt: ast.GtE, ast.GtE: ast.Gt}


def _thay_nut(n, khuon):
    """Biến nút `n` thành biểu thức `khuon`, trong đó _A là chính nó lúc đầu, _B _C là hai ô đầu của lời gọi. Trả về cặp (áp dụng, hoàn lại)."""
    cu = copy.copy(n)
    o = {'_A': cu, '_B': (getattr(n, 'args', None) or [cu])[0], '_C': (getattr(n, 'args', None) or [cu])[-1]}
    if isinstance(n, ast.BoolOp):
        o.update(_B=n.values[0], _C=n.values[-1])
    elif isinstance(n, ast.Compare):
        o.update(_B=n.left, _C=n.comparators[0])
    elif isinstance(n, ast.BinOp):
        o.update(_B=n.left, _C=n.right)
    elif isinstance(n, ast.UnaryOp):
        o.update(_B=n.operand)
    if isinstance(getattr(n, 'func', None), ast.Attribute):
        o['_D'] = n.func.value

    class Dien(ast.NodeTransformer):
        def visit_Name(self, x):
            return o.get(x.id, x)
    moi = ast.fix_missing_locations(ast.copy_location(Dien().visit(ast.parse(khuon, mode='eval').body), n))
    goc = n.__class__, n.__dict__

    def ap():
        n.__class__, n.__dict__ = moi.__class__, moi.__dict__

    def hoan():
        n.__class__, n.__dict__ = goc
    return ap, hoan


def _khuon(n):
    """Những cách viết GẦN GIỐNG mà người mới hay lẫn với cách đang có."""
    if isinstance(n, ast.Call) and not n.keywords:
        ten, k = getattr(n.func, 'id', None), len(n.args)
        if ten in ('max', 'min') and k == 2:
            return ['_B', '_C']
        if ten in ('max', 'min', 'sorted') and k == 1:
            return [ten + '(_B, key=lambda v: (len(v), v))', ten + '(_B, key=_tu_nhien_)'] + (['sorted(dict.fromkeys(_B))', 'list(_B)', '_giu_(_B)'] if ten == 'sorted' else [])
        if ten in ('sum', 'len') and k == 1:
            return [ten + '(dict.fromkeys(_B))']
        if ten == 'round' and k == 1:
            return ['int(_B + .5)', 'int(_B)']
        if ten == 'int' and k == 1:
            return ['round(float(_B))']
        if ten == 'zip' and k == 2:
            return ['_dai_(_B, _C)']
        if ten == 'set' and k == 1:
            return ['tuple(sorted(_B))']
        if ten == 'range' and k in (1, 2):
            return ['range(_B + 1)'] if k == 1 else ['range(_B, _C + 1)']
        ten = getattr(n.func, 'attr', None)
        if ten in ('lower', 'upper', 'strip', 'title', 'capitalize') and not k:
            return ['_D']
        if ten in ('rstrip', 'lstrip', 'strip') and k == 1 and len(_hang(n.args[0]) or ()) and isinstance(n.args[0], ast.Constant) and len(str(n.args[0].value)) > 1:
            return [f'_D.{"removeprefix" if ten == "lstrip" else "removesuffix"}(_B)']
        if ten == 'split' and k == 1:
            return ['_D.split()']
        if ten == 'split':
            return ["_D.split(' ')"]
    if isinstance(n, ast.Compare) and len(n.ops) == 1:
        if isinstance(n.ops[0], ast.In):
            return ['_B == _C', '_B in _C.split()', '_B in _C.split(", ")', '_B.lower() in _C.lower()']
        if isinstance(n.ops[0], ast.Eq):
            return ['_B >= _C', '_B <= _C', '_B.lower() == _C.lower()']
    if isinstance(n, ast.BinOp) and isinstance(n.op, ast.FloorDiv):
        return ['-(-_B // _C)']
    if isinstance(n, ast.BoolOp) and isinstance(n.op, ast.Or) and len(n.values) == 2:
        a, b = n.values
        if isinstance(b, ast.Constant) and isinstance(a, ast.Compare):  # thu == "T7" or "CN"
            return [ast.unparse(a) + ' or ' + ast.unparse(a.left) + ' == ' + ast.unparse(b)]
        if isinstance(b, ast.BoolOp) and len(b.values) == 2:  # a or b and c: `and` gộp trước
            return [f'({ast.unparse(a)} or {ast.unparse(b.values[0])}) and {ast.unparse(b.values[1])}']
        if isinstance(a, ast.BoolOp) and len(a.values) == 2:
            return [f'{ast.unparse(a.values[0])} and ({ast.unparse(a.values[1])} or {ast.unparse(b)})']
    return []


def _chuan(ten, kieu):
    """Chuẩn hoá cả một ô đầu vào. Kết quả có đổi không khi bỏ dấu cách thừa, bỏ chữ hoa, bỏ số trùng, xếp lại thứ tự? Đổi thì đó là chỗ đáng hỏi."""
    if kieu == 'str':
        return [f'" ".join({ten}.split())', f'{ten}.lower()', f'{ten}.replace(" ", "")']
    if isinstance(kieu, list) and kieu[0] == 'list':
        return [f'list(dict.fromkeys({ten}))', f'sorted({ten})', f'[x for x in {ten} if x]']
    return []


def _tu_nhien_(v):
    """Xếp '9:30' trước '10:30': số trong chữ so theo giá trị."""
    return [(0, int(k), '') if k.isdigit() else (1, 0, k) for k in _KHUC.findall(str(v))]


def _giu_(v):
    """Như sorted() nhưng không xếp: giữ thứ tự của tham số đầu tiên chứa đủ các phần tử."""
    than = sys._getframe(1).f_locals
    goc = next((x for x in than.values() if isinstance(x, (list, tuple)) and len(x) >= len(v) and all(y in x for y in v)), None)
    return sorted(v) if goc is None else [x for x in dict.fromkeys(goc) if x in v]


_THEM = {'_dai_': itertools.zip_longest, '_tu_nhien_': _tu_nhien_, '_giu_': _giu_}


def _sua_thu(goc, ts=()):
    """Sinh (nút gốc của phép so sánh nếu có, áp dụng, hoàn lại): mỗi lần một thay đổi nhỏ, sửa ngay trên cây rồi trả lại như cũ."""
    def dat(vat, ten, moi):
        cu = getattr(vat, ten)
        return lambda: setattr(vat, ten, moi), lambda: setattr(vat, ten, cu)
    mu = any(isinstance(n, ast.BinOp) and isinstance(n.op, (ast.Pow, ast.LShift)) and not isinstance(n.right, ast.Constant) for n in ast.walk(goc))
    cam = {id(x) for n in ast.walk(goc) if isinstance(n, ast.BinOp) and isinstance(n.op, (ast.Pow, ast.LShift)) for x in ast.walk(n.right)}
    cam |= {id(x) for n in ast.walk(goc) if isinstance(n, ast.arguments) for d in n.defaults for x in ast.walk(d)}
    if ts:
        ds = next((t['ten'] for t in ts if isinstance(t['kieu'], list) and t['kieu'][0] == 'list' or t['kieu'] == 'str'), None)
        for t in ts:
            for k in _chuan(t['ten'], t['kieu']) + ([f'{t["ten"]} % len({ds})', f'min({t["ten"]}, len({ds}))'] if ds and t['kieu'] == 'int' else []):
                yield (None, *dat(goc, 'body', ast.parse(f'{t["ten"]} = {k}').body + goc.body))
    trong_ss = {id(x): n for n in ast.walk(goc) if isinstance(n, ast.Compare) for x in ast.walk(n)}
    for n in list(ast.walk(goc)):
        if id(n) not in cam:
            for k in _khuon(n):
                yield (None, *_thay_nut(n, k))
        if isinstance(n, (ast.If, ast.IfExp)):  # `if diem:` bỏ sót số 0
            m = n.test.operand if isinstance(n.test, ast.UnaryOp) and isinstance(n.test.op, ast.Not) else n.test
            if not isinstance(m, (ast.Compare, ast.BoolOp)):
                yield (None, *_thay_nut(n.test, '_B is None' if m is not n.test else '_A is not None'))
        if isinstance(n, ast.If) and not n.orelse:
            dung = {x.id for x in ast.walk(n.test) if isinstance(x, ast.Name)}
            if any(isinstance(c, ast.AugAssign) and getattr(c.target, 'id', None) in dung for c in n.body):  # đổi 60 phút thành giờ đúng một lần
                yield (None, *dat(n, 'body', [ast.copy_location(ast.While(n.test, n.body, []), n)]))
        if isinstance(n, ast.Compare):
            for i, o in enumerate(n.ops):
                if type(o) in _DOI_SANH:
                    yield (n, *dat(n, 'ops', n.ops[:i] + [_DOI_SANH[type(o)]()] + n.ops[i + 1:]))
        elif isinstance(n, ast.If) and len(n.orelse) == 1 and isinstance(n.orelse[0], ast.If):
            # Đảo hai nhánh if/elif: chỉ đầu vào khớp CẢ HAI điều kiện mới ra khác, đúng chỗ thứ tự nhánh gây lỗi.
            m = n.orelse[0]
            cu = n.test, n.body, m.test, m.body

            def dao(n=n, m=m, cu=cu):
                m.test, m.body, n.test, n.body = cu

            def ve(n=n, m=m, cu=cu):
                n.test, n.body, m.test, m.body = cu
            yield None, dao, ve
            if len(m.orelse) == 1 and isinstance(m.orelse[0], ast.If):  # nhánh thứ ba đứng sau hai nhánh rộng hơn nó
                b = m.orelse[0]
                cu3 = n.test, n.body, n.orelse

                def len_dau(n=n, b=b, cu3=cu3):
                    n.orelse = [ast.copy_location(ast.If(*cu3), n)]
                    n.test, n.body = b.test, b.body

                def ve3(n=n, cu3=cu3):
                    n.test, n.body, n.orelse = cu3
                yield None, len_dau, ve3
        elif isinstance(n, ast.BoolOp):
            yield (None, *dat(n, 'op', ast.Or() if isinstance(n.op, ast.And) else ast.And()))
            for i in range(len(n.values)):
                yield (None, *dat(n, 'values', n.values[:i] + n.values[i + 1:])) if len(n.values) > 2 else (None, *_thay_nut(n, f'_{"BC"[i]}'))
        elif isinstance(n, ast.Constant) and type(n.value) in (int, float) and id(n) not in cam:
            for v in (n.value + 1, n.value - 1):
                yield (trong_ss.get(id(n)), *dat(n, 'value', v))
        elif isinstance(n, ast.BinOp) and isinstance(n.op, ast.FloorDiv):
            yield (None, *dat(n, 'op', ast.Div()))
        elif isinstance(n, (ast.For, ast.comprehension)):
            for dau, cuoi in ((1, None), (None, -1)):  # vòng lặp bỏ phần tử đầu, hoặc bỏ phần tử cuối
                lat = ast.Subscript(ast.Call(ast.Name('list', ast.Load()), [n.iter], []),
                                    ast.Slice(dau and ast.Constant(dau), ast.UnaryOp(ast.USub(), ast.Constant(1)) if cuoi else None), ast.Load())
                yield (None, *dat(n, 'iter', ast.copy_location(lat, n.iter)))
            for k in ('list({})', 'list(dict.fromkeys({}))'):  # xoá phần tử ngay khi đang duyệt; bỏ qua phần tử trùng
                goi = ast.parse(k.format('_'), mode='eval').body
                trong = goi.args[0] if isinstance(goi.args[0], ast.Name) else goi.args[0]
                (goi if isinstance(trong, ast.Name) else trong).args = [n.iter]
                yield (None, *dat(n, 'iter', ast.copy_location(goi, n.iter)))
        if not mu:
            for cho in ('body', 'orelse'):
                than = getattr(n, cho, None)
                if isinstance(than, list) and not isinstance(n, (ast.Module, ast.ClassDef)):
                    for i, c in enumerate(than):
                        if isinstance(c, (ast.Assign, ast.AugAssign, ast.If, ast.Expr, ast.Return)) and not (
                                isinstance(c, ast.Expr) and isinstance(c.value, ast.Constant)):
                            yield (None, *dat(n, cho, than[:i] + [ast.copy_location(ast.Pass(), c)] + than[i + 1:]))


def _la(v):
    """Mọi giá trị đơn nằm trong một đầu vào."""
    if isinstance(v, dict):
        v = list(v.keys()) + list(v.values())
    if isinstance(v, (list, tuple, set)):
        for x in v:
            yield from _la(x)
    else:
        yield v


def _doc_duoc(v, sau=0):
    """Người học có tính nhẩm được với đầu vào này không."""
    if isinstance(v, float):
        return abs(v) < 10 ** 7 and round(v, 1) == v
    if isinstance(v, int):
        return abs(v) <= 10 ** 9
    if isinstance(v, str):
        return len(v) <= 12 and (v == ' '.join(v.split()) or v in _CHU_THUONG)
    if not hasattr(v, '__len__'):  # None trong danh sách mẫu, số phức…
        return v is None
    return len(v) <= (4 if sau == 0 else 3) and all(_doc_duoc(x, sau + 1) for x in (list(v) + list(v.values()) if isinstance(v, dict) else v))


def _ban_sua(dich, gian_goc):
    """Với mỗi thay đổi nhỏ, trả về một hàm chạy bản đã sửa. Hàm: dịch lại đúng một `def`. Cả chương trình: dịch lại cả bài."""
    ma = dich.ma
    ham = dich.kieu_dich == 'ham'
    if ham:
        goc = dich.nut
    else:
        ten = {t['ten'] for t in dich.ts}
        goc = ast.Module([n for n in ma.cay.body if not (isinstance(n, ast.Assign) and getattr(n.targets[0], 'id', None) in ten)], [])
    for ss, ap, hoan in _sua_thu(goc, dich.ts if ham else ()):
        ap()
        try:
            if ham:
                g = {**gian_goc, **_THEM}
                exec(ma._dich([dich.nut]), g)
                yield ss, (lambda a, g=g: ma._bao(lambda: g[dich.ten](*a)))
            else:
                m = copy.copy(ma)
                m.day_du = ma._dich(ma.cay.body) if dich.kieu_dich == 'nhap' else None
                k = _KichBan(m, dich.bien)
                if dich.kieu_dich == 'nhap':
                    k._sinh = lambda *_: '1'
                else:
                    k.dich()
                yield ss, k.chay
        except (SyntaxError, ValueError, TypeError):
            continue
        finally:
            hoan()


def _tham(ta, lo, chon, thay_kq, n):
    """Chọn dần từng câu. Gần như mọi thứ do số bản sửa thử tách được quyết định; bốn số nhỏ phía sau chỉ để phân thắng bại khi hoà."""
    chon, lo, thay_kq = list(chon), list(lo), set(thay_kq)
    tong = max(1e-9, sum(len(t) ** -.5 for t in lo))
    while len(chon) < min(n, len(ta)):
        for i in chon:
            lo = [t for t in lo if i not in t]
            thay_kq.add(ta[i]['ra'])
        dem = Counter()
        for t in lo:  # bản sửa thử nào ít đầu vào phân biệt được thì càng đáng hỏi
            for i in t:
                dem[i] += len(t) ** -.5
        the = {ta[i]['the'] for i in chon}

        def diem(i):
            c = ta[i]
            return (4 * dem[i] / tong + .3 * (c['the'] in ('mốc', 'ô mốc', 'cả hai', 'cặp nhãn')) - .3 * (c['the'] in the)
                    + .1 * (c['ra'] not in thay_kq) - .3 * c['la']), -i
        chon.append(max((i for i in range(len(ta)) if i not in chon), key=diem))
    return chon


def _chon_hoi(tim):
    """Tối đa ba đầu vào đáng hỏi, tính cả những câu đã hỏi. Cùng một đoạn mã thì luôn ra cùng các câu."""
    d, tuy, ma = tim.d, tim.tuy, tim.d.ma
    con = tuy.get('soHoi', HOI_TOI_DA) - len(tuy.get('viDu', [])) - len(tuy.get('khongChac', []))
    if con <= 0 or ma.ngau or not tim.xong:
        return []
    han = time.perf_counter() + GIAY_HOI
    # Lời gọi có sẵn trong bài: người học đã thấy kết quả của chúng rồi, hỏi lại là thừa.
    mau = d.mau_du()
    da_hoi = [a for a in (_doc_args(v['vao']) for v in tuy.get('viDu', []) + tuy.get('khongChac', []) if v.get('ten') == d.ten) if a is not None]
    bo = {_viet(a, 2000) for a in mau + da_hoi}

    def hoi_duoc(a, r):
        return (r.gt is not None or r.in_ra.strip()) and _viet(a, 2000) not in bo and len(_viet(r.ra)) <= 64 and (
            all(_doc_duoc(x) for x in a) or (_viet(a, 2000) in tim.gan and len(_viet(a, 2000)) <= 76))

    mss = set(tim.kho.ss)
    moc = {x for x in tim.kho.goc if x in mss or float(x).is_integer()}
    so_o = [t for t in d.ts if t['kieu'] in ('int', 'so')]

    def thang(t):  # biến đang đo bằng trăm nghìn đồng thì hỏi "nếu là 4 đồng" chẳng ai trả lời được
        if t['kieu'] not in ('int', 'so'):
            return 0
        to = [abs(m) for m in t['mau'] if _so(m) and m] or (mss if len(so_o) == 1 else ())
        return min(map(abs, to), default=0)
    thang_o = [0 if x < 1000 else x / 50 for x in map(thang, d.ts)]
    tran_o = [max([1000] + [abs(m) * 50 for m in t['mau']]) if t in so_o and t['mau'] and all(map(_so, t['mau'])) else 10 ** 12 for t in d.ts]

    so_mau = [x for a in mau for v in a for x in _la(v) if _so(x)]
    co_am, co_le = any(x < 0 for x in so_mau), any(isinstance(x, float) and not x.is_integer() for x in so_mau)

    def la(v):  # khó hình dung thì để sau: số âm, danh sách rỗng, số lẻ, số to mà không tròn
        g, v = v, tim.gt(v)
        lac = any(_so(x) and (0 < abs(x) < t or abs(x) > c) for x, t, c in zip(v, thang_o, tran_o))
        rac = any(isinstance(x, str) and _viet(x, 2000) not in th for x, th in zip(v, tim.thuong)) if d.ts else False
        ds = list(_la(v))
        so = [x for x in ds if _so(x)]
        return (lac * 4 + rac + bool(mau and _viet(g, 2000) not in tim.gan) * 3 + any(x < 0 for x in so) * (0 if co_am else 2) + any(hasattr(x, '__len__') and not len(x) for x in list(v) + ds) * 1.5
                + any(isinstance(x, float) and not x.is_integer() and x not in moc for x in so) * (not co_le) + (len(ds) > 3) * .5
                + any(abs(x) >= 1000 and x % 100 and x not in moc for x in so) * 4 + any(x == 0 and 0 not in moc for x in so) * (.7 if 0 in so_mau or not mau else 1.5)
                + any(isinstance(x, str) and len(x) == 1 and x not in tim.kho.chu for x in ds) * .4)
    if d.kieu_dich == 'bien':  # chương trình có biến sẵn: mỗi câu chỉ đổi một biến so với bản người học viết
        ung = [c for c in tim.xong if sum(not _bang(v, m) for v, m in zip(c[0], mau[0])) == 1]
    else:
        ung = tim.xong
    ung = sorted((c for c in ung if hoi_duoc(*c)), key=lambda c: (la(c[0]), tim._do(c[0])))
    if not ung:
        return []
    theo_kq = {}
    for c in ung:
        theo_kq.setdefault(_viet(c[1].ra), []).append(c)
    be = [c for c in ung if any(_so(x) and x in moc for x in _la(tim.gt(c[0])))][:20]
    be += sorted((c for c in ung if _viet(c[0], 2000) in tim.gan), key=lambda c: tim.gan[_viet(c[0], 2000)])[:60]
    be += [c for c in ung if tim.tu_nhien(c[0]) == 1][:24]
    for i in range(12):
        be += [ds[i] for ds in theo_kq.values() if i < len(ds)]
        if len(be) > 90:
            break
    gay = tim.gan_nhu_luon()
    gay = [c for c in ung if any(c[0] is g or c[0] == g for g in gay)][:1]
    ho = {}
    for c in gay + be:
        ho.setdefault(_viet(c[0], 2000), c)
    ho = list(ho.values())[:100]
    ho.sort(key=lambda c: (la(c[0]), tim._do(c[0])))

    lo, chet = [], {}
    gian = None
    if d.kieu_dich == 'ham':
        gian = ma.moi()
        ma._bao(lambda: exec(ma.khai_bao, gian))
    luot, cu = [(a, d.chay(a)) for a in mau[:4] + da_hoi], (ma.giay, ma.toi_da)
    ma.giay, ma.toi_da = .03, 4000  # bản sửa thử chạy mãi thì chỉ cần biết là nó khác
    try:
        for ss, chay in _ban_sua(d, gian):
            if time.perf_counter() > han:
                break

            def khac(c, chay=chay):
                s = chay(copy.deepcopy(c[0]))
                return s.loai != 'ra' or not _bang(s.ra, c[1].ra)
            if any(khac(c) for c in luot):
                if ss is not None:
                    chet[id(ss)] = (ss, True)
                continue
            tach = {i for i, c in enumerate(ho) if khac(c)}
            if ss is not None:
                chet[id(ss)] = (ss, bool(tach) or chet.get(id(ss), (0, False))[1])
            if tach:
                lo.append(tach)
    finally:
        ma.giay, ma.toi_da = cu

    # Phép so sánh mà sửa kiểu gì kết quả cũng không đổi: nhánh đó không bao giờ tới. Hỏi ngay tại con số của nó.
    cham = set()
    for ss, song in chet.values():
        if not song:
            so = {x.value for x in ast.walk(ss) if isinstance(x, ast.Constant) and _so(x.value)}
            i = next((i for i, c in enumerate(ho) if any(_so(x) and x in so for x in _la(tim.gt(c[0])))), None)
            if i is not None:
                cham.add(i)
    chon, thay_kq = [], {_viet(r.ra) for _, r in luot}
    if cham:
        chon.append(min(cham))
    if gay and ho.index(gay[0]) not in chon:
        chon.append(ho.index(gay[0]))
    the = []
    for c in ho:
        v = _viet(c[0], 2000)
        so = [x for x in _la(tim.gt(c[0])) if _so(x)]
        the.append(tim.gan[v][1] if v in tim.gan else 'mốc' if any(x in mss for x in so) else 'mốc+' if any(x - 1 in mss for x in so)
                   else 'đời thường' if tim.tu_nhien(c[0]) == 1 else 'bừa')
    ta = [{'ra': _viet(c[1].ra), 'la': la(c[0]), 'the': t} for c, t in zip(ho, the)]
    chon = _tham(ta, lo, chon, thay_kq, HOI_TOI_DA)
    return [tim.cau(*ho[i]) for i in chon[:con]]


def _kiem_lai(dich, dich2, tuy):
    """Đầu vào từng làm hỏng, chạy lại sau khi sửa. Đây là thứ cho người học thấy mình ĐÃ sửa được gì."""
    ra = []
    for c in tuy.get('kiemLai', []):
        a = _doc_args(c['args'])
        if a is None or c.get('ten') != dich.ten or (dich.kieu_dich != 'nhap' and dich.kieu_dich != 'ham' and len(a) != len(dich.ts)):
            continue
        if dich.kieu_dich == 'nhap':
            dich._sinh = lambda *_: '1'
        r = dich.chay(a)
        on = r.loai in ('ra', 'tu-choi')
        if on and c['loai'] == 'quen-tra':
            on = r.gt is not None
        elif on and c['loai'] == 'nho':
            s = dich.chay_hai_lan(a)
            on = s.loai == 'ra' and s.gt is not None and _bang(s.gt[0], s.gt[1])
        elif on and c['loai'] == 'khac' and dich2:
            s = dich2.chay(a)
            on = r.loai == s.loai == 'ra' and _bang(r.ra, s.ra)
        elif on and c['loai'] == 'vi-du':
            on = _khop(c.get('mong', ''), r) is True
        ra.append({'khoa': c['khoa'], 'on': on, 'ra': _ra(r)})
    return ra


def _doi(ma, c):
    """Đối chiếu MỘT câu trả lời với mã. Tách khỏi lượt thử lớn để bấm trả lời là thấy ngay."""
    a = _doc_args(c['vao'])
    if c.get('ten'):
        d = _HamThu(ma, c['ten'])
    else:
        d = _KichBan(ma, None if ma.cho_nhap else _bien_dau(ma))
        d._sinh = lambda *_: '1'
    r = d.chay(a)
    return {'khop': _khop(c['ra'], r), 'ra': _ra(r)}


def _ra(r):
    if r.loai == 'ra':
        return {'loai': 'ra', 'gt': _viet(r.gt), 'in': r.in_ra[:400], 'trong': r.gt is None}
    return {'loai': r.loai, 'tenLoi': r.ten_loi, 'nhan': r.nhan, 'dong': r.dong, 'in': r.in_ra[:200]}


def _thu_dich(dich, dich2, tuy, Tim):
    """Thử một đích. Trả dict đủ để vẽ màn kết quả."""
    tim = Tim(dich, tuy, dich2)
    thay = list(tim.tim_vi_du())
    tim.quet()
    ham = dich.kieu_dich == 'ham'
    k = {'dich': dich.kieu_dich, 'ten': dich.ten}
    if ham and not tim.xong and not tim.dem['tu-choi'] and not all(t['mau'] for t in dich.ts) and not any(h[0] == 'lau' for h in tim.hong):
        # Không lượt nào chạy được mà máy cũng chưa thấy lời gọi nào đọc được: nhiều khả năng đoán sai kiểu, đừng đổ cho mã.
        da_goi = any(isinstance(n, ast.Call) and getattr(n.func, 'id', None) == dich.ten and n.args for n in ast.walk(dich.ma.cay))
        h = max(tim.hong.values(), key=lambda h: h[2], default=None)
        return {**k, 'loai': 'chua-ho-tro' if da_goi else 'can-vi-du', 'goi': dich.goi(h[0]) if h else None}
    if ham and tim.xong and all(r.gt is None and not r.in_ra and _bang(r.sau, a) for a, r in tim.xong) and not thay:
        return {**k, 'loai': 'khong-tra'}
    thay += list(tim.tim_khac())
    hoi = []
    if not dich2:
        for nguon_tim in (tim.tim_loi, tim.tim_quen_tra, tim.tim_nho):
            thay += [m for m in nguon_tim() if not tim.bo(m)]
        if not thay:
            hoi = _chon_hoi(tim)
    sua = None
    if ham:
        for a, r in sorted(tim.xong, key=lambda c: tim._do(c[0])):
            if r.gt is not None and r.sau is not None and not _bang(r.sau, a):
                sua = {'goi': dich.goi(a), 'truoc': [_viet(x) for x in a], 'sau': [_viet(x) for x in r.sau]}
                break
    return {**k, 'loai': 'xong', 'soLuot': tim.dem['luot'], 'tuChoi': tim.dem['tu-choi'], 'thay': thay[:4], 'hoi': hoi, 'suaDauVao': sua,
            'ngauNhien': bool(dich.ma.ngau)}


def _pe_thu(nguon, tuy_json='{}'):
    """Vào: mã nguồn và tuỳ chọn. Ra: JSON. Không bao giờ ném vì mã của người học."""
    tuy = json.loads(tuy_json or '{}')
    t0 = time.perf_counter()

    def xong(**k):
        # hetBoNho: bộ nhớ của worker không co lại được, trang phải thay worker sau lượt này.
        return json.dumps({'v': 1, 'ms': round((time.perf_counter() - t0) * 1000), 'hetBoNho': HET_BO_NHO > 0, **k}, ensure_ascii=False)
    try:
        ma = _Ma(nguon, True)
    except SyntaxError as e:
        return xong(loai='cu-phap', dong=e.lineno, nhan=e.msg)
    except (ValueError, RecursionError, MemoryError) as e:
        return xong(loai='cu-phap', dong=None, nhan=str(e)[:200])
    ma2 = None
    if tuy.get('banKhac'):
        try:
            ma2 = _Ma(tuy['banKhac'], True)
        except (SyntaxError, ValueError, RecursionError, MemoryError) as e:
            return xong(loai='cu-phap-ban-khac', dong=getattr(e, 'lineno', None), nhan=str(getattr(e, 'msg', e))[:200])

    for m in filter(None, (ma, ma2)):
        ngoai = sorted({(a.name if isinstance(n, ast.Import) else n.module or '').split('.')[0] for n in ast.walk(m.cay)
                        if isinstance(n, (ast.Import, ast.ImportFrom)) for a in n.names} & _GOI_NGOAI)
        if ngoai:  # lặp 300 lượt một lời gọi mạng là làm phiền máy chủ của người khác
            return xong(loai='goi-ra-ngoai', nhan=ngoai[0])
        if any(isinstance(n, ast.Call) and (getattr(n.func, 'id', None) == 'open' or getattr(n.func, 'attr', '').startswith('read_')) for n in ast.walk(m.cay)):
            return xong(loai='doc-tep')

    ngu = time.sleep
    time.sleep = lambda *_: None  # mã của người học ngủ 1 giây thì 300 lượt là 5 phút
    try:
        if tuy.get('doi'):
            return xong(loai='doi', **_doi(ma, tuy['doi']))
        chon, ung = _chon(ma, tuy.get('ham'))
        if not chon:
            if ma.cho_nhap:
                dich, Tim = _KichBan(ma, None), _TimNhap
            else:
                bien = _bien_dau(ma)
                if not bien:
                    return xong(loai='khong-co-dau-vao', ham=ung)
                dich, Tim = _KichBan(ma, bien), _Tim
            dich2 = None
            if ma2:
                dich2 = _KichBan(ma2, _bien_dau(ma2) if dich.kieu_dich == 'bien' else None)
                if dich.kieu_dich == 'bien' and [t['ten'] for t in dich2.ts] != [t['ten'] for t in dich.ts]:
                    return xong(loai='ban-khac-lech-tham-so', ham=ung, ten2=None)
            return xong(ham=ung, daThu=[], kiemLai=_kiem_lai(dich, dich2, tuy), **_thu_dich(dich, dich2, tuy, Tim))

        for m, loai in ((ma, 'khong-mo-duoc'), (ma2, 'khong-mo-duoc-ban-khac')):
            r = m and m._bao(lambda: exec(m.khai_bao, m.moi()))
            if r and r.loai != 'ra':
                return xong(loai=loai, dong=r.dong, tenLoi=r.ten_loi, nhan=r.nhan, ham=ung)
        if ma2 and not tuy.get('ham'):  # so hai bản: hàm phụ khác nhau cũng là khác nhau
            chon += [n for n in ung[::-1] if n not in chon and n in ma2.suy.ham]
        # Chạy lại ca cũ cho MỌI hàm trước: vòng dưới dừng ở hàm đầu tiên có chuyện, mà người học cần biết hàm kia đã sửa được chưa.
        kiem = []
        for ten in dict.fromkeys(c.get('ten') for c in tuy.get('kiemLai', [])):
            if ten in ma.suy.ham:
                ten2 = ten if ma2 and ten in ma2.suy.ham else None
                kiem += _kiem_lai(_HamThu(ma, ten), _HamThu(ma2, ten2) if ten2 else None, tuy)
        tot, lech, da_thu = None, None, []
        for ten in chon:
            if da_thu and time.perf_counter() - t0 > GIAY_TONG:
                break
            dich, dich2 = _HamThu(ma, ten), None
            for t in dich.ts:  # người học tự nói kiểu thì nghe người học
                if t['ten'] in tuy.get('kieu', {}):
                    t['kieu'] = tuy['kieu'][t['ten']]
            if ma2:
                ten2 = ten if ten in ma2.suy.ham else _chon(ma2, None)[0][0] if len(chon) == 1 and _chon(ma2, None)[0] else None
                if not ten2:
                    lech = lech or dict(loai='ban-khac-thieu-ham', ten=ten)
                    continue
                dich2 = _HamThu(ma2, ten2)
                if len(dich2.ts) != len(dich.ts):
                    lech = lech or dict(loai='ban-khac-lech-tham-so', ten=ten, ten2=ten2)
                    continue
            _do_kieu(dich)
            k = _thu_dich(dich, dich2, tuy, _Tim)
            da_thu.append(ten)
            if tot is None or (tot['loai'] != 'xong' and k['loai'] == 'xong') or (_nang(k) > _nang(tot)):
                tot = k
            if _nang(k) == 2:
                break
        return xong(ham=ung, daThu=da_thu, kiemLai=kiem, **(tot or lech or dict(loai='khong-co-dau-vao')))
    finally:
        time.sleep = ngu
        random.seed()  # _bao gieo hạt cố định; để nguyên thì lần Chạy sau, random của người học lúc nào cũng ra một dãy


def _nang(k):
    """2 = có điều chắc chắn để đưa ra, 1 = có một câu để hỏi, 0 = chưa thấy gì."""
    th = k.get('thay') or []
    return 2 if th else 1 if k.get('hoi') else 0
