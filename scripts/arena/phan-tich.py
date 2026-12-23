# Phân tích mã Python của đề Đấu trường bằng cây cú pháp (chạy TRONG Pyodide, do dung.mjs nạp).
#
# Ba việc, đều chỉ dựa vào mã chứ không dựa vào lời khai của người soạn:
#   khai_niem(code)  mã này dùng những cấu trúc Python nào  -> biết đề cần tới bài nào
#   dot_bien(code)   các bản sai MỘT CHỖ của mã này          -> đề "Bắt lỗi", đáp án nhiễu, chẩn đoán
#   hang_so(code)    các con số viết thẳng trong mã           -> chỗ đáng thử nhất khi tìm đầu vào làm sai
import ast
import io
import json
import sys

# ---------------------------------------------------------------- khái niệm


def _ten(node):
    """Tên khái niệm của một nút cú pháp; None = nút chỉ là khung (Module, Expr, Load…)."""
    t = type(node).__name__
    if isinstance(node, ast.Call):
        f = node.func
        if isinstance(f, ast.Name):
            return 'goi:' + f.id
        if isinstance(f, ast.Attribute):
            return 'pt:' + f.attr
        return 'goi:?'
    if isinstance(node, ast.BinOp):
        return 'toan:' + type(node.op).__name__
    if isinstance(node, ast.AugAssign):
        return 'cong-don'
    if isinstance(node, ast.BoolOp):
        return 'logic:' + type(node.op).__name__
    if isinstance(node, ast.UnaryOp):
        return 'dau:' + type(node.op).__name__
    if isinstance(node, ast.Subscript):
        return 'cat-doan' if isinstance(node.slice, ast.Slice) else 'chi-so'
    if isinstance(node, ast.Constant):
        return 'hang:' + type(node.value).__name__
    if isinstance(node, (ast.Load, ast.Store, ast.Del, ast.Module, ast.Expr, ast.Name, ast.Slice, ast.keyword,
                         ast.arguments, ast.arg, ast.operator, ast.unaryop, ast.boolop, ast.cmpop, ast.comprehension,
                         ast.FormattedValue, ast.Attribute, ast.alias)):
        return None
    return 'cu:' + t


def khai_niem(code):
    """Tập khái niệm mà mã dùng. Hàm do CHÍNH mã đó định nghĩa thì không tính là khái niệm phải học."""
    cay = ast.parse(code)
    tu_dat = {n.name for n in ast.walk(cay) if isinstance(n, ast.FunctionDef)}
    # callback = add_one rồi callback(): tên biến giữ một hàm, không phải hàm có sẵn
    gan = {t.id for n in ast.walk(cay) if isinstance(n, ast.Assign) for t in n.targets if isinstance(t, ast.Name)}
    ngoai = {t.id for n in cay.body if isinstance(n, ast.Assign) for t in n.targets if isinstance(t, ast.Name)}
    ra = {}
    for n in ast.walk(cay):
        dong = getattr(n, 'lineno', 0)
        ten = _ten(n)
        if ten and not (ten[:4] == 'goi:' and ten[4:] in (tu_dat | gan)):
            ra.setdefault(ten, dong)
        if isinstance(n, ast.Compare):
            for op in n.ops:
                ra.setdefault('so:' + type(op).__name__, dong)
            if len(n.ops) > 1:
                ra.setdefault('so-noi', dong)
        if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Tuple):
            ra.setdefault('tach-bo', dong)
        if isinstance(n, ast.FunctionDef):
            if n.args.defaults:
                ra.setdefault('mac-dinh', dong)
            if any(isinstance(t, ast.Name) and t.id in ngoai for c in n.body if isinstance(c, ast.Assign) for t in c.targets):
                ra.setdefault('bien-rieng', dong)
            if any(isinstance(c, ast.FunctionDef) and c is not n for c in ast.walk(n)):
                ra.setdefault('ham-long', dong)
        # `+` và `*` với một chuỗi viết thẳng là nối và lặp chuỗi, không phải phép tính của PY01
        if isinstance(n, ast.BinOp) and type(n.op).__name__ in ('Add', 'Mult') and any(
                isinstance(v, ast.Constant) and isinstance(v.value, str) for v in (n.left, n.right)):
            ra.setdefault('noi-chuoi' if isinstance(n.op, ast.Add) else 'lap-chuoi', dong)
        # a + b * c: đọc từ trái sang phải thì ra số khác, nên phải biết phép nào tính trước
        if isinstance(n, ast.BinOp) and isinstance(n.op, (ast.Add, ast.Sub)) and isinstance(n.right, ast.BinOp) and isinstance(
                n.right.op, (ast.Mult, ast.Div, ast.FloorDiv, ast.Mod)):
            ra.setdefault('thu-tu', dong)
        if isinstance(n, ast.Assign) and isinstance(n.value, ast.Name) and n.value.id in tu_dat:
            ra.setdefault('ten-ham', dong)
        if isinstance(n, ast.FormattedValue) and n.format_spec:
            ra.setdefault('dinh-dang', dong)
    return ra


