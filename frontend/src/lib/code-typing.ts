export const INDENT = '    ';

const LEAVES_BLOCK = /^(return|pass|break|continue|raise)\b/;

function currentLine(before: string): string {
  return before.slice(before.lastIndexOf('\n') + 1);
}

export function indentAfter(before: string): string {
  const line = currentLine(before);
  const indent = /^ */.exec(line)![0];
  const code = line.trim();
  if (/:\s*(#.*)?$/.test(code) && !code.startsWith('#')) return indent + INDENT;
  if (LEAVES_BLOCK.test(code)) return indent.slice(INDENT.length);
  return indent;
}

export function backspaceSize(before: string): number {
  const line = currentLine(before);
  if (!/^ +$/.test(line)) return 1;
  return line.length % INDENT.length || INDENT.length;
}
