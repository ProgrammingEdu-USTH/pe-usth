# -*- coding: utf-8 -*-
"""Bộ ghi vết (tracer): chạy mã người học rồi trả về MỘT tài liệu JSON.

Vì sao nó tồn tại: `/ide` cần cho người học bước từng dòng qua chương trình của
mình — thấy dòng đang chạy, biến và giá trị, call stack, đầu ra tới thời điểm đó.
Trực quan hoá phải chạy ở ĐÚNG chỗ mã của họ chạy, không mô phỏng lại ở nơi khác:
người học phải thấy đúng cái Python mà họ nhận khi bấm Chạy.

CHỖ ĐÓ NAY LÀ TRÌNH DUYỆT. Đường qua máy chủ (`src/python-runner`, container
Docker, `POST /api/python/trace`) đã bị xoá ngày 25/10/2026. Hôm nay file này là
NGUỒN sinh ra `frontend/public/static/py/pe_tracer.min.py`
(`node scripts/build-tracer-source.mjs`), và `ide.worker.js` — một module worker
chạy Pyodide 314.0.7 — fetch bản đó rồi gọi `_pe_run` trong chính runtime nó
đang giữ. Hai chỗ nó vá khi nạp: `_pe_write` (giữ `doc` lại thay vì ghi ra fd) và
`os._exit` (ném ngoại lệ thay vì giết runtime). Xem trace() trong ide.worker.js.

Vì sao MỘT lần chạy ra TOÀN BỘ vết: `runPythonAsync` chặn luôn vòng lặp sự kiện
của worker, nên trong lúc chạy không có thông điệp nào vào hay ra được — không
thể "bước tiếp" bằng cách gọi lại. Nên lượt này ghi lại mọi bước rồi trả về một
lần; UI bước qua lại cục bộ trên dữ liệu đó.

Ba trần phải có, vì mã của sinh viên thật sẽ chạm vào cả ba. Lý lẽ CỦA TỪNG CON
SỐ nằm ngay cạnh nó trong PE_LIMITS; ở đây chỉ là luật chung:
  1. SỐ BƯỚC — `for i in range(1000000)` sinh hàng triệu sự kiện. Chạm trần thì
     NGỪNG GHI nhưng vẫn để chương trình chạy tiếp, rồi nói thẳng trong tài liệu
     là đã chạm trần. Không cắt im lặng.
  2. SỐ BYTE — vết phải về được tới người đọc nó: qua `postMessage` khi chạy
     trong worker (đường duy nhất còn sống), qua stdout khi chạy bằng một tiến
     trình Python riêng (pe_tracer_test.py). Tự dừng ở maxBytes.
  3. THỜI GIAN — tracer phải tự dừng TRƯỚC khi lớp ngoài cắt, vì lớp ngoài cắt
     bằng `worker.terminate()` và lúc đó không còn đường nào trả vết về. Vòng
     lặp vô hạn là thứ sinh viên viết hằng ngày.

     Lưới cuối SIGALRM chỉ có ở CPython trên Linux. Trong Pyodide không có
     `signal.setitimer` (đo được: `hasattr(signal, "setitimer")` là False trên
     Emscripten-5.0.3-wasm32, dù `SIGALRM` vẫn có mặt), nên `st["watchdog"]`
     luôn False và trần thời gian chỉ được canh TRONG callback — tức nó là trần
     MỀM: một lời gọi thư viện dài không sinh sự kiện nào thì không ai cắt được.
     Xem _stop_tracing().

Giá trị thì phải tuần tự hoá được MÀ KHÔNG BAO GIỜ nổ: tự tham chiếu (`a.append(a)`),
repr ném lỗi, danh sách một triệu phần tử, chuỗi khổng lồ. Cách làm: đi theo đường
(path) với trần độ sâu/số phần tử/số ký tự, phát hiện chu trình bằng id() trên
đường đang đi, và `try` quanh MỌI lời gọi vào mã của người học.

Không nhìn thấy khung của chính mình: lọc theo `co_filename` — chỉ ghi frame của
file mã người học (`main.py`, tên giả), nên khung của tracer và của thư viện
chuẩn không bao giờ lọt vào vết.

Tương thích: cố ý chỉ dùng API có từ Python 3.8. Phải chạy được ở HAI nơi —
Pyodide 314.0.7 (3.14.2, Emscripten) trong trình duyệt, và CPython trên máy dev
khi `pe_tracer_test.py` chạy nó bằng một tiến trình riêng. `sys.settrace` chứ
không phải `sys.monitoring` — xem GHI CHÚ CHỌN API ở cuối file.
"""

