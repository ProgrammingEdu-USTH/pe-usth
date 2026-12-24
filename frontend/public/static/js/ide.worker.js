const PYODIDE_DIR = '/pyodide/v314.0.7/';

const NAP = Promise.all(['dem-tai.js', 'ide-boc.js'].map((tep) => import(`./${tep}${self.location.search}`))).then(([{ dem, demTai }, { BOC_PYTHON }]) => {
  demTai(PYODIDE_DIR);
  dem.bat = true;
  return BOC_PYTHON;
});
NAP.catch(() => {});

delete self.Worker;


let runtime = null;

const PACKAGES = { numpy: 'numpy', pandas: 'pandas', matplotlib: 'matplotlib', tzdata: 'zoneinfo' };

const LAM_NONG = { matplotlib: 'matplotlib.pyplot' };

async function getRuntime() {
  if (runtime) return runtime;
  await NAP;
  const { loadPyodide } = await import(PYODIDE_DIR + 'pyodide.mjs');
  const box = { out: '', err: '' };
  const them = (khoa) => (dong) => {
    if (box[khoa].length < 60000) box[khoa] += dong.slice(0, 60000 - box[khoa].length) + '\n';
    else box.cat = true;
    guiDanDan();
  };
  const py = await loadPyodide({ indexURL: PYODIDE_DIR, stdout: them('out'), stderr: them('err') });
  py.runPython('import os; os.environ["MPLBACKEND"] = "Agg"');
  runtime = { py, box };
  return runtime;
}

