type ExpressLike = { set: (k: string, v: unknown) => void };

export function trustProxyHops(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.TRUST_PROXY_HOPS ?? 0);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

export function applyTrustProxy(app: ExpressLike, hops: number): void {
  if (hops > 0) app.set('trust proxy', hops);
}

export function proxyProbeEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.HEALTH_PROXY_PROBE === 'true';
}

export interface ProxyProbe {
  trustProxyHops: number;
  forwardedEntries: number;
  ipIsLeftmostForwarded: boolean;
}

export function proxyProbe(
  req: { ip?: string; headers: Record<string, string | string[] | undefined> },
  hops: number,
): ProxyProbe {
  const raw = req.headers['x-forwarded-for'];
  const joined = Array.isArray(raw) ? raw.join(',') : (raw ?? '');
  const entries = joined
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    trustProxyHops: hops,
    forwardedEntries: entries.length,
    ipIsLeftmostForwarded: entries.length > 0 && req.ip === entries[0],
  };
}
