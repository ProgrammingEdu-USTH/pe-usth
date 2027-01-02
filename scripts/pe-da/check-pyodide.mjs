import { readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { loadPyodide } from 'pyodide';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const RUNTIME =
  process.env.PYODIDE_DIR || join(ROOT, 'frontend', 'public', 'pyodide', 'v314.0.7') + '/';
const TRAN_IDE_MS = 15000;
const TRAN_O_BAI_MS = 5000;

const harness = readFileSync(
  join(ROOT, 'frontend', 'public', 'static', 'js', 'studio-harness.py'), 'utf8');
const bundle = JSON.parse(readFileSync(join(HERE, 'out', 'lessons.json'), 'utf8'));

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

const args = process.argv.slice(2);
const verbose = args.includes('--verbose');
const onlyArg = args.find((a) => !a.startsWith('--'));
const only = onlyArg ? new Set(onlyArg.split(',')) : null;

const coTrongLock = new Set(
  Object.keys(JSON.parse(readFileSync(join(RUNTIME, 'pyodide-lock.json'), 'utf8')).packages),
);

const fetchThat = globalThis.fetch;
globalThis.fetch = (u, ...r) => {
  const dia = String(typeof u === 'string' ? u : (u?.url ?? u));
  if (/^https?:\/\//i.test(dia)) {
    return Promise.reject(
      new Error(
        `bộ chấm không được đi mạng: ${dia}\n`
        + '  → file này phải nằm sẵn trong frontend/public/pyodide/v314.0.7/.\n'
        + '  → trình duyệt cũng chặn (CSP connect-src), nên tải được ở đây là ảo.',
      ),
    );
  }
  return fetchThat(u, ...r);
};

const py = await loadPyodide({ indexURL: RUNTIME });
await py.runPythonAsync(harness);
const grade = py.globals.get('_studio_main');
const preload = py.globals.get('_studio_preload');
const warmed = new Set();

function khoiCodeCuaBai(lesson) {
  const chan = new Set((lesson._blocked || []).map((b) => b.block));
  const ra = [];
  let chiSo = -1;
  for (const lat of lesson.content_json.step_1?.read || []) {
    for (const k of lat) {
      if (k.type !== 'code') continue;
      chiSo += 1;
      if (chan.has(chiSo)) continue;
      ra.push({ code: k.code, expected: k.expected });
    }
  }
  return ra;
}

function tachCanhBao(text) {
  const dong = String(text ?? '').replace(/\r\n/g, '\n').split('\n');
  const ra = [];
  const canhBao = [];
  for (let i = 0; i < dong.length; i += 1) {
    if (/^.*?:\d+:\s*\w*Warning:/.test(dong[i])) {
      canhBao.push(dong[i].trim());
      if (i + 1 < dong.length && /^\s+\S/.test(dong[i + 1])) i += 1;
      continue;
    }
    ra.push(dong[i]);
  }
  return { sach: ra.join('\n'), canhBao };
}

function chuanHoa(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .join('\n')
    .replace(/\n+$/, '');
}

const hong = [];
const canhBaoTheoBai = [];
const chamQua = [];

let chamNhat = { ma: '—', ms: 0 };
let daChay = 0;
let soDoan = 0;
const batDau = Date.now();

for (const lesson of bundle.lessons) {
  const ma = lesson.lesson_code;
  if (only && !only.has(ma)) continue;
  if (lesson._mode === 'local') continue;

  const khoi = khoiCodeCuaBai(lesson);
  if (!khoi.length) continue;

  let fileCuaBai;
  try {
    fileCuaBai = fileDuLieu(lesson.content_json.step_4?.dataFiles);
  } catch (e) {
    hong.push({ ma, loai: 'thiếu file dữ liệu', chiTiet: String(e.message) });
    continue;
  }

  const khai = lesson.content_json.step_4?.packages || [];
  const laRuntime = khai.filter((p) => !coTrongLock.has(p));
  if (laRuntime.length) {
    const thieu = laRuntime.filter((p) => {
      try {
        py.runPython(`import ${p}`);
        return false;
      } catch {
        return true;
      }
    });
    if (thieu.length) {
      hong.push({ ma, loai: 'gói không có', chiTiet: `${thieu.join(', ')} — runtime này không có` });
      continue;
    }
  }
  const can = khai.filter((p) => coTrongLock.has(p) && !warmed.has(p));
  if (can.length) {
    await py.loadPackage(can, { messageCallback: () => {} });

    const daNap = new Set(Object.keys(py.loadedPackages ?? {}));
    const thieuFile = can.filter((p) => !daNap.has(p));
    if (thieuFile.length) {
      hong.push({
        ma,
        loai: 'wheel không tải được',
        chiTiet: `${thieuFile.join(', ')} — có trong pyodide-lock.json nhưng `
          + `loadPackage không nạp được (thiếu file trong ${RUNTIME}?)`,
      });
      continue;
    }

    const loi = JSON.parse(preload(JSON.stringify(can)));
    if (loi.length) hong.push({ ma, loai: 'nạp gói', chiTiet: loi.join('; ') });
    can.forEach((p) => warmed.add(p));
  }

  const code = khoi.map((k) => k.code).join('\n');
  const mongDoi = chuanHoa(khoi.map((k) => k.expected).filter((e) => e).join('\n'));

  const t0 = performance.now();
  const res = JSON.parse(grade(code, '[]', JSON.stringify(fileCuaBai)));
  const ms = Math.round(performance.now() - t0);
  daChay += 1;
  soDoan += khoi.length;

  if (res.error) {
    hong.push({ ma, loai: 'nổ khi chạy', chiTiet: String(res.error).split('\n').slice(-3).join(' | ') });
    continue;
  }
  const { sach, canhBao } = tachCanhBao(res.output);
  if (canhBao.length) canhBaoTheoBai.push({ ma, canhBao });
  const thuc = chuanHoa(sach);
  if (thuc !== mongDoi) {
    hong.push({ ma, loai: 'kết quả lệch', chiTiet: lech(mongDoi, thuc) });
    continue;
  }
  if (ms > chamNhat.ms) chamNhat = { ma, ms };
  if (ms > TRAN_IDE_MS) {
    hong.push({
      ma,
      loai: 'quá 15 giây',
      chiTiet: `${ms} ms — \`/ide\` cắt ở ${TRAN_IDE_MS} ms, nên nút "Thử ngay trong IDE" `
        + 'của bài này bàn giao một chương trình sẽ bị cắt giữa chừng.',
    });
    continue;
  }
  chamQua.push(ma);
  if (verbose) console.log(`  ✓ ${ma} · ${khoi.length} đoạn · ${ms} ms`);
}

const DAP_AN_MAU_KHONG_CHAY = {
  'PD13#3': 'openpyxl — Pyodide 314 không có wheel (xem danh sách 14 bài không chấm được)',
};

let chamNhatLuyen = { khoa: '—', ms: 0 };
const luyen = [];
let boQuaLocal = 0;
for (const lesson of bundle.lessons) {
  const ma = lesson.lesson_code;
  if (only && !only.has(ma)) continue;
  if (lesson._mode === 'local') {
    boQuaLocal += (lesson.content_json.step_2?.practice ?? [])
      .filter((p) => p.answerCode && p.answerExpected).length;
    continue;
  }
  const ds = lesson.content_json.step_2?.practice ?? [];
  ds.forEach((p, i) => {
    if (p.answerCode && p.answerExpected) luyen.push({ ma, i, p, lesson });
  });
}

let luyenDat = 0;
const biet = [];
for (const { ma, i, p, lesson } of luyen) {
  const khai = (lesson.content_json.step_4?.packages || []).filter(
    (x) => coTrongLock.has(x) && !warmed.has(x),
  );
  if (khai.length) {
    await py.loadPackage(khai, { messageCallback: () => {} });
    JSON.parse(preload(JSON.stringify(khai)));
    khai.forEach((x) => warmed.add(x));
  }

  const khoa = `${ma}#${i + 1}`;
  const coLyDo = DAP_AN_MAU_KHONG_CHAY[khoa];
  const tLuyen = performance.now();
  const res = JSON.parse(grade(p.answerCode, '[]', '{}'));
  const msLuyen = Math.round(performance.now() - tLuyen);
  if (msLuyen > chamNhatLuyen.ms) chamNhatLuyen = { khoa, ms: msLuyen };
  if (res.error) {
    if (coLyDo) {
      biet.push(`${khoa}: ${coLyDo}`);
      continue;
    }
    hong.push({
      ma: `${ma} luyện tập #${i + 1}`,
      loai: 'đáp án mẫu NỔ',
      chiTiet: String(res.error).split('\n').slice(-2).join(' | '),
    });
    continue;
  }
  if (coLyDo) {
    hong.push({
      ma: `${ma} luyện tập #${i + 1}`,
      loai: 'ngoại lệ đã lỗi thời',
      chiTiet: `khai là không chạy được (${coLyDo}) nhưng nay chạy xong — xoá khỏi DAP_AN_MAU_KHONG_CHAY`,
    });
    continue;
  }
  const { sach } = tachCanhBao(res.output);
  const thuc = chuanHoa(sach);
  const mong = chuanHoa(p.answerExpected);
  if (thuc !== mong) {
    hong.push({
      ma: `${ma} luyện tập #${i + 1}`,
      loai: 'đáp án mẫu LỆCH',
      chiTiet: lech(mong, thuc),
    });
    continue;
  }
  if (msLuyen > TRAN_O_BAI_MS) {
    hong.push({
      ma: `${ma} luyện tập #${i + 1}`,
      loai: 'quá 5 giây',
      chiTiet: `${msLuyen} ms — ô chạy trong bài cắt ở ${TRAN_O_BAI_MS} ms `
        + '(`DEFAULT_LIMITS.execMs`), nên người học bấm Chạy thử sẽ bị cắt.',
    });
    continue;
  }
  luyenDat += 1;
}

function lech(mongDoi, thuc) {
  const a = mongDoi.split('\n');
  const b = thuc.split('\n');
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if (a[i] !== b[i]) {
      return `dòng ${i + 1}: bài ghi ${JSON.stringify(a[i] ?? '(không có)')} ` +
             `nhưng chạy ra ${JSON.stringify(b[i] ?? '(không có)')}`;
    }
  }
  return 'khác nhau ở độ dài';
}

