import { BANG_LOI } from '../loi-python.ts';
import { CHI_CA, CHI_PHI, CUOI_TUAN, DEM, HAM, HAM_DOI, KHO_CA, MA_DUNG, SO_BAN, donCua, maDoi, type Ca, type HoaDon } from './nam-buoc.ts';

const DAU = '@@NAM-BUOC@@';
const TEP_BAI_NOP = '<bai-nop>';

export type KetQuaCa = { ra: number | null; chu: string; on: boolean };
export type PhanVi = { hoaDon: HoaDon[]; soDem: number; chiPhi: number; can: number; ra: number | null; chu: string };
export type KetCham5 =
  | { loai: 'loi'; ke: string; dong: number | null }
  | { loai: 'xong'; ca: KetQuaCa[]; lech: PhanVi | null; so: number; that: KetQuaCa };

const HAM_CUOI_TUAN = maDoi(MA_DUNG).replace('        if h["huy"]:', `        if h["dem"] not in (${CUOI_TUAN.map((d) => `"${d}"`).join(', ')}):\n            continue\n        if h["huy"]:`);
export const MA_DUNG_DOI = HAM_CUOI_TUAN;

const HARNESS = `import json as _j, random as _r, itertools as _i
def _nap(ma, ham):
    kg = {}
    exec(compile(ma, "${TEP_BAI_NOP}", "exec"), kg)
    if not callable(kg.get(ham)):
        raise NameError("thieu-ham")
    return kg[ham]
def _dong(e):
    d = getattr(e, "lineno", None) if isinstance(e, SyntaxError) else None
    t = e.__traceback__
    while t:
        if t.tb_frame.f_code.co_filename == "${TEP_BAI_NOP}":
            d = t.tb_lineno
        t = t.tb_next
    return d
def _goi(f, hd, n, c):
    try:
        k = f(_j.loads(_j.dumps(hd)), n, c)
    except Exception as e:
        return None, "báo lỗi " + type(e).__name__
    if isinstance(k, bool) or not isinstance(k, (int, float)) or k != k or abs(k) > 1e12:
        return None, repr(k)[:60]
    return float(k), repr(round(k, 1))
def _on(a, b):
    return a is not None and abs(a - b) < 0.06
def _chay(v):
    chuan = _nap(v["chuan"], v["ham"])
    try:
        f = _nap(v["ma"], v["ham"])
    except Exception as e:
        return {"loi": type(e).__name__, "noi": str(e)[:80], "dong": _dong(e)}
    def so(hd, n, c):
        can = float(chuan(hd, n, c))
        ra, chu = _goi(f, hd, n, c)
        return can, ra, chu
    ca = []
    for x in v["ca"]:
        ra, chu = _goi(f, x["hd"], x["n"], x["c"])
        ca.append({"ra": ra, "chu": chu, "on": _on(ra, x["can"])})
    thu = []
    for k in range(3):
        for chon in _i.combinations(v["kho"], k):
            for n in (1, 2, 3):
                thu.append((list(chon), n, 30))
    g = _r.Random(v["hat"])
    for _ in range(200):
        n = g.randint(1, 7)
        mo = g.sample(v["dem"], n)
        hd = []
        for _k in range(g.randint(0, 8)):
            von = g.randrange(5, 60, 5)
            hd.append({"dem": g.choice(mo), "gio": g.choice([2130, 2145, 2159, 2200, 2201, 2215, 2230, 2255]), "tien": von + g.randrange(5, 120, 5), "von": von, "huy": g.random() < 0.25})
        thu.append((hd, n, g.randrange(0, 150, 10)))
    lech, dem = None, 0
    for hd, n, c in thu:
        if len({h["dem"] for h in hd if h["dem"] in v["tinh"]}) > n:
            continue
        dem += 1
        can, ra, chu = so(hd, n, c)
        if not _on(ra, can):
            lech = {"hoaDon": hd, "soDem": n, "chiPhi": c, "can": can, "ra": ra, "chu": chu}
            break
    t = v["that"]
    can, ra, chu = so(t["hd"], t["n"], t["c"])
    return {"ca": ca, "lech": lech, "so": dem, "that": {"ra": ra, "chu": chu, "on": _on(ra, can)}}
`;

export function chuongTrinhCham(ma: string, { ca = [], doi = false, hat = 7 }: { ca?: readonly Ca[]; doi?: boolean; hat?: number } = {}): string {
  const viec = {
    ma, hat, dem: DEM, kho: doi ? [...KHO_CA.slice(0, 2), { ...KHO_CA[0], dem: 'T6' }, { ...KHO_CA[4], dem: 'CN' }] : KHO_CA,
    ham: doi ? HAM_DOI : HAM,
    chuan: doi ? MA_DUNG_DOI : MA_DUNG,
    tinh: doi ? CUOI_TUAN : DEM,
    ca: ca.map((c) => ({ hd: donCua(c.don), n: c.soDem, c: CHI_CA, can: c.can })),
    that: { hd: SO_BAN, n: doi ? CUOI_TUAN.length : DEM.length, c: CHI_PHI },
  };
  return `${HARNESS}print()\nprint("${DAU}" + _j.dumps(_chay(_j.loads(${JSON.stringify(JSON.stringify(viec))}))))\n`;
}

const la = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

export function docCham(output: string, ham: string = HAM): KetCham5 | null {
  const dong = output.split('\n').filter((d) => d.startsWith(DAU)).at(-1);
  if (!dong) return null;
  try {
    const o: unknown = JSON.parse(dong.slice(DAU.length));
    if (!la(o)) return null;
    if (typeof o.loi === 'string') {
      if (o.noi === 'thieu-ham') return { loai: 'loi', ke: `Không thấy hàm \`${ham}\` trong mã. Giữ nguyên tên hàm ở dòng \`def\`.`, dong: null };
      return { loai: 'loi', ke: BANG_LOI[o.loi]?.replace(/ — /g, ': ') ?? `Python báo lỗi ${o.loi}.`, dong: typeof o.dong === 'number' ? o.dong : null };
    }
    return Array.isArray(o.ca) && la(o.that) ? ({ loai: 'xong', ...o } as KetCham5) : null;
  } catch {
    return null;
  }
}

export const dat = (k: KetCham5 | null) => k?.loai === 'xong' && !k.lech && k.that.on && k.ca.every((c) => c.on);
