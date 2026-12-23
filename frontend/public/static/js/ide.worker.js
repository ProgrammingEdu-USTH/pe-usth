/*
 * Chạy mã của /ide bằng Pyodide NGAY TRONG TRÌNH DUYỆT, thay cho đường
 * POST /api/python/run → container Docker ở backend.
 *
 * VÌ SAO: sản phẩm đang có HAI đường chạy mã ngược nhau — trang bài học chạy
 * Pyodide ở client, /ide gửi lên máy chủ — và hai đường còn chạy hai Python
 * khác nhau (ảnh sandbox là python:3.12-slim, bài học là 3.14.2). Cố vấn dự án
 * cũng đã chốt: đừng chạy mã học viên ở backend. Thêm nữa, máy chạy hiện tại
 * phục vụ ĐÚNG HAI lượt song song; ở client thì bằng số máy học viên.
 *
 * ĐÂY LÀ MODULE WORKER. Pyodide 314 bỏ hẳn hỗ trợ classic worker và không còn
 * phát hành `pyodide.js`, nên runtime nạp bằng `await import(... '.mjs')` và
 * phía React phải tạo bằng `new Worker(url, { type: 'module' })`.
 *
 * KHÔNG tự cắt được vòng lặp vô hạn: `runPythonAsync` chặn luôn vòng lặp sự
 * kiện của worker nên worker không nghe được thông điệp nào trong lúc chạy.
 * Phía React đếm giờ rồi `terminate()` từ bên ngoài — giống hệt cách
 * studio-lesson.worker.js đang làm. Đừng bỏ worker để chạy ở main thread:
 * `window.prompt` có vẻ giải quyết được stdin, nhưng README của replit/jsrepl
 * ghi lại đúng cái giá của nó — mất Web Worker, tức mất luôn cách duy nhất cắt
 * được vòng lặp vô hạn.
 */

const PYODIDE_DIR = '/pyodide/v314.0.7/';

/**
 * Hai tệp dùng kèm, nạp bằng import ĐỘNG để mang theo tem `?v=…` của chính worker này (next.config.ts). Có tem thì trình duyệt
 * giữ được tệp, nên lúc rớt mạng mà phải cắt một vòng lặp vô hạn, trang vẫn dựng được worker mới. Import tĩnh thì không có tem,
 * lần nào cũng hỏi lại máy chủ, và mất mạng là /ide chết hẳn sau lần cắt đầu tiên.
 */
const NAP = Promise.all(['dem-tai.js', 'ide-boc.js'].map((tep) => import(`./${tep}${self.location.search}`))).then(([{ dem, demTai }, { BOC_PYTHON }]) => {
  demTai(PYODIDE_DIR);
  dem.bat = true; // ide-runner bỏ qua thông điệp lạ nên gửi luôn
  return BOC_PYTHON;
});
NAP.catch(() => {}); // lỗi thật hiện ra ở getRuntime()

// Bỏ hẳn `Worker` khỏi worker này TRƯỚC khi chạy mã học viên.
//
// Code Python gọi được JS qua `pyodide.ffi`, nên một đoạn mã dán từ link lạ có
// thể làm `js.Worker.new('/static/js/pe-bridge.js')`. Worker CON đó nhận policy
// từ response của CHÍNH file đó — tức CSP chung của trang, trong đó
// `connect-src` có `API_ORIGIN` — nên nó lại gọi được API kèm cookie phiên.
//
// `worker-src 'none'` trong CSP riêng của file worker (frontend/next.config.ts)
// KHÔNG đủ: đo trong Chrome 155 thì nó chỉ chặn `blob:`, còn worker con từ URL
// cùng origin vẫn tạo được — Chrome xét worker con lồng trong worker theo
// `script-src`, mà `script-src` buộc phải có `'self'` để `import()` được
// pyodide.mjs. Nên chặn bằng JS là cách duy nhất khép được đường này.
//
// Không có đường lấy lại: worker không có DOM nên không tạo được realm mới.
delete self.Worker;