const giay = ((Date.now() - batDau) / 1000).toFixed(1);
console.log(`\n${daChay} bài · ${soDoan} đoạn code · ${chamQua.length} đạt · ${hong.length} hỏng · ${giay}s`);
console.log(`   chậm nhất: ${chamNhat.ma} ${chamNhat.ms} ms / trần ${TRAN_IDE_MS} ms `
  + `(biên ${(TRAN_IDE_MS / Math.max(chamNhat.ms, 1)).toFixed(1)}×)`);

console.log(
  `đáp án mẫu màn luyện tập: ${luyenDat}/${luyen.length} chạy đúng`
  + (biet.length ? ` · ${biet.length} ngoại lệ đã khai` : '')
  + (boQuaLocal ? ` · ${boQuaLocal} câu BỎ QUA (bài chạy trên máy)` : ''),
);
console.log(`   chậm nhất: ${chamNhatLuyen.khoa} ${chamNhatLuyen.ms} ms / trần `
  + `${TRAN_O_BAI_MS} ms (biên ${(TRAN_O_BAI_MS / Math.max(chamNhatLuyen.ms, 1)).toFixed(1)}×)`);
for (const b of biet) console.log(`  — ${b}`);
if (canhBaoTheoBai.length) {
  const tong = canhBaoTheoBai.reduce((n, c) => n + c.canhBao.length, 0);
  console.log(`\n${tong} cảnh báo thư viện ở ${canhBaoTheoBai.length} bài (không làm trượt, nhưng học viên SẼ thấy chúng trong console):`);
  for (const c of canhBaoTheoBai) {
    const dau = c.canhBao[0].replace(/^.*?:\d+:\s*/, '');
    console.log(`  ! ${c.ma}: ${dau}${c.canhBao.length > 1 ? ` (+${c.canhBao.length - 1} nữa)` : ''}`);
  }
}
if (hong.length) {
  console.log('\nHỎNG:');
  for (const h of hong) console.log(`  ✗ ${h.ma} [${h.loai}] ${h.chiTiet}`);
}
process.exit(hong.length ? 1 : 0);
