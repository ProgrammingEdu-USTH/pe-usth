const SENSITIVE_PARAMS = [
  'refresh',
  'access',
  'token',
  'password',
  'code',
  'secret',
  'email',
  'phone',
];

export function redactQuery(originalUrl: string | undefined): string {
  if (!originalUrl) return '';
  const idx = originalUrl.indexOf('?');
  if (idx === -1) return originalUrl;

  const path = originalUrl.slice(0, idx);
  const params = new URLSearchParams(originalUrl.slice(idx + 1));

  for (const key of params.keys()) {
    if (SENSITIVE_PARAMS.includes(key.toLowerCase())) {
      params.set(key, '[REDACTED]');
    }
  }

  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