/** Runtime được GIỮ LẠI giữa các lần chạy: nạp lại ~13 MB mỗi lần bấm Chạy là vô lý. */
let runtime = null;

/** Gói tự lưu trữ trong PYODIDE_DIR. `sqlite3` KHÔNG có ở đây: từ bản 314 nó là
 *  stdlib, và khai nó làm `loadPackage` ném "No known package" rồi giết cả lần chạy. */
const PACKAGES = { numpy: 'numpy', pandas: 'pandas', matplotlib: 'matplotlib', tzdata: 'zoneinfo' };

/** Module đem đi LÀM NÓNG khi khác tên module dùng để dò.
 *
 *  `import matplotlib` gần như miễn phí; chỗ tốn là `matplotlib.pyplot` (dựng
 *  cache font, chọn backend). Làm nóng sai tên thì vẫn còn nguyên 5,62 s trong
 *  hạn 15 giây của người học. */
const LAM_NONG = { matplotlib: 'matplotlib.pyplot' };

async function getRuntime() {
  if (runtime) return runtime;
  await NAP;
  // import() động chứ không tĩnh ở đầu file: runtime chỉ nạp khi thật sự cần.
  const { loadPyodide } = await import(PYODIDE_DIR + 'pyodide.mjs');
  const box = { out: '', err: '' };
  const them = (khoa) => (dong) => {
    // Trần 60 000 ký tự mỗi luồng: đủ cho mọi bài, và chặn một vòng lặp print
    // làm phình thông điệp postMessage tới mức treo tab.
    if (box[khoa].length < 60000) box[khoa] += dong.slice(0, 60000 - box[khoa].length) + '\n';
    else box.cat = true;
    guiDanDan();
  };
  const py = await loadPyodide({ indexURL: PYODIDE_DIR, stdout: them('out'), stderr: them('err') });
  // matplotlib trong worker KHÔNG có DOM: backend mặc định của Pyodide là
  // matplotlib_pyodide, nó `from js import document` và nổ ngay lúc import.
  // Agg vẽ ra bộ nhớ, `plt.show()` thành không-làm-gì kèm một cảnh báo.
  py.runPython('import os; os.environ["MPLBACKEND"] = "Agg"');
  runtime = { py, box };
  return runtime;
}

