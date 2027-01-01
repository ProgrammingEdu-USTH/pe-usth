import { dem, demTai } from './dem-tai.js';

const PYODIDE_DIR = '/pyodide/v314.0.7/';
demTai(PYODIDE_DIR);

delete self.Worker;


let runtime = null;

const PACKAGES = { numpy: 'numpy', pandas: 'pandas', matplotlib: 'matplotlib', tzdata: 'zoneinfo' };

const DU_LIEU_DIR = '/static/da-dulieu/';
const TEN_DU_LIEU = /^[a-z0-9_-]+\.csv$/;
const daTaiDuLieu = new Map();

async function taiDuLieu(names) {
  const ra = [];
  for (const raw of names) {
    const ten = String(raw);
    if (!TEN_DU_LIEU.test(ten)) throw new Error(`tên file dữ liệu không hợp lệ: ${ten}`);
    if (!daTaiDuLieu.has(ten)) {
      const r = await fetch(DU_LIEU_DIR + ten, { cache: 'force-cache' });
      if (!r.ok) throw new Error(`không tải được dữ liệu ${ten} (${r.status})`);
      daTaiDuLieu.set(ten, await r.text());
    }
    ra.push({ name: ten, content: daTaiDuLieu.get(ten), kind: 'data' });
  }
  return ra;
}
const IMPORT_TO_PACKAGE = Object.fromEntries(Object.entries(PACKAGES).map(([pkg, mod]) => [mod, pkg]));
const warmed = new Set();

function packagesFor(py, declared, code) {
  const wanted = new Set(declared.filter((name) => name in PACKAGES));
  let found = null;
  try {
    found = py.pyodide_py.code.find_imports(String(code));
    for (const name of found.toJs()) {
      const pkg = IMPORT_TO_PACKAGE[String(name).split('.')[0]];
      if (pkg) wanted.add(pkg);
    }
  } catch {
  } finally {
    found?.destroy?.();
  }
  return [...wanted].filter((name) => !warmed.has(name));
}

async function warmPackages(py, names) {
  if (!names.length) return;
  await py.loadPackage(names, { messageCallback: () => {}, errorCallback: () => {} });
  const preload = py.globals.get('_studio_preload');
  let hong;
  try {
    hong = JSON.parse(preload(JSON.stringify(names)));
  } finally {
    preload.destroy();
  }
  if (hong.length) throw new Error(`chưa tải được thư viện ${names.join(', ')}. Kiểm tra mạng rồi bấm Chạy lại.`);
  names.forEach((name) => warmed.add(name));
}

let dangNap = null;
function getRuntime() {
  return (dangNap ??= napRuntime().catch((loi) => {
    dangNap = null;
    throw loi;
  }));
}

async function napRuntime() {
  const { loadPyodide } = await import(PYODIDE_DIR + 'pyodide.mjs');
  const box = { stray: '' };
  const write = (line) => {
    if (box.stray.length < 4000) box.stray += line.slice(0, 4000 - box.stray.length) + '\n';
  };
  const [py, harness] = await Promise.all([
    loadPyodide({ indexURL: PYODIDE_DIR, stdout: write, stderr: write }),
    fetch('/static/js/studio-harness.py', { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error(`không tải được bộ chấm (${r.status})`);
      return r.text();
    }),
  ]);
  await py.runPythonAsync(harness);
  runtime = { py, box };
  return runtime;
}

let soViec = 0;

self.onmessage = async ({ data }) => {
  const bao = (tin) => self.postMessage({ ...tin, viec: data?.viec });
  dem.bat = data?.tienTrinh === true;
  if (data && data.type === 'warmup') {
    const luc = soViec;
    try {
      const { py } = await getRuntime();
      if (Array.isArray(data.packages)) await warmPackages(py, packagesFor(py, data.packages.map(String), ''));
      if (soViec === luc) bao({ type: 'ready' });
      bao({ type: 'idle' });
    } catch (error) {
      if (soViec !== luc) return;
      bao({
        type: 'result',
        tests: [],
        output: '',
        error: `Không chạy được Python: ${error.message}`,
        duration: 0,
        version: '',
      });
    }
    return;
  }

  soViec += 1;
  try {
    const tests = Array.isArray(data.tests) ? data.tests : [];
    const forbid = Array.isArray(data.forbid) ? data.forbid : [];
    const files = Array.isArray(data.files) ? data.files : [];
    const dataFiles = Array.isArray(data.dataFiles) ? data.dataFiles : [];
    const stdin = Array.isArray(data.stdin) ? data.stdin.map(String) : [];
    const contract = data.contract && typeof data.contract === 'object' ? data.contract : null;

    const banned = forbid.filter((token) => String(data.code).includes(token));
    if (banned.length) {
      bao({
        type: 'result',
        tests: [],
        output: '',
        error: `Bài này không cho phép dùng: ${banned.join(', ')}`,
        duration: 0,
        version: '',
      });
      return;
    }

    const { py, box } = await getRuntime();
    if (Array.isArray(data.packages)) {
      const missing = packagesFor(py, data.packages.map(String), data.code);
      if (missing.length) {
        bao({ type: 'loading', packages: missing });
        await warmPackages(py, missing);
      }
    }
    const fileDuLieu = dataFiles.length
      ? await taiDuLieu(dataFiles).catch((loi) => { throw Object.assign(loi, { conTot: true }); })
      : [];
    box.stray = '';
    bao({ type: 'ready' });
    const started = performance.now();
    const grade = py.globals.get('_studio_main');
    const result = JSON.parse(
      grade(String(data.code), JSON.stringify(tests),
        JSON.stringify([...fileDuLieu, ...files]), JSON.stringify(stdin),
        'null', JSON.stringify(contract)),
    );
    grade.destroy();
    bao({
      type: 'result',
      ...result,
      output: (result.output || '') + box.stray,
      duration: Math.round(performance.now() - started),
    });
    bao({ type: 'idle' });
  } catch (error) {
    bao({
      type: 'result',
      tests: [],
      output: '',
      error: `Không chạy được Python: ${error.message}`,
      duration: 0,
      version: '',
      boWorker: error.conTot !== true,
    });
  }
};