def hang_so(code):
    """Mọi con số viết trong mã, kể cả độ dài các chuỗi (mốc hay sai nhất nằm quanh chúng)."""
    so = set()
    for n in ast.walk(ast.parse(code)):
        if isinstance(n, ast.Constant) and type(n.value) in (int, float):
            so.add(n.value)
    return sorted(so)


# ---------------------------------------------------------------- đột biến


class _Nguon:
    """Mã nguồn sửa được theo vị trí nút. ast đếm cột bằng BYTE UTF-8, nên sửa trên bytes chứ không trên str."""

    def __init__(self, code):
        self.b = code.encode('utf-8')
        self.dau = [0]
        for d in self.b.split(b'\n'):
            self.dau.append(self.dau[-1] + len(d) + 1)

    def vt(self, dong, cot):
        return self.dau[dong - 1] + cot

    def khoang(self, n):
        return self.vt(n.lineno, n.col_offset), self.vt(n.end_lineno, n.end_col_offset)

    def chu(self, a, z):
        return self.b[a:z].decode('utf-8')

    def thay(self, *sua):
        b = self.b
        for a, z, moi in sorted(sua, reverse=True):
            b = b[:a] + moi.encode('utf-8') + b[z:]
        return b.decode('utf-8')


_DOI_SO = {'GtE': ('>=', '>'), 'Gt': ('>', '>='), 'LtE': ('<=', '<'), 'Lt': ('<', '<=')}
_DOI_TOAN = {'FloorDiv': ('//', '/'), 'Mod': ('%', '//'), 'Div': ('/', '//')}


