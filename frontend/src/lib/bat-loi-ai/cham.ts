/**
 * Ráp chương trình gửi cho bộ chạy Python của bài học (`runner/pyodide-runner.ts`), rồi đọc kết quả về.
 *
 * Mã AI và mã tham chiếu chạy trong hai không gian tên RIÊNG (`exec` với dict mới): chúng định nghĩa cùng một tên hàm, nên
 * nối thẳng hai đoạn thì đoạn sau đè đoạn trước và mọi ca đều "giống nhau".
 */
import type { GiaTriVao, VuLuyen, VuViec } from './vu-viec.ts';

const DAU = '@@BLA@@';

export type YeuCauThu = { vu: VuViec; vao: GiaTriVao };
export type KetQuaThu = { ai: string; dung: string; khac: boolean };

/** Chạy nhiều ca trong một lượt: người học trả lời xong cả phần rồi mới chấm, không phải chờ sau từng câu. */
export function chuongTrinhThu(cac: readonly YeuCauThu[]): string {
  const viec = cac.map(({ vu, vao }) => ({ ham: vu.ham, ai: vu.maAI, dung: vu.maDung, vao }));
  return [
    'import json as _j',
    // Hai lần stringify: lần trong là JSON của dữ liệu, lần ngoài biến nó thành một chuỗi Python hợp lệ.
    `_viec = _j.loads(${JSON.stringify(JSON.stringify(viec))})`,
    'def _goi(ma, ham, vao):',
    '    khong_gian = {}',
    '    try:',
    '        exec(ma, khong_gian)',
    '        kq = khong_gian[ham](_j.loads(_j.dumps(vao)))',
    '        return (type(kq).__name__, repr(kq))',
    '    except Exception as e:',
    '        return ("loi", "báo lỗi " + type(e).__name__)',
    '_ra = []',
    'for _v in _viec:',
    '    _a = _goi(_v["ai"], _v["ham"], _v["vao"])',
    '    _d = _goi(_v["dung"], _v["ham"], _v["vao"])',
    '    _ra.append({"ai": _a[1], "dung": _d[1], "khac": _a != _d})',
    `print("${DAU}" + _j.dumps(_ra))`,
    '',
  ].join('\n');
}

export function docKetQuaThu(output: string, soCa: number): KetQuaThu[] | null {
  const dong = output.split('\n').find((d) => d.startsWith(DAU));
  if (!dong) return null;
  try {
    const ds: unknown = JSON.parse(dong.slice(DAU.length));
    return Array.isArray(ds) && ds.length === soCa ? (ds as KetQuaThu[]) : null;
  } catch {
    return null;
  }
}

/** Bộ nối để chấm bản sửa: harness gọi `solve(data)` cho từng ca dữ liệu. */
export const maChamSua = (vu: VuLuyen, code: string) => `${code}\n\n\ndef solve(data):\n    return ${vu.ham}(data)\n`;
