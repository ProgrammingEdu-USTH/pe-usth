/**
 * Giấy nhớ của Góc học: dựng từ số THẬT — luật sinh, dùng chung.
 *
 * Tách khỏi `components/goc-hoc/engine.js` (TV-40) vì phiếu quan sát ở phòng quan trắc của Đài thiên văn là CÙNG các
 * mẩu đó, chỉ khác hình. Hai bản là hai bộ chữ sẽ lệch nhau.
 *
 * Bản gốc của Góc học có sáu ghi chú mẫu ("Bạn vừa tăng 2 bậc", "Còn 2 ngày cho Đệ quy"…). Không một thông báo nào
 * trong đó có nguồn dữ liệu, nên cả sáu đi; thay bằng hai–ba mẩu dựng từ chính giáo trình và tiến độ.
 */

import { chuNgay, type Cup } from './cup.ts';
import type { RoomLesson, RoomModule, RoomUser } from './goc-hoc.ts';

export type GhiChu = {
  /** Ba dòng ngắn dán trên giấy: dòng lớn, dòng nhỏ, dòng phụ (có thể rỗng). */
  ic: string;
  sh: string;
  l3: string;
  /** Nhãn loại, tiêu đề và thân của tờ phóng to. */
  k: string;
  t: string;
  b: string;
  /** Chữ trên nút và đích của nút: [màn của Góc học, tuỳ chọn]. */
  act: string;
  go: [string, Record<string, string>];
  /** Biến màu giấy của cảnh Góc học. */
  c: '--note-y' | '--note-b' | '--note-g' | '--note-p';
};

const so = (v: unknown): string => (typeof v === 'number' && isFinite(v) ? v.toLocaleString('vi-VN') : '—');

export function taoGhiChu({
  user,
  cur,
  total,
  pct,
  tenKhoa,
}: {
  user: Pick<RoomUser, 'signedIn' | 'lessonsDone' | 'rank'> & { cups?: Cup[] | null };
  /** Bài được gợi ý học tiếp (hoặc bài đầu khoá khi chưa biết tiến độ) và học phần của nó. */
  cur: { m: Pick<RoomModule, 'name' | 'short'>; l: Pick<RoomLesson, 'no' | 'title' | 'minutes' | 'xp'> } | null;
  total: number;
  pct: number;
  tenKhoa: string;
}): GhiChu[] {
  const ra: GhiChu[] = [];
  /* Đứng đầu: đây là mẩu duy nhất có hẹn theo ngày, và phòng chỉ dán hai tờ. */
  const mo = user.cups?.find((c) => c.trang === 'mo');
  if (mo) ra.push({ ic: 'Lần hai', sh: mo.ten, l3: 'làm được rồi', k: 'Hẹn từ kệ cúp', t: `Lần hai của cúp ${mo.ten}`,
    b: `${mo.lan1 ? `Bạn đạt lần một ngày ${chuNgay(mo.lan1.ngay)}. ` : ''}Làm ${mo.soCau} câu không trùng với lần một để xem còn nhớ tới đâu.`,
    act: 'Mở kệ cúp', go: ['achievements', {}], c: '--note-p' });
  if (cur) ra.push({ ic: 'Bài ' + cur.l.no, sh: cur.m.short, l3: cur.l.minutes ? cur.l.minutes + ' phút' : '',
    k: 'Bài tiếp theo', t: cur.l.title,
    b: `${cur.m.name}. ${cur.l.minutes ? cur.l.minutes + ' phút' : ''}${cur.l.xp ? ` · +${cur.l.xp} XP` : ''}.`,
    act: 'Xem bài', go: ['learn', {}], c: '--note-y' });
  ra.push(user.lessonsDone == null
    ? { ic: '—', sh: 'Tiến độ', l3: 'chưa rõ', k: 'Tiến độ', t: 'Chưa đọc được tiến độ',
        b: user.signedIn ? 'Máy chủ chưa trả số của bạn, có thể nó đang thức dậy. Tải lại trang sau ít giây.' : 'Máy này chưa có phiên học, nên không con số nào về bạn được hiện ra. Mở một bài học là có.',
        act: 'Xem khoá học', go: ['courses', {}], c: '--note-b' }
    : { ic: `${user.lessonsDone}/${total}`, sh: 'Tiến độ', l3: pct + '%', k: 'Khoá đang học',
        t: `Đã xong ${user.lessonsDone}/${total} bài`,
        b: `${tenKhoa}. Lộ trình nghề cho biết nên học gì tiếp theo.`,
        act: 'Xem lộ trình', go: ['roadmap', {}], c: '--note-g' });
  if (user.rank) ra.push({ ic: '#' + user.rank.rank, sh: 'Xếp hạng', l3: so(user.rank.value) + ' XP',
    k: 'Bảng xếp hạng', t: `Bạn đang hạng ${user.rank.rank}`,
    b: 'Xếp theo tổng XP. Tên hiển thị đặt được ngay trong màn này.',
    act: 'Xem xếp hạng', go: ['phone', { tab: 'rank' }], c: '--note-p' });
  return ra;
}
