import { createHash } from 'crypto';

/**
 * CHẤM BÀI CHẨN ĐOÁN (T-11) — phần THUẦN, không DB, không mạng.
 *
 * Tách khỏi service để cùng một hàm chấm được cả bài nộp thật lẫn bộ test, và để người duyệt rubric (T-10)
 * đọc được luật chấm ở MỘT chỗ.
 *
 * Bản 1 chỉ chấm ba loại câu KHÁCH QUAN mà máy chủ chấm được không cần chạy code người học:
 *   · `mcq`     — chọn một phương án;
 *   · `trace`   — gõ ra kết quả in của một đoạn code cho sẵn;
 *   · `parsons` — xếp lại các dòng code đã bị xáo.
 * Câu VIẾT code và DEBUG cần chạy code của người học. Card T-11 cấm chạy code đó trong tiến trình API, và
 * máy chấm container chưa được Kiên xác nhận cho việc này, nên chưa có loại câu nào cho hai chiều đó:
 * kết quả ghi thẳng là "chưa đo", không giả vờ có điểm.
 *
 * BỐN trạng thái, và "bỏ qua" KHÔNG phải "sai" (chỉ đạo pilot mục 6.3): không trả lời → `skipped`, trả lời
 * mà không ăn điểm nào → `incorrect`, ăn một phần → `partial`, trọn điểm → `correct`.
 */

/** Đổi luật chấm nào ở file này thì tăng số này: mỗi lượt lưu kèm phiên bản luật đã chấm nó. */
export const PHIEN_BAN_CHAM = 'cham-v1';

export const LOAI_CAU = ['mcq', 'trace', 'parsons'] as const;
export type LoaiCau = (typeof LOAI_CAU)[number];

/**
 * Năm chiều năng lực của chỉ đạo pilot mục 6.3. Tên là mã máy, chữ hiển thị ở `TEN_CHIEU`.
 * Chiều nào đề không có câu thì kết quả ghi "chưa đo", không ghi 0.
 */
export const CHIEU = [
  'doc_code',
  'viet_code',
  'debug',
  'giai_quyet',
  'chuyen_giao',
] as const;
export type Chieu = (typeof CHIEU)[number];

export const TEN_CHIEU: Record<Chieu, string> = {
  doc_code: 'Đọc code',
  viet_code: 'Viết code',
  debug: 'Tìm và sửa lỗi',
  giai_quyet: 'Giải quyết vấn đề',
  chuyen_giao: 'Vận dụng vào tình huống mới',
};

export type KetQuaCau = 'skipped' | 'incorrect' | 'partial' | 'correct';

/** Phần gửi cho người học. KHÔNG có khoá nào mang đáp án — `kiemCau` từ chối đề vi phạm điều này. */
export type DeMcq = { question: string; code?: string; options: string[] };
export type DeTrace = { question: string; code: string };
export type DeParsons = {
  question: string;
  /** Các dòng ĐÃ xáo, mỗi dòng một mã ổn định. Thứ tự này là thứ tự hiện ra, không phải đáp án. */
  lines: { id: string; text: string }[];
};

/** Phần CHỈ máy chủ đọc. */
export type DapMcq = { correct: number };
export type DapTrace = { accept: string[] };
export type DapParsons = { order: string[] };

export type Cau =
  | { kind: 'mcq'; prompt: DeMcq; answer: DapMcq }
  | { kind: 'trace'; prompt: DeTrace; answer: DapTrace }
  | { kind: 'parsons'; prompt: DeParsons; answer: DapParsons };

export type CauTrongDe = Cau & {
  itemKey: string;
  dimension: Chieu;
  skill: string;
  difficulty: number;
};

export type Diem = { outcome: KetQuaCau; num: number; den: number };

// ---------------------------------------------------------------------------
// Giới hạn kích thước. Đặt ở đây để controller, service và test dùng CHUNG một con số.
// ---------------------------------------------------------------------------

/** Một câu trả lời dạng chữ dài hơn chừng này thì bị từ chối (400), không cắt ngầm. */
export const TRAN_CHU = 2000;
/** Đề Parsons dài nhất nhận được. */
export const TRAN_DONG_PARSONS = 30;

/** Khoá bị cấm trong `prompt` vì chúng là tên trường đáp án: lỡ chép nhầm thì đáp án đi ra trình duyệt. */
const KHOA_CAM_TRONG_DE = [
  'correct',
  'accept',
  'order',
  'answer',
  'explanation',
];

function laChu(v: unknown): v is string {
  return typeof v === 'string';
}

/**
 * Kiểm một câu đọc từ DB (hay từ tệp nạp đề). Trả danh sách lỗi; rỗng là hợp lệ.
 * Dùng ở HAI nơi: script nạp đề từ chối câu sai trước khi ghi, và service từ chối mở một đề có câu sai
 * (thà 503 còn hơn chấm sai cả lớp).
 */
