import { bamCau, CHIEU, Chieu, kiemCau, LoaiCau } from './cham';

/**
 * KIỂM TỆP ĐỀ trước khi nạp vào DB (T-11). Thuần, để test được không cần DB; `scripts/nap-de-chan-doan.ts` gọi
 * hàm này rồi mới ghi.
 *
 * Tệp đề KHÔNG nằm trong repo (chủ dự án chốt 20/12/2026, #106 điểm 6): người vận hành giữ nó ở chỗ riêng và
 * chạy script trỏ tới đường dẫn đó. Hình dạng tệp:
 *
 *   { "form": "A", "version": 1, "title": "...", "minutes": 40, "rubricVersion": "rb-2026-12",
 *     "items": [ { "itemKey": "A01", "kind": "mcq", "dimension": "doc_code", "skill": "bien",
 *                  "difficulty": 1, "prompt": {...}, "answer": {...} } ] }
 *
 * `prompt` / `answer` theo `cham.ts`. Thứ tự trong `items` là thứ tự câu hiện ra.
 */

export type DongDe = {
  itemKey: string;
  position: number;
  kind: LoaiCau;
  dimension: Chieu;
  skill: string;
  difficulty: number;
  prompt: unknown;
  answer: unknown;
  contentHash: string;
};

export type TepDe = {
  form: string;
  version: number;
  title: string;
  minutes: number;
  rubricVersion: string;
  items: DongDe[];
};

const MAU_FORM = /^[A-Za-z0-9_-]{1,16}$/;
const MAU_KHOA = /^[A-Za-z0-9_-]{1,32}$/;

function laSoNguyen(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}

function chuNgan(v: unknown, max: number): v is string {
  return typeof v === 'string' && v.trim() !== '' && v.length <= max;
}

/**
 * Trả `{ de }` khi hợp lệ, `{ loi }` khi không. Lời báo lỗi chỉ nêu MÃ CÂU và tên trường, không in nội dung câu
 * hay đáp án: log của script có thể nằm lại trên máy người chạy.
 */
export function kiemTepDe(raw: unknown): { de: TepDe } | { loi: string[] } {
  const loi: string[] = [];
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== 'object' || Array.isArray(r)) {
    return { loi: ['tệp không phải object JSON'] };
  }
  if (typeof r.form !== 'string' || !MAU_FORM.test(r.form))
    loi.push('form: 1–16 ký tự chữ, số, - hoặc _');
  if (!laSoNguyen(r.version, 1, 10_000)) loi.push('version: số nguyên ≥ 1');
  if (!chuNgan(r.title, 120)) loi.push('title: 1–120 ký tự');
  if (!laSoNguyen(r.minutes, 1, 180)) loi.push('minutes: số nguyên 1–180');
  if (!chuNgan(r.rubricVersion, 32)) loi.push('rubricVersion: 1–32 ký tự');
  if (!Array.isArray(r.items) || r.items.length === 0) {
    loi.push('items: danh sách câu, ít nhất 1');
    return { loi };
  }

  const items: DongDe[] = [];
  const daGap = new Set<string>();
  r.items.forEach((x: unknown, i: number) => {
    const c = x as Record<string, unknown> | null;
    const nhan = `câu #${i + 1}`;
    if (!c || typeof c !== 'object') {
      loi.push(`${nhan}: không phải object`);
      return;
    }
    const khoa =
      typeof c.itemKey === 'string' && MAU_KHOA.test(c.itemKey)
        ? c.itemKey
        : null;
    const ten = khoa ? `câu ${khoa}` : nhan;
    if (!khoa) loi.push(`${nhan}: itemKey 1–32 ký tự chữ, số, - hoặc _`);
    else if (daGap.has(khoa)) loi.push(`${ten}: trùng itemKey`);
    else daGap.add(khoa);
    if (
      typeof c.dimension !== 'string' ||
      !(CHIEU as readonly string[]).includes(c.dimension)
    ) {
      loi.push(`${ten}: dimension phải là một trong ${CHIEU.join(', ')}`);
    }
    if (!chuNgan(c.skill, 64)) loi.push(`${ten}: skill 1–64 ký tự`);
    if (!laSoNguyen(c.difficulty, 1, 5))
      loi.push(`${ten}: difficulty số nguyên 1–5`);
    for (const l of kiemCau({
      kind: c.kind,
      prompt: c.prompt,
      answer: c.answer,
    })) {
      loi.push(`${ten}: ${l}`);
    }
    if (khoa) {
      items.push({
        itemKey: khoa,
        position: i + 1,
        kind: c.kind as LoaiCau,
        dimension: c.dimension as Chieu,
        skill: c.skill as string,
        difficulty: c.difficulty as number,
        prompt: c.prompt,
        answer: c.answer,
        contentHash: bamCau({
          kind: String(c.kind),
          prompt: c.prompt,
          answer: c.answer,
        }),
      });
    }
  });

  if (loi.length > 0) return { loi };
  return {
    de: {
      form: r.form as string,
      version: r.version as number,
      title: r.title as string,
      minutes: r.minutes as number,
      rubricVersion: r.rubricVersion as string,
      items,
    },
  };
}
