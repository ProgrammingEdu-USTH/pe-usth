const SO_BAN_GIU = 10;

export function catMa(ds: readonly string[], ma: string): string[] {
  const moi = [...ds.filter((m) => m !== ma), ma];
  return moi.length > SO_BAN_GIU ? [...moi.slice(0, SO_BAN_GIU / 2), ...moi.slice(-SO_BAN_GIU / 2)] : moi;
}

export function gopMaCu(trongKho: readonly string[], dangGiu: readonly string[]): string[] {
  const ds = [...new Set([...trongKho, ...dangGiu])];
  const cuoi = dangGiu.at(-1);
  return cuoi === undefined ? ds : [...ds.filter((m) => m !== cuoi), cuoi];
}

export function layMaCu(ds: readonly string[], dang: string | null): { ma: string; conLai: string[] } | null {
  const ma = ds.at(-1);
  if (ma === undefined) return null;
  const conLai = ds.slice(0, -1).filter((m) => m !== dang);
  return { ma, conLai: dang === null || dang === ma ? conLai : [dang, ...conLai] };
}
