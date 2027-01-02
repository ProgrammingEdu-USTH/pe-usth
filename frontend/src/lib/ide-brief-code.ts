const KHONG_CHAY_DUOC =
  /^\s*(?:import|from)\s+(tkinter|_studio|threading|multiprocessing|subprocess)\b/m;

export function chayDuocTrongIde(code: string | undefined): boolean {
  return Boolean(code?.trim()) && !KHONG_CHAY_DUOC.test(code as string);
}

export type BriefCodeLesson = {
  step_1?: { brief?: { code?: string; tests?: string[] } };
  step_4?: {
    starterCode?: string;
    tests?: ({ call?: string; expect?: string } | { input?: unknown; expected?: unknown })[];
    files?: { name?: string; content?: string }[];
  };
};

const TRAN_FILE_KEM_THEO = 8000;

function maTaoFile(files: { name?: string; content?: string }[]): string | null {
  const dung = files.filter((f) => f.name && typeof f.content === 'string');
  if (!dung.length) return null;
  const tong = dung.reduce((n, f) => n + (f.content as string).length, 0);
  if (tong > TRAN_FILE_KEM_THEO) return null;
  return [
    '# Bài này đọc file dữ liệu. Trong bài học file đó do Studio tạo sẵn; ở IDE',
    '# thì mấy dòng dưới đây tự ghi ra, để chạy được y như vậy.',
    '#',
    '# Phải chuyển sang /tmp trước: container chạy --read-only nên thư mục làm',
    '# việc (/code) KHÔNG ghi được — đã đo, ghi thẳng ra đó là OSError [Errno 30]',
    '# "Read-only file system". Chuyển cwd thay vì ghi đường dẫn tuyệt đối để',
    '# open("<tên file>") trong bài vẫn đúng y như khi chạy ở Studio.',
    'import os as _os, tempfile as _tf',
    '_os.chdir(_tf.mkdtemp())',
    'from pathlib import Path as _P',
    ...dung.map(
      (f) =>
        `_P(${JSON.stringify(f.name)}).write_text(${JSON.stringify(f.content)}, encoding="utf-8", newline="")`,
    ),
    '',
  ].join('\n');
}

export function ideCodeChoDeBai(lesson: BriefCodeLesson | null | undefined): string | null {
  const starter = lesson?.step_4?.starterCode;
  if (!chayDuocTrongIde(starter)) return null;

  const ca = (lesson?.step_4?.tests ?? [])
    .filter((t): t is { call?: string; expect?: string } => 'call' in t)
    .filter((t) => t.call && t.expect)
    .slice(0, 4)
    .map((t) => `#   ${t.call}  →  ${t.expect}`);
  if (!ca.length) return starter as string;

  const taoFile = maTaoFile(lesson?.step_4?.files ?? []);
  if ((lesson?.step_4?.files ?? []).length && !taoFile) return null;

  return [
    '# Thử ngay: điền thân hàm rồi bấm Chạy. Cần ra đúng những kết quả này:',
    ...ca,
    '',
    ...(taoFile ? [taoFile] : []),
    starter as string,
  ].join('\n');
}
