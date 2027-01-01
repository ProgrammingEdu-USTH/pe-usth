import { loadPyodide } from '/pyodide/v314.0.7/pyodide.mjs';
const PYODIDE_DIR = '/pyodide/v314.0.7/';
delete self.Worker;

const ready = loadPyodide({ indexURL: PYODIDE_DIR })
  .then((py) => { postMessage({ ready: true }); return py; })
  .catch((err) => { postMessage({ fatal: String((err && err.message) || err) }); throw err; });

const HARNESS = `
import json
_res = []
for _expr, _exp in TESTS:
    try:
        _got = repr(eval(_expr))
        _res.append([_expr, _exp, _got, _got == _exp])
    except Exception as _e:
        _res.append([_expr, _exp, type(_e).__name__ + ": " + str(_e), False])
json.dumps(_res)
`;

onmessage = async (e) => {
  const { id, code, tests } = e.data;
  let py;
  try { py = await ready; } catch { return; }
  let out = '';
  py.setStdout({ batched: (s) => { out += s + '\n'; } });
  py.setStderr({ batched: (s) => { out += s + '\n'; } });
  const ns = py.toPy({});
  let error = null, results = null;
  try {
    await py.runPythonAsync(code, { globals: ns });
    if (tests) { ns.set('TESTS', py.toPy(tests)); results = JSON.parse(py.runPython(HARNESS, { globals: ns })); }
  } catch (err) {
    const msg = String(err.message || err).trim(), lines = msg.split('\n');
    const at = [...msg.matchAll(/File "<exec>", line (\d+)/g)].pop();
    error = (at ? 'Dòng ' + at[1] + ': ' : '') + lines.slice(-1)[0];
  } finally { ns.destroy(); }
  postMessage({ id, out, error, results });
};
