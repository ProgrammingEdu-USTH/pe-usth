/**
 * Chương trình Python chạy TRONG container sandbox (ARENA_GRADER_SANDBOX=docker|remote), truyền bằng
 * `python -c`. Dữ liệu mỗi bài (nonce, harness, mã người dùng, args của test) là MỘT dòng JSON trên stdin
 * — không mount thư mục nào. `expected` KHÔNG BAO GIỜ được gửi vào container.
 *
 * Hai chế độ, tự chọn theo uid:
 *  - uid ≠ 0 (container "một lần", ARENA_SANDBOX_REUSE=0): chạy đúng một bài rồi thoát.
 *  - uid = 0 (container ấm dùng lại): tiến trình giám sát (PID 1, chỉ có CAP_SETUID/SETGID/KILL) đọc
 *    từng bài; mỗi bài chạy trong một tiến trình CON mới, hạ quyền xuống uid 1000, đóng stdin (không đọc
 *    được bài kế tiếp). Xong bài: giết MỌI tiến trình còn lại trong container (kill -1), xoá /tmp,
 *    /dev/shm và đối tượng IPC System V của uid 1000, rồi mới báo `_end` và nhận bài sau. Bài treo thì
 *    bên ngoài giết cả container (không cố cứu).
 *
 * Giao thức ra stdout giống worker Pyodide (grader/worker-source.ts): ready → defined | rejected →
 * result… → done | fatal; chế độ dùng lại thêm `_end` sau khi dọn xong. Mỗi dòng mở đầu bằng nonce
 * ngẫu nhiên của bài đó: mã người dùng (nếu thoát được harness) không đoán được nên không giả được dòng.
 * Trước khi chạy mã người dùng, fd 0/1/2 của tiến trình con bị nối vào /dev/null.
 *
 * KHÔNG dùng dấu backtick hoặc "${" trong chuỗi này.
 */
export const DRIVER_PY = String.raw`
import sys, os, json, signal

SANDBOX_UID = 1000


def _run_job(payload, proto_fd):
    nonce = str(payload.get('nonce', ''))
    proto = os.fdopen(proto_fd, 'w', buffering=1, encoding='utf-8')
    null_fd = os.open(os.devnull, os.O_RDWR)
    os.dup2(null_fd, 0)
    os.dup2(null_fd, 1)
    os.dup2(null_fd, 2)
    sys.stdin = sys.stdout = sys.stderr = open(os.devnull, 'r+')

    def send(obj):
        proto.write(nonce + json.dumps(obj, ensure_ascii=True) + '\n')
        proto.flush()

    try:
        g = {'__name__': 'arena_harness'}
        exec(compile(payload['harness'], '<harness>', 'exec'), g)
        define = g['_arena_define']
        call = g['_arena_call']
        send({'type': 'ready'})
        d = json.loads(define(payload['code']))
        if d.get('t') == 'rejected':
            send({'type': 'rejected', 'message': str(d.get('message'))})
            return
        if d.get('t') == 'error':
            send({'type': 'defined', 'error': str(d.get('message'))})
            return
        send({'type': 'defined'})
        for c in payload['calls']:
            r = json.loads(call(json.dumps(c['args'])))
            send({
                'type': 'result', 'index': c['index'], 'ok': r.get('ok') is True,
                'json': r.get('json'), 'repr': r.get('repr'), 'error': r.get('error'),
                'elapsedMs': r.get('elapsedMs'), 'peakPythonBytes': r.get('peakPythonBytes'),
            })
        probe = payload.get('probe')
        if probe:
            _probe(probe, call, send)
        send({'type': 'done'})
    except BaseException as e:
        try:
            send({'type': 'fatal', 'message': (type(e).__name__ + ': ' + str(e))[:200]})
        except BaseException:
            pass


def _probe(probe, call, send):
    """Đo Big O: gọi solve() với đầu vào lớn dần (biểu thức 'py' do server viết), mỗi cỡ tối đa 3 lần lấy
    số nhỏ nhất (lần gọi > 10 ms thì không lặp). Dừng khi một lần gọi > 300 ms, tổng > 2,5 s, hoặc solve lỗi (vd đệ quy quá sâu)."""
    import random
    spent = 0.0
    for n in probe.get('sizes', [])[:20]:
        try:
            args = eval(probe['py'], {'__builtins__': __builtins__, 'R': random.Random(n), 'n': n})
            args_json = json.dumps(args)
        except BaseException:
            send({'type': 'probe', 'n': n, 'error': 'gen'})
            return
        best_ms = None
        best_bytes = None
        for _ in range(3):
            r = json.loads(call(args_json))
            if not r.get('ok'):
                send({'type': 'probe', 'n': n, 'error': str(r.get('error'))[:120]})
                return
            ms = float(r.get('elapsedMs') or 0)
            b = int(r.get('peakPythonBytes') or 0)
            best_ms = ms if best_ms is None else min(best_ms, ms)
            best_bytes = b if best_bytes is None else min(best_bytes, b)
            spent += ms
            if ms > 10:
                break
        send({'type': 'probe', 'n': n, 'ms': best_ms, 'bytes': best_bytes})
        if best_ms > 300 or spent > 2500:
            return


def _drop_privileges():
    os.setgroups([])
    os.setgid(SANDBOX_UID)
    os.setuid(SANDBOX_UID)


def _reap_all():
    while True:
        try:
            os.waitpid(-1, 0)
        except ChildProcessError:
            return
        except InterruptedError:
            continue


def _cleanup():
    # 1) Không để lại tiến trình nào của bài trước (kể cả tiến trình mồ côi đã nhận PID 1 làm cha).
    try:
        os.kill(-1, signal.SIGKILL)
    except ProcessLookupError:
        pass
    _reap_all()
    # 2) Xoá dấu vết ghi được của uid 1000: /tmp, /dev/shm, đối tượng IPC System V.
    pid = os.fork()
    if pid == 0:
        try:
            _drop_privileges()
            import shutil, subprocess
            for d in ('/tmp', '/dev/shm'):
                try:
                    names = os.listdir(d)
                except OSError:
                    continue
                for n in names:
                    p = os.path.join(d, n)
                    try:
                        if os.path.isdir(p) and not os.path.islink(p):
                            shutil.rmtree(p, ignore_errors=True)
                        else:
                            os.unlink(p)
                    except OSError:
                        pass
            subprocess.run(['ipcrm', '--all'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=5)
        except BaseException:
            pass
        finally:
            os._exit(0)
    _reap_all()


def _supervise():
    stdin = sys.stdin.buffer
    out_fd = os.dup(1)
    while True:
        line = stdin.readline()
        if not line:
            return
        try:
            payload = json.loads(line)
            nonce = str(payload.get('nonce', ''))
        except BaseException:
            continue
        pid = os.fork()
        if pid == 0:
            try:
                os.setsid()
                _drop_privileges()
                job_fd = os.dup(out_fd)
                os.close(out_fd)
                _run_job(payload, job_fd)
            except BaseException:
                pass
            finally:
                os._exit(0)
        try:
            os.waitpid(pid, 0)
        except ChildProcessError:
            pass
        _cleanup()
        os.write(out_fd, (nonce + '{"type": "_end"}\n').encode())


if os.getuid() == 0:
    _supervise()
else:
    _run_job(json.loads(sys.stdin.readline()), os.dup(1))
`;
