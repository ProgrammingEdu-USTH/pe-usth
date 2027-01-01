import _thread
import builtins
import io
import json
import os
import sys
import time

REAL_MONOTONIC = time.monotonic
REAL_SLEEP = time.sleep
REAL_EXIT = os._exit


def posix_like():
    os.linesep = '\n'
    real_open = io.open

    def open_posix(file, mode='r', buffering=-1, encoding=None, errors=None, newline=None, closefd=True,
                   opener=None):
        if 'b' not in mode and newline is None and any(c in mode for c in 'wax+'):
            newline = '\n'
        if 'b' not in mode and encoding is None:
            encoding = 'utf-8'
        return real_open(file, mode, buffering, encoding, errors, newline, closefd, opener)

    builtins.open = open_posix


def main():
    job = json.loads(sys.stdin.buffer.read().decode('utf-8'))
    workdir = job['workdir']
    os.makedirs(workdir, exist_ok=True)
    os.chdir(workdir)
    os.environ['MPLBACKEND'] = 'Agg'
    posix_like()

    source = open(job['harness'], encoding='utf-8').read()
    harness = {'__name__': 'studio_harness', '__file__': 'studio-harness.py'}
    exec(compile(source, 'studio-harness.py', 'exec'), harness)
    harness['WORK_ROOT'] = os.path.join(workdir, 'studio')
    grade = harness['_studio_main']
    preload_errors = json.loads(harness['_studio_preload'](json.dumps(job.get('packages', []))))

    state = {'job': -1, 'deadline': None, 'fired': False}
    limit = float(job.get('timeout') or 10)

    def watchdog():
        while True:
            REAL_SLEEP(0.2)
            deadline = state['deadline']
            if deadline is not None and REAL_MONOTONIC() > deadline:
                state['fired'] = True
                state['deadline'] = REAL_MONOTONIC() + 1.0
                _thread.interrupt_main()

    _thread.start_new_thread(watchdog, ())

    results = []
    for i, item in enumerate(job['jobs']):
        state.update(job=i, fired=False, deadline=REAL_MONOTONIC() + limit)
        started = REAL_MONOTONIC()
        try:
            raw = grade(item.get('code', ''), json.dumps(item.get('tests', [])), json.dumps(item.get('files', [])),
                        json.dumps(item.get('stdin', [])))
            result = json.loads(raw)
        except BaseException as exc:
            result = {'tests': [], 'error': '%s: %s' % (type(exc).__name__, exc), 'output': '', 'notes': []}
        finally:
            state['deadline'] = None
        if state['fired']:
            result['error'] = (result.get('error') or '') + '\n[quá %ss — vòng lặp vô hạn?]' % limit
        results.append({'label': item.get('label'), 'result': result,
                        'seconds': round(REAL_MONOTONIC() - started, 3), 'timeout': state['fired']})

    out = json.dumps({'results': results, 'preload_errors': preload_errors}, ensure_ascii=False)
    sys.__stdout__.buffer.write(out.encode('utf-8'))
    sys.__stdout__.flush()
    REAL_EXIT(0)


if __name__ == '__main__':
    main()
