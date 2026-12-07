/**
 * Harness "chạy cả chương trình" của Bàn thí nghiệm (script-harness.py.ts), chạy bằng Python THẬT của máy
 * (CI: python3 trên Ubuntu) — không cần Docker. Bộ khung dưới làm đúng việc của docker-driver.py.ts với
 * một bài: exec harness, `_arena_define(code)`, rồi `_arena_call([stdin])`.
 *
 * Canh những thứ trang /ide hiển thị: chữ in ra và dữ liệu input(), traceback trỏ đúng dòng của
 * main.py (không lộ khung của harness), lỗi cú pháp, sys.exit, trần đầu ra, hết giờ, và module không có
 * trong image (phải trả `missingModule` để trang chạy lại trong trình duyệt).
 */
import { spawnSync } from 'node:child_process';
import { SCRIPT_HARNESS_PY } from './script-harness.py';
import { harnessFor } from './docker-sandbox';
import { HARNESS_PY } from './harness.py';

const KHUNG = [
  'import sys, json',
  "p = json.loads(sys.stdin.buffer.read().decode('utf-8'))", // -I bỏ qua PYTHONIOENCODING: đọc UTF-8 tường minh
  "g = {'__name__': 'arena_harness'}",
  "exec(compile(p['harness'], '<harness>', 'exec'), g)",
  "g['_arena_define'](p['code'])",
  "sys.stdout.write(g['_arena_call'](json.dumps([p['stdin']])))",
].join('\n');

const PY = ['python3', 'py', 'python'].find(
  (cmd) =>
    spawnSync(cmd, ['-c', 'import sys; assert sys.version_info >= (3, 10)'])
      .status === 0,
);

type KetQua = {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
  outputTruncated: boolean;
  missingModule?: string;
};

function chay(code: string, stdin = '', harness = SCRIPT_HARNESS_PY): KetQua {
  if (!PY)
    throw new Error(
      'Không tìm thấy Python ≥ 3.10 trên máy chạy test (python3 / py / python)',
    );
  const r = spawnSync(PY, ['-I', '-c', KHUNG], {
    input: JSON.stringify({ harness, code, stdin }),
    encoding: 'utf8',
    timeout: 20_000,
  });
  if (r.status !== 0) throw new Error(`Python thoát ${r.status}: ${r.stderr}`);
  const ra = JSON.parse(r.stdout) as { ok: boolean; json: KetQua };
  expect(ra.ok).toBe(true);
  return ra.json;
}

describe('script-harness (Bàn thí nghiệm chạy trên máy chấm)', () => {
  it('chọn harness theo loại việc: script → harness chạy chương trình, còn lại → harness chấm bài', () => {
    expect(harnessFor({ kind: 'script', code: '', calls: [] })).toBe(
      SCRIPT_HARNESS_PY,
    );
    expect(harnessFor({ code: '', calls: [] })).toBe(HARNESS_PY);
  });

  it('in ra và đọc input() từ stdin, kể cả chữ tiếng Việt', () => {
    const r = chay(
      'ten = input("Tên: ")\nprint("Xin chào", ten)\nimport math\nprint(math.sqrt(16))',
      'Mây\n',
    );
    expect(r.stdout).toBe('Tên: Xin chào Mây\n4.0\n');
    expect(r.stderr).toBe('');
    expect(r.exitCode).toBe(0);
  });

  it('exception: traceback trỏ đúng dòng của main.py, không lộ khung của harness', () => {
    const r = chay('print("a")\nx = 1 / 0\n');
    expect(r.stdout).toBe('a\n');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toMatch(/File "main\.py", line 2/);
    expect(r.stderr).toMatch(/ZeroDivisionError/);
    expect(r.stderr).not.toMatch(/<harness>|_arena_call/);
  });

  it('lỗi cú pháp: báo SyntaxError, không chạy dòng nào', () => {
    const r = chay('print("a")\nif True print(1)\n');
    expect(r.stdout).toBe('');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toMatch(/SyntaxError/);
  });

  it('sys.exit(3) → mã thoát 3; input() hết dữ liệu → EOFError', () => {
    expect(chay('import sys\nsys.exit(3)').exitCode).toBe(3);
    const r = chay('input()');
    expect(r.exitCode).toBe(1);
    expect(r.stderr).toMatch(/EOFError/);
  });

  it('module không có trong image → missingModule, KHÔNG chạy dòng nào (trang chạy lại bằng Pyodide)', () => {
    const r = chay('print("không được in")\nimport khong_co_module_nay_dau\n');
    expect(r.missingModule).toBe('khong_co_module_nay_dau');
    expect(r.stdout).toBe('');
  });

  it('đầu ra quá 60 000 ký tự bị cắt và báo outputTruncated', () => {
    const r = chay('print("x" * 100000)');
    expect(r.stdout.length).toBe(60000);
    expect(r.outputTruncated).toBe(true);
  });

  // setitimer chỉ có trên Unix — container chấm là Linux, CI là Ubuntu. KHÔNG dùng it.skip trên Windows: ca bỏ
  // qua làm số ca đo trên Windows lệch số CI đo, và check-moc-chay đỏ trên CI. Trên Windows ca dừng ngay (vòng
  // lặp vô hạn không có gì cắt); bằng chứng thật nằm ở lượt chạy trên Linux.
  it('vòng lặp vô hạn bị dừng ở trần thời gian, giữ phần đã in', () => {
    if (process.platform === 'win32') return;
    {
      const r = chay(
        'print("bắt đầu")\nwhile True:\n    pass\n',
        '',
        SCRIPT_HARNESS_PY.replace('_TIME_LIMIT_S = 10', '_TIME_LIMIT_S = 1'),
      );
      expect(r.timedOut).toBe(true);
      expect(r.exitCode).toBeNull();
      expect(r.stdout).toBe('bắt đầu\n');
    }
  });
});
