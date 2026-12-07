/**
 * Hình học của bản đồ toàn khoá: đổi `(lan, hang)` của từng nút thành toạ độ, dựng khung theo khoá và
 * đường nối giữa các nút. Chỉ tính toán, không đụng DOM, để `node --test` kiểm được ô nào đè ô nào và
 * đường nào xuyên qua ô.
 *
 * Đường nối:
 *  · hai hàng liền nhau → một đường cong chữ S nằm gọn trong khe giữa hai hàng;
 *  · xa hơn mà đi thẳng xuống không vướng ô nào → một đường thẳng;
 *  · còn lại → đi theo "rãnh" giữa hai làn (rãnh luôn trống vì chỉ có khe 16px giữa các ô), rẽ ngang trong
 *    khe dưới nút cha và khe trên nút con. Nhờ vậy xếp ô ở đâu cũng không có đường xuyên qua ô khác.
 */
import type { KhoaTong, NutTong, SapCo } from './tong.ts';

export const NW = 164;
export const NH = 84;
export const HANG = 124;
export const BUOC_LAN = 180;
const Y0 = 84;
const LE = 28;
const KHE_NHOM = 30;
/** Khe dọc giữa hai hàng liền nhau. */
export const KHE = HANG - NH;
const RANH = (BUOC_LAN - NW) / 2;

export const laneX = (lan: number) => LE + lan * BUOC_LAN + (lan >= 2 ? KHE_NHOM : 0) + (lan >= 4 ? KHE_NHOM : 0);
const hangY = (hang: number) => Y0 + hang * HANG;
export const RONG = laneX(6) + NW + 36;

export type OVuong = { id: string; x: number; y: number; w: number; h: number };
export type ODoThi = OVuong & { khoa: KhoaTong };
export type CanhDoThi = {
  tu: string;
  den: string;
  loai: 'can' | 'nen';
  /** Nối sang khoá khác. */
  sangKhoa: boolean;
  d: string;
  /** Các điểm lấy mẫu dọc đường, để kiểm xem có xuyên ô nào không. */
  diem: Array<[number, number]>;
  mui: [number, number];
};
export type KhungDoThi = { khoa: KhoaTong; x: number; y: number; w: number; h: number; tieuDe: 'trai' | 'phai' };
export type DoThi = { rong: number; cao: number; o: ODoThi[]; sapCo: OVuong[]; canh: CanhDoThi[]; khung: KhungDoThi[]; khungSapCo: Omit<KhungDoThi, 'khoa'> };

const lamTron = (v: number) => Math.round(v * 10) / 10;