function packagesFor(code) {
  const can = new Set();
  for (const [goi, mod] of Object.entries(PACKAGES)) {
    const re = new RegExp(`(^|\\n)\\s*(import|from)\\s+${mod}\\b`);
    if (re.test(code) || (mod === 'zoneinfo' && /tz_convert|tz_localize|ZoneInfo\(/.test(code))) {
      can.add(goi);
    }
  }
  return [...can];
}

const warmed = new Set();

const NHIP_GUI_MS = 200;
let lanGuiCuoi = 0;
let hopDangChay = null;

function guiDanDan(bucPhai = false) {
  if (!hopDangChay) return;
  const gio = Date.now();
  if (!bucPhai && gio - lanGuiCuoi < NHIP_GUI_MS) return;
  lanGuiCuoi = gio;
  self.postMessage({
    type: 'partial',
    stdout: hopDangChay.out,
    stderr: hopDangChay.err,
    outputTruncated: Boolean(hopDangChay.cat),
  });
}

async function napGoi(py, code) {
  const can = packagesFor(code).filter((p) => !warmed.has(p));
  if (can.length) {
    await py.loadPackage(can, { messageCallback: () => {} });
    try {
      py.runPython(
        'import importlib\n'
        + 'for _m in ' + JSON.stringify(can.map((p) => LAM_NONG[p] ?? PACKAGES[p])) + ':\n'
        + '    try:\n'
        + '        importlib.import_module(_m)\n'
        + '    except BaseException:\n'
        + '        pass\n',
      );
    } catch {
    }
    can.forEach((p) => warmed.add(p));
  }
}

async function run(code, nhap) {
  const BOC_PYTHON = await NAP;
  const { py, box } = await getRuntime();
  box.out = '';
  box.err = '';
  box.cat = false;
  hopDangChay = box;
  lanGuiCuoi = 0;

  await napGoi(py, code);
  self.postMessage({ type: 'progress', xong: true });
  self.postMessage({ type: 'started', loai: 'run' });

  const t0 = performance.now();
  let exitCode = 0;
  let choNhap = false;
  try {
    py.globals.set('__ide_src', code);
    py.globals.set('__ide_nhap_json', JSON.stringify(nhap ?? { dong: [], hat: null, het: true }));
    await py.runPythonAsync(BOC_PYTHON);
    exitCode = py.runPython('import sys; getattr(sys, "__ide_exit", 0)');
    choNhap = Boolean(py.runPython('_ide["cho"]'));
  } catch (error) {
    exitCode = 1;
    const text = String(error && error.message ? error.message : error);
    if (!box.err.includes(text.slice(0, 40))) box.err += text + '\n';
  } finally {
    py.globals.delete('__ide_src');
    hopDangChay = null;
  }

  return {
    stdout: box.out,
    stderr: box.err,
    exitCode,
    timedOut: false,
    outputTruncated: Boolean(box.cat),
    durationMs: Math.round(performance.now() - t0),
    queuedMs: 0,
    choNhap,
  };
}

const TRACER = '/static/py/pe_tracer.min.py';
const BO_THU = '/static/py/pe_thu.py';
const tepPy = new Map();

function layPy(duong) {
  if (!tepPy.has(duong)) {
    const hoi = fetch(duong, { cache: 'no-cache' }).catch(() => fetch(duong, { cache: 'force-cache' })).then((r) => {
      if (!r.ok) throw new Error(`không tải được ${duong} (${r.status})`);
      return r.text();
    });
    tepPy.set(duong, hoi);
    hoi.catch(() => tepPy.delete(duong));
  }
  return tepPy.get(duong);
}

async function trace(code) {
  const { py, box } = await getRuntime();
  box.out = '';
  box.err = '';
  const tracerSrc = await layPy(TRACER);
  await napGoi(py, code);
  await py.runPythonAsync(tracerSrc);
  self.postMessage({ type: 'started', loai: 'trace' });
  py.globals.set('__ide_src', code);
  const t0 = performance.now();
  const raw = await py.runPythonAsync(
    'import base64, json, os, zlib\n'
    + 'class _IdeExit(BaseException):\n'
    + '    pass\n'
    + '_ide_doc = {}\n'
    + 'def _ide_write(fd, doc):\n'
    + '    _ide_doc["d"] = doc\n'
    + 'def _ide_exit(code=0):\n'
    + '    raise _IdeExit()\n'
    + '_ide_saved_write, _ide_saved_exit = _pe_write, os._exit\n'
    + 'globals()["_pe_write"], os._exit = _ide_write, _ide_exit\n'
    + 'try:\n'
    + '    _pe_run(base64.b64encode(zlib.compress(__ide_src.encode("utf-8"))).decode("ascii"))\n'
    + 'except (_IdeExit, SystemExit):\n'
    + '    pass\n'
    + 'finally:\n'
    + '    globals()["_pe_write"], os._exit = _ide_saved_write, _ide_saved_exit\n'
    + 'json.dumps(_ide_doc.get("d") or {}, ensure_ascii=False)\n',
  );
  py.globals.delete('__ide_src');
  const doc = JSON.parse(raw);
  return {
    trace: doc,
    run: {
      exitCode: 0,
      timedOut: doc.stopReason === 'time-limit',
      outputTruncated: Boolean(doc.stdoutTruncated || doc.stderrTruncated),
      durationMs: Math.round(performance.now() - t0),
      queuedMs: 0,
    },
  };
}

async function thu(code, tuy) {
  const { py, box } = await getRuntime();
  box.out = '';
  box.err = '';
  const thuSrc = await layPy(BO_THU);
  await napGoi(py, `${code}\n${tuy.banKhac ?? ''}`);
  self.postMessage({ type: 'progress', xong: true });
  const rieng = py.toPy({});
  try {
    await py.runPythonAsync(thuSrc, { globals: rieng });
    self.postMessage({ type: 'started', loai: 'thu' });
    rieng.set('_pe_bao_', (goi) => self.postMessage({ type: 'dang-thu', loai: 'thu', goi: String(goi) }));
    rieng.set('__ma', code);
    rieng.set('__tuy', JSON.stringify(tuy));
    return JSON.parse(await py.runPythonAsync('_pe_thu(__ma, __tuy)', { globals: rieng }));
  } finally {
    rieng.destroy();
  }
}

let cola = Promise.resolve();

async function xuLy(data) {
  if (data && data.type === 'warmup') {
    try {
      await getRuntime();
      self.postMessage({ type: 'ready' });
      if (data.kemBoThu) for (const tep of [TRACER, BO_THU]) layPy(tep).catch(() => {});
    } catch (error) {
      self.postMessage({ type: 'fatal', message: String(error && error.message ? error.message : error) });
    }
    return;
  }
  if (!data || !['run', 'trace', 'thu'].includes(data.type)) return;
  try {
    const code = String(data.code ?? '');
    const result = data.type === 'trace' ? await trace(code)
      : data.type === 'thu' ? await thu(code, data.tuy ?? {})
        : await run(code, data.nhap);
    self.postMessage({ type: 'result', loai: data.type, result });
  } catch (error) {
    self.postMessage({
      type: 'fatal',
      loai: data.type,
      message: String(error && error.message ? error.message : error),
    });
  }
}

self.onmessage = ({ data }) => {
  cola = cola.then(() => xuLy(data), () => xuLy(data));
};