export function kiemCau(c: {
  kind: unknown;
  prompt: unknown;
  answer: unknown;
}): string[] {
  const loi: string[] = [];
  const p = c.prompt as Record<string, unknown> | null;
  const a = c.answer as Record<string, unknown> | null;
  if (!p || typeof p !== 'object') return ['prompt không phải object'];
  if (!a || typeof a !== 'object') return ['answer không phải object'];
  if (!laChu(p.question) || p.question.trim() === '')
    loi.push('thiếu question');

  // Đáp án không được nằm trong phần gửi đi, ở bất kỳ độ sâu nào.
  const quet = (v: unknown, duong: string) => {
    if (Array.isArray(v)) v.forEach((x, i) => quet(x, `${duong}[${i}]`));
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (KHOA_CAM_TRONG_DE.includes(k))
          loi.push(`prompt có khoá đáp án "${duong}.${k}"`);
        quet(x, `${duong}.${k}`);
      }
    }
  };
  quet(p, 'prompt');

  switch (c.kind) {
    case 'mcq': {
      const opts = p.options;
      if (!Array.isArray(opts) || opts.length < 2 || !opts.every(laChu)) {
        loi.push('mcq cần ít nhất 2 phương án dạng chữ');
        break;
      }
      const k = a.correct;
      if (
        typeof k !== 'number' ||
        !Number.isInteger(k) ||
        k < 0 ||
        k >= opts.length
      ) {
        loi.push('mcq: answer.correct không trỏ vào phương án nào');
      }
      break;
    }
    case 'trace': {
      if (!laChu(p.code) || p.code.trim() === '') loi.push('trace thiếu code');
      const acc = a.accept;
      if (!Array.isArray(acc) || acc.length === 0 || !acc.every(laChu)) {
        loi.push('trace: answer.accept phải là danh sách chữ, ít nhất 1');
      } else if (acc.some((s) => chuanHoaKetQua(s) === '')) {
        loi.push(
          'trace: một đáp án chấp nhận là chuỗi rỗng (sẽ trùng với bỏ qua)',
        );
      }
      break;
    }
    case 'parsons': {
      const lines = p.lines;
      if (
        !Array.isArray(lines) ||
        lines.length < 2 ||
        lines.length > TRAN_DONG_PARSONS ||
        !lines.every(
          (l) =>
            l &&
            typeof l === 'object' &&
            laChu((l as { id: unknown }).id) &&
            laChu((l as { text: unknown }).text),
        )
      ) {
        loi.push(`parsons cần 2–${TRAN_DONG_PARSONS} dòng {id, text}`);
        break;
      }
      const ids = (lines as { id: string }[]).map((l) => l.id);
      if (new Set(ids).size !== ids.length) loi.push('parsons: trùng mã dòng');
      const order = a.order;
      if (
        !Array.isArray(order) ||
        order.length !== ids.length ||
        !order.every(laChu) ||
        [...order].sort().join('\u0000') !== [...ids].sort().join('\u0000')
      ) {
        loi.push('parsons: answer.order phải là hoán vị đúng các mã dòng');
      } else if (order.every((id, i) => id === ids[i])) {
        // Thứ tự hiện ra trùng đáp án thì câu này cho điểm người không làm gì.
        loi.push(
          'parsons: các dòng chưa được xáo (thứ tự hiện ra trùng đáp án)',
        );
      }
      break;
    }
    default:
      loi.push(`loại câu "${String(c.kind)}" chưa chấm được ở máy chủ`);
  }
  return loi;
}

/**
 * Chuẩn hoá kết quả in để so: CRLF → LF, bỏ khoảng trắng cuối MỖI dòng, bỏ dòng trống ở đầu và cuối.
 * Không đụng khoảng trắng giữa dòng và không đổi hoa/thường: `print(1, 2)` ra `1 2`, gõ `1  2` là sai thật.
 */
export function chuanHoaKetQua(s: string): string {
  return s
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((d) => d.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '');
}

/** Một giá trị gửi lên có tính là "chưa trả lời" không. */
export function laBoQua(kind: LoaiCau, given: unknown): boolean {
  if (given === undefined || given === null) return true;
  if (kind === 'trace')
    return typeof given === 'string' && chuanHoaKetQua(given) === '';
  if (kind === 'parsons') return Array.isArray(given) && given.length === 0;
  return false;
}

/**
 * Kiểm HÌNH DẠNG câu trả lời trước khi chấm. Sai hình dạng là lỗi của request (400), không phải "sai".
 * Trả `null` khi hợp lệ, ngược lại là câu báo lỗi KHÔNG lặp lại giá trị người gửi.
 */
export function kiemCauTraLoi(c: Cau, given: unknown): string | null {
  if (given === undefined || given === null) return null;
  switch (c.kind) {
    case 'mcq':
      return typeof given === 'number' &&
        Number.isInteger(given) &&
        given >= 0 &&
        given < c.prompt.options.length
        ? null
        : 'phải là số thứ tự của một phương án';
    case 'trace':
      if (typeof given !== 'string') return 'phải là chữ';
      return given.length > TRAN_CHU ? `dài quá ${TRAN_CHU} ký tự` : null;
    case 'parsons': {
      if (!Array.isArray(given) || !given.every(laChu))
        return 'phải là danh sách mã dòng';
      if (given.length === 0) return null;
      const ids = new Set(c.prompt.lines.map((l) => l.id));
      if (
        given.length !== ids.size ||
        new Set(given).size !== given.length ||
        !given.every((g) => ids.has(g))
      ) {
        return 'phải dùng đủ và đúng một lần mỗi dòng';
      }
      return null;
    }
  }
}

