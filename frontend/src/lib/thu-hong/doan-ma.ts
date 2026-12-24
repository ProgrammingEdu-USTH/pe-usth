const KHOI = /^[ \t]*```[\w+-]*[ \t]*\n([\s\S]*?)^[ \t]*```[ \t]*$/gm;
const RAC = /^[ \t]*```|[\u00a0\u202f\u200b\ufeff]/m;

export function sachMa(chu: string): string {
  if (!RAC.test(chu)) return chu;
  const gon = chu.replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200b\ufeff]/g, '');
  const khoi = [...gon.matchAll(KHOI)].map((m) => m[1]);
  return khoi.length ? khoi.join('\n') : gon.replace(/^[ \t]*```[\w+-]*[ \t]*(?:\n|$)/gm, '');
}

const ten = (chu: string) => new Set([...chu.matchAll(/^(?:def[ \t]+)?([A-Za-z_]\w*)[ \t]*(?:\(.*\)[ \t]*(?:->.*)?:|=(?!=))/gm)].map((m) => m[1]));

export function cungDoan(cu: string, moi: string): boolean {
  const a = ten(cu);
  const b = ten(moi);
  return (!a.size && !b.size) || [...a].some((t) => b.has(t));
}
