// SỬA THỬ TỪNG CHỖ: phần harness nối sau harness-bai.js.
//
// Mã sai mà không khớp kiểu sai nào đã biết thì máy sửa thử: đổi đúng MỘT chỗ trong mã của người học, chạy lại trên các bài thử,
// giữ những bản đúng hết. Có bản như vậy thì "sai ở dòng 3" là điều đã chạy ra được chứ không phải lời đoán. Không có thì nói
// chưa chắc (xem timChoSua ở cham.js, nơi còn chạy lại các bản này trên đầu vào mới).
//
// Chỉ gồm những cách sửa mà một người dạy cũng sẽ nghĩ tới. Đổi `/` thành `%` hay đổi con số thành một số bất kỳ có thể tình cờ
// qua bài thử mà không nói lên điều gì, nên không có ở đây.
// KHÔNG dùng dấu backtick hoặc "${" trong chuỗi này.
export const SUA_PY = String.raw`
import time

_HAN_SUA = 1.5  # giây; quá hạn thì dừng, các cách còn lại coi như chưa thử
_SO_SANH = {'Lt': '<', 'LtE': '<=', 'Gt': '>', 'GtE': '>=', 'Eq': '==', 'NotEq': '!='}
_DOI_PHEP = {'Add': ('+', '-'), 'Sub': ('-', '+'), 'Mult': ('*', '/'), 'Div': ('/', '//', '*'), 'FloorDiv': ('//', '/', '%'), 'Mod': ('%', '//')}


class _Chu:
    """Mã nguồn sửa được theo vị trí nút. ast đếm cột bằng byte UTF-8 nên cắt trên bytes."""

    def __init__(self, code):
        self.b = code.encode('utf-8')
        self.dau = [0]
        for d in self.b.split(b'\n'):
            self.dau.append(self.dau[-1] + len(d) + 1)

    def khoang(self, n):
        return self.dau[n.lineno - 1] + n.col_offset, self.dau[n.end_lineno - 1] + n.end_col_offset

    def chu(self, n):
        a, z = self.khoang(n)
        return self.b[a:z].decode('utf-8')

    def thay(self, *sua):
        b = self.b
        for a, z, moi in sorted(sua, key=lambda x: x[:2], reverse=True):
            b = b[:a] + moi.encode('utf-8') + b[z:]
        return b.decode('utf-8')

    def giua(self, trai, phai, cu):
        """Vị trí của dấu cu nằm giữa hai nút."""
        x, y = self.khoang(trai)[1], self.khoang(phai)[0]
        i = self.b.find(cu.encode(), x, y)
        return (i, i + len(cu)) if i >= 0 else None

    def day_le(self, n, buoc):
        """Thụt các dòng của câu lệnh n thêm (hoặc bớt) buoc dấu cách."""
        dong = self.b.split(b'\n')
        for i in range(n.lineno - 1, n.end_lineno):
            dong[i] = b' ' * buoc + dong[i] if buoc > 0 else dong[i][-buoc:]
        return b'\n'.join(dong).decode('utf-8')


def _cach_sua(code, ten_vao):
    """Mọi cách sửa một chỗ: (loại, dòng, mã sau khi sửa)."""
    cay, s = ast.parse(code), _Chu(code)
    bien = set(ten_vao) | {n.id for n in ast.walk(cay) if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Store)}
    bien |= {n.arg for n in ast.walk(cay) if isinstance(n, ast.arg)}
    bao = lambda n: s.chu(n) if isinstance(n, (ast.Name, ast.Constant, ast.Call)) else '(' + s.chu(n) + ')'

    for n in ast.walk(cay):
        d = getattr(n, 'lineno', 0)
        if isinstance(n, ast.Compare):
            trai = n.left
            for op, phai in zip(n.ops, n.comparators):
                cu = _SO_SANH.get(type(op).__name__)
                cho = cu and not (isinstance(phai, ast.Constant) and phai.value in (None, True, False) and type(phai.value) is not int) and s.giua(trai, phai, cu)
                if cho:
                    for moi in _SO_SANH.values():
                        if moi != cu:
                            yield 'so-sanh', d, s.thay((*cho, moi))
                if isinstance(op, (ast.In, ast.NotIn)):
                    cho = s.giua(trai, phai, 'in' if isinstance(op, ast.In) else 'not in')
                    if cho:
                        yield 'so-sanh', d, s.thay((*cho, 'not in' if isinstance(op, ast.In) else 'in'))
                trai = phai
        elif isinstance(n, ast.BoolOp):
            cu, moi = ('and', 'or') if isinstance(n.op, ast.And) else ('or', 'and')
            cho = s.giua(n.values[0], n.values[1], cu)
            if cho and len(n.values) == 2:
                yield 'va-hoac', d, s.thay((*cho, moi))
        elif isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Not):
            yield 'va-hoac', d, s.thay((s.khoang(n)[0], s.khoang(n.operand)[0], ''))
        elif isinstance(n, ast.BinOp):
            phep = _DOI_PHEP.get(type(n.op).__name__)
            chuoi = any(isinstance(x, (ast.JoinedStr, ast.Constant)) and not isinstance(getattr(x, 'value', None), (int, float)) for x in (n.left, n.right))
            cho = phep and not chuoi and s.giua(n.left, n.right, phep[0])
            if cho:
                for moi in phep[1:]:
                    yield 'phep-tinh', d, s.thay((*cho, moi))
                if phep[0] in ('-', '/', '//', '%'):
                    yield 'phep-tinh', d, s.thay((*s.khoang(n.left), bao(n.right)), (*s.khoang(n.right), bao(n.left)))
            nhan = (ast.Mult, ast.Div, ast.FloorDiv, ast.Mod)
            if isinstance(n.op, (ast.Add, ast.Sub)):  # a + b * c thành (a + b) * c, và a * b + c thành a * (b + c)
                if isinstance(n.right, ast.BinOp) and isinstance(n.right.op, nhan):
                    a, z = s.khoang(n)[0], s.khoang(n.right.left)[1]
                    yield 'ngoac', d, s.thay((a, a, '('), (z, z, ')'))
                if isinstance(n.left, ast.BinOp) and isinstance(n.left.op, nhan):
                    a, z = s.khoang(n.left.right)[0], s.khoang(n)[1]
                    yield 'ngoac', d, s.thay((a, a, '('), (z, z, ')'))
            for con in (n.left, n.right):
                a, z = s.khoang(con)
                if isinstance(con, ast.BinOp) and s.b[a - 1:a] == b'(' and s.b[z:z + 1] == b')':
                    yield 'ngoac', d, s.thay((a - 1, a, ''), (z, z + 1, ''))
        elif isinstance(n, ast.AugAssign) and isinstance(n.op, (ast.Add, ast.Sub)):
            cu = '+=' if isinstance(n.op, ast.Add) else '-='
            cho = s.giua(n.target, n.value, cu)
            for moi in ('+=', '-=', '='):
                if cho and moi != cu:
                    yield 'gan', d, s.thay((*cho, moi))
            if not isinstance(n.value, ast.Constant):  # đếm mà lại cộng luôn giá trị
                yield 'dem', d, s.thay((*s.khoang(n.value), '1'))
        elif isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name) and len(n.targets) == 1:
            cho = s.giua(n.targets[0], n.value, '=')
            if cho:
                yield 'gan', d, s.thay((*cho, '+='))
            v = n.value
            if isinstance(v, ast.BinOp) and isinstance(v.op, ast.Add) and s.chu(v.left) == n.targets[0].id and not isinstance(v.right, ast.Constant):
                yield 'dem', d, s.thay((*s.khoang(v.right), '1'))
        elif isinstance(n, ast.Constant) and type(n.value) is int:
            for v in (n.value + 1, n.value - 1):
                if v >= 0:
                    yield 'con-so', d, s.thay((*s.khoang(n), str(v)))
        elif isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load) and n.id in bien:
            for ten in sorted(bien - {n.id}):
                yield 'ten-bien', d, s.thay((*s.khoang(n), ten))
            yield 'ep-kieu', d, s.thay((*s.khoang(n), 'int(' + n.id + ')'))
        elif isinstance(n, ast.Break):
            yield 'lap', d, s.thay((*s.khoang(n), 'continue'))
        elif isinstance(n, ast.Continue):
            yield 'lap', d, s.thay((*s.khoang(n), 'break'))
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id == 'range' and n.args:
            cuoi = n.args[1] if len(n.args) > 1 else n.args[0]
            if not isinstance(cuoi, ast.Constant):
                for them in (' + 1', ' - 1'):
                    yield 'range', d, s.thay((*s.khoang(cuoi), bao(cuoi) + them))
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Name) and n.func.id in ('int', 'float'):
            yield 'ep-kieu', d, s.thay((*s.khoang(n.func), 'float' if n.func.id == 'int' else 'int'))
        if isinstance(n, ast.Subscript) and s.chu(n.slice) in ('0', '-1'):  # phần tử đầu và phần tử cuối
            yield 'vi-tri', d, s.thay((*s.khoang(n.slice), '-1' if s.chu(n.slice) == '0' else '0'))
        if isinstance(n, ast.Subscript) and isinstance(n.ctx, ast.Load) and isinstance(n.slice, (ast.Name, ast.Call, ast.BinOp)):
            for them in (' + 1', ' - 1'):
                yield 'con-so', d, s.thay((*s.khoang(n.slice), s.chu(n.slice) + them))
        for ds in (getattr(n, 'body', None), getattr(n, 'orelse', None)):
            if not isinstance(ds, list):
                continue
            for i, cau in enumerate(ds):
                truoc = ds[i - 1] if i else None
                if isinstance(truoc, (ast.For, ast.While, ast.If)):  # câu này đáng lẽ nằm trong khối đứng trước nó
                    cuoi = (truoc.orelse or truoc.body)[-1]
                    if cuoi.col_offset > cau.col_offset:
                        yield 'thut-le', cau.lineno, s.day_le(cau, cuoi.col_offset - cau.col_offset)
                if isinstance(truoc, ast.If) and isinstance(cau, ast.If) and not truoc.orelse:
                    a = s.khoang(cau)[0]
                    yield 'nhanh', cau.lineno, s.thay((a, a + 2, 'elif'))
            if len(ds) == 1 and isinstance(ds[0], ast.If) and s.b[s.khoang(ds[0])[0]:].startswith(b'elif'):
                a = s.khoang(ds[0])[0]
                yield 'nhanh', ds[0].lineno, s.thay((a, a + 4, 'if'))
            elif len(ds) > 1 and hasattr(n, 'col_offset') and ds[-1].lineno > n.lineno:  # câu cuối khối đáng lẽ nằm ngoài
                yield 'thut-le', ds[-1].lineno, s.day_le(ds[-1], n.col_offset - ds[-1].col_offset)


def _gan_bang(a, b):
    if isinstance(a, bool) or isinstance(b, bool):
        return a is b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)) and abs(a) < 1e300:
        return abs(a - b) <= 1e-6 * max(1, abs(a), abs(b))
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(map(_gan_bang, a, b))
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(_gan_bang(a[k], b[k]) for k in a)
    return type(a) is type(b) and a == b


def _dung_o(chay, ds, can, i):
    x = _chay_co_tran(lambda: chay(json.loads(ds[i])))
    return 'json' in x and _gan_bang(json.loads(x['json']), can[i])


def _sua(code, khuon_json, ds_json, can_json):
    """Các bản sửa một chỗ mà đúng ở mọi bài thử: {ban: [{loai, dong, code}], soCach, het}."""
    khuon = json.loads(khuon_json)
    ds, can = [json.dumps(a) for a in json.loads(ds_json)], json.loads(can_json)
    het_han = time.monotonic() + _HAN_SUA
    ban, thay, het = [], {code}, True
    _wrapped.clear()
    goc = _khai_bai(code, khuon)[1]
    # bài thử nào mã gốc đã sai thì chạy trước: bản sửa vô ích bị loại ngay ở lần chạy đầu
    thu_tu = sorted(range(len(ds)), key=lambda i: goc is not None and _dung_o(goc, ds, can, i))
    for loai, dong, moi in _cach_sua(code, [k['ten'] for k in khuon['vao']]):
        if moi in thay:
            continue
        if time.monotonic() > het_han or len(ban) >= 12:
            het = False
            break
        thay.add(moi)
        _wrapped.clear()
        chay = _khai_bai(moi, khuon)[1]
        if chay is not None and all(_dung_o(chay, ds, can, i) for i in thu_tu):
            ban.append({'loai': loai, 'dong': dong, 'code': moi})
    return json.dumps({'ban': ban, 'soCach': len(thay) - 1, 'het': het})
`;
