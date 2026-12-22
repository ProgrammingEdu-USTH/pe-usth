// Bộ chạy bài bằng Pyodide trong Web Worker — bản hiện thực của `Runner`.
//
// Vì sao có file này (bẫy đã ghi trong AGENTS.md): trước đây MỖI lần bấm Chạy /
// Nộp đều `new Worker(...)` rồi `terminate()`, nên runtime Python ~13 MB bị nạp
// lại từ đầu mỗi lượt. Giờ:
//
//  1. `prewarm()` nạp runtime ngay khi học viên MỞ bài. Họ còn mấy màn đọc hiểu
//     phía trước, nên phần chờ rơi vào lúc không ai sốt ruột.
//  2. Worker nguội được GIỮ LẠI giữa các lượt chạy, không dựng lại.
//  3. Giới hạn 5 giây vẫn phải cắt được vòng lặp vô hạn. Pyodide không ngắt
//     được giữa lúc đang chạy nên cách duy nhất vẫn là `terminate()` — nhưng
//     ngay sau đó ta dựng bản thay thế trong nền (`prewarm()`), nên học viên
//     chỉ phải chờ lại khi CHÍNH code của họ treo.
//
// Hợp đồng thông điệp với worker (public/static/js/studio-lesson.worker.js —
// file đó do phía runtime quản, ở đây không sửa):
//   gửi đi : { code, tests, forbid, files, stdin, packages, contract } ← tên cố định
//   nhận về: [{ type: 'loading' }]  { type: 'ready' }  rồi  { type: 'result', ...RunResult }
//   'loading' = worker đang tải/import thư viện của bài (numpy, pandas…): đồng hồ
//   quay về mốc nạp runtime, 5 giây chỉ bắt đầu ở 'ready'.
//   Tin nào cũng kèm `viec` = số của lượt nó trả lời; tin của lượt cũ bị bỏ qua. `boWorker` = đừng dùng lại worker này.
//
// Worker hôm nay là loại MỘT-LƯỢT: nó nạp Pyodide bên trong `onmessage`, chấm,
// rồi coi như xong — chưa giữ runtime lại được. Nên lớp này tự dò:
//   - gửi một thông điệp warmup (`type: 'warmup'`, code rỗng, không ca chấm);
//   - worker nào trả về `{ type: 'idle' }` là loại DÙNG LẠI ĐƯỢC → giữ nó lại,
//     các lượt sau chỉ postMessage, không nạp lại gì;
//   - worker nào trả thẳng `result` cho warmup là loại một-lượt → bỏ nó đi và
//     quay về nếp cũ (một worker mỗi lượt). Phần nạp sẵn vẫn có ích thật: cả
//     runtime giờ cùng origin nên lần nạp sau lấy từ cache HTTP.
// Nhờ vậy file này đúng với worker hôm nay, và tự lên đời khi worker biết giữ
// runtime, không phải sửa lại phía React.
import type { StudioPackage } from '@/lib/studio-lesson';
import { baoTai, mangYeu, tienTrinh } from '@/lib/tai-python';

import {
  DEFAULT_LIMITS,
  type RunLimits,
  type RunRequest,
  type RunResult,
  type Runner,
} from './types';

const WORKER_URL = '/static/js/studio-lesson.worker.js';

const TOO_SLOW_LOAD = 'Tải Python quá lâu. Kiểm tra kết nối mạng rồi thử lại.';
const TOO_SLOW_EXEC = 'Chương trình vượt giới hạn 5 giây. Kiểm tra vòng lặp vô hạn.';
const NO_RUNTIME = 'Không tải được bộ chạy Python. Kiểm tra kết nối rồi thử lại.';

function failed(error: string): RunResult {
  return { tests: [], output: '', error, duration: 0, version: '' };
}

