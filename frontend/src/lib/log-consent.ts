import { apiFetch } from '@/lib/api';
import { datDongYGhiNhatKy } from '@/lib/learning-events';

export type TrangThaiDongY = {
  granted: boolean;
  shouldAsk: boolean;
  version: string;
};

const KHI_KHONG_DOC_DUOC: TrangThaiDongY = {
  granted: false,
  shouldAsk: false,
  version: '',
};

export const MO_TA_PHAM_VI = {
  tieuDe: 'Cho phép ghi lại quá trình học của bạn?',
  thu: [
    'Bạn mở bài nào, đã tới những màn nào, và bỏ dở ở đâu.',
    'Mỗi lần bấm Chạy: ca chấm nào đạt, ca nào trượt, lỗi là lỗi gì.',
    'Lần thử này có giống lần trước không, và bạn đã sửa mấy lần giữa hai lần chạy.',
    'Câu trắc nghiệm bạn chọn đáp án nào.',
    'Ở các ô "đoán trước khi chạy": bạn đoán đúng hay sai — chỉ đúng/sai, không phải chữ bạn gõ.',
    'Bạn có bấm xem đáp án mẫu hoặc mở IDE từ một ví dụ hay không.',
    'Khi ôn lại một câu cũ: bạn trả lời đúng hay sai.',
  ],
  khongThu: [
    'KHÔNG gửi mã Python bạn viết — kể cả dưới dạng mã băm (hash).',
    'KHÔNG gửi chữ bạn gõ vào ô đoán hay ô trả lời.',
    'KHÔNG có tên, email hay thông tin cá nhân nào trong bản ghi.',
  ],
  hanLuu: 'Chúng tôi xoá toàn bộ sau 90 ngày.',
  dungDeLam:
    'Để biết bài nào đang làm người học mắc kẹt, và sửa chính bài đó. ' +
    'Không dùng để chấm điểm hay xếp hạng bạn.',
  rutLai:
    'Bạn đổi ý lúc nào cũng được — từ chối bây giờ không ảnh hưởng gì tới bài học.',
} as const;

export async function napTrangThaiDongY(): Promise<TrangThaiDongY> {
  try {
    const res = await apiFetch('/api/events/consent');
    if (!res.ok) return KHI_KHONG_DOC_DUOC;
    const body: unknown = await res.json();
    const tt = chuanTrangThai(body);
    datDongYGhiNhatKy(tt.granted);
    return tt;
  } catch {
    datDongYGhiNhatKy(false);
    return KHI_KHONG_DOC_DUOC;
  }
}

export async function guiQuyetDinhDongY(
  granted: boolean,
): Promise<TrangThaiDongY | null> {
  if (!granted) datDongYGhiNhatKy(false);
  try {
    const res = await apiFetch(
      '/api/events/consent',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ granted }) },
      { taoKhach: false },
    );
    if (!res.ok) throw new Error(`consent ${res.status}`);
    const tt = chuanTrangThai(await res.json());
    datDongYGhiNhatKy(tt.granted);
    return tt;
  } catch {
    datDongYGhiNhatKy(false);
    return null;
  }
}

function chuanTrangThai(body: unknown): TrangThaiDongY {
  const o = (body ?? {}) as Record<string, unknown>;
  return {
    granted: o.granted === true,
    shouldAsk: o.shouldAsk === true,
    version: typeof o.version === 'string' ? o.version : '',
  };
}