PE_FILENAME = "main.py"

PE_BEGIN = "__PE_TRACE_V1_BEGIN__"
PE_END = "__PE_TRACE_V1_END__"

PE_LIMITS = {
    "maxSteps": 1000,
    "maxBytes": 1536 * 1024,
    "timeBudgetMs": 4000,
    "maxDepth": 4,
    "maxItems": 100,
    "maxDictItems": 50,
    "maxAttrs": 30,
    "maxStringChars": 200,
    "maxFrames": 20,
    "maxLocals": 60,
    "maxOutputChars": 60000,
}


class _PEStop(BaseException):
    pass


class _PEOut:
    def __init__(self, cap):
        self.parts = []
        self.n = 0
        self.cap = cap
        self.truncated = False
        self.encoding = "utf-8"
        self.errors = "replace"

    def write(self, s):
        if not isinstance(s, str):
            s = str(s)

        room = self.cap - self.n
        if room <= 0:
            self.truncated = True
            return len(s)
        if len(s) > room:
            self.parts.append(s[:room])
            self.n = self.cap
            self.truncated = True
        else:
            self.parts.append(s)
            self.n += len(s)
        return len(s)

    def writelines(self, seq):
        for s in seq:
            self.write(s)

    def flush(self):
        return None

    def isatty(self):
        return False

    def writable(self):
        return True

    def readable(self):
        return False

    def seekable(self):
        return False

    def text(self):
        return "".join(self.parts)


