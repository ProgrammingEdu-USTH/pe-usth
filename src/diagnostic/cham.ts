import { createHash } from 'crypto';

export const PHIEN_BAN_CHAM = 'cham-v1';

export const LOAI_CAU = ['mcq', 'trace', 'parsons'] as const;
export type LoaiCau = (typeof LOAI_CAU)[number];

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

export type DeMcq = { question: string; code?: string; options: string[] };
export type DeTrace = { question: string; code: string };
export type DeParsons = {
  question: string;
  lines: { id: string; text: string }[];
};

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

export const TRAN_CHU = 2000;
export const TRAN_DONG_PARSONS = 30;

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

export function chuanHoaKetQua(s: string): string {
  return s
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((d) => d.replace(/[ \t]+$/, ''))
    .join('\n')
    .replace(/^\n+/, '')
    .replace(/\n+$/, '');
}

export function laBoQua(kind: LoaiCau, given: unknown): boolean {
  if (given === undefined || given === null) return true;
  if (kind === 'trace')
    return typeof given === 'string' && chuanHoaKetQua(given) === '';
  if (kind === 'parsons') return Array.isArray(given) && given.length === 0;
  return false;
}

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
  available: number;
  attempted: number;
  correct: number;
  partial: number;
  incorrect: number;
  skipped: number;
};

export type KetQuaLuot = {
  nature: 'tham_khao';
  scoringVersion: string;
  dimensions: TongChieu[];
  notMeasured: { dimension: Chieu; label: string; reason: string }[];
  items: { itemKey: string; dimension: Chieu; outcome: KetQuaCau }[];
};

export const LY_DO_CHUA_DO =
  'Đề này chưa có câu cho chiều này. Câu viết code và tìm lỗi cần máy chấm riêng, chưa được duyệt.';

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

export function bamCau(c: {
  kind: string;
  prompt: unknown;
  answer: unknown;
}): string {
  return createHash('sha256')
    .update(JSON.stringify([c.kind, c.prompt, c.answer]))
    .digest('hex');
}
