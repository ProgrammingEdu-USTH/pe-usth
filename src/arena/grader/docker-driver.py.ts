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
    try:
        os.kill(-1, signal.SIGKILL)
    except ProcessLookupError:
        pass
    _reap_all()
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
