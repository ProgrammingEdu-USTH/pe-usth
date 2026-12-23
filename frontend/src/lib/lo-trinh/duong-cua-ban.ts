/**
 * Hình học con đường của "Lộ trình của bạn": trạm đứng luân phiên hai bên, đường uốn qua từng trạm, nửa còn lại của mỗi
 * hàng dành cho thẻ "bạn vẽ gì" và bài học. Chỉ tính toạ độ, nên đổi thứ tự bước là đường tự dựng lại.
 */
import type { MaBuoc } from './cua-ban.ts';

export const RONG = 800;
export const TRAM = { w: 250, h: 60 };
export const THE = { w: 400, h: 112 };
const DAU = 66, HANG = 152, MOC = 92, LE = 34;
const CX = { trai: LE + TRAM.w / 2, phai: RONG - LE - TRAM.w / 2 } as const;

export type Tram = { id: MaBuoc; ben: 'trai' | 'phai'; cx: number; cy: number; theX: number };
export type Moc = { ten: string; cx: number; cy: number; w: number; dich?: true };

const tron = (v: number) => Math.round(v * 10) / 10;

export function taoDuong(thu: readonly MaBuoc[], moc: ReadonlyArray<{ ten: string; sau: number }>, dich: string) {
  const tram: Tram[] = [], cacMoc: Moc[] = [];
  /** Mỗi điểm dừng của đường: tâm, nửa chiều cao, và bước đứng ở đó (null = cờ mốc). Đường bắt đầu ngay dưới trạm đầu. */
  const dung: Array<{ cx: number; cy: number; nua: number; id: MaBuoc | null }> = [{ cx: thu.length ? CX.trai : RONG / 2, cy: thu.length ? DAU : 14, nua: 0, id: null }];
  let y = DAU;
  thu.forEach((id, i) => {
    const ben = i % 2 === 0 ? 'trai' : 'phai';
    tram.push({ id, ben, cx: CX[ben], cy: y, theX: ben === 'trai' ? RONG - LE - THE.w : LE });
    dung.push({ cx: CX[ben], cy: y, nua: TRAM.h / 2, id });
    const m = moc.find((x) => x.sau === i);
    if (m) {
      y += HANG / 2 + MOC / 2;
      cacMoc.push({ ten: m.ten, cx: RONG / 2, cy: y, w: 420 });
      dung.push({ cx: RONG / 2, cy: y, nua: 24, id: null });
      y += HANG / 2 + MOC / 2;
    } else y += HANG;
  });
  y += thu.length ? -18 : 40;
  cacMoc.push({ ten: dich, cx: RONG / 2, cy: y, w: 470, dich: true });
  dung.push({ cx: RONG / 2, cy: y, nua: 24, id: null });

  const khuc = dung.slice(1).map((q, i) => {
    /* Đoạn đầu chỉ là chỗ xuất phát, nằm gọn sau trạm một. */
    if (i === 0 && thu.length) return { id: q.id, d: `L${q.cx} ${q.cy + q.nua}` };
    const p = dung[i], tu = p.cy + p.nua, den = q.cy - q.nua, giua = tron((tu + den) / 2);
    return { id: q.id, d: `C${p.cx} ${giua} ${q.cx} ${giua} ${q.cx} ${den}${q === dung[dung.length - 1] ? '' : `L${q.cx} ${q.cy + q.nua}`}` };
  });
  const goc = `M${dung[0].cx} ${dung[0].cy}`;
  return { cao: y + 40, tram, moc: cacMoc, khuc, goc, d: `${goc} ${khuc.map((k) => k.d).join(' ')}` };
}

/** Đoạn đã đi: qua mọi trạm đã xong kể từ đầu, không nhảy cóc, dừng ngay trước trạm kế tiếp. */
export function doanDaDi(duong: ReturnType<typeof taoDuong>, qua: ReadonlySet<MaBuoc>): string {
  let n = 0, co = false;
  for (const k of duong.khuc) {
    if (k.id && !qua.has(k.id)) break;
    if (k.id) co = true;
    n += 1;
  }
  return co ? `${duong.goc} ${duong.khuc.slice(0, n + 1).map((k) => k.d).join(' ')}` : '';
}
