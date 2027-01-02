import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { loadPyodide } from 'pyodide';

import { BANG_LOI, giaiThichLoi } from '../../frontend/src/lib/loi-python.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const RUNTIME =
  process.env.PYODIDE_DIR || join(ROOT, 'frontend', 'public', 'pyodide', 'v314.0.7') + '/';

const LIMIT_MS = 5000;

const harness = readFileSync(
  join(ROOT, 'frontend', 'public', 'static', 'js', 'studio-harness.py'), 'utf8');
const bundle = JSON.parse(readFileSync(join(HERE, 'out', 'lessons.json'), 'utf8'));
const goi = {
  lessons: bundle.lessons
    .filter((b) => (b.content_json?.step_4?.tests ?? []).length)
    .map((b) => ({
      id: b.lesson_code,
      title: b.title,
      exercises: [{
        id: `${b.lesson_code}-step4`,
        starter: b.content_json.step_4.starterCode ?? '',
        referenceSolution: b.content_json.step_4.solutionCode ?? '',
        tests: b.content_json.step_4.tests,
        packages: b.content_json.step_4.packages ?? [],
        dataFiles: b.content_json.step_4.dataFiles ?? [],
        ...(b.content_json.step_4.contract ?? {}),
      }],
    })),
};

const DU_LIEU = join(ROOT, 'frontend', 'public', 'static', 'da-dulieu');
const TEN_DU_LIEU = /^[a-z0-9_-]+\.csv$/;
const daDoc = new Map();

function fileDuLieu(ten_list) {
  return (ten_list || []).map((raw) => {
    const ten = String(raw);
    if (!TEN_DU_LIEU.test(ten)) throw new Error(`tên file dữ liệu không hợp lệ: ${ten}`);
    if (!daDoc.has(ten)) daDoc.set(ten, readFileSync(join(DU_LIEU, ten), 'utf8'));
    return { name: ten, content: daDoc.get(ten) };
  });
}

const lock = JSON.parse(readFileSync(join(RUNTIME, 'pyodide-lock.json'), 'utf8'));
const coTrongLock = new Set(Object.keys(lock.packages));

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const onlyArg = args.find((a) => !a.startsWith('--'));
const only = onlyArg ? new Set(onlyArg.split(',')) : null;

const fetchThat = globalThis.fetch;
globalThis.fetch = (u, ...r) => {
  const dia = String(typeof u === 'string' ? u : (u?.url ?? u));
  if (/^https?:\/\//i.test(dia)) {
    return Promise.reject(
      new Error(
        `bộ chấm không được đi mạng: ${dia}\n`
        + `  → file này phải nằm sẵn trong ${RUNTIME}\n`
        + '  → trình duyệt cũng chặn (CSP connect-src), nên tải được ở đây là ảo.',
      ),
    );
  }
  return fetchThat(u, ...r);
};

