/**
 * Chấm dự án nhỏ bằng bộ "Thử cho hỏng": gửi hàm của người học cùng bản mẫu, rồi gọn kết quả lại còn một trong ba điều: chưa
 * thấy chỗ lệch, một đầu vào lệch cụ thể, hoặc vì sao chưa thử được. Tệp này không chạy Python, nên kiểm được bằng node.
 */
import { BANG_LOI } from '../loi-python.ts';
import type { KetQuaLuot, KetQuaThu, TuyChon } from '../thu-hong/kieu.ts';
import { ketQua, noiChuaThu } from '../thu-hong/loi-noi.ts';
import type { CaNeo, HamDuAn, OGo } from './nho.ts';

/** Dưới mức này thì "chưa thấy chỗ lệch" không nói lên điều gì. */
export const SO_CA_IT_NHAT = 30;

/** Lời gọi mẫu nối vào cuối: bộ thử nhìn vào đó để biết mỗi đối số là số, chuỗi hay danh sách. */
export const maDeThu = (h: HamDuAn, ma: string) => `${ma.trimEnd()}\n\n${h.goi.join('\n')}\n`;

const khoaCa = (args: string) => `neo|${args}`;
const moiCa = (h: HamDuAn, ghim: CaNeo | null): CaNeo[] => (ghim ? [ghim, ...h.neo.filter((n) => n[0] !== ghim[0])] : [...h.neo]);

/** `ghim`: đầu vào mà chính người học đã tìm ra, luôn được thử lại đầu tiên. */
export const yeuCau = (h: HamDuAn, ghim: CaNeo | null): TuyChon => ({
  ham: h.ten,
  banKhac: h.mau,
  kiemLai: moiCa(h, ghim).map(([args]) => ({ ten: h.ten, loai: 'khac', khoa: khoaCa(args), args })),
});

export type KetCham =
  | { loai: 'dat'; so: number }
  /** `args` để ghim lại, `goi` để hiện, `maXem` để mở "Xem từng bước" (null khi chỗ lệch nằm ở một ca neo). */
  | { loai: 'lech'; args: string; goi: string; can: string; ra: KetQuaLuot; maXem: string | null }
  | { loai: 'chua'; tieuDe: string; ke: string; dong: number | null };

/** `(120, 4)` từ `[120, 4]`. */
export const loiGoi = (ten: string, args: string) => `${ten}(${args.trim().slice(1, -1)})`;

export function docKetQua(h: HamDuAn, kq: KetQuaThu, ghim: CaNeo | null): KetCham {
  const chua = (tieuDe: string, ke: string, dong: number | null = null): KetCham => ({ loai: 'chua', tieuDe, ke, dong });
  const giuDong = `Giữ nguyên dòng \`${dongDef(h)}\` của đề, chỉ sửa phần bên dưới nó.`;
  if (kq.ham && !kq.ham.includes(h.ten)) return chua(`Không thấy hàm \`${h.ten}()\` trong mã`, giuDong);
  if (kq.loai === 'ban-khac-lech-tham-so') return chua(`Hàm \`${h.ten}()\` nhận sai số đầu vào`, giuDong);
  if (kq.loai === 'doi') return chua('Chưa thử được', 'Bấm thử lại giúp.');
  if (kq.loai !== 'xong') {
    const noi = noiChuaThu(kq);
    return chua(noi.tieuDe, noi.ke, noi.dong ?? null);
  }

  const cu = new Map((kq.kiemLai ?? []).map((k) => [k.khoa, k]));
  const neoHong = (ds: readonly CaNeo[]): KetCham | null => {
    for (const [args, can] of ds) {
      const k = cu.get(khoaCa(args));
      if (k && !k.on) return { loai: 'lech', args, goi: loiGoi(h.ten, args), can, ra: k.ra, maXem: null };
    }
    return null;
  };
  const p = kq.thay[0];
  const thay: KetCham | null = p
    ? { loai: 'lech', args: p.args, goi: p.goi ?? loiGoi(h.ten, p.args), can: p.kia ? ketQua(p.kia) : '', ra: p.ra, maXem: p.maXem }
    : null;
  /* Đầu vào người học tự tìm ra đứng trước: đó là thứ họ đang nhớ. Rồi tới đầu vào nhỏ nhất máy tìm được. */
  const lech = (ghim && neoHong([ghim])) ?? thay ?? neoHong(h.neo);
  if (lech) return lech;
  const so = kq.soLuot - kq.tuChoi;
  if (so < SO_CA_IT_NHAT || cu.size < h.neo.length) return chua('Máy mới so được vài đầu vào nên chưa nói được gì', 'Bấm thử lại. Nếu vẫn vậy thì xem mã có dòng nào làm hàm chạy rất lâu không.');
  return { loai: 'dat', so };
}

export const dongDef = (h: HamDuAn) => h.coSan.split('\n', 1)[0];

/** `'3:0'` thành `3:0` khi hai bên cùng là chữ; một bên là số thì giữ nháy, vì `'5'` và `5` khác nhau chính ở dấu nháy. */
export function haiBen(can: string, ra: KetQuaLuot): { can: string; ra: string } {
  const chu = /^(['"])([\s\S]*)\1$/;
  const r = ketQua(ra);
  const [a, b] = [chu.exec(can), ra.loai === 'ra' && !ra.trong ? chu.exec(r) : null];
  return a && b && a[2].trim() && b[2].trim() ? { can: a[2], ra: b[2] } : { can, ra: r };
}

/** Câu nói thêm khi hàm báo lỗi thay vì ra kết quả. */
export const noiLoi = (ra: KetQuaLuot): string =>
  ra.loai === 'loi' ? `Dòng ${ra.dong ?? '?'}: ${BANG_LOI[ra.tenLoi]?.replace(/ — /g, ': ') ?? ra.nhan}` : ra.loai === 'ra' && ra.trong ? 'Hàm chưa trả về gì: thiếu một dòng `return`.' : '';

/** Chữ trong ô gõ thành đối số Python. null: chưa đọc được, và `nhacGo` nói phải gõ thế nào. */
export function docO(o: OGo, chu: string): string | null {
  const t = chu.trim();
  if (o.kieu === 'so') return /^-?\d{1,9}$/.test(t) ? String(Number(t)) : null;
  if (!t) return '[]';
  const tran = t.split(/[,;\n]+|\s{1,}(?=\d+\s*[-–:])/).map((x) => x.trim()).filter(Boolean).map((x) => /^(\d{1,3})\s*[-–:]\s*(\d{1,3})$/.exec(x));
  return tran.every(Boolean) ? `[${tran.map((m) => `(${Number(m![1])}, ${Number(m![2])})`).join(', ')}]` : null;
}
export const nhacGo = (o: OGo) => (o.kieu === 'so' ? 'Gõ một số nguyên, ví dụ 215.' : 'Gõ từng tỉ số, cách nhau bằng dấu phẩy, ví dụ 2-1, 0-3.');