export class PyodideRunner implements Runner {
  private worker: Worker | null = null;
  /** none: chưa có worker · warming: đang nạp sẵn · idle: nguội, chờ việc · running: đang chấm. */
  private phase: 'none' | 'warming' | 'idle' | 'running' = 'none';
  /** Worker có giữ được runtime giữa các lượt hay không — dò bằng warmup. */
  private kind: 'unknown' | 'reusable' | 'oneshot' = 'unknown';
  private prewarmed = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Đồng hồ đang đếm là mốc nạp runtime (true, tính từ byte gần nhất) hay mốc chạy code (false). */
  private waitingForRuntime = false;
  private pending: {
    settle: (result: RunResult | null) => void;
    status?: (status: string) => void;
  } | null = null;
  private disposed = false;
  /** Byte runtime + thư viện worker hiện tại đã tải. */
  private daTai = 0;
  /** Thư viện đã nhờ worker hiện tại tải. */
  private daNho = new Set<StudioPackage>();
  /** Số của lượt vừa gửi. Worker trả kèm số này, nên tin muộn của lượt nạp sẵn không bị đọc thành tin của lượt Chạy. */
  private viec = 0;

  constructor(private readonly limits: RunLimits = DEFAULT_LIMITS) {}

  /** Thư viện của bài gần nhất — dựng lại worker sau khi bị giết thì nạp sẵn luôn. */
  private packages: StudioPackage[] = [];

  prewarm(packages?: StudioPackage[]): void {
    if (packages) this.packages = packages;
    if (mangYeu()) return; // tải khi họ bấm Chạy, không tải hộ
    // Nội dung bài về SAU khi runtime đã nạp sẵn: worker đang rỗi thì gửi thêm
    // một lượt warmup chỉ để tải + import thư viện của bài. Về TRƯỚC (thường gặp
    // hơn) thì `receive` gọi lại hàm này lúc worker báo `idle`.
    if (this.worker && this.phase === 'idle' && this.kind === 'reusable' && packages?.length && !this.pending) {
      this.phase = 'warming';
      this.send({ code: '', tests: [], forbid: [], files: [], stdin: [], packages }, true);
      this.arm(this.limits.readyMs);
      return;
    }
    if (this.disposed || this.worker || this.pending) return;
    // Worker một-lượt thì nạp sẵn lần nữa chẳng được gì: cache đã nóng sau lần
    // đầu, mà bật Pyodide lên lại tốn vài giây CPU của máy học viên.
    if (this.kind === 'oneshot' && this.prewarmed) return;
    this.prewarmed = true;
    this.spawn();
    this.phase = 'warming';
    this.send({ code: '', tests: [], forbid: [], files: [], stdin: [], packages: this.packages }, true);
    this.arm(this.limits.readyMs);
  }

  run(request: RunRequest, onStatus?: (status: string) => void): Promise<RunResult | null> {
    if (this.disposed) return Promise.resolve(null);
    if (request.packages) this.packages = request.packages;
    // Gọi trùng lượt: phía UI đã chặn bằng cờ `running`, ở đây chỉ để chắc.
    if (this.pending)
      return Promise.resolve(failed('Đang chạy một lượt khác — chờ xong rồi thử lại.'));

    const warm = this.worker !== null && this.phase === 'idle' && this.kind === 'reusable';
    // Đang nạp sẵn thì DÙNG TIẾP worker đó: giết đi là vứt phần đã tải (đo 4G giả lập: bấm sau 6 s vẫn chờ
    // 24,8 s và tải thừa 2,9 MB).
    const dangNapSan = this.worker !== null && this.phase === 'warming' && this.kind !== 'oneshot';
    if (dangNapSan) this.kind = 'reusable';
    if (!warm && !dangNapSan) {
      // Worker không rõ trạng thái: bỏ đi, rồi đi đường nguội.
      this.kill();
      this.spawn();
    }
    onStatus?.(warm ? 'Đang chạy và kiểm tra…' : 'Đang tải Python…');
    const promise = new Promise<RunResult | null>((resolve) => {
      this.pending = { settle: resolve, status: onStatus };
    });
    this.phase = 'running';
    this.send(request, false);
    // Worker nguội chạy code NGAY, nên 5 giây tính từ đây. Worker vừa dựng thì
    // còn phải nạp runtime: chờ `ready` rồi mới bấm đồng hồ 5 giây. Bài có file dữ liệu cũng vậy: worker tải file
    // (tới 1,29 MB) trước `ready`, tính 5 giây từ đây thì mạng chậm bị báo nhầm là vòng lặp vô hạn.
    this.arm(warm && !request.dataFiles?.length ? this.limits.execMs : this.limits.readyMs);
    if (!warm) baoTai(tienTrinh(this.daTai, this.packages));
    return promise;
  }

