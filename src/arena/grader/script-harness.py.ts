/**
 * Harness "chạy cả chương trình" cho Bàn thí nghiệm (/ide) — chạy trong CÙNG container sandbox với bài
 * chấm Arena (docker-driver.py.ts), đi qua CÙNG giao thức: `_arena_define(code)` rồi một lượt
 * `_arena_call(args)` với args = [stdin]. Kết quả trả trong trường `json` của thông điệp `result`:
 *   { stdout, stderr, exitCode, timedOut, outputTruncated, missingModule? }
 *
 * Khác harness chấm bài (harness.py.ts): KHÔNG có danh sách trắng import hay builtins. Bàn thí nghiệm là
 * Python tự do; ranh giới bảo mật là CONTAINER (không mạng, ổ chỉ đọc, uid 1000, giới hạn RAM/tiến trình,
 * container ấm dọn sạch mọi tiến trình và /tmp sau mỗi bài — xem docker-driver.py.ts), không phải harness.
 *
 * Image sandbox chỉ có Python chuẩn (không numpy/pandas/matplotlib). Mã import một module không có thì
 * KHÔNG chạy, trả `missingModule` để trang /ide chạy lại trong trình duyệt (Pyodide có các gói đó).
 *
 * Chọn harness theo `job.kind` ở phía runner/pool; runner không bao giờ nhận harness từ ngoài.
 * KHÔNG dùng dấu backtick hoặc "${" trong chuỗi này.
 */
export const SCRIPT_HARNESS_PY = String.raw`
import sys, io, ast, json, time, signal, traceback, builtins
import importlib.util as _ilu

_OUT_LIMIT = 60000
_TIME_LIMIT_S = 10
_code = [None]


class _Cap(io.TextIOBase):
    def __init__(self):
        self.parts = []
        self.n = 0
        self.cut = False

    def writable(self):
        return True

    def write(self, s):
        s = str(s)
        room = _OUT_LIMIT - self.n
        if room > 0:
            take = s[:room]
            self.parts.append(take)
            self.n += len(take)
            if len(take) < len(s):
                self.cut = True
        elif s:
            self.cut = True
        return len(s)

    def getvalue(self):
        return ''.join(self.parts)


class _HetGio(BaseException):
    pass


def _alarm(signum, frame):
    raise _HetGio()


def _arena_define(code):
    _code[0] = code
    return json.dumps({'t': 'ok'})


def _missing(tree):
    for node in ast.walk(tree):
        names = []
        if isinstance(node, ast.Import):
            names = [a.name.split('.')[0] for a in node.names]
        elif isinstance(node, ast.ImportFrom) and not node.level and node.module:
            names = [node.module.split('.')[0]]
        for n in names:
            try:
                if _ilu.find_spec(n) is None:
                    return n
            except Exception:
                return n
    return None


def _user_tb(e):
    tb = e.__traceback__
    while tb is not None and tb.tb_frame.f_code.co_filename != 'main.py':
        tb = tb.tb_next
    return ''.join(traceback.format_exception(type(e), e, tb))


def _arena_call(args_json):
    args = json.loads(args_json)
    stdin = args[0] if args and isinstance(args[0], str) else ''
    res = {'stdout': '', 'stderr': '', 'exitCode': 0, 'timedOut': False, 'outputTruncated': False}
    t0 = time.perf_counter()
    try:
        tree = compile(_code[0], 'main.py', 'exec', ast.PyCF_ONLY_AST)
    except SyntaxError as e:
        res['stderr'] = ''.join(traceback.format_exception_only(type(e), e))
        res['exitCode'] = 1
        return json.dumps({'ok': True, 'json': res, 'elapsedMs': 0})
    miss = _missing(tree)
    if miss:
        res['missingModule'] = miss
        return json.dumps({'ok': True, 'json': res, 'elapsedMs': 0})
    out, err = _Cap(), _Cap()
    old = (sys.stdin, sys.stdout, sys.stderr)
    sys.stdin, sys.stdout, sys.stderr = io.StringIO(stdin), out, err
    hen_gio = hasattr(signal, 'setitimer')  # luôn có trong container Linux; thiếu trên Windows (chỉ khi chạy test)
    if hen_gio:
        signal.signal(signal.SIGALRM, _alarm)
        signal.setitimer(signal.ITIMER_REAL, _TIME_LIMIT_S)
    try:
        exec(compile(tree, 'main.py', 'exec'), {'__name__': '__main__', '__builtins__': builtins})
    except _HetGio:
        res['timedOut'] = True
        res['exitCode'] = None
    except SystemExit as e:
        c = e.code
        if c is None:
            res['exitCode'] = 0
        elif isinstance(c, int):
            res['exitCode'] = c
        else:
            err.write(str(c) + '\n')
            res['exitCode'] = 1
    except BaseException as e:
        err.write(_user_tb(e))
        res['exitCode'] = 1
    finally:
        if hen_gio:
            signal.setitimer(signal.ITIMER_REAL, 0)
        sys.stdin, sys.stdout, sys.stderr = old
    res['stdout'] = out.getvalue()
    res['stderr'] = err.getvalue()
    res['outputTruncated'] = out.cut or err.cut
    ms = (time.perf_counter() - t0) * 1000
    return json.dumps({'ok': True, 'json': res, 'elapsedMs': ms})
`;
