import c from './inline-code.module.css';

const INLINE_CODE = /`([^`\n]+)`/g;

export function withInlineCode(text: string): React.ReactNode {
  if (!text.includes('`')) return text;
  const out: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(INLINE_CODE)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    out.push(
      <code key={key++} className={c.inlineCode}>
        {match[1]}
      </code>,
    );
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