function maiCong(diem: Array<[number, number]>, r = 10): string {
  const p = diem.filter((q, i) => i === 0 || q[0] !== diem[i - 1][0] || q[1] !== diem[i - 1][1]);
  let d = `M${lamTron(p[0][0])} ${lamTron(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], [cx, cy] = p[i + 1];
    const vao = Math.min(r, Math.hypot(bx - ax, by - ay) / 2), ra = Math.min(r, Math.hypot(cx - bx, cy - by) / 2);
    const dx1 = Math.sign(bx - ax), dy1 = Math.sign(by - ay), dx2 = Math.sign(cx - bx), dy2 = Math.sign(cy - by);
    d += ` L${lamTron(bx - dx1 * vao)} ${lamTron(by - dy1 * vao)} Q${lamTron(bx)} ${lamTron(by)} ${lamTron(bx + dx2 * ra)} ${lamTron(by + dy2 * ra)}`;
  }
  const cuoi = p[p.length - 1];
  return `${d} L${lamTron(cuoi[0])} ${lamTron(cuoi[1])}`;
}

function lay(a: [number, number], b: [number, number], buoc = 4): Array<[number, number]> {
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / buoc));
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as [number, number]);
}

/** Lấy mẫu một đường gấp khúc (không bo góc: bo góc chỉ cắt vào trong rãnh và khe, không ra ngoài). */
function dayDiem(p: Array<[number, number]>) {
  return p.slice(1).flatMap((q, i) => lay(p[i], q));
}

const xuyenQua = (x: number, y: number, o: OVuong) => x > o.x + 1 && x < o.x + o.w - 1 && y > o.y + 1 && y < o.y + o.h - 1;

export function taoDoThi(nut: readonly NutTong[], sapCo: readonly SapCo[]): DoThi {
  const o: ODoThi[] = nut.map((n) => ({ id: n.id, khoa: n.khoa, x: lamTron(laneX(n.lan)), y: lamTron(hangY(n.hang)), w: NW, h: NH }));
  const sc: OVuong[] = sapCo.map((s) => ({ id: s.id, x: lamTron(laneX(s.lan)), y: lamTron(hangY(s.hang)), w: NW, h: NH }));
  const theoId = new Map<string, ODoThi>(o.map((q) => [q.id, q]));
  const moi: OVuong[] = [...o, ...sc];
  const canh: CanhDoThi[] = [];

  for (const n of nut) {
    const cac: Array<['can' | 'nen', string]> = [...n.can.map((id) => ['can', id] as ['can', string]), ...(n.nen ?? []).map((id) => ['nen', id] as ['nen', string])];
    for (const [loai, tu] of cac) {
      const P = theoId.get(tu), C = theoId.get(n.id);
      if (!P || !C) throw new Error(`bản đồ toàn khoá: cạnh ${tu} → ${n.id} trỏ nút không có`);
      const x1 = P.x + NW / 2, y1 = P.y + NH, x2 = C.x + NW / 2, y2 = C.y;
      let d: string, diem: Array<[number, number]>;
      if (y2 - y1 <= KHE + 1) {
        if (Math.abs(x1 - x2) < 1) { d = `M${lamTron(x1)} ${lamTron(y1)} L${lamTron(x2)} ${lamTron(y2)}`; diem = lay([x1, y1], [x2, y2]); }
        else {
          const ym = (y1 + y2) / 2;
          d = `M${lamTron(x1)} ${lamTron(y1)}C${lamTron(x1)} ${lamTron(ym)} ${lamTron(x2)} ${lamTron(ym)} ${lamTron(x2)} ${lamTron(y2)}`;
          diem = Array.from({ length: 41 }, (_, i) => {
            const t = i / 40, u = 1 - t;
            return [u ** 3 * x1 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x2, u ** 3 * y1 + 3 * u * u * t * ym + 3 * u * t * t * ym + t ** 3 * y2] as [number, number];
          });
        }
      } else {
        const vuong = Math.abs(x1 - x2) < 1 && !moi.some((q) => q !== P && q !== C && x1 > q.x && x1 < q.x + q.w && q.y < y2 && q.y + q.h > y1);
        if (vuong) { d = `M${lamTron(x1)} ${lamTron(y1)} L${lamTron(x2)} ${lamTron(y2)}`; diem = lay([x1, y1], [x2, y2]); }
        else {
          const xr = x2 < x1 - 1 ? P.x - RANH : P.x + NW + RANH;
          const ym1 = y1 + KHE / 2, ym2 = y2 - KHE / 2;
          const p: Array<[number, number]> = [[x1, y1], [x1, ym1], [xr, ym1], [xr, ym2], [x2, ym2], [x2, y2]];
          d = maiCong(p); diem = dayDiem(p);
        }
      }
      canh.push({ tu, den: n.id, loai, sangKhoa: P.khoa !== C.khoa, d, diem, mui: [lamTron(x2), lamTron(y2)] });
    }
  }

  const khoas = [...new Set(nut.map((n) => n.khoa))];
  const khung: KhungDoThi[] = khoas.map((khoa) => {
    const q = o.filter((x) => x.khoa === khoa);
    const x = Math.min(...q.map((a) => a.x)) - 14, y = Math.min(...q.map((a) => a.y)) - 62;
    return { khoa, x, y, w: Math.max(...q.map((a) => a.x + a.w)) + 14 - x, h: Math.max(...q.map((a) => a.y + a.h)) + 30 - y, tieuDe: khoa === 'machine_learning' ? 'phai' : 'trai' };
  });
  const sx = Math.min(...sc.map((a) => a.x)) - 14, sy = Math.min(...sc.map((a) => a.y)) - 56;
  const khungSapCo = { x: sx, y: sy, w: Math.max(...sc.map((a) => a.x + a.w)) + 14 - sx, h: Math.max(...sc.map((a) => a.y + a.h)) + 24 - sy, tieuDe: 'trai' as const };
  const cao = Math.max(...[...o, ...sc].map((a) => a.y + a.h)) + 40;
  return { rong: RONG, cao, o, sapCo: sc, canh, khung, khungSapCo };
}

/** Một điểm có nằm trong ô nào (trừ hai đầu của cạnh) không: dùng để kiểm đường không xuyên ô. */
export function oBiXuyen(canh: CanhDoThi, moi: readonly OVuong[]): string | null {
  for (const [x, y] of canh.diem) {
    for (const q of moi) {
      if (q.id === canh.tu || q.id === canh.den) continue;
      if (xuyenQua(x, y, q)) return q.id;
    }
  }
  return null;
}
