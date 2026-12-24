export type BaiTrongKhoa = { code: string; title: string; ca: number | null; man: number | null };

export type BaiKe =
  | { loai: 'dau' | 'ke'; no: number; bai: BaiTrongKhoa }
  | { loai: 'xong' };

export function baiKeTiep(ds: BaiTrongKhoa[], daXong: ReadonlySet<number> | null): BaiKe {
  if (!ds.length) return { loai: 'xong' };
  const i = ds.findIndex((_, k) => !daXong?.has(k + 1));
  if (i < 0) return { loai: 'xong' };
  return { loai: daXong && daXong.size > 0 ? 'ke' : 'dau', no: i + 1, bai: ds[i] };
}

export function moTaBai(bai: BaiTrongKhoa): string {
  const phan: string[] = [];
  if (bai.ca !== null) phan.push(bai.ca > 0 ? `${bai.ca} ca chấm` : 'không có bài chấm');
  if (bai.man !== null && bai.man > 0) phan.push(`${bai.man} màn`);
  return phan.join(' · ');
}

export const SO_BAI_MO_ON = 2;

export function trangThaiOn(daXong: ReadonlySet<number> | null): string {
  if (!daXong || daXong.size < SO_BAI_MO_ON) return `Mở khi xong ${SO_BAI_MO_ON} bài`;
  return `Rút từ ${daXong.size} bài đã xong`;
}

export function neoPhongCu(phongCu: string, man: 'practice' | 'achievements' | 'roadmap'): string {
  return `${phongCu}#${man}`;
}

export function chuyenNeoCu(hash: string, phongCu: string, duongDai: string): string | null {
  if (phongCu === duongDai) return null;
  return /^#(learn|roadmap|practice|achievements|phone|courses)$/.test(hash) ? `${phongCu}${hash}` : null;
}

export function thoiGianDay(daDay: boolean): number {
  return daDay ? 600 : 1000;
}
