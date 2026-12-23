// Phần harness cho ĐỀ GẮN BÀI HỌC, nối vào sau harness.js (tệp đó chép nguyên từ máy chủ nên không sửa).
//
// Thêm hai việc mà harness gốc không có:
//   1. Chấm CHƯƠNG TRÌNH chứ không chỉ hàm solve: bài PY01–PY15 chưa dạy hàm, nên đề cho sẵn vài biến và đòi gán kết
//      quả vào một biến, đúng như ô bài tập trong bài học.
//   2. Chạy vài bản mã (của người học và của lời giải) trên hàng loạt đầu vào trong một lượt, để tìm đầu vào nhỏ nhất
//      làm mã sai. Mỗi lần chạy có trần số bước: mã chạy mãi thì báo "không dừng" chứ không treo cả lượt tìm.
// KHÔNG dùng dấu backtick hoặc "${" trong chuỗi này.
export const HARNESS_BAI_PY = String.raw`

_TRAN_BUOC = 20000
_TRAN_TREO = 5  # chừng này đầu vào chạy mãi là đủ để biết, các đầu vào còn lại bỏ qua cho nhanh


class _QuaBuoc(BaseException):
    pass


class ChuaGan(Exception):
    """Chạy xong mà biến đề đòi vẫn chưa có."""


class KieuLa(Exception):
    """Kết quả là thứ không so được (tập hợp, hàm, vô cực…)."""


def _dung_kieu(v, k):
    """JSON không có bộ (tuple) và gộp 12.0 với 12: dựng lại đúng kiểu mà đề nói."""
    kieu = k['kieu']
    if kieu == 'bo':
        return tuple(_dung_kieu(x, c) for x, c in zip(v, k['cac']))
    if kieu == 'ds':
        return [_dung_kieu(x, k['cua']) for x in v]
    if kieu == 'thuc':
        return float(v)
    return v


def _hien(v):
    """Viết giá trị như trong bài học: chữ trong ngoặc kép, bộ trong ngoặc tròn (JSON không phân biệt bộ với danh sách)."""
    if isinstance(v, str):
        return json.dumps(v, ensure_ascii=False)
    if isinstance(v, tuple):
        return '(' + ', '.join(map(_hien, v)) + (',)' if len(v) == 1 else ')')
    if isinstance(v, list):
        return '[' + ', '.join(map(_hien, v)) + ']'
    if isinstance(v, dict):
        return '{' + ', '.join(_hien(k) + ': ' + _hien(x) for k, x in v.items()) + '}'
    return repr(v)


def _dong_loi(e):
    """Dòng trong mã người học gây lỗi (0 nếu không rõ)."""
    if isinstance(e, SyntaxError):
        return e.lineno or 0
    dong, tb = 0, e.__traceback__
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == '<arena>':
            dong = tb.tb_lineno
        tb = tb.tb_next
    return dong


def _khai_bai(code, khuon):
    """Trả ({t: defined|rejected|error, ...}, hàm nhận danh sách đầu vào)."""
    try:
        tree = ast.parse(code, '<arena>', 'exec')
    except BaseException as e:
        return {'t': 'error', 'message': _err(e), 'dong': _dong_loi(e)}, None
    ly_do = _check(tree)
    if ly_do is not None:
        return {'t': 'rejected', 'message': ly_do}, None
    try:
        ma = compile(tree, '<arena>', 'exec')
    except BaseException as e:
        return {'t': 'error', 'message': _err(e), 'dong': _dong_loi(e)}, None
    # Nạp thư viện trước khi đếm bước: bản thân việc nạp statistics đã hơn 20 000 dòng, mã đúng sẽ bị báo là chạy mãi
    for n in ast.walk(tree):
        for ten in ([a.name for a in n.names] if isinstance(n, ast.Import) else [n.module] if isinstance(n, ast.ImportFrom) else []):
            try:
                importlib.import_module(ten)
            except Exception:
                pass
    _purge_pyodide()
    vao = khuon['vao']

    def moi_truong():
        return {'__builtins__': _make_builtins(), '__name__': 'arena_user'}

    if khuon['kieu'] == 'dong':
        def chay(args):
            g = moi_truong()
            for k, v in zip(vao, args):
                g[k['ten']] = _dung_kieu(v, k)
            exec(ma, g)
            if khuon['ra'] not in g:
                raise ChuaGan(khuon['ra'])
            return g[khuon['ra']]
        return {'t': 'defined'}, chay

    def khai():
        g = moi_truong()
        exec(ma, g)
        return g.get('solve')

    ham = [None]
    x = _chay_co_tran(lambda: ham.__setitem__(0, khai()))
    if 'loi' in x:
        return {'t': 'error', 'message': x['loi'], 'dong': x['dong']}, None
    if not callable(ham[0]):
        return {'t': 'error', 'message': 'ChuaGan: solve', 'dong': 0}, None
    # Khai lại từ đầu cho mỗi đầu vào: hàm dùng global hay giá trị mặc định là danh sách thì lần gọi trước không được dính sang lần sau
    return {'t': 'defined'}, lambda args: khai()(*[_dung_kieu(v, k) for k, v in zip(vao, args)])


def _chay_co_tran(viec):
    dem = [0]
    _printed[0] = 0

    def theo(frame, su_kien, arg):
        dem[0] += 1
        if dem[0] > _TRAN_BUOC:
            raise _QuaBuoc()
        return theo

    try:
        sys.settrace(theo)
        try:
            kq = viec()
        finally:
            sys.settrace(None)
        try:
            return {'json': json.dumps(kq, allow_nan=False), 'hien': _hien(kq)[:_REPR_LIMIT]}
        except (TypeError, ValueError):
            raise KieuLa(type(kq).__name__)
    except _QuaBuoc:
        return {'loi': 'KhongDung', 'dong': 0}
    except BaseException as e:
        return {'loi': _err(e), 'dong': _dong_loi(e)}


def _soi(ma_json, khuon_json, ds_json):
    """Chạy nhiều bản mã trên CÙNG danh sách đầu vào. Không giữ gì giữa hai lượt gọi.

    Đầu vào được đọc lại từ JSON cho mỗi bản, nên mã sửa danh sách tại chỗ không ảnh hưởng bản đứng sau.
    """
    khuon, ra = json.loads(khuon_json), []
    for code in json.loads(ma_json):
        _wrapped.clear()
        kq, chay = _khai_bai(code, khuon)
        if chay is not None:
            kq['kq'], treo = [], 0
            for a in json.loads(ds_json):
                if treo >= _TRAN_TREO:
                    kq['kq'].append({'bo': True})
                    continue
                x = _chay_co_tran(lambda: chay(a))
                treo += x.get('loi') == 'KhongDung'
                kq['kq'].append(x)
        ra.append(kq)
    return json.dumps(ra)
`;
