'use client';

import { useEffect, type RefObject } from 'react';

import { backspaceSize, indentAfter } from '@/lib/code-typing';

export function insertText(field: HTMLTextAreaElement, text: string) {
  field.focus();
  if (document.execCommand('insertText', false, text)) return;
  field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
  field.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

export function useCodeTyping(ref: RefObject<HTMLTextAreaElement | null>) {
  useEffect(() => {
    const field = ref.current;
    if (!field) return;
    const onBeforeInput = (e: InputEvent) => {
      if (e.isComposing || !e.cancelable) return;
      const { selectionStart: start, selectionEnd: end, value } = field;
      const before = value.slice(0, start);
      if (e.inputType === 'insertLineBreak') {
        const indent = indentAfter(before);
        if (!indent) return;
        e.preventDefault();
        insertText(field, `\n${indent}`);
      } else if (e.inputType === 'deleteContentBackward' && start === end) {
        const size = backspaceSize(before);
        if (size === 1) return;
        e.preventDefault();
        field.setSelectionRange(start - size, start);
        if (!document.execCommand('delete')) insertText(field, '');
      }
    };
    field.addEventListener('beforeinput', onBeforeInput);
    return () => field.removeEventListener('beforeinput', onBeforeInput);
  }, [ref]);
}