/**
 * Chấm một câu. Gọi SAU `kiemCauTraLoi`.
 *
 * Parsons cho điểm từng phần theo số dòng ĐÚNG VỊ TRÍ: `den` = số dòng, `num` = số dòng đứng đúng chỗ.
 * Đây là đề xuất của bản 1, chưa phải rubric đã duyệt (T-10) — vì thế nó mang `PHIEN_BAN_CHAM`, và đổi
 * luật thì kết quả cũ vẫn nói rõ nó được chấm bằng luật nào.
 */
export function chamCau(c: Cau, given: unknown): Diem {
  if (laBoQua(c.kind, given)) {
    return {
      outcome: 'skipped',
      num: 0,
      den: c.kind === 'parsons' ? c.answer.order.length : 1,
    };
  }
  switch (c.kind) {
    case 'mcq':
      return given === c.answer.correct
        ? { outcome: 'correct', num: 1, den: 1 }
        : { outcome: 'incorrect', num: 0, den: 1 };
    case 'trace': {
      const g = chuanHoaKetQua(given as string);
      return c.answer.accept.some((a) => chuanHoaKetQua(a) === g)
        ? { outcome: 'correct', num: 1, den: 1 }
        : { outcome: 'incorrect', num: 0, den: 1 };
    }
    case 'parsons': {
      const order = c.answer.order;
      const g = given as string[];
      const num = order.reduce((n, id, i) => n + (g[i] === id ? 1 : 0), 0);
      const den = order.length;
      return {
        outcome: num === den ? 'correct' : num === 0 ? 'incorrect' : 'partial',
        num,
        den,
      };
    }
  }
}

export type TongChieu = {
  dimension: Chieu;
  label: string;
  /** Số câu đề có cho chiều này. */
  available: number;
  /** Số câu đã trả lời (không tính bỏ qua). */
  attempted: number;
  correct: number;
  partial: number;
  incorrect: number;
  skipped: number;
};

export type KetQuaLuot = {
  /** Kết quả tham khảo, không phải điểm chính thức hay chứng chỉ. Hiển thị chữ này cùng kết quả. */
  nature: 'tham_khao';
  scoringVersion: string;
  /** Chiều có câu trong đề. KHÔNG có điểm tổng và không xếp hạng: chỉ đạo pilot 6.3. */
  dimensions: TongChieu[];
  /** Chiều đề không đo được, kèm lý do để giao diện nói thẳng ra. */
  notMeasured: { dimension: Chieu; label: string; reason: string }[];
  items: { itemKey: string; dimension: Chieu; outcome: KetQuaCau }[];
};

export const LY_DO_CHUA_DO =
  'Đề này chưa có câu cho chiều này. Câu viết code và tìm lỗi cần máy chấm riêng, chưa được duyệt.';

/** Gom kết quả từng câu thành bảng theo chiều. Thuần, nên test được không cần DB. */
export function tongHop(
  cau: { itemKey: string; dimension: Chieu }[],
  diem: Map<string, Diem>,
): KetQuaLuot {
  const theoChieu = new Map<Chieu, TongChieu>();
  const items: KetQuaLuot['items'] = [];
  for (const c of cau) {
    const d = diem.get(c.itemKey) ?? {
      outcome: 'skipped' as const,
      num: 0,
      den: 1,
    };
    let t = theoChieu.get(c.dimension);
    if (!t) {
      t = {
        dimension: c.dimension,
        label: TEN_CHIEU[c.dimension],
        available: 0,
        attempted: 0,
        correct: 0,
        partial: 0,
        incorrect: 0,
        skipped: 0,
      };
      theoChieu.set(c.dimension, t);
    }
    t.available += 1;
    t[d.outcome] += 1;
    if (d.outcome !== 'skipped') t.attempted += 1;
    items.push({
      itemKey: c.itemKey,
      dimension: c.dimension,
      outcome: d.outcome,
    });
  }
  return {
    nature: 'tham_khao',
    scoringVersion: PHIEN_BAN_CHAM,
    dimensions: CHIEU.filter((k) => theoChieu.has(k)).map((k) =>
      theoChieu.get(k)!,
    ),
    notMeasured: CHIEU.filter((k) => !theoChieu.has(k)).map((k) => ({
      dimension: k,
      label: TEN_CHIEU[k],
      reason: LY_DO_CHUA_DO,
    })),
    items,
  };
}

/** sha256 của nội dung câu, để biết hai version đề có trùng câu nào không. */
export function bamCau(c: {
  kind: string;
  prompt: unknown;
  answer: unknown;
}): string {
  return createHash('sha256')
    .update(JSON.stringify([c.kind, c.prompt, c.answer]))
    .digest('hex');
}
