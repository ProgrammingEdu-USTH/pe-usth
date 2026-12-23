/* Worker chấm bài Arena (Pyodide) cho phòng luyện (soi) và nút "Chạy thử" của trận online (grade).
 * Chuyển từ PE-3d/web/src/arena/grader.worker.js; gốc là demo_web/src/arena/grader/worker-source.ts.
 *
 * pe-usth: MODULE worker (grader.js tạo bằng `{ type: 'module' }`) vì Pyodide 314 tự host ở
 * /pyodide/v314.0.7/ chỉ phát pyodide.mjs — bản 0.27.7 của PE-3d dùng importScripts(pyodide.js).
 *
 * Giao thức:
 *   main → {type:'init', indexURL, harness}     worker nạp Pyodide + harness rồi báo {type:'ready'}
 *   main → {type:'grade', code, calls:[{index,args}]}
 *   worker → {type:'rejected', message} | {type:'defined', error?} | {type:'result', index, ok, json?, repr?, error?}… | {type:'done'}
 *   main → {type:'soi', id, ma:[mã…], khuon, ds:[đầu vào…]}   (đề gắn bài học, xem harness-bai.js)
 *   main → {type:'sua', id, code, khuon, ds, can}                (sửa thử từng chỗ, xem sua-mot-cho.js; trả lời cũng là {type:'soi', id, kq})
 *   worker → {type:'soi', id, kq:[{t:'defined', kq:[{json,hien}|{loi,dong}|{bo}…]} | {t:'rejected'|'error', message, dong?}…]}
 *   worker → {type:'fatal', message} khi có lỗi bất ngờ.
 * Worker KHÔNG nhận `expected`; trang chủ đếm giờ, so kết quả và terminate() khi quá giờ.
 * Mỗi worker chỉ chấm MỘT bài bằng 'grade' (harness đã gỡ pyodide/js khỏi sys.modules), xong là bỏ. 'soi' thì gọi bao nhiêu
 * lần cũng được: nó không giữ gì giữa hai lượt, và mỗi lượt gọi có trần số bước riêng.
 */

// Cùng lý do với studio-lesson.worker.js: mã Python gọi được JS qua pyodide.ffi, nên phải bỏ Worker
// trước khi chạy mã người chơi — worker con cùng origin nhận CSP chung của trang (connect-src có
// API_ORIGIN) và gọi được API kèm phiên. Harness cũng chặn `js`/`pyodide`, đây là lớp thứ hai.
delete self.Worker;

let py = null;
let used = false;

self.onmessage = async ({ data }) => {
  if (!data || typeof data !== 'object') return;
  if (data.type === 'init') {
    try {
      // import() động: chỉ nạp runtime (~13 MB, cache immutable) khi Arena thật sự cần chấm.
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