const CHUOI_GOI_THU_VIEN = [[/engine\s*=\s*['"]openpyxl['"]/, 'openpyxl']];
const GOI_AN = [[/\bZoneInfo\s*\(|\btz_convert\s*\(|\btz_localize\s*\(/, 'tzdata']];

function thuVienCan(code) {
  const ra = new Set();
  for (const m of code.match(/^\s*(?:import|from)\s+([A-Za-z_][\w.]*)/gm) || []) {
    ra.add(m.trim().split(/\s+/)[1].split('.')[0]);
  }
  for (const [re, ten] of [...CHUOI_GOI_THU_VIEN, ...GOI_AN]) {
    if (re.test(code)) ra.add(ten);
  }
  const BAN_DO = { mpl_toolkits: 'matplotlib', PIL: 'pillow', dateutil: 'python-dateutil',
                   sklearn: 'scikit-learn', cv2: 'opencv-python' };
  return [...ra].map((t) => BAN_DO[t] || t);
}

const py = await loadPyodide({ indexURL: RUNTIME });
await py.runPythonAsync(harness);
const grade = py.globals.get('_studio_main');
const preload = py.globals.get('_studio_preload');
const warmed = new Set();

const khongChayDuoc = [];
const hong = [];
const chamDuoc = new Set();
let soBai = 0;
let soCa = 0;
let soDat = 0;
let chamNhat = { ms: 0, ten: '' };
const batDau = Date.now();

for (const bai of goi.lessons) {
  if (only && !only.has(bai.id)) continue;
  for (const bt of bai.exercises) {
    let fileCuaBai;
    try {
      fileCuaBai = fileDuLieu(bt.dataFiles);
    } catch (e) {
      hong.push({ ma: bai.id, id: bt.id, loai: 'thiếu file dữ liệu',
        chiTiet: String(e.message) });
      continue;
    }

    const can = [...new Set([...(bt.packages || []), ...thuVienCan(bt.referenceSolution || '')])];
    const thieu = can.filter((p) => !coTrongLock.has(p) && !laStdlib(p));
    if (thieu.length) {
      khongChayDuoc.push({ ma: bai.id, id: bt.id, vi: thieu.join(', ') });
      continue;
    }
    soBai += 1;

    const canNap = can.filter((p) => coTrongLock.has(p) && !warmed.has(p));
    if (canNap.length) {
      try {
        await py.loadPackage(canNap, { messageCallback: () => {} });
      } catch (e) {
        khongChayDuoc.push({ ma: bai.id, id: bt.id, vi: `${canNap.join(', ')} (${e})` });
        soBai -= 1;
        continue;
      }
      const loi = JSON.parse(preload(JSON.stringify(canNap)));
      if (loi.length) {
        khongChayDuoc.push({ ma: bai.id, id: bt.id, vi: `${loi.join(', ')} không import được` });
        soBai -= 1;
        continue;
      }
      canNap.forEach((p) => warmed.add(p));
    }

    const hopDong = {};
    for (const k of ['mode', 'inputVariable', 'resultVariable', 'returnType']) {
      if (bt[k] !== undefined) hopDong[k] = bt[k];
    }
    const cases = (bt.tests || []).map((t) => ('call' in t
      ? { name: t.name, call: t.call, expect: t.expect }
      : { name: t.name, input: t.input ?? null, expected: t.expected ?? null }));

    const t0 = Date.now();
    let res;
    try {
      res = JSON.parse(grade(bt.referenceSolution, JSON.stringify(cases),
        JSON.stringify(fileCuaBai), '[]', 'null', JSON.stringify(hopDong)));
    } catch (e) {
      hong.push({ ma: bai.id, id: bt.id, loai: 'bộ chấm nổ', chiTiet: String(e).slice(0, 240) });
      continue;
    }
    const ms = Date.now() - t0;
    if (ms > chamNhat.ms) chamNhat = { ms, ten: `${bai.id} ${bt.id}` };

    if (res.error) {
      const thieuRT = /No module named '([\w.]+)'/.exec(res.error);
      if (thieuRT) {
        khongChayDuoc.push({ ma: bai.id, id: bt.id, vi: `${thieuRT[1]} (lộ ra lúc CHẠY)` });
        soBai -= 1;
        continue;
      }
      hong.push({
        ma: bai.id, id: bt.id, loai: 'lời giải mẫu NỔ',
        chiTiet: String(res.error).split('\n').slice(-2).join(' | ').slice(0, 240),
      });
      continue;
    }
    if (ms > LIMIT_MS) {
      hong.push({
        ma: bai.id, id: bt.id, loai: 'quá hạn 5 giây',
        chiTiet: `${ms} ms cho ${cases.length} ca — học viên sẽ thấy "quá thời gian" trên lời giải ĐÚNG`,
      });
    }
    chamDuoc.add(bt.id);
    for (const r of res.tests) {
      soCa += 1;
      if (r.passed) {
        soDat += 1;
        if (verbose) console.log(`  ✓ ${bai.id} · ${r.name}`);
        continue;
      }
      const thieuRT = /No module named '([\w.]+)'/.exec(r.detail || '');
      if (thieuRT) {
        khongChayDuoc.push({ ma: bai.id, id: bt.id, vi: `${thieuRT[1]} (lộ ra trong CA CHẤM)` });
        soCa -= 1;
        continue;
      }
      hong.push({
        ma: bai.id, id: bt.id, loai: 'ca TRƯỢT', ca: r.name,
        chiTiet: (r.detail || '').slice(0, 240),
      });
    }
  }
}

function laStdlib(ten) {
  return [
    'json', 'math', 'os', 'sys', 're', 'csv', 'io', 'time', 'datetime', 'random',
    'collections', 'itertools', 'functools', 'pathlib', 'statistics', 'decimal',
    'fractions', 'string', 'textwrap', 'unicodedata', 'copy', 'pprint', 'typing',
    'dataclasses', 'enum', 'abc', 'contextlib', 'operator', 'heapq', 'bisect',
    'array', 'struct', 'hashlib', 'hmac', 'base64', 'binascii', 'zlib', 'gzip',
    'bz2', 'lzma', 'tarfile', 'zipfile', 'shutil', 'glob', 'fnmatch', 'tempfile',
    'sqlite3', 'urllib', 'http', 'email', 'html', 'xml', 'argparse', 'logging',
    'warnings', 'traceback', 'inspect', 'importlib', 'types', 'weakref', 'gc',
    'ast', 'dis', 'tokenize', 'keyword', 'unittest', 'doctest', 'pickle', 'shelve',
    'copyreg', 'calendar', 'zoneinfo', 'locale', 'gettext', 'secrets', 'uuid',
    'difflib', 'cmath', 'numbers', 'queue', 'sched', 'platform', 'getpass',
    'tracemalloc', 'timeit', 'cProfile', 'pstats', 'atexit', 'signal', 'subprocess',
    'threading', 'multiprocessing', 'concurrent', 'asyncio', 'socket', 'ssl',
    'configparser', 'netrc', 'mimetypes', 'stat', 'filecmp', 'linecache',
  ].includes(ten);
}

const giay = ((Date.now() - batDau) / 1000).toFixed(1);
console.log(`\n${soBai} bài tự làm · ${soCa} ca chấm · ${soDat} đạt · ${giay} s`);
console.log(`bài chậm nhất: ${chamNhat.ms} ms (${chamNhat.ten}) — trần ${LIMIT_MS} ms`);
console.log(`không chấm được vì runtime thiếu thư viện: ${khongChayDuoc.length} bài`);

for (const nhom of ['thiếu file dữ liệu', 'bộ chấm nổ', 'lời giải mẫu NỔ',
  'quá hạn 5 giây', 'ca TRƯỢT']) {
  const ds = hong.filter((h) => h.loai === nhom);
  if (!ds.length) continue;
  console.log(`\n=== ${nhom} (${ds.length}) ===`);
  for (const h of ds.slice(0, 30)) {
    console.log(`  ${h.ma} ${h.id}${h.ca ? ` · ${h.ca}` : ''}\n      ${h.chiTiet}`);
  }
  if (ds.length > 30) console.log(`  … còn ${ds.length - 30}`);
}

if (khongChayDuoc.length) {
  console.log(`\n=== không chấm được trong trình duyệt (${khongChayDuoc.length}) ===`);
  console.log('  Những bài này KHÔNG phải lỗi: Pyodide không có wheel cho chúng.');
  console.log('  Chúng phải được đánh dấu là bài làm trên MÁY, không chấm tự động.');
  for (const b of khongChayDuoc) console.log(`  ${b.ma} ${b.id} — cần ${b.vi}`);
}

const choPhepSai = [];
const datKhungTrong = [];
const datTamThuong = [];
const NHANH_PHAN_HOI = [
  ['sai kiểu trả về', (c) => c.startsWith('TypeError: Bài yêu cầu trả')],
  ['so sánh giá trị', (c) => c.startsWith('Cần có ')],
  ['so sánh giá trị (hợp đồng biểu thức)', (c) => c.startsWith('Mong đợi ')],
  ['thiếu biến kết quả', (c) => c.startsWith('Hãy gán kết quả')],
  ['thiếu hàm solve', (c) => c.startsWith('Chưa có hàm solve')],
  ['mô phỏng dừng', (c) => c.startsWith('Mô phỏng dừng')],
  ['ngoại lệ của mã học viên', (c) => /^[A-Za-z_][\w.]*(Error|Exception|Warning|Interrupt|Exit):/.test(c)],
];

const NHANH_CHUA_DI_QUA = {
  'mô phỏng dừng': 'Nhánh này chỉ bắn khi harness MÔ PHỎNG threading/subprocess '
    + 'dừng giữa chừng (ngân sách bước). Không bài tập nào hôm nay dùng mô phỏng '
    + 'tới mức đó, và dựng một biến thể giả để chạm vào nó là chạm vào một đường '
    + 'không bài nào đi — đo xong rồi mới khai, không phải bỏ qua cho tiện.',
};

const cauPhanHoi = [];
const cauRong = [];
let soBienThe = 0;
let soTruot = 0;

function khungTrong(bt) {
  return bt.starter || '';
}

function pyRepr(v) {
  if (v === null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number' || typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(pyRepr).join(', ')}]`;
  if (typeof v === 'object') {
    return `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${pyRepr(x)}`).join(', ')}}`;
  }
  return 'None';
}

function themKhoa(bt) {
  if (bt.mode === 'script') return null;
  const dict = (bt.tests || []).some((t) => t.expected
    && typeof t.expected === 'object' && !Array.isArray(t.expected));
  if (!dict) return null;
  return `${bt.referenceSolution}
_goc_them = solve


def solve(data):
    kq = _goc_them(data)
    if isinstance(kq, dict):
        kq = dict(kq)
        kq["_khoa_la"] = 1
    return kq
`;
}

function haKieu(bt) {
  if (bt.mode === 'script' || !bt.returnType) return null;
  return `${bt.referenceSolution}
_goc_kieu = solve


def solve(data):
    kq = _goc_kieu(data)
    try:
        return list(kq)
    except TypeError:
        return kq
`;
}

function traHang(bt) {
  const dau = (bt.tests || [])[0];
  if (!dau) return null;
  const hang = pyRepr(dau.expected ?? null);
  if (bt.mode === 'script') {
    return `${bt.resultVariable || 'result'} = ${hang}\n`;
  }
  return `def solve(data):\n    return ${hang}\n`;
}

function traNguyen(bt) {
  if (bt.mode === 'script') {
    const vao = bt.inputVariable || 'data';
    const ra = bt.resultVariable || 'result';
    if (vao === ra) return null;
    return `${ra} = ${vao}\n`;
  }
  return 'def solve(data):\n    return data\n';
}

function doiTenSolve(bt) {
  if (bt.mode === 'script') return null;
  const ma = bt.referenceSolution || '';
  if (!/\bdef\s+solve\s*\(/.test(ma)) return null;
  return ma.replace(/\bsolve\b/g, 'giai_bai');
}

function laBieuThuc(ca) {
  return Boolean(ca) && 'call' in ca;
}

function rongCungKieu(v) {
  if (v === null || v === undefined) return null;
  if (Array.isArray(v)) return [];
  if (typeof v === 'boolean') return false;
  if (typeof v === 'number') return 0;
  if (typeof v === 'string') return '';
  if (typeof v === 'object') return {};
  return null;
}

function traRong(bt, hang) {
  if (bt.mode === 'script') return `${bt.resultVariable || 'result'} = ${pyRepr(hang)}\n`;
  return `def solve(data):\n    return ${pyRepr(hang)}\n`;
}

function bangDuLieu(a, b) {
  if (typeof a === 'boolean' || typeof b === 'boolean') return a === b;
  if (typeof a === 'number' && typeof b === 'number') {
    return Math.abs(a - b) <= 1e-6 + 1e-6 * Math.abs(b);
  }
  if (Array.isArray(b)) {
    return Array.isArray(a) && a.length === b.length
      && a.every((x, i) => bangDuLieu(x, b[i]));
  }
  if (b && typeof b === 'object') {
    if (!a || typeof a !== 'object' || Array.isArray(a)) return false;
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return ka.length === kb.length && kb.every((k) => k in a && bangDuLieu(a[k], b[k]));
  }
  return (a ?? null) === (b ?? null);
}

for (const bai of goi.lessons) {
  if (only && !only.has(bai.id)) continue;
  for (const bt of bai.exercises) {
    if (!chamDuoc.has(bt.id)) continue;
    const hopDong = {};
    for (const k of ['mode', 'inputVariable', 'resultVariable', 'returnType']) {
      if (bt[k] !== undefined) hopDong[k] = bt[k];
    }
    const cases = (bt.tests || []).map((t) => ('call' in t
      ? { name: t.name, call: t.call, expect: t.expect }
      : { name: t.name, input: t.input ?? null, expected: t.expected ?? null }));
    const fileCuaBai = fileDuLieu(bt.dataFiles);

    const rong = [];
    for (const t of bt.tests || []) {
      if ('call' in t) continue;
      const r = rongCungKieu(t.expected ?? null);
      if (!rong.some((x) => pyRepr(x) === pyRepr(r))) rong.push(r);
    }

    for (const [loai, code, luat, tri] of [
      ['khung trống', khungTrong(bt), 'het', null],
      ['trả hằng', traHang(bt), 'motca', null],
      ['thừa một khoá dict', themKhoa(bt), 'hetsai', null],
      ['hạ tuple/ndarray xuống list', haKieu(bt), 'hetsai', null],
      ['trả nguyên đầu vào', traNguyen(bt), 'tamthuong', (i) => cases[i]?.input ?? null],
      ['đổi tên hàm solve', doiTenSolve(bt), 'hetsai', null],
      ...rong.map((h) => [`trả rỗng ${pyRepr(h)}`, traRong(bt, h), 'tamthuong', () => h]),
    ]) {
      if (code === null) continue;
      soBienThe += 1;
      let res;
      try {
        res = JSON.parse(grade(code, JSON.stringify(cases),
          JSON.stringify(fileCuaBai), '[]', 'null', JSON.stringify(hopDong)));
      } catch (e) {
        choPhepSai.push({ ma: bai.id, id: bt.id, loai, vi: `bộ chấm nổ: ${String(e).slice(0, 120)}` });
        continue;
      }
      const ketQua = res.tests || [];
      for (const r of ketQua) {
        if (r.passed) continue;
        const d = (r.detail || '').trim();
        if (!d) cauRong.push({ ma: bai.id, id: bt.id, loai, ca: r.name });
        else cauPhanHoi.push({ ma: bai.id, id: bt.id, loai, cau: d });
      }
      const dat = ketQua.filter((r) => r.passed).length;
      const tong = ketQua.length || cases.length;
      if (luat === 'het') {
        const lo = ketQua.filter((r, i) => r.passed
          && (laBieuThuc(cases[i]) || (cases[i]?.expected ?? null) !== null));
        if (lo.length) {
          choPhepSai.push({
            ma: bai.id, id: bt.id, loai,
            vi: `khung trống ĐẠT ${lo.length} ca có đáp án thật (${lo.map((r) => r.name).join('; ')})`
              + ' — starter đang chứa lời giải',
          });
        } else if (dat === tong && tong > 0) {
          choPhepSai.push({
            ma: bai.id, id: bt.id, loai,
            vi: `khung trống ĐẠT ${tong}/${tong} ca — bài này không hỏi gì`,
          });
        } else {
          soTruot += 1;
          if (dat > 0) datKhungTrong.push({ ma: bai.id, id: bt.id, dat, tong });
        }
      } else if (luat === 'tamthuong') {
        const lo = ketQua.filter((r, i) => r.passed
          && (laBieuThuc(cases[i]) || !bangDuLieu(cases[i]?.expected ?? null, tri(i))));
        if (lo.length) {
          choPhepSai.push({
            ma: bai.id, id: bt.id, loai,
            vi: `ĐẠT ${lo.length} ca mà đáp án KHÁC giá trị tầm thường đó `
              + `(${lo.map((r) => r.name).join('; ')}) — ca đó không hỏi gì mà vẫn cho điểm`,
          });
        } else if (dat === tong && tong > 0) {
          choPhepSai.push({
            ma: bai.id, id: bt.id, loai,
            vi: `ĐẠT ${tong}/${tong} ca — mọi đáp án của bài đúng bằng giá trị tầm thường`,
          });
        } else {
          soTruot += 1;
          if (dat > 0) {
            datTamThuong.push({
              ma: bai.id, id: bt.id, loai, dat, tong,
              ca: ketQua.filter((r) => r.passed).map((r) => r.name).join('; '),
            });
          }
        }
      } else if (luat === 'motca' && dat === tong && tong > 0) {
        choPhepSai.push({
          ma: bai.id, id: bt.id, loai,
          vi: `${tong}/${tong} ca ĐẠT khi chỉ trả hằng của ca đầu — mọi ca hỏi cùng một câu`,
        });
      } else if (luat === 'hetsai' && dat > 0) {
        choPhepSai.push({
          ma: bai.id, id: bt.id, loai,
          vi: `${dat}/${tong} ca ĐẠT dù giá trị đã bị đổi hình dạng`,
        });
      } else {
        soTruot += 1;
      }
    }
  }
}

console.log(`\npha 2 — lời giải SAI: ${soBienThe} biến thể · ${soTruot} bị đánh trượt đúng`);
if (datKhungTrong.length) {
  console.log(`\nghi nhận: ${datKhungTrong.length} bài có ca "đầu vào rỗng -> null", nên khung`);
  console.log('  trống vẫn đạt đúng ca đó. Không phải lỗi; chỉ là học viên chưa viết gì đã');
  console.log('  thấy một ca xanh:');
  for (const b of datKhungTrong) console.log(`    ${b.ma} ${b.id} — ${b.dat}/${b.tong}`);
}
if (datTamThuong.length) {
  console.log(`\nghi nhận: ${datTamThuong.length} lần một lời giải TẦM THƯỜNG đạt đúng ca mà đáp`);
  console.log('  án bằng chính giá trị tầm thường đó. Không phải lỗi bộ chấm; chỉ là ca đó');
  console.log('  không phân biệt được "đã làm" với "chưa làm":');
  for (const b of datTamThuong) {
    console.log(`    ${b.ma} ${b.id} · ${b.loai} — ${b.dat}/${b.tong} (${b.ca})`);
  }
}
if (choPhepSai.length) {
  console.log(`\n=== bộ chấm CHO ĐẠT bài sai (${choPhepSai.length}) ===`);
  for (const h of choPhepSai.slice(0, 30)) {
    console.log(`  ${h.ma} ${h.id} · ${h.loai}\n      ${h.vi}`);
  }
  if (choPhepSai.length > 30) console.log(`  … còn ${choPhepSai.length - 30}`);
}

const cuaDuLieu = [];
let soBaiDuLieu = 0;
for (const bai of goi.lessons) {
  if (only && !only.has(bai.id)) continue;
  for (const bt of bai.exercises) {
    const ten = bt.dataFiles || [];
    if (!ten.length || !chamDuoc.has(bt.id)) continue;
    soBaiDuLieu += 1;
    const file = fileDuLieu(ten);
    const dauDong = Object.fromEntries(
      file.map((f) => [f.name, f.content.replace(/\r\n/g, '\n').split('\n')[0]]));
    const code = 'from pathlib import Path\n\n'
      + '_dau = {t: Path(t).read_text(encoding="utf-8").splitlines()[0]\n'
      + `        for t in ${JSON.stringify(ten)}}\n\n\n`
      + 'def solve(data):\n    return [_dau[t] for t in data]\n';
    const dao = [...ten].reverse();
    const cases = [
      { name: 'đọc được mọi file đã khai', input: ten, expected: ten.map((t) => dauDong[t]) },
      { name: 'và đọc lại được ở lần chạy sau', input: dao, expected: dao.map((t) => dauDong[t]) },
    ];
    let res;
    try {
      res = JSON.parse(grade(code, JSON.stringify(cases), JSON.stringify(file),
        '[]', 'null', 'null'));
    } catch (e) {
      cuaDuLieu.push({ ma: bai.id, vi: `bộ chấm nổ: ${String(e).slice(0, 160)}` });
      continue;
    }
    if (res.error) {
      cuaDuLieu.push({ ma: bai.id, vi: String(res.error).split('\n').slice(-2).join(' | ').slice(0, 200) });
      continue;
    }
    for (const r of res.tests || []) {
      if (!r.passed) {
        cuaDuLieu.push({ ma: bai.id, vi: `${r.name}: ${(r.detail || '').slice(0, 160)}` });
      }
    }
  }
}
if (!only && soBaiDuLieu === 0) {
  cuaDuLieu.push({
    ma: '(cả bộ)',
    vi: 'không bài tập nào khai step_4.dataFiles — nhánh nạp file ở bộ chấm này '
      + 'không được gọi lần nào, tức nó lại là mã dựng rồi không ai tới được',
  });
}
console.log(`\npha 3 — cổng file dữ liệu: ${soBaiDuLieu} bài tập khai dataFiles `
  + `· ${cuaDuLieu.length} lỗi`);
if (cuaDuLieu.length) {
  console.log('\n=== file dữ liệu KHÔNG tới được mã học viên ===');
  for (const c of cuaDuLieu) console.log(`  ${c.ma} — ${c.vi}`);
}

const cuaPhanHoi = [];
for (const c of cauRong) {
  cuaPhanHoi.push(`${c.ma} ${c.id} · ${c.loai} · ca "${c.ca}" TRƯỢT mà không có câu nói vì sao `
    + '— học viên chỉ thấy ô đỏ. Đó là phản hồi d = 0,05 (Van der Kleij 2015), dạng yếu nhất.');
}
const chuaKhai = [];
const demNhanh = new Map(NHANH_PHAN_HOI.map(([ten]) => [ten, 0]));
for (const c of cauPhanHoi) {
  const hit = NHANH_PHAN_HOI.find(([, hop]) => hop(c.cau));
  if (hit) demNhanh.set(hit[0], demNhanh.get(hit[0]) + 1);
  else chuaKhai.push(c);
}
if (chuaKhai.length) {
  const mau = [...new Set(chuaKhai.map((c) => c.cau.slice(0, 70)))].slice(0, 5);
  cuaPhanHoi.push(`${chuaKhai.length} câu phản hồi KHÔNG khớp nhánh nào đã khai — `
    + `NHANH_PHAN_HOI đang nói thiếu. Ví dụ: ${mau.map((m) => JSON.stringify(m)).join(' · ')}`);
}
if (!only) {
  for (const [ten, n] of demNhanh) {
    if (n === 0 && !NHANH_CHUA_DI_QUA[ten]) {
      cuaPhanHoi.push(`NHÁNH PHẢN HỒI "${ten}" không ca nào đi qua — câu nó in ra chưa bao giờ `
        + 'được chạy, nên nó có thể đã hỏng mà mọi thứ vẫn xanh. Thêm một biến thể chạm vào '
        + 'nó, hoặc khai nó vào NHANH_CHUA_DI_QUA kèm lý do.');
    }
  }
  for (const [ten, vi] of Object.entries(NHANH_CHUA_DI_QUA)) {
    const n = demNhanh.get(ten);
    if (n === undefined) {
      cuaPhanHoi.push(`NHANH_CHUA_DI_QUA khai "${ten}" nhưng NHANH_PHAN_HOI không có nhánh nào `
        + 'tên đó — ngoại lệ trỏ vào hư không.');
    } else if (n > 0) {
      cuaPhanHoi.push(`NGOẠI LỆ ĐÃ LỖI THỜI: "${ten}" khai là chưa ai đi qua (${vi.slice(0, 40)}…) `
        + `nhưng đo được ${n} lượt. Xoá nó khỏi NHANH_CHUA_DI_QUA.`);
    }
  }
}
const cauKhac = new Set(cauPhanHoi.map((c) => c.cau)).size;
console.log(`\npha 4 — câu nói VÌ SAO: ${cauPhanHoi.length} ca trượt · ${cauRong.length} ca im lặng `
  + `· ${cauKhac} câu khác nhau`);
for (const [ten, n] of demNhanh) {
  const khai = NHANH_CHUA_DI_QUA[ten] ? '  (khai CHƯA AI ĐI QUA)' : '';
  console.log(`   ${String(n).padStart(5)}  ${ten}${khai}`);
}
if (cuaPhanHoi.length) {
  console.log('\n=== ca TRƯỢT mà không nói vì sao ===');
  for (const c of cuaPhanHoi.slice(0, 20)) console.log(`  ${c}`);
  if (cuaPhanHoi.length > 20) console.log(`  … còn ${cuaPhanHoi.length - 20}`);
}

const GAY_LOI = {
  NameError: ['x = 1\ny = zz\n', 2],
  TypeError: ['a = 1\nb = a + "x"\n', 2],
  ValueError: ['n = int("abc")\n', 1],
  KeyError: ['d = {}\nv = d["k"]\n', 2],
  IndexError: ['a = []\nv = a[3]\n', 2],
  ZeroDivisionError: ['v = 1 / 0\n', 1],
  AttributeError: ['v = (1).foo\n', 1],
  FileNotFoundError: ['f = open("khong-co-tep.txt")\n', 1],
  SyntaxError: ['if 1 == 1\n    pass\n', 1],
  IndentationError: ['if True:\npass\n', 2],
  TabError: ['if True:\n        x = 1\n\ty = 2\n', 3],
};
const cuaBangLoi = [];
for (const ten of Object.keys(BANG_LOI)) {
  if (!GAY_LOI[ten]) cuaBangLoi.push(`BANG_LOI có ${ten} mà pha 5 không có chương trình gây ra nó — bảng khai mà chưa ai thử.`);
}
for (const ten of Object.keys(GAY_LOI)) {
  if (!BANG_LOI[ten]) cuaBangLoi.push(`pha 5 gây ${ten} nhưng BANG_LOI không có nó — mục thử mồ côi.`);
}
let soLoiDat = 0;
for (const [ten, [code, dong]] of Object.entries(GAY_LOI)) {
  let res;
  try {
    res = JSON.parse(grade(code, '[]', '{}', '[]', 'null', '{}'));
  } catch (e) {
    cuaBangLoi.push(`${ten}: bộ chấm NỔ thay vì trả RunResult — ${String(e).slice(0, 100)}`);
    continue;
  }
  const g = giaiThichLoi(res.error);
  if (!g) cuaBangLoi.push(`${ten}: giaiThichLoi trả null trên traceback thật — khuôn có thể đã đổi. error=${JSON.stringify(String(res.error).slice(0, 140))}`);
  else if (g.ten !== ten) cuaBangLoi.push(`${ten}: đọc ra ${g.ten} — error=${JSON.stringify(String(res.error).slice(0, 140))}`);
  else if (g.dong !== dong) cuaBangLoi.push(`${ten}: dòng ${g.dong}, mong đợi ${dong} — error=${JSON.stringify(String(res.error).slice(0, 140))}`);
  else soLoiDat += 1;
}
console.log(`\npha 5 — bảng lỗi tiếng Việt: ${soLoiDat}/${Object.keys(BANG_LOI).length} lỗi khớp traceback thật (tên + dòng)`);
for (const c of cuaBangLoi) console.log(`  ${c}`);

const tongVanDe = hong.length + choPhepSai.length + cuaDuLieu.length + cuaPhanHoi.length + cuaBangLoi.length;
if (tongVanDe) {
  console.log(`\n✗ ${tongVanDe} vấn đề phải sửa.`);
  process.exit(1);
}
console.log('\n✓ lời giải mẫu ĐẠT hết, lời giải sai TRƯỢT hết.');
