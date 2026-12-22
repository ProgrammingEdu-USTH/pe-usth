/**
 * Báo `true` khi người học đang gõ vào một ô nhập, `false` sau 3 giây tay không động phím: lúc nghĩ mã thì nền phải yên.
 * Ô soạn mã Monaco nhận phím ở một thẻ `role="textbox"`, không phải textarea.
 */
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
