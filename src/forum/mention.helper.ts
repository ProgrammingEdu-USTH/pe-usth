const WORD_CHAR = /[\p{L}\p{N}_]/u;

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isNameMentioned(content: string, name: string): boolean {
  if (!content || !name?.trim()) return false;

  const target = name.trim();
  const pattern = new RegExp(`@${escapeRegex(target)}`, 'giu');

  let m: RegExpExecArray | null;
  while ((m = pattern.exec(content)) !== null) {
    const after = content[m.index + m[0].length];
    if (after === undefined || !WORD_CHAR.test(after)) return true;
  }
  return false;
}
