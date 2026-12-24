export const DE_MIN = 5;
export const DE_MAX = 10;

export type TrangThaiDeOn = {
  soBaiXong: number;
  soBaiCoCau: number;
  soCau: number;
  nguong: number;
  moDuoc: boolean;
};

export type CauHoiDeOn = {
  index: number;
  question: string;
  options: string[];
};

export type DeOn = {
  quizId: number;
  cauHoi: CauHoiDeOn[];
};

export type ChiTietCham = {
  question: string;
  given: unknown;
  correct: number | string;
  dung: boolean;
  giaiThich: string | null;
  maBai: string | null;
};

export type KetQuaCham = {
  diem: number;
  tong: number;
  chiTiet: ChiTietCham[];
};

function soNguyen(x: unknown): number | null {
  return typeof x === 'number' && Number.isFinite(x) ? Math.trunc(x) : null;
}

function banGhi(x: unknown): Record<string, unknown> | null {
  return typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : null;
}

export function docTrangThai(raw: unknown): TrangThaiDeOn | null {
  const x = banGhi(raw);
  if (!x) return null;
  const soCau = soNguyen(x.questions_available);
  const nguong = soNguyen(x.min_questions);
  if (soCau === null || nguong === null) return null;
  return {
    soBaiXong: soNguyen(x.lessons_completed) ?? 0,
    soBaiCoCau: soNguyen(x.lessons_counted) ?? 0,
    soCau,
    nguong,
    moDuoc: typeof x.can_quiz === 'boolean' ? x.can_quiz : soCau >= nguong,
  };
}

export function soBaiConThieu(tt: TrangThaiDeOn): number | null {
  if (tt.soCau >= tt.nguong) return 0;
  if (tt.soBaiCoCau <= 0 || tt.soCau <= 0) return null;
  const moiBai = tt.soCau / tt.soBaiCoCau;
  return Math.max(1, Math.ceil((tt.nguong - tt.soCau) / moiBai));
}

export function soCauTrongDe(soCau: number): number {
  return Math.min(DE_MAX, Math.max(DE_MIN, Math.min(soCau, DE_MAX)));
}

export function cauCuaCong(tt: TrangThaiDeOn): string {
  if (tt.moDuoc) {
    return (
      `Đề ${soCauTrongDe(tt.soCau)} câu, chấm ở máy chủ, rút từ ${tt.soBaiCoCau} bài ` +
      `bạn đã hoàn thành (${tt.soCau} câu trong kho). Mỗi đề chỉ nộp được một lần.`
    );
  }
  const thieu = soBaiConThieu(tt);
  if (thieu === null) {
    return (
      'Các bài bạn đã hoàn thành chưa có câu trắc nghiệm nào để ra đề. ' +
      'Học thêm một bài có phần trắc nghiệm rồi quay lại đây.'
    );
  }
  if (thieu === 0) {
    return (
      `Đã có ${tt.soCau} câu từ ${tt.soBaiCoCau} bài bạn học xong, nhưng máy chủ ` +
      'chưa mở đề ôn cho khoá này. Thử lại sau.'
    );
  }
  return (
    `Đề ôn cần ít nhất ${tt.nguong} câu; ${tt.soBaiCoCau} bài bạn đã học mới cho ` +
    `${tt.soCau} câu. Hoàn thành thêm ${thieu} bài nữa là mở được đề.`
  );
}

export function docDe(raw: unknown): DeOn | null {
  const x = banGhi(raw);
  if (!x) return null;
  const quizId = soNguyen(x.quiz_id);
  if (quizId === null || !Array.isArray(x.questions)) return null;

  const cauHoi: CauHoiDeOn[] = [];
  for (const [i, item] of x.questions.entries()) {
    const q = banGhi(item);
    if (!q || typeof q.question !== 'string' || !Array.isArray(q.options)) continue;
    cauHoi.push({
      index: soNguyen(q.index) ?? i,
      question: q.question,
      options: q.options.map((o) => String(o)),
    });
  }
  return cauHoi.length > 0 ? { quizId, cauHoi } : null;
}

export function goiDapAn(chon: Array<number | null>, soCauHoi: number): Array<number | null> {
  const out: Array<number | null> = [];
  for (let i = 0; i < soCauHoi; i += 1) out.push(chon[i] ?? null);
  return out;
}

export function daChonHet(chon: Array<number | null>, soCauHoi: number): boolean {
  if (soCauHoi <= 0) return false;
  for (let i = 0; i < soCauHoi; i += 1) {
    if (typeof chon[i] !== 'number') return false;
  }
  return true;
}

