/**
 * Dựng toạ độ bản đồ lộ trình: trạm trên đường chính, chùm nhánh (đường chấm toả từ một
 * điểm của trạm), khung nhóm (đường liền) và mốc đường. Chỉ tính hình học, không đụng DOM,
 * để `node --test` kiểm được ô nào đè ô nào.
 *
 * Toạ độ viết theo bản vẽ gốc; `LE` đẩy mọi thứ xuống chừa chỗ cho hai bảng ở đầu giấy.
 */
export const RONG = 1180;
const LE = 76;
const CAO_TRAM = 52;
const CAO_MUC = 44;
const KHE = 7;

/** 'nen' = nên học · 'khac' = lựa chọn khác, chọn một · 'tuy' = học lúc nào cũng được */
export type Dau = 'nen' | 'khac' | 'tuy';

export type O = { id: string; loai: 'tram' | 'muc'; dau: Dau; x: number; y: number; w: number; h: number; ben: 'trai' | 'phai'; tram: string };
export type Duong = { d: string; kieu: 'cham' | 'lien' };
export type Khung = { ten: string; x: number; y: number; w: number; h: number };
export type Moc = { ten: string; cx: number; cy: number; w: number };
export type BanDo = {
  cao: number;
  /** Theo thứ tự đọc: mỗi trạm rồi tới các mục của nó. */
  o: O[];
  nhanh: Duong[];
  diemToa: Array<[number, number]>;
  khung: Khung[];
  moc: Moc[];
  chu: Array<{ ten: string; x: number; y: number }>;
  /** Đường chính uốn qua các trạm và mốc. */
  duongChinh: string;
  /** Từng khúc của đường chính; `tram` là trạm ở cuối khúc (null khi cuối khúc là mốc). */
  doan: Array<{ tram: string | null; d: string }>;
  goc: { x: number; y: number };
};

type Cum = Array<[string, Dau]>;
type Tram = {
  quat(ben: 'trai' | 'phai', x: number, cy: number, w: number, cum: Cum): Tram;
  khung(ten: string, x: number, y: number, w: number, cum: Cum): Tram;
};
type Tho = {
  tram(id: string, cx: number, cy: number, w?: number): Tram;
  moc(ten: string, cx: number, cy: number, w?: number): void;
  chu(ten: string, x: number, y: number): void;
};

export function taoBanDo(muc: Record<string, unknown>, ve: (tho: Tho) => void): BanDo {
  const o: O[] = [], nhanh: Duong[] = [], diemToa: Array<[number, number]> = [], khung: Khung[] = [], moc: Moc[] = [];
  const chu: BanDo['chu'] = [];
  const goc = { x: RONG / 2, y: 120 };
  const chinh: Array<{ cx: number; y: number; h: number; tram: string | null }> = [{ cx: goc.x, y: goc.y, h: 0, tram: null }];
  const tron = (v: number) => Math.round(v * 10) / 10;
  const co = (id: string) => {
    if (!muc[id]) throw new Error(`lộ trình: không có mục "${id}"`);
    if (o.some((n) => n.id === id)) throw new Error(`lộ trình: mục "${id}" bị đặt hai lần`);
  };

  ve({
    tram(id, cx, cy, w = 250) {
      co(id);
      const t: O = { id, loai: 'tram', dau: 'nen', x: cx - w / 2, y: cy + LE - CAO_TRAM / 2, w, h: CAO_TRAM, ben: 'trai', tram: id };
      o.push(t);
      chinh.push({ cx, y: t.y, h: t.h, tram: id });
      const giua = t.y + t.h / 2;
      const api: Tram = {
        quat(ben, x, y, rong, cum) {
          const dinh = y + LE - (cum.length * (CAO_MUC + KHE) - KHE) / 2;
          const x1 = ben === 'trai' ? t.x : t.x + t.w;
          cum.forEach(([ma, dau], i) => {
            co(ma);
            const k: O = { id: ma, loai: 'muc', dau, x, y: dinh + i * (CAO_MUC + KHE), w: rong, h: CAO_MUC, ben: ben, tram: id };
            o.push(k);
            const x2 = ben === 'trai' ? k.x + k.w : k.x, ky = k.y + k.h / 2;
            nhanh.push({ kieu: 'cham', d: `M${x1} ${giua}C${tron(x1 + (x2 - x1) * 0.55)} ${giua} ${tron(x1 + (x2 - x1) * 0.4)} ${ky} ${x2} ${ky}` });
          });
          diemToa.push([x1, giua]);
          return api;
        },
        khung(ten, x, y, rong, cum) {
          const hang = Math.ceil(cum.length / 2), cao = 40 + hang * 52 + 8, tren = y + LE;
          const cot = (rong - 36 - 22) / 2;
          khung.push({ ten, x, y: tren, w: rong, h: cao });
          cum.forEach(([ma, dau], i) => {
            co(ma);
            o.push({ id: ma, loai: 'muc', dau, x: x + 18 + (i % 2) * (cot + 22), y: tren + 40 + Math.floor(i / 2) * 52, w: cot, h: CAO_MUC, ben: i % 2 === 0 ? 'trai' : 'phai', tram: id });
          });
          const sangTrai = x + rong / 2 < cx;
          const x1 = sangTrai ? t.x : t.x + t.w, x2 = sangTrai ? x + rong : x, mid = (x1 + x2) / 2, ky = tren + cao / 2;
          nhanh.push({ kieu: 'lien', d: `M${x1} ${giua}C${mid} ${giua} ${mid} ${ky} ${x2} ${ky}` });
          return api;
        },
      };
      return api;
    },
    moc(ten, cx, cy, w = 470) {
      moc.push({ ten, cx, cy: cy + LE, w });
      chinh.push({ cx, y: cy + LE - 25, h: 50, tram: null });
    },
    chu(ten, x, y) {
      chu.push({ ten, x, y: y + LE });
    },
  });

  const doan = chinh.slice(1).map((q, i) => {
    const p = chinh[i], giua = (p.y + p.h + q.y) / 2;
    return { tram: q.tram, d: `C${p.cx} ${giua} ${q.cx} ${giua} ${q.cx} ${q.y} L${q.cx} ${q.y + q.h}` };
  });
  const duongChinh = `M${goc.x} ${goc.y} ${doan.map((k) => k.d).join(' ')}`;
  const cuoi = chinh[chinh.length - 1];
  return { cao: cuoi.y + cuoi.h + 120, o, nhanh, diemToa, khung, moc, chu, duongChinh, doan, goc };
}
