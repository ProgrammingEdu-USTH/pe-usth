/** Mã vừa dán vào ô soạn: gỡ rác của nơi nó được chép ra, và nhận ra khi nào nó là một đoạn khác hẳn. */

const KHOI = /^[ \t]*```[\w+-]*[ \t]*\n([\s\S]*?)^[ \t]*```[ \t]*$/gm;
const RAC = /^[ \t]*```|[\u00a0\u202f\u200b\ufeff]/m;

/**
 * Chép từ ChatGPT, Zalo hay Word thường kèm dòng ``` và dấu cách không ngắt. Python báo "invalid non-printable character
 * U+00A0" cho một ký tự mắt không thấy, nên gỡ luôn lúc dán. Có khối ``` thì chỉ giữ phần trong khối, bỏ lời giảng quanh nó.
 */
export function sachMa(chu: string): string {
  if (!RAC.test(chu)) return chu;
  const gon = chu.replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200b\ufeff]/g, '');
  const khoi = [...gon.matchAll(KHOI)].map((m) => m[1]);
  return khoi.length ? khoi.join('\n') : gon.replace(/^[ \t]*```[\w+-]*[ \t]*(?:\n|$)/gm, '');
}

/** Tên hàm và tên biến đặt ở lề trái. */
const ten = (chu: string) => new Set([...chu.matchAll(/^(?:def[ \t]+)?([A-Za-z_]\w*)[ \t]*(?:\(.*\)[ \t]*(?:->.*)?:|=(?!=))/gm)].map((m) => m[1]));

/** Hai bản có phải cùng một đoạn mã đang sửa dở không. Không chung tên nào thì những điều đã nói về đoạn cũ không còn đúng. */
export function cungDoan(cu: string, moi: string): boolean {
  const a = ten(cu);
  const b = ten(moi);
  return (!a.size && !b.size) || [...a].some((t) => b.has(t));
}