/** Gói bài cần: dò `import` trong chính mã sắp chạy. */
function packagesFor(code) {
  const can = new Set();
  for (const [goi, mod] of Object.entries(PACKAGES)) {
    // Bắt cả `import numpy`, `import numpy as np`, `from numpy import ...`,
    // và `zoneinfo` (ẩn sau pandas tz_convert) — dò thô là đủ, nhầm thừa chỉ
    // tốn một lần tải, nhầm thiếu thì mã nổ.
    const re = new RegExp(`(^|\\n)\\s*(import|from)\\s+${mod}\\b`);
    if (re.test(code) || (mod === 'zoneinfo' && /tz_convert|tz_localize|ZoneInfo\(/.test(code))) {
      can.add(goi);
    }
  }
  return [...can];
}

const warmed = new Set();

/*
 * Gửi dần đầu ra về main thread TRONG LÚC chạy.
 *
 * VÌ SAO: vòng lặp vô hạn và nút Dừng đều kết thúc bằng `terminate()` từ bên
 * ngoài — worker đang bị chặn nên không gửi được thông điệp 'result' nào. Hệ quả
 * đo được: chạy `while True: print("x")` rồi chờ hết 15 giây thì ô kết quả hiện
 * "(Không có đầu ra)", dù chương trình đã in hàng nghìn dòng. Đúng cái mà mục
 * chọn "In vô hạn (cắt đầu ra)" trong trang tự hứa, và đường Docker cũ thì làm
 * được vì máy chủ giữ stdout hộ.
 *
 * Gửi được dù worker đang bị chặn: `postMessage` chỉ xếp thông điệp vào hàng
 * đợi, mà main thread KHÔNG bị chặn nên vẫn nhận. Có throttle vì một vòng lặp
 * print sinh hàng chục nghìn lượt gọi mỗi giây.
 */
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

/**
 * Nạp gói mà đoạn mã sắp chạy cần — DÙNG CHUNG cho "Chạy" và "Xem từng bước".
 *
 * 17/11/2026: khối này từng nằm riêng trong `run()`, nên "Xem từng bước" ở một bài
 * pandas/numpy/matplotlib chết với `ModuleNotFoundError: No module named 'pandas'` nếu người
 * học chưa bấm "Chạy" trước đó trong cùng worker. Đo trên /ide: mở bằng nút "Thử ngay trong
 * IDE" rồi bấm "Xem từng bước" → dừng ở dòng 1, 4 bước ghi được, traceback ModuleNotFoundError;
 * bấm "Chạy" xong rồi ghi vết lại → 7 bước, đủ biến. Mà nút "Xem từng bước" đứng TRƯỚC nút
 * "Chạy" trên thanh công cụ, và 411 khối code của khoá có nút "Thử ngay trong IDE" — phần lớn
 * import pandas/numpy/matplotlib. Tức đường đầu tiên của người học tới bước-từng-dòng hỏng đúng
 * ở thư viện mà khoá này dạy.
 */
async function napGoi(py, code) {
  const can = packagesFor(code).filter((p) => !warmed.has(p));
  if (can.length) {
    await py.loadPackage(can, { messageCallback: () => {} });
    // IMPORT SẴN, không chỉ loadPackage. `loadPackage` chỉ bung wheel vào MEMFS;
    // chính câu `import matplotlib.pyplot` mới là chỗ tốn — đo trên /ide ngày
    // 25/10/2026: lần chạy đầu của một bài biểu đồ mất **5,62 s**, và vì nó nằm
    // trong mã người học nên 5,62 s đó ăn vào đúng hạn 15 giây của họ. Một bài
    // vẽ nhiều hình có thể bị cắt vì thư viện, không vì mã của mình.
    //
    // Nuốt lỗi: gói nào import không được thì để chính mã người học ném, ở đó
    // traceback mới chỉ đúng dòng của họ.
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
      // Không làm gì: đây chỉ là bước làm nóng.
    }
    can.forEach((p) => warmed.add(p));
  }
}

/** `nhap`: các dòng người học đã gõ cho input() ở những lượt trước của CÙNG lần chạy này (xem ide-boc.js). */
async function run(code, nhap) {
  const BOC_PYTHON = await NAP;
  const { py, box } = await getRuntime();
  box.out = '';
  box.err = '';
  box.cat = false;
  // Mở đường gửi dần. Chỉ mở trong lúc CHẠY: lúc nạp gói hay lúc ghi vết thì
  // đầu ra chưa thuộc về lần chạy nào của người học.
  hopDangChay = box;
  lanGuiCuoi = 0;

  // Tải gói TRƯỚC khi bấm giờ: `import pandas` lần đầu tốn vài giây, tính vào
  // thời gian chạy thì người học tưởng mã của mình chậm.
  await napGoi(py, code);
  self.postMessage({ type: 'progress', xong: true });
  // Từ đây là mã của người học: bên ngoài bấm đồng hồ cắt từ mốc này, không từ lúc bấm nút.
  self.postMessage({ type: 'started', loai: 'run' });

  const t0 = performance.now();
  let exitCode = 0;
  let choNhap = false;
  try {
    // Tên file 'main.py' là hằng số CHUNG của dự án: pe_tracer.py lọc sự kiện
    // theo `co_filename == "main.py"`, studio-harness.py compile mã học viên
    // với đúng tên đó, và bộ đo độ hiệu quả cũng lọc theo nó. Đừng đổi lẻ.
    py.globals.set('__ide_src', code);
    py.globals.set('__ide_nhap_json', JSON.stringify(nhap ?? { dong: [], hat: null, het: true }));
    await py.runPythonAsync(BOC_PYTHON);
    exitCode = py.runPython('import sys; getattr(sys, "__ide_exit", 0)');
    choNhap = Boolean(py.runPython('_ide["cho"]'));
  } catch (error) {
    // Traceback của mã người học đã ra stderr qua stdout/stderr hook; ở đây chỉ
    // còn việc nói rằng chương trình kết thúc bằng lỗi. Mã thoát 1 là quy ước
    // của CPython khi một ngoại lệ không được bắt thoát ra tới đỉnh.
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
    // Hết giờ KHÔNG bao giờ được báo từ đây: worker đang bị chặn thì không gửi
    // được gì cả. Phía React đặt cờ này khi chính nó terminate() worker.
    timedOut: false,
    outputTruncated: Boolean(box.cat),
    durationMs: Math.round(performance.now() - t0),
    queuedMs: 0,
    // Chương trình đang đứng ở một input() chưa có câu trả lời: không phải lỗi, trang hiện ô để gõ tiếp.
    choNhap,
  };
}