def _pe_run(src_b64):
    import base64
    import zlib
    import builtins
    import json
    import linecache
    import os
    import sys
    import time
    import traceback

    try:
        import signal
    except Exception:  # pragma: no cover - nền tảng không có module signal
        signal = None

    lim = PE_LIMITS
    t0 = time.monotonic()
    try:
        out_fd = os.dup(1)
    except Exception:
        out_fd = 1

    src = zlib.decompress(base64.b64decode(src_b64)).decode("utf-8", "replace")

    lines = src.splitlines(True)
    linecache.cache[PE_FILENAME] = (len(src), None, lines, PE_FILENAME)

    out = _PEOut(lim["maxOutputChars"])
    err = _PEOut(lim["maxOutputChars"])

    st = {
        "steps": [],
        "bytes": 0,
        "events": 0,
        "trunc": 0,
        "stop": None,
        "halt": False,
        "off": False,
        "watchdog": False,
        "emitted": False,
        "error": None,
    }

    def val(o, depth, seen):
        try:
            return _pe_value(o, depth, seen, lim, st)
        except BaseException:
            return {"t": "opaque", "cls": "?", "r": "<không đọc được>"}

    def snap(frame):
        names = []
        is_module = frame.f_code.co_name == "<module>"
        try:
            items = list(frame.f_locals.items())
        except BaseException:
            items = []
        for k, v in items:
            if is_module and (k.startswith("__") or k.startswith("_PE") or k == "_pe_run"):
                continue
            names.append((k, v))
            if len(names) >= lim["maxLocals"]:
                break
        return {
            "name": frame.f_code.co_name,
            "line": frame.f_lineno,
            "locals": [[k, val(v, 0, set())] for k, v in names],
        }

    def stack(frame):
        chain = []
        f = frame
        while f is not None:
            if f.f_code.co_filename == PE_FILENAME:
                chain.append(f)
            f = f.f_back
        chain.reverse()
        elided = 0
        if len(chain) > lim["maxFrames"]:
            keep = lim["maxFrames"] - 1
            elided = len(chain) - lim["maxFrames"]
            chain = [chain[0]] + chain[-keep:]
        return [snap(f) for f in chain], elided

    def record(frame, event, arg):
        step = {
            "i": len(st["steps"]),
            "event": event,
            "line": frame.f_lineno,
            "out": out.n,
            "err": err.n,
        }
        frames, elided = stack(frame)
        step["frames"] = frames
        if elided:
            step["framesElided"] = elided
        if event == "return":
            step["ret"] = val(arg, 0, set())
        elif event == "exception" and isinstance(arg, tuple) and len(arg) >= 2:
            step["exc"] = {
                "type": getattr(arg[0], "__name__", str(arg[0])),
                "message": _pe_text(arg[1], lim, st),
            }
        try:
            size = len(json.dumps(step, ensure_ascii=False, separators=(",", ":")))
        except BaseException:
            size = 4096
        if st["bytes"] + size > lim["maxBytes"]:
            st["stop"] = "byte-limit"
            return False
        st["steps"].append(step)
        st["bytes"] += size
        return True

    def _stop_tracing():
        if st["watchdog"]:
            st["off"] = True
            sys.settrace(None)
            return None
        return tracer

    def tracer(frame, event, arg):
        try:
            if st["halt"]:
                _finish_and_exit(st, out, err, lim, out_fd, t0)
            if frame.f_code.co_filename != PE_FILENAME:
                return None
            st["events"] += 1
            if time.monotonic() - t0 > lim["timeBudgetMs"] / 1000.0:
                st["stop"] = "time-limit"
                st["halt"] = True
                raise _PEStop()
            if st["stop"] is not None:
                return None if st["off"] else tracer
            if len(st["steps"]) >= lim["maxSteps"]:
                st["stop"] = "step-limit"
                return _stop_tracing()
            if not record(frame, event, arg):
                return _stop_tracing()
            return tracer
        except _PEStop:
            raise
        except BaseException:
            return None

    def on_alarm(_sig, _frm):
        if st["stop"] is None:
            st["stop"] = "time-limit"
        st["halt"] = True
        _finish_and_exit(st, out, err, lim, out_fd, t0)

    if signal is not None and hasattr(signal, "setitimer"):
        try:
            signal.signal(signal.SIGALRM, on_alarm)
            signal.setitimer(signal.ITIMER_REAL, lim["timeBudgetMs"] / 1000.0)
            st["watchdog"] = True
        except Exception:  # pragma: no cover - Windows không có SIGALRM
            pass

    def no_input(prompt=""):
        if prompt:
            out.write(str(prompt))
        raise EOFError(
            "input() không dùng được ở đây: mã chạy trong sandbox không có bàn phím "
            "(không có stdin). Hãy gán giá trị trực tiếp, ví dụ: ten = \"An\""
        )

    g = {
        "__name__": "__main__",
        "__file__": PE_FILENAME,
        "__builtins__": builtins,
        "__doc__": None,
        "__package__": None,
        "__spec__": None,
        "__loader__": None,
    }

    real_stdout, real_stderr, real_input = sys.stdout, sys.stderr, builtins.input
    try:
        code_obj = compile(src, PE_FILENAME, "exec")
    except SyntaxError as e:
        st["error"] = {
            "type": type(e).__name__,
            "message": _pe_text(e, lim, st),
            "line": getattr(e, "lineno", None),
            "traceback": "".join(traceback.format_exception_only(type(e), e)),
        }
        st["stop"] = st["stop"] or "error"
        err.write(st["error"]["traceback"])
        _finish(st, out, err, lim, out_fd, t0)
        return

    sys.stdout, sys.stderr, builtins.input = out, err, no_input
    try:
        sys.settrace(tracer)
        exec(code_obj, g)
    except _PEStop:
        pass
    except SystemExit:
        pass
    except BaseException as e:
        tb = e.__traceback__
        if tb is not None and tb.tb_frame.f_code.co_filename != PE_FILENAME:
            tb = tb.tb_next
        text = "".join(traceback.format_exception(type(e), e, tb))
        line = None
        walk = tb
        while walk is not None:
            if walk.tb_frame.f_code.co_filename == PE_FILENAME:
                line = walk.tb_lineno
            walk = walk.tb_next
        st["error"] = {
            "type": type(e).__name__,
            "message": _pe_text(e, lim, st),
            "line": line,
            "traceback": text,
        }
        err.write(text)
    finally:
        sys.settrace(None)
        if signal is not None and hasattr(signal, "setitimer"):
            try:
                signal.setitimer(signal.ITIMER_REAL, 0)
            except Exception:
                pass
        sys.stdout, sys.stderr, builtins.input = real_stdout, real_stderr, real_input

    _finish(st, out, err, lim, out_fd, t0)


