delete self.Worker;

let py = null;
let used = false;

self.onmessage = async ({ data }) => {
  if (!data || typeof data !== 'object') return;
  if (data.type === 'init') {
    try {
      const { loadPyodide } = await import(data.indexURL + 'pyodide.mjs');
      py = await loadPyodide({ indexURL: data.indexURL, stdout: () => {}, stderr: () => {} });
      py.runPython(data.harness);
      self.postMessage({ type: 'ready' });
    } catch (e) {
      self.postMessage({ type: 'fatal', message: String((e && e.message) || e).slice(0, 200) });
    }
    return;
  }
  if (data.type === 'soi' || data.type === 'sua') {
    if (!py) { self.postMessage({ type: 'fatal', message: 'worker chưa sẵn sàng' }); return; }
    try {
      const [khuon, ds] = [JSON.stringify(data.khuon), JSON.stringify(data.ds)];
      const kq = JSON.parse(data.type === 'soi' ? py.globals.get('_soi')(JSON.stringify(data.ma.map(String)), khuon, ds)
        : py.globals.get('_sua')(String(data.code), khuon, ds, JSON.stringify(data.can)));
      self.postMessage({ type: 'soi', id: data.id, kq });
    } catch (e) {
      self.postMessage({ type: 'fatal', message: String((e && e.message) || e).slice(0, 200) });
    }
    return;
  }
  if (data.type === 'grade') {
    if (!py || used) { self.postMessage({ type: 'fatal', message: 'worker chưa sẵn sàng' }); return; }
    used = true;
    try {
      const define = py.globals.get('_arena_define');
      const call = py.globals.get('_arena_call');
      const d = JSON.parse(define(String(data.code)));
      if (d.t === 'rejected') { self.postMessage({ type: 'rejected', message: String(d.message) }); return; }
      if (d.t === 'error') { self.postMessage({ type: 'defined', error: String(d.message) }); return; }
      self.postMessage({ type: 'defined' });
      for (const c of data.calls) {
        const r = JSON.parse(call(JSON.stringify(c.args)));
        self.postMessage({
          type: 'result',
          index: c.index,
          ok: r.ok === true,
          json: typeof r.json === 'string' ? r.json : undefined,
          repr: typeof r.repr === 'string' ? r.repr : undefined,
          error: typeof r.error === 'string' ? r.error : undefined,
        });
      }
      self.postMessage({ type: 'done' });
    } catch (e) {
      self.postMessage({ type: 'fatal', message: String((e && e.message) || e).slice(0, 200) });
    }
  }
};
