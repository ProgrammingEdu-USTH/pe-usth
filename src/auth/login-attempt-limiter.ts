export class LoginAttemptLimiter {
  private readonly attempts = new Map<
    string,
    { fails: number; resetAt: number }
  >();

  constructor(
    private readonly maxFails = 5,
    private readonly windowMs = 15 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  lockedForSeconds(key: string): number {
    const e = this.attempts.get(key);
    if (!e || e.resetAt <= this.now()) return 0;
    return e.fails >= this.maxFails
      ? Math.ceil((e.resetAt - this.now()) / 1000)
      : 0;
  }

  recordFailure(key: string): void {
    const t = this.now();
    if (this.attempts.size > 10_000) this.sweep(t);
    const e = this.attempts.get(key);
    if (!e || e.resetAt <= t)
      this.attempts.set(key, { fails: 1, resetAt: t + this.windowMs });
    else e.fails++;
  }

  clear(key: string): void {
    this.attempts.delete(key);
  }

  private sweep(t: number): void {
    for (const [k, v] of this.attempts)
      if (v.resetAt <= t) this.attempts.delete(k);
  }
}
