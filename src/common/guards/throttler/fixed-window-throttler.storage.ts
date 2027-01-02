import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface';

interface WindowRecord {
  hits: number;
  expiresAt: number;
  blockedUntil: number;
}

@Injectable()
export class FixedWindowThrottlerStorage
  implements ThrottlerStorage, OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(FixedWindowThrottlerStorage.name);
  private readonly store = new Map<string, WindowRecord>();
  private sweepTimer?: NodeJS.Timeout;

  private readonly sweepIntervalMs = Number(
    process.env.THROTTLE_SWEEP_INTERVAL_MS ?? 60_000,
  );

  private readonly maxKeys = Number(process.env.THROTTLE_MAX_KEYS ?? 200_000);

  onModuleInit(): void {
    this.sweepTimer = setInterval(() => this.sweep(), this.sweepIntervalMs);
    this.sweepTimer.unref();
  }

  onApplicationShutdown(): void {
    if (this.sweepTimer) clearInterval(this.sweepTimer);
    this.store.clear();
  }

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    _throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const now = Date.now();
    let rec = this.store.get(key);

    if (!rec || rec.expiresAt <= now) {
      rec = { hits: 0, expiresAt: now + ttl, blockedUntil: 0 };
      this.store.set(key, rec);
      if (this.store.size > this.maxKeys) this.enforceMaxKeys();
    }

    if (rec.blockedUntil > now) {
      return {
        totalHits: rec.hits,
        timeToExpire: Math.ceil((rec.expiresAt - now) / 1000),
        isBlocked: true,
        timeToBlockExpire: Math.ceil((rec.blockedUntil - now) / 1000),
      };
    }

    rec.hits++;

    if (rec.hits > limit) {
      rec.blockedUntil =
        blockDuration > 0 ? now + blockDuration : rec.expiresAt;
      return {
        totalHits: rec.hits,
        timeToExpire: Math.ceil((rec.expiresAt - now) / 1000),
        isBlocked: true,
        timeToBlockExpire: Math.ceil((rec.blockedUntil - now) / 1000),
      };
    }

    return {
      totalHits: rec.hits,
      timeToExpire: Math.ceil((rec.expiresAt - now) / 1000),
      isBlocked: false,
      timeToBlockExpire: 0,
    };
  }

  private sweep(): void {
    const now = Date.now();
    let removed = 0;
    for (const [key, rec] of this.store) {
      if (rec.expiresAt <= now && rec.blockedUntil <= now) {
        this.store.delete(key);
        removed++;
      }
    }
    if (removed > 1000) {
      this.logger.debug(
        `Dọn ${removed} key rate-limit hết hạn, còn ${this.store.size}`,
      );
    }
  }

  private enforceMaxKeys(): void {
    this.sweep();
    if (this.store.size <= this.maxKeys) return;

    const excess = this.store.size - this.maxKeys;
    let i = 0;
    for (const key of this.store.keys()) {
      this.store.delete(key);
      if (++i >= excess) break;
    }
    this.logger.warn(
      `Số key rate-limit chạm trần ${this.maxKeys}, đã loại bỏ ${excess} key cũ nhất`,
    );
  }
}