def _pe_doc(st, out, err, lim, t0_elapsed_ms):
    if st["error"] is not None:
        reason = "error"
    elif st["stop"] in ("step-limit", "byte-limit", "time-limit"):
        reason = st["stop"]
    else:
        reason = "done"
    return {
        "v": 1,
        "steps": st["steps"],
        "stdout": out.text(),
        "stderr": err.text(),
        "stdoutTruncated": out.truncated,
        "stderrTruncated": err.truncated,
        "stopReason": reason,
        "error": st["error"],
        "stats": {
            "steps": len(st["steps"]),
            "events": st["events"],
            "elapsedMs": t0_elapsed_ms,
            "valuesTruncated": st["trunc"],
        },
        "limits": lim,
    }


def _pe_write(fd, doc):
    import json
    import os

    try:
        body = json.dumps(doc, ensure_ascii=False, separators=(",", ":"))
    except BaseException:
        body = json.dumps(
            {
                "v": 1,
                "steps": [],
                "stdout": "",
                "stderr": "",
                "stdoutTruncated": False,
                "stderrTruncated": False,
                "stopReason": "tracer-error",
                "error": {
                    "type": "TracerError",
                    "message": "không tuần tự hoá được vết",
                    "line": None,
                    "traceback": "",
                },
                "stats": {"steps": 0, "events": 0, "elapsedMs": 0, "valuesTruncated": 0},
                "limits": PE_LIMITS,
            }
        )
    payload = ("\n" + PE_BEGIN + "\n" + body + "\n" + PE_END + "\n").encode(
        "utf-8", "replace"
    )
    try:
        with memoryview(payload) as mv:
            n = 0
            while n < len(mv):
                n += os.write(fd, mv[n:])
    except Exception:
        pass


def _finish(st, out, err, lim, fd, t0):
    import time

    if st["emitted"]:
        return
    st["emitted"] = True
    _pe_write(fd, _pe_doc(st, out, err, lim, int((time.monotonic() - t0) * 1000)))


def _finish_and_exit(st, out, err, lim, fd, t0):
    import os

    _finish(st, out, err, lim, fd, t0)
    os._exit(0)


def _pe_text(o, lim, st):
    try:
        s = str(o)
    except BaseException:
        return "<không đọc được>"
    cap = lim["maxStringChars"]
    if len(s) > cap:
        st["trunc"] += 1
        return s[:cap] + "…"
    return s


def _pe_repr(o, lim, st):
    try:
        s = repr(o)
    except BaseException:
        return "<repr lỗi>"
    cap = lim["maxStringChars"]
    if len(s) > cap:
        st["trunc"] += 1
        return s[:cap] + "…"
    return s


_PE_SEQ = (list, tuple, set, frozenset)

_PE_PD_ROWS = 6
_PE_PD_COLS = 6
_PE_PD_CELL = 14
_PE_PD_CHARS = 700