def dot_bien(code):
    """Mọi bản sai một chỗ. Mỗi bản: {ma, dong, cu, moi, code}. Chưa lọc: bản hỏng cú pháp hay vô hại do dung.mjs loại."""
    cay = ast.parse(code)
    s = _Nguon(code)
    ra = []
    dem = {n.target.id for n in ast.walk(cay) if isinstance(n, ast.AugAssign) and isinstance(n.target, ast.Name)}

    def them(ma, dong, *sua):
        ra.append({'ma': ma, 'dong': dong, 'cu': s.chu(*sua[0][:2]), 'moi': sua[0][2], 'code': s.thay(*sua)})

    def giua(a, b, cu, moi):
        """Đổi dấu `cu` nằm giữa hai nút a và b thành `moi`."""
        x, y = s.khoang(a)[1], s.khoang(b)[0]
        i = s.chu(x, y).find(cu)
        if i < 0:
            return None
        i = x + len(s.chu(x, y)[:i].encode('utf-8'))
        return i, i + len(cu), moi

    for n in ast.walk(cay):
        d = getattr(n, 'lineno', 0)
        if isinstance(n, ast.Compare):
            trai = n.left
            for op, phai in zip(n.ops, n.comparators):
                doi = _DOI_SO.get(type(op).__name__)
                if doi:
                    e = giua(trai, phai, *doi)
                    if e:
                        them('moc-thieu' if len(doi[0]) == 2 else 'moc-thua', d, e)
                trai = phai
        elif isinstance(n, ast.BoolOp):
            cu, moi = ('and', 'or') if isinstance(n.op, ast.And) else ('or', 'and')
            e = giua(n.values[0], n.values[1], cu, moi)
            if e and len(n.values) == 2:
                them('va-hoac', d, e)
        elif isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Not):
            a, z = s.khoang(n)
            them('quen-not', d, (a, s.khoang(n.operand)[0], ''))
        elif isinstance(n, ast.BinOp):
            doi = _DOI_TOAN.get(type(n.op).__name__)
            if doi:
                e = giua(n.left, n.right, *doi)
                if e:
                    them('phep-chia', d, e)
            # a * (b + c) -> a * b + c : ngoặc nằm NGOÀI khoảng của nút con
            for con in (n.left, n.right):
                if isinstance(con, ast.BinOp):
                    a, z = s.khoang(con)
                    if s.b[a - 1:a] == b'(' and s.b[z:z + 1] == b')':
                        them('bo-ngoac', d, (a - 1, a, ''), (z, z + 1, ''))
        elif isinstance(n, ast.AugAssign) and isinstance(n.op, (ast.Add, ast.Sub)):
            e = giua(n.target, n.value, '+=' if isinstance(n.op, ast.Add) else '-=', '=')
            if e:
                them('gan-de', d, e)
        elif isinstance(n, ast.If):
            # elif -> if : khối sau ghi đè khối trước
            for con in n.orelse:
                if isinstance(con, ast.If) and len(n.orelse) == 1:
                    a = s.khoang(con)[0]
                    if s.b[a:a + 4] == b'elif':
                        them('elif-thanh-if', con.lineno, (a, a + 4, 'if'))
            # bỏ hẳn khối canh trường hợp đặc biệt đứng đầu hàm
            if not n.orelse and len(n.body) == 1 and isinstance(n.body[0], ast.Return):
                a, z = s.dau[n.lineno - 1], s.dau[n.end_lineno]
                them('quen-canh', d, (a, z, ''))
        elif isinstance(n, ast.Break):
            them('break-continue', d, (*s.khoang(n), 'continue'))
        elif isinstance(n, ast.Continue):
            them('continue-break', d, (*s.khoang(n), 'break'))
        elif isinstance(n, ast.Call) and isinstance(n.func, ast.Name):
            f = n.func.id
            if f == 'range':
                cuoi = n.args[1] if len(n.args) > 1 else n.args[0]
                a, z = s.khoang(cuoi)
                if isinstance(cuoi, ast.BinOp) and isinstance(cuoi.op, ast.Add):
                    them('range-hut', d, (a, z, s.chu(*s.khoang(cuoi.left))))
                else:
                    them('range-hut', d, (a, z, s.chu(a, z) + ' - 1'))
                if len(n.args) > 1 and isinstance(n.args[0], ast.Constant):
                    x, y = s.khoang(n.args[0])
                    them('range-dau', d, (x, y, str(n.args[0].value + 1)))
            elif f == 'float' and len(n.args) == 1:
                them('float-int', d, (*s.khoang(n.func), 'int'))
            elif f in ('sorted', 'set', 'int') and len(n.args) == 1:
                them('bo-' + f, d, (*s.khoang(n), s.chu(*s.khoang(n.args[0]))))
        elif isinstance(n, ast.Call) and isinstance(n.func, ast.Attribute):
            f, goc = n.func.attr, n.func.value
            if f in ('strip', 'lower', 'title') and not n.args:
                them('bo-' + f, d, (s.khoang(goc)[1], s.khoang(n)[1], ''))
            elif f == 'get' and len(n.args) == 2:
                them('get-thanh-ngoac', d, (s.khoang(goc)[1], s.khoang(n)[1], '[' + s.chu(*s.khoang(n.args[0])) + ']'))
            elif f == 'copy' and not n.args:
                them('bo-copy', d, (s.khoang(goc)[1], s.khoang(n)[1], ''))
        elif isinstance(n, ast.Subscript):
            if isinstance(n.slice, ast.Slice):
                for ben, buoc in ((n.slice.lower, 1), (n.slice.upper, -1)):
                    v = _so(ben)
                    if v is not None:
                        them('cat-lech', d, (*s.khoang(ben), str(v + buoc)))
            elif _so(n.slice) is not None and isinstance(n.ctx, ast.Load):
                v = _so(n.slice)
                them('chi-so-lech', d, (*s.khoang(n.slice), str(0 if v == -1 else v + 1)))
        elif isinstance(n, ast.Assign) and isinstance(n.value, ast.Constant) and n.value.value == 0 and n.targets[0].id in dem:
            them('khoi-dau', d, (*s.khoang(n.value), '1'))
    return ra


def _so(n):
    """Giá trị của một chỉ số viết thẳng (kể cả -1), None nếu không phải con số."""
    if isinstance(n, ast.Constant) and type(n.value) is int:
        return n.value
    if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.USub) and isinstance(n.operand, ast.Constant):
        return -n.operand.value
    return None


# ---------------------------------------------------------------- chạy lấy đầu ra (câu "Đoán kết quả")


class _QuaBuoc(BaseException):
    pass


def chay_in(code, tran=20000):
    """Chạy cả chương trình, trả {ra} hoặc {loi}. Có trần số bước vì bản đột biến của while có thể không dừng."""
    dem = [0]

    def theo(frame, su_kien, arg):
        dem[0] += 1
        if dem[0] > tran:
            raise _QuaBuoc()
        return theo

    cu, sys.stdout = sys.stdout, io.StringIO()
    try:
        bien = {'__name__': '__main__'}
        ma = compile(code, '<cau>', 'exec')
        sys.settrace(theo)
        try:
            exec(ma, bien)
        finally:
            sys.settrace(None)
        return {'ra': sys.stdout.getvalue().rstrip('\n')}
    except _QuaBuoc:
        return {'loi': 'không dừng'}
    except BaseException as e:
        return {'loi': type(e).__name__}
    finally:
        sys.stdout = cu


def _pe_khai_niem(code):
    return json.dumps(khai_niem(code))


def _pe_dot_bien(code):
    return json.dumps(dot_bien(code), ensure_ascii=False)


def _pe_hang_so(code):
    return json.dumps(hang_so(code))


def _pe_chay_in(code):
    return json.dumps(chay_in(code), ensure_ascii=False)
