export function whileTyping(tell: (typing: boolean) => void): () => void {
  let timer = 0;
  const onKey = (e: Event) => {
    const at = e.target as HTMLElement | null;
    if (!at?.matches?.('input, textarea, [contenteditable], [contenteditable] *, [role="textbox"]')) return;
    window.clearTimeout(timer);
    tell(true);
    timer = window.setTimeout(() => tell(false), 3000);
  };
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('input', onKey, true);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('input', onKey, true);
  };
}