export function docKetQua(raw: unknown): KetQuaCham | null {
  const x = banGhi(raw);
  if (!x) return null;
  const diem = soNguyen(x.score);
  const tong = soNguyen(x.total);
  if (diem === null || tong === null) return null;

  const chiTiet: ChiTietCham[] = [];
  if (Array.isArray(x.detail)) {
    for (const item of x.detail) {
      const d = banGhi(item);
      if (!d) continue;
      chiTiet.push({
        question: typeof d.question === 'string' ? d.question : '',
        given: d.given ?? null,
        correct: (typeof d.correct === 'number' || typeof d.correct === 'string'
          ? d.correct
          : -1) as number | string,
        dung: d.is_correct === true,
        giaiThich: typeof d.explanation === 'string' ? d.explanation : null,
        maBai: typeof d.lesson_code === 'string' ? d.lesson_code : null,
      });
    }
  }
  return { diem, tong, chiTiet };
}

export function viTriDung(correct: number | string, options: string[]): number | null {
  if (typeof correct === 'number') {
    return correct >= 0 && correct < options.length ? correct : null;
  }
  const can = correct.trim().toLowerCase();
  const i = options.findIndex((o) => o.trim().toLowerCase() === can);
  return i >= 0 ? i : null;
}

export function thongDiepLoi(body: unknown, status: number): string {
  const x = banGhi(body);
  const loi = banGhi(x?.error);
  const cau = (() => {
    if (typeof loi?.message === 'string' && loi.message.trim()) return loi.message;
    if (typeof x?.message === 'string' && x.message.trim()) return x.message;
    if (Array.isArray(x?.message) && typeof x.message[0] === 'string') return x.message[0];
    return '';
  })();
  if (cau) return cau;
  if (status === 409) return 'Đề này đã được nộp rồi.';
  if (status === 401 || status === 403) return 'Phiên học đã hết — tải lại trang rồi thử lại.';
  return `Không gọi được máy chủ (${status}). Thử lại sau một chút.`;
}

export function nhanDiem(kq: KetQuaCham): string {
  return `${kq.diem}/${kq.tong} câu đúng`;
}

export const TIEN_TO_LUU_DE = 'pe-review-quiz-v1';

export function khoaLuuDe(courseId: string): string {
  return `${TIEN_TO_LUU_DE}:${courseId}`;
}

export const HAN_GIU_DE_MS = 7 * 24 * 60 * 60 * 1000;

export type DeDangLam = {
  quizId: number;
  luc: number;
  chon: Array<number | null>;
};

type KhoDonGian = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function khoCucBo(): KhoDonGian | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function ghiDeDangLam(
  courseId: string,
  ban: DeDangLam,
  kho: KhoDonGian | null = khoCucBo(),
): void {
  try {
    kho?.setItem(khoaLuuDe(courseId), JSON.stringify(ban));
  } catch {
  }
}

export function xoaDeDangLam(
  courseId: string,
  kho: KhoDonGian | null = khoCucBo(),
): void {
  try {
    kho?.removeItem(khoaLuuDe(courseId));
  } catch {
  }
}

export function docDeDangLam(
  courseId: string,
  bayGio: number = Date.now(),
  kho: KhoDonGian | null = khoCucBo(),
): DeDangLam | null {
  try {
    const text = kho?.getItem(khoaLuuDe(courseId));
    if (!text) return null;
    const x = banGhi(JSON.parse(text) as unknown);
    const quizId = soNguyen(x?.quizId);
    const luc = soNguyen(x?.luc);
    if (quizId === null || quizId <= 0 || luc === null) {
      xoaDeDangLam(courseId, kho);
      return null;
    }
    if (bayGio - luc > HAN_GIU_DE_MS || bayGio < luc) {
      xoaDeDangLam(courseId, kho);
      return null;
    }
    const chon = Array.isArray(x?.chon) ? (x.chon as unknown[]) : [];
    return { quizId, luc, chon: chon.map((v) => soNguyen(v)) };
  } catch {
    return null;
  }
}

export type DeKhoiPhuc =
  | { loai: 'dangLam'; de: DeOn }
  | { loai: 'daNop'; diem: number; tong: number };

export function docDeKhoiPhuc(raw: unknown): DeKhoiPhuc | null {
  const x = banGhi(raw);
  if (!x) return null;
  if (x.status === 'submitted') {
    const diem = soNguyen(x.score);
    const tong = soNguyen(x.total);
    return diem === null || tong === null ? null : { loai: 'daNop', diem, tong };
  }
  const de = docDe(x);
  return de ? { loai: 'dangLam', de } : null;
}

export function apDungChon(de: DeOn, chon: unknown): Array<number | null> {
  const nguon = Array.isArray(chon) ? (chon as unknown[]) : [];
  return de.cauHoi.map((q, i) => {
    const v = soNguyen(nguon[i]);
    return v !== null && v >= 0 && v < q.options.length ? v : null;
  });
}
