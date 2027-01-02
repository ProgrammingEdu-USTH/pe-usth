import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { pickRoadmapTemplate } from 'src/user/pick-roadmap-template';
import { BadRequestException } from '@nestjs/common';
import { SaveRoadmapDto, UpdateRoadmapItemDto } from './dto/roadmap.dto';

@Injectable()
export class RoadmapService {
  constructor(private readonly prisma: PrismaService) {}

  async getRoadmaps(userId: number) {
    const [survey, templates] = await Promise.all([
      this.prisma.survey.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.roadMap.findMany({ where: { source: 'template' } }),
    ]);

    const preferred = survey
      ? pickRoadmapTemplate(survey.dataJson as Record<string, string>)
      : null;

    const filtered = preferred
      ? templates.filter((t) => t.title?.toLowerCase().includes(preferred))
      : templates;

    return {
      ok: true,
      template: preferred,
      roadmaps: filtered.length ? filtered : templates,
    };
  }

  async getRoadmapProgress(userId: number, roadmapId?: string) {
    const rows = await this.prisma.roadMapProgress.findMany({
      where: { userId, ...(roadmapId ? { roadmapId } : {}) },
      select: { roadmapId: true, itemId: true, done: true },
    });

    return {
      ok: true,
      doneItems: rows.filter((r) => r.done).map((r) => r.itemId),
      items: rows,
    };
  }

  async getMyRoadmap(userId: number) {
    const rm = await this.prisma.roadMap.findFirst({
      where: { userId, source: { in: ['generated', 'custom'] } },
      orderBy: { updatedAt: 'desc' },
    });

    return {
      ok: true,
      mermaid_def: rm?.mermaidDef ?? '',
      title: rm?.title ?? '',
      icon: null,
      color: null,
      nodes: rm?.nodesJson ?? [],
      edges: rm?.edgesJson ?? [],
      roadmap: rm ?? null,
    };
  }

  async saveMyRoadmap(userId: number, dto: SaveRoadmapDto) {
    const id = `u${userId}_custom`;

    const survey = await this.prisma.survey.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true },
    });

    if (!survey) {
      throw new BadRequestException(
        'Hãy hoàn thành khảo sát định hướng trước khi lưu lộ trình cá nhân',
      );
    }

    const roadmap = await this.prisma.roadMap.upsert({
      where: { id },
      create: {
        id,
        userId,
        generatedFromSurveyId: survey.id,
        source: 'custom',
        title: dto.title ?? 'Lộ trình của tôi',
        nodesJson: dto.nodes ?? [],
        edgesJson: dto.edges ?? [],
        mermaidDef: dto.mermaid_def ?? dto.mermaid ?? null,
      },
      update: {
        title: dto.title ?? 'Lộ trình của tôi',
        nodesJson: dto.nodes ?? [],
        edgesJson: dto.edges ?? [],
        mermaidDef: dto.mermaid_def ?? dto.mermaid ?? null,
      },
    });

    return { ok: true, roadmap };
  }

  async updateRoadmapItem(
    userId: number,
    itemId: string,
    dto: UpdateRoadmapItemDto,
  ) {
    if (!dto.roadmap_id?.trim()) {
      throw new BadRequestException('Thiếu roadmap_id');
    }
    const done = dto.done ?? true;

    await this.prisma.roadMapProgress.upsert({
      where: {
        userId_roadmapId_itemId: {
          userId,
          roadmapId: dto.roadmap_id,
          itemId,
        },
      },
      create: { userId, roadmapId: dto.roadmap_id, itemId, done },
      update: { done, completedAt: new Date() },
    });

    return { ok: true, itemId, done };
  }

  aiRoadmap(): never {
    throw new HttpException(
      {
        error: 'Premium',
        message: 'Tính năng tạo lộ trình bằng AI dành cho tài khoản Premium',
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}