/**
 * "Xem từng bước": chạy CHÍNH `pe_tracer.py` của backend, nhưng trong worker.
 *
 * Tracer được sinh ra cùng một lượt với bản nhúng cho backend
 * (`node scripts/build-tracer-source.mjs` ghi cả `tracer-source.ts` lẫn
 * `/static/py/pe_tracer.min.py`), nên hai đường cho ra CÙNG một vết. Đừng chép
 * tay bản thứ hai: hai bản lệch nhau thì cùng một đoạn mã cho hai kết quả khác
 * nhau tuỳ đường nào chạy, và không ai thấy cho tới khi so bằng mắt.
 *
 * Đo trước khi làm: tracer chạy trong Pyodide chậm hơn CPython native 2,1–3,3×,
 * ca xấu nhất 86 ms — trong khi thứ nó thay thế là 200–600 ms khởi động
 * container. Vết sinh ra giống hệt từng byte.
 *
 * HAI CHỖ PHẢI VÁ, và cả hai đều vì ở đây không có tiến trình con:
 *  · `_pe_write(fd, doc)` ghi JSON ra file descriptor, kẹp giữa hai mốc, để
 *    backend tách khỏi stdout của subprocess. Trong worker thì không có
 *    subprocess nào — giữ thẳng `doc` lại, vừa đúng hơn vừa khỏi đẩy 2 MB JSON
 *    qua đường stdout.
 *  · `_finish_and_exit` gọi `os._exit(0)` để mã người học không chen được vào
 *    giữa "đã in vết" và "đã thoát". Trong worker, `os._exit` giết luôn runtime
 *    đang được giữ lại — đổi thành ném một ngoại lệ riêng, bắt ngay bên dưới.
 */
const TRACER = '/static/py/pe_tracer.min.py';
const BO_THU = '/static/py/pe_thu.py';
const tepPy = new Map();

/**
 * Tải một tệp Python của trang, mỗi worker một lần. `no-cache`: vẫn dùng bản trong cache nhưng hỏi lại server (ETag), để bộ
 * ghi vết và bộ thử luôn là bản mới nhất. Mất mạng thì dùng bản cũ trong cache: worker nào vừa bị thay vì vòng lặp vô hạn vẫn chạy tiếp được.
 */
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
  // Nạp gói TRƯỚC khi tracer chạy: tracer chạy mã người học ngay trong `_pe_run`, nên thiếu bước này
  // thì dòng `import pandas` là bước đầu tiên và cũng là bước cuối (xem `napGoi`).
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
      // Tracer luôn in được vết rồi mới dừng, kể cả khi chạm trần — nên "thoát
      // 0" ở đây nói về LƯỢT GHI VẾT, không phải về chương trình của người học.
      // Lý do dừng thật nằm trong `doc.stopReason`.
      exitCode: 0,
      timedOut: doc.stopReason === 'time-limit',
      outputTruncated: Boolean(doc.stdoutTruncated || doc.stderrTruncated),
      durationMs: Math.round(performance.now() - t0),
      queuedMs: 0,
    },
  };
}

