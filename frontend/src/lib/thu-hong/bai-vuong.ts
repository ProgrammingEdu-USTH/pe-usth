import type { Chu, Kho } from '../ho-so/kho.ts';
import { khoaBangChung, lanTheoBai, maConVuong, type HoSo } from '../ho-so/kieu.ts';
import { khoaNhap } from '../nhap-bai.ts';

export type BaiThu = { no: number; ten: string; de: string; vd: string; bien?: string; ra?: string };
export type BangBaiThu = Record<string, BaiThu>;

export type MaVuong = { ma: string; no: number; ten: string; de: string; href: string; code: string; vi: string };

export const dongDau = (no: number) => `# Mã của bạn ở bài ${no}.`;

export function bocMa(b: BaiThu, nhap: string): string | null {
  const than = nhap.replace(/\r\n?/g, '\n').replace(/^\s*\n|\s+$/g, '');
  const that = than.replace(/^[ \t]*#.*\n?/gm, '');
  const dau = dongDau(b.no);
  if (b.bien && b.ra) {
    if (/"""|'''/.test(than) || !new RegExp(`(^|[\\s,(])${b.ra}\\s*([+*/-]|//)?=(?!=)`, 'm').test(that)) return null;
    const trong = than.replace(/^(?=.*\S)/gm, '    ');
    return `${dau}\n# Máy đặt nó vào hàm tinh để thử được nhiều giá trị ${b.bien}.\ndef tinh(${b.bien}):\n${trong}\n    return ${b.ra}\n\n\nprint(tinh(${b.vd}))\n`;
  }
  const ham = /^def solve\(.*\).*:(.*(?:\n(?:[ \t].*)?)*)/m.exec(that)?.[1].trim();
  return ham && ham !== 'pass' ? `${dau}\n${than}\n\n\nprint(solve(${b.vd}))\n` : null;
}

export function lanVuong(hoSo: HoSo): { ma: string; vi: string }[] {
  if (hoSo.tatGoiY) return [];
  return [...lanTheoBai(hoSo.bangChung)]
    .filter(([k]) => k.startsWith('python_advanced:'))
    .flatMap(([k, ds]) => maConVuong(ds).filter((b) => b.nguon === 'bai-hoc').map((b) => ({ ma: k.split(':')[1], vi: khoaBangChung(b) })));
}

export function maDangVuong(hoSo: HoSo, bang: BangBaiThu, chu: Chu, kho: Kho | null): MaVuong | null {
  if (!chu || !kho) return null;
  const ds = lanVuong(hoSo).flatMap((l) => (bang[l.ma] ? [{ ...l, b: bang[l.ma] }] : [])).sort((x, y) => y.b.no - x.b.no);
  for (const { ma, vi, b } of ds) {
    try {
      const { code } = JSON.parse(kho.getItem(khoaNhap(chu.id, 'python_advanced', b.no)) ?? '{}') as { code?: unknown };
      const boc = typeof code === 'string' ? bocMa(b, code) : null;
      if (boc) return { ma, no: b.no, ten: b.ten, de: b.de, href: `/lesson/python_advanced?lesson=${b.no - 1}`, code: boc, vi };
    } catch {
    }
  }
  return null;
}