  cancel(): void {
    // Bấm Dừng: không có kết quả nào để hiện (giống nếp cũ), nên trả null.
    this.finish(null, '');
    this.kill();
    this.phase = 'none';
  }

  dispose(): void {
    this.disposed = true;
    this.finish(null);
    this.kill();
    this.phase = 'none';
  }

  // ---------- bên trong ----------

  private spawn() {
    // `type: 'module'` là BẮT BUỘC, không phải tuỳ chọn: Pyodide 314 bỏ hỗ trợ
    // classic worker và không còn phát hành `pyodide.js`, nên worker nạp runtime
    // bằng `await import(...)` — thứ chỉ chạy trong module worker.
    const instance = new Worker(WORKER_URL, { type: 'module' });
    this.worker = instance;
    this.daTai = 0;
    this.daNho = new Set();
    instance.onmessage = ({ data }) => {
      if (this.worker !== instance) return; // thông điệp của worker đã bị bỏ
      this.receive(data);
    };
    instance.onerror = () => {
      if (this.worker !== instance) return;
      if (this.pending) {
        this.finish(failed(NO_RUNTIME), '');
        this.kill();
        this.phase = 'none';
        return;
      }
      // Nạp sẵn mà lỗi thì im lặng bỏ qua: lượt chạy thật sẽ thử lại từ đầu.
      this.kill();
      this.phase = 'none';
    };
  }

  private send(request: RunRequest, warmup: boolean) {
    request.packages?.forEach((ten) => this.daNho.add(ten));
    this.worker?.postMessage({
      code: request.code,
      tests: request.tests,
      forbid: request.forbid,
      files: request.files,
      // Tên các file DỮ LIỆU bài khai (step_4.dataFiles). Worker tự tải nội
      // dung từ /static/da-dulieu/ rồi gộp vào `files` — nội dung KHÔNG đi qua
      // đây, vì don_hang.csv là 1,29 MB và nó sẽ nằm trong content_json của
      // mọi lượt mở bài.
      dataFiles: request.dataFiles ?? [],
      // Giữ nguyên trường stdin của hợp đồng dù lượt này chưa có UI nhập liệu.
      stdin: request.stdin ?? [],
      packages: request.packages ?? [],
      // null chứ không undefined: worker JSON.stringify trường này rồi truyền
      // vào Python, mà `JSON.stringify(undefined)` ra chuỗi "undefined" —
      // json.loads nổ, và nổ ở chỗ không ai nghĩ tới.
      contract: request.contract ?? null,
      tienTrinh: true,
      viec: (this.viec += 1),
      // Worker biết giữ runtime sẽ hiểu cờ này là "chỉ nạp, chưa chấm gì".
      // Worker một-lượt không biết nó: nó chấm code rỗng với 0 ca — vô hại.
      ...(warmup ? { type: 'warmup' } : null),
    });
  }

