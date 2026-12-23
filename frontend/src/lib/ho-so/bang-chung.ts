/**
 * BẰNG CHỨNG: người học đã làm được gì, đọc từ dữ liệu có sẵn trên máy. Không ghi thêm dữ liệu nào, không gọi mạng.
 *
 * Mỗi phần của web khai MỘT hàm `(chu, kho) => BangChung[]` trong `NGUON`. Muốn đưa kết quả của phần mình vào hồ sơ thì
 * viết hàm đọc ở thư mục của phần đó rồi thêm một dòng ở đây.
 *
 * KHÔNG đọc `learning_events`: sự đồng ý hiện có chỉ cho phép ghi nhật ký để cải tiến bài học, không cho phép dùng nhật ký
 * để gợi ý (epic #105).
 */
import CAN_HOC from '../lo-trinh/can-hoc-truoc.json' with { type: 'json' };
import type { KhoaTong } from '../lo-trinh/tong.ts';
import { bangChungDuAn } from '../du-an/nho-tien-do.ts';
import { TIEN_TO_NHAP } from '../nhap-bai.ts';
import { LOCAL_LEARNER } from '../static-courses.ts';
import { KET_QUA, type BaiRef, type BangChung, type KetQua } from './kieu.ts';
import { tuHoiNhanh } from './hoi-nhanh.ts';
import type { Chu, Kho } from './kho.ts';

const MA_BAI = CAN_HOC as unknown as Record<KhoaTong, [string, ...unknown[]][]>;

/** Mã của bài thứ `no` (đếm từ 1) trong khoá; thứ tự của `can-hoc-truoc.json` là thứ tự bài. */
export const maBai = (khoa: KhoaTong, no: number): string | null => MA_BAI[khoa]?.[no - 1]?.[0] ?? null;

function* moiKhoa(kho: Kho): Generator<string> {
  for (let i = 0; i < (kho.length ?? 0); i++) {
    const k = kho.key?.(i);
    if (k) yield k;
  }
}

/**
 * Bài học: bản nháp của từng bài đã giữ sẵn kết quả LẦN ĐẦU của mỗi câu (`score.firstTry`). Hàng chờ ôn giãn cách
 * (`spaced-review.ts`) không dùng được cho việc này, vì nó chỉ giữ câu sai và xoá câu sau khi ôn.
 */
function tuBaiHoc(chu: Chu, kho: Kho): BangChung[] {
  const ra: BangChung[] = [];
  for (const k of moiKhoa(kho)) {
    const [tienTo, nguoi, khoa, so] = k.split(':');
    if (tienTo !== TIEN_TO_NHAP) continue;
    /* Khoá Python lưu theo id tài khoản: chỉ đọc nháp của người đang dùng máy. Khoá tĩnh dùng chung một chủ. */
    if (Number(nguoi) !== LOCAL_LEARNER && Number(nguoi) !== chu?.id) continue;
    const ma = maBai(khoa as KhoaTong, Number(so));
    if (!ma) continue;
    let d: { score?: { firstTry?: Record<string, unknown> }; done?: Record<string, unknown>; submitted?: unknown; assisted?: unknown; solutionUsed?: unknown } | null;
    try {
      d = JSON.parse(kho.getItem(k) ?? 'null');
    } catch {
      continue;
    }
    if (!d || typeof d !== 'object') continue;
    const bai: BaiRef[] = [{ khoa: khoa as KhoaTong, ma }];
    const them = (man: string, kieu: BangChung['kieu'], ketQua: KetQua) =>
      ra.push({ nguon: 'bai-hoc', muc: `${khoa}/${ma}/${man}`, bai, kieu, ketQua, luc: 0 });
    for (const [man, dung] of Object.entries(d.score?.firstTry ?? {})) {
      them(man, 'tra-loi', dung === true ? 'tu-lam' : d.done?.[man] ? 'sai-lan-dau' : 'chua-duoc');
    }
    /* Bài tập viết mã: nháp không đếm số lần nộp hỏng, nên "tu-lam" ở đây là tự làm được, không chắc là ngay lần đầu. */
    if (d.done?.['s4-sandbox']) them('s4-sandbox', 'chay-ma', d.assisted || d.solutionUsed ? 'can-goi-y' : 'tu-lam');
    else if (d.submitted) them('s4-sandbox', 'chay-ma', 'chua-duoc');
  }
  return ra;
}

/** Chỉ nhận mã ngắn: một nguồn viết nhầm mã nguồn hay chữ người học gõ vào đây thì hồ sơ bỏ nó đi. */
export const maLoi = (x: unknown): { loi?: string } => (typeof x === 'string' && /^[a-z][a-z0-9-]{1,39}$/.test(x) ? { loi: x } : {});

/** Đấu trường tự ghi sổ này (nhánh của thread Đấu trường); ở đây chỉ đọc. Mã mục mang sẵn số bài: `viet/PY14-…`, `doan/q14-…`. */
function tuDauTruong(chu: Chu, kho: Kho): BangChung[] {
  const s = JSON.parse(kho.getItem(chu?.that ? `pe-dau-truong-v1:u${chu.id}` : 'pe-dau-truong-v1') ?? 'null') as { v?: unknown; muc?: Record<string, { k?: unknown; luc?: unknown; dau?: unknown; loi?: unknown }> } | null;
  if (s?.v !== 1) return [];
  return Object.entries(s.muc ?? {}).flatMap(([muc, d]) => {
    const so = /^(?:viet\/PY|bat\/PY|doan\/q)(\d\d)-/.exec(muc)?.[1];
    if (!so || !(KET_QUA as readonly unknown[]).includes(d?.k)) return [];
    const doan = muc.startsWith('doan/');
    return [{ nguon: 'dau-truong' as const, muc, bai: [{ khoa: 'python_advanced' as const, ma: `PY${so}` }], kieu: doan ? ('tra-loi' as const) : ('chay-ma' as const), ketQua: d.k as KetQua, luc: Number(d.luc) || 0, ...(Number(d.dau) > 0 ? { lucDau: Number(d.dau) } : {}), ...maLoi(d.loi) }];
  });
}

export type DocBangChung = (chu: Chu, kho: Kho) => BangChung[];

/** Mỗi phần của web một dòng: Quán Mây thêm hàm đọc của mình vào đây. */
export const NGUON: readonly DocBangChung[] = [tuBaiHoc, tuHoiNhanh, tuDauTruong, bangChungDuAn];

/** Một nguồn hỏng không được làm mất các nguồn còn lại. */
export function docBangChung(chu: Chu, kho: Kho | null, nguon: readonly DocBangChung[] = NGUON): BangChung[] {
  if (!kho) return [];
  return nguon.flatMap((doc) => {
    try {
      return doc(chu, kho);
    } catch {
      return [];
    }
  });
}
