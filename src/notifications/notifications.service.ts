import { Injectable } from '@nestjs/common';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';

const COALESCE_WINDOW_MIN = 10;
const FEED_LIMIT = 30;

type Db = PrismaService | Prisma.TransactionClient;

export interface NotifyInput {
  userId: number;
  type: string;
  title: string;
  body?: string;
  refType?: string;
  refId?: number;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(userId: number) {
    const s = await this.prisma.notificationSetting.upsert({
      where: { userId },
      create: {
        userId,
        emailNotif: true,
        pushNotif: false,
        studyRemind: true,
        contentUpdate: false,
      },
      update: {},
    });
    return { ok: true, settings: s };
  }

  async updateSettings(
    userId: number,
    dto: Partial<
      Record<
        'emailNotif' | 'pushNotif' | 'studyRemind' | 'contentUpdate',
        boolean
      >
    >,
  ) {
    const s = await this.prisma.notificationSetting.upsert({
      where: { userId },
      create: {
        userId,
        emailNotif: dto.emailNotif ?? true,
        pushNotif: dto.pushNotif ?? false,
        studyRemind: dto.studyRemind ?? true,
        contentUpdate: dto.contentUpdate ?? false,
      },
      update: dto,
    });
    return { ok: true, settings: s };
  }

  async notify(input: NotifyInput, db: Db = this.prisma) {
    const since = new Date(Date.now() - COALESCE_WINDOW_MIN * 60_000);

    const existing = await db.notification.findFirst({
      where: {
        userId: input.userId,
        type: input.type,
        refType: input.refType ?? null,
        refId: input.refId ?? 0,
        isRead: false,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existing) {
      const nextCount = existing.coalesceCount + 1;
      return db.notification.update({
        where: { id: existing.id },
        data: {
          coalesceCount: nextCount,
          title: this.pluralTitle(input.title, nextCount),
          body: input.body ?? existing.body,
          createdAt: new Date(),
        },
      });
    }

    return db.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        refType: input.refType ?? null,
        refId: input.refId ?? 0,
      },
    });
  }

  async getFeed(userId: number) {
    const [items, unread] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: FEED_LIMIT,
      }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { ok: true, unread, items };
  }

  async getBadge(userId: number) {
    const [unread, latest] = await Promise.all([
      this.prisma.notification.count({ where: { userId, isRead: false } }),
      this.prisma.notification.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, title: true, createdAt: true, isRead: true },
      }),
    ]);
    return { ok: true, unread, latest };
  }

  async markRead(userId: number, id: number) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
    return { ok: true };
  }

  async markAllRead(userId: number) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { ok: true };
  }

  private pluralTitle(base: string, count: number): string {
    const stripped = base.replace(/^\d+\s*/, '');
    return `${count} ${stripped}`;
  }
}
