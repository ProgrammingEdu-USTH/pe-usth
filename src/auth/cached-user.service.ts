import { Injectable } from '@nestjs/common';
import { User } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';

const TTL_MS = 60_000;

const MAX_ENTRIES = 10_000;

interface CacheEntry {
  user: User;
  expiresAt: number;
}

@Injectable()
export class CachedUserService {
  private readonly cache = new Map<number, CacheEntry>();

  constructor(private readonly prisma: PrismaService) {}

  async findById(id: number): Promise<User | null> {
    const hit = this.cache.get(id);
    if (hit && hit.expiresAt > Date.now()) {
      return hit.user;
    }

    const user = await this.prisma.user.findUnique({ where: { id } });
    if (user) {
      if (this.cache.size >= MAX_ENTRIES && !this.cache.has(id)) {
        const oldest = this.cache.keys().next().value;
        if (oldest !== undefined) this.cache.delete(oldest);
      }
      this.cache.set(id, { user, expiresAt: Date.now() + TTL_MS });
    } else {
      this.cache.delete(id);
    }
    return user;
  }

  invalidate(id: number): void {
    this.cache.delete(id);
  }
}
