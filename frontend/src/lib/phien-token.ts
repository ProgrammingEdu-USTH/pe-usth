export type VaiTro = 'khach' | 'nguoi-dung';

export function docPayload(access: string | null | undefined): Record<string, unknown> | null {
  if (!access) return null;
  try {
    const payload = access.split('.')[1];
    if (!payload) return null;
    const o: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
    return o && typeof o === 'object' && !Array.isArray(o) ? (o as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function emailTuToken(access: string | null | undefined): string | null {
  const email = docPayload(access)?.email;
  return typeof email === 'string' ? email : null;
}

export function subTuToken(access: string | null | undefined): string | null {
  const sub = docPayload(access)?.sub;
  return typeof sub === 'string' || typeof sub === 'number' ? String(sub) : null;
}

export function vaiTroTuToken(access: string | null | undefined): VaiTro {
  const p = docPayload(access);
  if (!p) return 'khach';
  if (p.loai !== undefined) return p.loai === 'nguoi-dung' ? 'nguoi-dung' : 'khach';
  const email = typeof p.email === 'string' ? p.email : null;
  return email !== null && !email.endsWith('@guest.local') ? 'nguoi-dung' : 'khach';
}
