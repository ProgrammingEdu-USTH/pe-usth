import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaClient } from 'src/generated/prisma';
import { PrismaNeon } from '@prisma/adapter-neon';
import {
  findPendingMigrations,
  readRepoMigrations,
} from './pending-migrations';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleDestroy, OnModuleInit
{
  constructor() {
    const adapter = new PrismaNeon({
      connectionString: process.env.DATABASE_URL!,
      connectionTimeoutMillis: 30_000,
      idleTimeoutMillis: 30_000,
      max: Number(process.env.DB_POOL_MAX ?? 50),
    });
    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
    void this.canhBaoMigrationThieu();
  }

  private async canhBaoMigrationThieu() {
    const trongRepo = readRepoMigrations();
    if (!trongRepo) return;
    try {
      const rows = await this.$queryRaw<
        Array<{ migration_name: string }>
      >`SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL`;
      const thieu = findPendingMigrations(
        trongRepo,
        rows.map((r) => r.migration_name),
      );
      if (thieu.length) {
        new Logger(PrismaService.name).error(
          `DB CHƯA áp ${thieu.length} migration của code: ${thieu.join(', ')}. ` +
            'Route đọc cột mới sẽ lỗi 500. Chạy: npx prisma migrate deploy (DIRECT_URL không có -pooler).',
        );
      }
    } catch {
      return;
    }
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
