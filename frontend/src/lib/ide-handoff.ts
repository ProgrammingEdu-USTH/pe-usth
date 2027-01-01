export const IDE_CODE_PARAM = 'code';

export const MAX_IDE_CODE_CHARS = 16_000;

export const MAX_IDE_PARAM_CHARS = 32_000;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(text: string): Uint8Array {
  const padded = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encodeIdeCode(code: string): string | null {
  if (!code.trim() || code.length > MAX_IDE_CODE_CHARS) return null;
  const encoded = bytesToBase64Url(new TextEncoder().encode(code));
  return encoded.length > MAX_IDE_PARAM_CHARS ? null : encoded;
}

export function decodeIdeCode(raw: string | null | undefined): string | null {
  if (!raw || raw.length > MAX_IDE_PARAM_CHARS) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(raw)) return null;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(base64UrlToBytes(raw));
    if (!text.trim() || text.length > MAX_IDE_CODE_CHARS) return null;
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(text)) return null;
    return text;
  } catch {
    return null;
  }
}

export function ideCodeHref(code: string): string | null {
  const encoded = encodeIdeCode(code);
  return encoded && `/ide#${IDE_CODE_PARAM}=${encoded}`;
}

const THAM_SO_LA = 'la';
export const themDauLa = (href: string): string => `${href}&${THAM_SO_LA}=1`;
export const coDauLa = (hash: string): boolean => new URLSearchParams(hash.replace(/^#/, '')).has(THAM_SO_LA);

export function readIdeCodeFromHash(hash: string | null | undefined): string | null {
  if (!hash) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return decodeIdeCode(params.get(IDE_CODE_PARAM));
}