def _pe_pandas(o, t, lim, st):
    name = t.__name__
    try:
        if name == "DataFrame":
            n, m = o.shape
            s = o.iloc[:_PE_PD_ROWS, :_PE_PD_COLS].to_string(max_colwidth=_PE_PD_CELL)
            if n > _PE_PD_ROWS or m > _PE_PD_COLS:
                s += "\n[%d hàng × %d cột]" % (n, m)
        elif name == "Series":
            n = len(o)
            s = o.iloc[:_PE_PD_ROWS].to_string(name=True, dtype=True, length=False)
            if n > _PE_PD_ROWS:
                s += "\n[%d phần tử]" % n
        else:
            return {"t": "opaque", "cls": name, "r": _pe_repr(o, lim, st)}
    except _PEStop:
        raise
    except BaseException:
        return {"t": "opaque", "cls": name, "r": "<không đọc được>"}
    if len(s) > _PE_PD_CHARS:
        st["trunc"] += 1
        s = s[:_PE_PD_CHARS] + "…"
    return {"t": "opaque", "cls": name, "r": s}


def _pe_value(o, depth, seen, lim, st):
    t = type(o)
    if o is None or o is True or o is False:
        return {"t": "prim", "r": repr(o)}
    if t is int or t is float or t is complex:
        return {"t": "prim", "r": _pe_repr(o, lim, st)}
    if t is str:
        cap = lim["maxStringChars"]
        if len(o) > cap:
            st["trunc"] += 1
            return {"t": "str", "r": o[:cap], "trunc": True, "n": len(o)}
        return {"t": "str", "r": o}
    if t is bytes or t is bytearray:
        return {"t": "bytes", "r": _pe_repr(o, lim, st), "n": len(o)}
    if (getattr(t, "__module__", "") or "").startswith("pandas"):
        return _pe_pandas(o, t, lim, st)

    oid = id(o)
    if oid in seen:
        return {"t": "cycle"}

    if t in _PE_SEQ or t is dict:
        if depth >= lim["maxDepth"]:
            return {"t": "depth"}
        kind = "dict" if t is dict else t.__name__
        try:
            total = len(o)
        except BaseException:
            total = 0
        cap = lim["maxDictItems"] if t is dict else lim["maxItems"]
        seen = seen | {oid}
        items = []
        try:
            if t is dict:
                for i, (k, v) in enumerate(o.items()):
                    if i >= cap:
                        break
                    items.append(
                        [
                            _pe_value(k, depth + 1, seen, lim, st),
                            _pe_value(v, depth + 1, seen, lim, st),
                        ]
                    )
            else:
                for i, v in enumerate(o):
                    if i >= cap:
                        break
                    items.append(_pe_value(v, depth + 1, seen, lim, st))
        except BaseException:
            pass
        node = {"t": kind, "items": items, "n": total}
        if total > len(items):
            st["trunc"] += 1
            node["more"] = True
        return node

    if t is type:
        return {"t": "cls", "name": str(getattr(o, "__name__", "?"))}
    if t.__name__ == "module":
        return {"t": "opaque", "cls": "module", "r": _pe_repr(o, lim, st)}
    if callable(o) and (
        t.__name__ in ("function", "builtin_function_or_method", "method", "type")
    ):
        return {
            "t": "fn",
            "name": str(getattr(o, "__name__", "?")),
            "cls": t.__name__,
        }

    try:
        d = vars(o)
    except BaseException:
        d = None
    if isinstance(d, dict):
        if depth >= lim["maxDepth"]:
            return {"t": "depth"}
        seen = seen | {oid}
        attrs = []
        for i, (k, v) in enumerate(list(d.items())):
            if i >= lim["maxAttrs"]:
                break
            attrs.append([str(k), _pe_value(v, depth + 1, seen, lim, st)])
        node = {"t": "obj", "cls": t.__name__, "attrs": attrs, "n": len(d)}
        if len(d) > len(attrs):
            st["trunc"] += 1
            node["more"] = True
        return node

    return {"t": "opaque", "cls": t.__name__, "r": _pe_repr(o, lim, st)}