/**
 * "Thử cho hỏng": `pe_thu.py` tự chạy mã với vài trăm đầu vào rồi trả về đầu vào nhỏ nhất làm nó hỏng.
 *
 * Nó tự đếm bước để cắt vòng lặp vô hạn của từng lượt (xem đầu tệp Python), nên một `while True` không giết cả cuộc tìm.
 * Hẹn giờ ở `src/lib/thu-hong/chay.ts` vẫn cần: một lời gọi thư viện dài thì không bộ đếm nào chen vào được.
 */
async function thu(code, tuy) {
  const { py, box } = await getRuntime();
  box.out = '';
  box.err = '';
  const thuSrc = await layPy(BO_THU);
  await napGoi(py, `${code}\n${tuy.banKhac ?? ''}`);
  self.postMessage({ type: 'progress', xong: true });
  // Không gian tên riêng: tên của bộ thử không được lẫn vào nơi mã người học hay bộ ghi vết chạy.
  const rieng = py.toPy({});
  try {
    await py.runPythonAsync(thuSrc, { globals: rieng });
    self.postMessage({ type: 'started', loai: 'thu' });
    // Báo đầu vào TRƯỚC mỗi lượt: có lời gọi không bộ đếm nào cắt được (`sum(itertools.count())`), và khi trang phải bỏ
    // worker này thì nó vẫn nói được "đứng ở đầu vào nào".
    rieng.set('_pe_bao_', (goi) => self.postMessage({ type: 'dang-thu', loai: 'thu', goi: String(goi) }));
    rieng.set('__ma', code);
    rieng.set('__tuy', JSON.stringify(tuy));
    return JSON.parse(await py.runPythonAsync('_pe_thu(__ma, __tuy)', { globals: rieng }));
  } finally {
    rieng.destroy();
  }
}

/*
 * HÀNG ĐỢI TUẦN TỰ + NHÃN LOẠI YÊU CẦU (17/11/2026).
 *
 * Trước đây mỗi thông điệp chạy `async` song song trong CÙNG một thông dịch viên Pyodide. Đo được lỗi
 * thật: "Tôi tin đoạn mã này — cho chạy" (tin VÀ chạy) rồi bấm "Xem từng bước" ngay trong lúc bài
 * pandas còn đang nạp gói → hai yêu cầu chồng nhau, thông điệp `result` của "Chạy" (không có `trace`)
 * bị bên ghi vết nhận nhầm là kết quả của mình → `doc.stats` undefined → TypeError ở <CodeVisualizer>
 * → màn "Trang này vừa gặp lỗi". Tuần tự hoá là phần BẮT BUỘC chứ không chỉ là gọn: `run()` và `trace()`
 * cùng đụng `box`, `hopDangChay`, `os._exit` và các hàm của tracer ở mức toàn cục — chạy chồng là
 * chúng viết đè lên nhau. (Cũng khép luôn một chỗ hở cũ: hai `getRuntime()` đồng thời — `warmup` rồi
 * `run` — mỗi bên nạp một Pyodide riêng vì `runtime` chỉ được gán SAU khi nạp xong.)
 *
 * Kết quả mang `loai` = loại yêu cầu đã sinh ra nó; phía nhận (`ide-runner.ts`, `ide-trace.ts`) bỏ qua
 * thông điệp không phải của mình. `warmup` không mang `loai` vì không phải kết quả của lần nào.
 */
let cola = Promise.resolve();

async function xuLy(data) {
  if (data && data.type === 'warmup') {
    try {
      await getRuntime();
      self.postMessage({ type: 'ready' });
      // Lấy sẵn hai bộ này: rớt mạng sau khi Python đã nạp thì hai nút cạnh nút Chạy vẫn dùng được.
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
    // Lỗi của HẠ TẦNG (không nạp được runtime, không tải được gói) — khác hẳn
    // lỗi trong chương trình của người học, vốn nằm trong result.stderr.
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