  private receive(data: ({ type?: string; bytes?: number; boWorker?: boolean; viec?: number } & Partial<RunResult>) | null) {
    if (data?.viec !== undefined && data.viec !== this.viec) return;
    if (data?.type === 'progress') {
      const nhanThem = (data.bytes ?? 0) > this.daTai;
      this.daTai = data.bytes ?? 0;
      // Còn byte về là còn chờ, như /ide. Trước 23/12/2026 hạn 60 giây tính từ lúc BẮT ĐẦU tải: cả lớp mở bài cùng
      // lúc trên một Wi-Fi thì mỗi máy phải kéo ~6 MB, hết 60 giây là worker bị giết giữa chừng, lượt sau tải lại từ
      // đầu và lại bị giết. Người học thấy "Tải Python quá lâu" mãi dù mạng vẫn chạy.
      if (nhanThem && this.timer && this.waitingForRuntime) this.arm(this.limits.readyMs);
      if (this.pending && this.waitingForRuntime) baoTai(tienTrinh(this.daTai, this.packages));
      return;
    }
    if (data?.type === 'loading') {
      // Worker đang tải/import thư viện của bài: chưa phải code học viên chạy,
      // nên chờ theo mốc nạp runtime chứ không theo 5 giây.
      if (this.pending) {
        this.arm(this.limits.readyMs);
        this.pending.status?.('Đang tải thư viện (numpy/pandas…)…');
      }
      return;
    }
    if (data?.type === 'ready') {
      // Runtime đã nạp xong: từ giờ là code của học viên chạy → bấm 5 giây.
      // Worker đang phát hành luôn giữ runtime, nên tới đây là biết dùng lại được. Chờ `idle` thì muộn: `result` về trước
      // nó, nên máy không nạp sẵn (mạng yếu, hoặc nạp sẵn hỏng) chạy xong là bị bỏ worker, lần nào bấm cũng khởi động lại.
      if (this.kind === 'unknown') this.kind = 'reusable';
      if (this.pending) {
        baoTai(null);
        this.arm(this.limits.execMs);
        this.pending.status?.('Đang chạy và kiểm tra…');
      }
      return;
    }
    if (data?.type === 'idle') {
      // Worker tự khai là giữ được runtime và đang rỗi.
      this.kind = 'reusable';
      if (!this.pending) {
        this.clearTimer();
        this.phase = 'idle';
        // Nội dung bài thường về TRONG LÚC runtime còn đang nạp: `prewarm(['pandas'])` lúc đó chỉ kịp ghi tên thư
        // viện. Không nhờ tải ở đây thì chẳng ai nhờ nữa, và lần bấm Chạy đầu tiên của mọi bài numpy/pandas phải
        // ngồi chờ tải + import. Không gửi sớm hơn: `idle` của lượt đầu sẽ bị đọc nhầm là xong cả thư viện.
        if (this.packages.some((ten) => !this.daNho.has(ten))) this.prewarm(this.packages);
      }
      return;
    }
    // Còn lại là `result`.
    if (!this.pending) {
      // Kết quả cho lượt warmup ⇒ worker thuộc loại một-lượt. Trừ khi nó là LỖI (rớt mạng giữa lúc nạp sẵn): coi là
      // một-lượt thì từ đó mỗi lần bấm Chạy lại khởi động Python từ đầu, vì một lần rớt mạng đã qua.
      if (!data?.error) this.kind = 'oneshot';
      this.clearTimer();
      this.kill();
      this.phase = 'none';
      return;
    }
    const result = (data ?? failed(NO_RUNTIME)) as RunResult;
    this.finish(result, result.version ? `CPython ${result.version}` : '');
    if (this.kind === 'reusable' && !data?.boWorker) {
      this.phase = 'idle'; // giữ worker lại cho lượt sau
    } else {
      this.kill();
      this.phase = 'none';
    }
  }

  private expire() {
    if (!this.pending) {
      // Hết hạn trong lúc nạp sẵn: dọn worker đi, đừng giữ bộ nhớ vô ích.
      this.kill();
      this.phase = 'none';
      return;
    }
    this.finish(failed(this.waitingForRuntime ? TOO_SLOW_LOAD : TOO_SLOW_EXEC), '');
    // Pyodide không ngắt được giữa lúc đang chạy — chỉ còn cách giết worker.
    this.kill();
    this.phase = 'none';
    // Dựng bản thay thế trong nền để lượt sau không phải chờ nạp lại. Chỉ làm
    // khi worker giữ được runtime; loại một-lượt thì nạp sẵn là tốn công suông.
    if (this.kind === 'reusable') this.prewarm();
  }

  private arm(ms: number) {
    this.clearTimer();
    this.waitingForRuntime = ms === this.limits.readyMs;
    this.timer = setTimeout(() => this.expire(), ms);
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private finish(result: RunResult | null, status?: string) {
    this.clearTimer();
    const pending = this.pending;
    this.pending = null;
    if (!pending) return;
    baoTai(null);
    if (status !== undefined) pending.status?.(status);
    pending.settle(result);
  }

  private kill() {
    this.worker?.terminate();
    this.worker = null;
  }
}
