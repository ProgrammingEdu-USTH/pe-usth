import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from 'src/generated/prisma';
import { PrismaService } from 'src/prisma/prisma.service';
import { TX_OPTIONS } from 'src/common/prisma-tx.options';
import { NotificationsService } from 'src/notifications/notifications.service';
import { isNameMentioned } from './mention.helper';

const REACTION_TYPES = ['like', 'love', 'haha', 'wow', 'sad', 'angry'] as const;
const CATEGORIES = ['discuss', 'question', 'share', 'help'] as const;
const DEFAULT_CATEGORY = 'discuss';
const PAGE_SIZE = 20;
const MAX_REPLIES_PER_PAGE = 200;

type CamXuc = { reactions: Record<string, number>; my: string | null };
type TacGia = { id: number; name: string | null; avatar: string | null };

function gopCamXuc(
  ids: number[],
  dem: Array<{ id: number; type: string; n: number }>,
  cuaToi: Array<{ id: number; type: string }>,
): Map<number, CamXuc> {
  const out = new Map<number, CamXuc>(
    ids.map((id) => [id, { reactions: {}, my: null }]),
  );
  for (const d of dem) {
    const cx = out.get(d.id);
    if (cx) cx.reactions[d.type] = d.n;
  }
  for (const m of cuaToi) {
    const cx = out.get(m.id);
    if (cx) cx.my = m.type;
  }
  return out;
}

@Injectable()
export class ForumService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listPosts(
    userId: number,
    opts: { category?: string; mine?: string; sort?: string; page?: number },
  ) {
    const page = Math.max(1, opts.page ?? 1);
    const skip = (page - 1) * PAGE_SIZE;

    const where: Prisma.PostWhereInput = {};
    if (
      opts.category &&
      (CATEGORIES as readonly string[]).includes(opts.category)
    ) {
      where.category = opts.category;
    }
    if (opts.mine === '1' || opts.mine === 'true') where.userId = userId;

    const orderBy: Prisma.PostOrderByWithRelationInput =
      opts.sort === 'oldest'
        ? { createdAt: 'asc' }
        : opts.sort === 'likes'
          ? { likeCount: 'desc' }
          : { createdAt: 'desc' };

    const [total, posts] = await Promise.all([
      this.prisma.post.count({ where }),
      this.prisma.post.findMany({
        where,
        orderBy,
        skip,
        take: PAGE_SIZE,
        include: { _count: { select: { comments: true } } },
      }),
    ]);

    const [tacGia, camXuc] = await Promise.all([
      this.layTacGia(posts.map((p) => p.userId)),
      this.demCamXucBai(
        posts.map((p) => p.id),
        userId,
      ),
    ]);

    return {
      ok: true,
      total,
      page,
      page_size: PAGE_SIZE,
      posts: posts.map((p) =>
        this.mapPost(p, tacGia.get(p.userId), camXuc.get(p.id)),
      ),
    };
  }

  async createPost(
    userId: number,
    dto: { content?: string; title?: string; category?: string },
  ) {
    if (!dto.content?.trim()) {
      throw new BadRequestException('Nội dung bài viết không được để trống');
    }

    const category =
      dto.category && (CATEGORIES as readonly string[]).includes(dto.category)
        ? dto.category
        : DEFAULT_CATEGORY;

    const post = await this.prisma.post.create({
      data: {
        userId,
        title: dto.title ?? null,
        content: dto.content.trim(),
        category,
        likeCount: 0,
      },
    });
    return { ok: true, post };
  }

  async getPostDetail(userId: number, postId: number) {
    const [post, camXuc] = await Promise.all([
      this.prisma.post.findUnique({
        where: { id: postId },
        include: {
          user: { select: { id: true, name: true, avatar: true } },
          _count: { select: { comments: true } },
        },
      }),
      this.demCamXucBai([postId], userId),
    ]);
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');

    return {
      ok: true,
      post: this.mapPost(post, post.user, camXuc.get(post.id)),
    };
  }

  async updatePost(
    userId: number,
    isAdmin: boolean,
    postId: number,
    dto: { content?: string; title?: string; category?: string },
  ) {
    const post = await this.requirePostOwnership(userId, isAdmin, postId);

    const data: Prisma.PostUpdateInput = {};
    if (dto.content !== undefined) {
      if (!dto.content.trim()) {
        throw new BadRequestException('Nội dung bài viết không được để trống');
      }
      data.content = dto.content.trim();
    }
    if (dto.title !== undefined) data.title = dto.title;
    if (
      dto.category &&
      (CATEGORIES as readonly string[]).includes(dto.category)
    ) {
      data.category = dto.category;
    }

    const updated = await this.prisma.post.update({
      where: { id: post.id },
      data,
    });
    return { ok: true, post: updated };
  }

  async deletePost(userId: number, isAdmin: boolean, postId: number) {
    const post = await this.requirePostOwnership(userId, isAdmin, postId);

    await this.prisma.$transaction(async (tx) => {
      await tx.commentReaction.deleteMany({
        where: { comment: { postId: post.id } },
      });
      await tx.comment.deleteMany({ where: { postId: post.id } });
      await tx.postReaction.deleteMany({ where: { postId: post.id } });
      await tx.post.delete({ where: { id: post.id } });
    }, TX_OPTIONS);

    return { ok: true };
  }

  async togglePostReaction(userId: number, postId: number, type: string) {
    if (!(REACTION_TYPES as readonly string[]).includes(type)) {
      throw new BadRequestException('Loại cảm xúc không hợp lệ');
    }

    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.postReaction.findUnique({
        where: { userId_postId: { userId, postId } },
      });

      let myReaction: string | null = type;
      if (existing?.type === type) {
        await tx.postReaction.delete({
          where: { userId_postId: { userId, postId } },
        });
        myReaction = null;
      } else if (existing) {
        await tx.postReaction.update({
          where: { userId_postId: { userId, postId } },
          data: { type },
        });
      } else {
        await tx.postReaction.create({ data: { userId, postId, type } });
      }

      const likeCount = await tx.postReaction.count({ where: { postId } });
      await tx.post.update({ where: { id: postId }, data: { likeCount } });

      const reactions = await tx.postReaction.groupBy({
        by: ['type'],
        where: { postId },
        _count: { type: true },
      });

      return {
        ok: true,
        my_reaction: myReaction,
        like_count: likeCount,
        reactions: Object.fromEntries(
          reactions.map((r) => [r.type, r._count.type]),
        ),
      };
    }, TX_OPTIONS);
  }

  async toggleCommentReaction(userId: number, commentId: number, type: string) {
    if (!(REACTION_TYPES as readonly string[]).includes(type)) {
      throw new BadRequestException('Loại cảm xúc không hợp lệ');
    }

    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });
    if (!comment) throw new NotFoundException('Không tìm thấy bình luận');

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.commentReaction.findUnique({
        where: { commentId_userId: { commentId, userId } },
      });

      let myReaction: string | null = type;
      if (existing?.type === type) {
        await tx.commentReaction.delete({
          where: { commentId_userId: { commentId, userId } },
        });
        myReaction = null;
      } else if (existing) {
        await tx.commentReaction.update({
          where: { commentId_userId: { commentId, userId } },
          data: { type },
        });
      } else {
        await tx.commentReaction.create({ data: { userId, commentId, type } });
      }

      const reactions = await tx.commentReaction.groupBy({
        by: ['type'],
        where: { commentId },
        _count: { type: true },
      });

      return {
        ok: true,
        my_reaction: myReaction,
        reactions: Object.fromEntries(
          reactions.map((r) => [r.type, r._count.type]),
        ),
      };
    }, TX_OPTIONS);
  }

  async listComments(userId: number, postId: number, page = 1) {
    const skip = (Math.max(1, page) - 1) * PAGE_SIZE;

    const [total, roots] = await Promise.all([
      this.prisma.comment.count({
        where: { postId, parentCommentId: null },
      }),
      this.prisma.comment.findMany({
        where: { postId, parentCommentId: null },
        orderBy: { createdAt: 'asc' },
        skip,
        take: PAGE_SIZE,
      }),
    ]);

    const replies = roots.length
      ? await this.prisma.comment.findMany({
          where: { parentCommentId: { in: roots.map((r) => r.id) } },
          orderBy: { createdAt: 'asc' },
          take: MAX_REPLIES_PER_PAGE,
        })
      : [];

    const tatCa = [...roots, ...replies];
    const [tacGia, camXuc] = await Promise.all([
      this.layTacGia(tatCa.map((c) => c.userId)),
      this.demCamXucBinhLuan(
        tatCa.map((c) => c.id),
        userId,
      ),
    ]);

    return {
      ok: true,
      total,
      page: Math.max(1, page),
      replies_truncated: replies.length >= MAX_REPLIES_PER_PAGE,
      comments: roots.map((r) => ({
        ...this.mapComment(r, tacGia.get(r.userId), camXuc.get(r.id)),
        replies: replies
          .filter((x) => x.parentCommentId === r.id)
          .map((x) =>
            this.mapComment(x, tacGia.get(x.userId), camXuc.get(x.id)),
          ),
      })),
    };
  }

  async createComment(
    userId: number,
    postId: number,
    dto: { content?: string; parent_comment_id?: number },
  ) {
    if (!dto.content?.trim()) {
      throw new BadRequestException('Nội dung bình luận không được để trống');
    }

    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');

    let parent: {
      id: number;
      userId: number;
      parentCommentId: number | null;
      postId: number;
    } | null = null;
    if (dto.parent_comment_id) {
      parent = await this.prisma.comment.findUnique({
        where: { id: dto.parent_comment_id },
        select: { id: true, userId: true, parentCommentId: true, postId: true },
      });
      if (!parent || parent.id === undefined) {
        throw new NotFoundException('Không tìm thấy bình luận cha');
      }
      if (parent.postId !== postId) {
        throw new BadRequestException('Bình luận cha không thuộc bài viết này');
      }
      if (parent.parentCommentId !== null) {
        throw new BadRequestException('Chỉ hỗ trợ trả lời 1 cấp');
      }
    }

    const comment = await this.prisma.$transaction(async (tx) => {
      return tx.comment.create({
        data: {
          userId,
          postId,
          parentCommentId: parent?.id ?? null,
          content: dto.content!.trim(),
        },
      });
    }, TX_OPTIONS);

    await this.notifyMentions({
      actorId: userId,
      postId,
      postOwnerId: post.userId,
      commentId: comment.id,
      content: comment.content ?? '',
      parentOwnerId: parent?.userId ?? null,
    });

    return { ok: true, comment };
  }

  async updateComment(
    userId: number,
    isAdmin: boolean,
    commentId: number,
    content?: string,
  ) {
    const comment = await this.requireCommentOwnership(
      userId,
      isAdmin,
      commentId,
    );
    if (!content?.trim()) {
      throw new BadRequestException('Nội dung bình luận không được để trống');
    }

    const updated = await this.prisma.comment.update({
      where: { id: comment.id },
      data: { content: content.trim() },
    });
    return { ok: true, comment: updated };
  }

  async deleteComment(userId: number, isAdmin: boolean, commentId: number) {
    const comment = await this.requireCommentOwnership(
      userId,
      isAdmin,
      commentId,
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.commentReaction.deleteMany({
        where: {
          comment: {
            OR: [{ id: comment.id }, { parentCommentId: comment.id }],
          },
        },
      });
      await tx.comment.deleteMany({ where: { parentCommentId: comment.id } });
      await tx.comment.delete({ where: { id: comment.id } });
    }, TX_OPTIONS);

    return { ok: true };
  }

  private async notifyMentions(ctx: {
    actorId: number;
    postId: number;
    postOwnerId: number;
    commentId: number;
    content: string;
    parentOwnerId: number | null;
  }) {
    const notified = new Set<number>([ctx.actorId]);

    if (ctx.parentOwnerId && !notified.has(ctx.parentOwnerId)) {
      await this.notifications.notify({
        userId: ctx.parentOwnerId,
        type: 'comment_reply',
        title: '1 trả lời mới cho bình luận của bạn',
        refType: 'post',
        refId: ctx.postId,
      });
      notified.add(ctx.parentOwnerId);
    }

    const participants = await this.prisma.comment.findMany({
      where: { postId: ctx.postId },
      select: { user: { select: { id: true, name: true } } },
      distinct: ['userId'],
    });

    for (const p of participants) {
      const u = p.user;
      if (notified.has(u.id) || !u.name) continue;
      if (!isNameMentioned(ctx.content, u.name)) continue;

      await this.notifications.notify({
        userId: u.id,
        type: 'mention',
        title: '1 lượt nhắc đến bạn',
        refType: 'post',
        refId: ctx.postId,
      });
      notified.add(u.id);
    }

    if (!notified.has(ctx.postOwnerId)) {
      await this.notifications.notify({
        userId: ctx.postOwnerId,
        type: 'post_comment',
        title: '1 bình luận mới trong bài viết của bạn',
        refType: 'post',
        refId: ctx.postId,
      });
    }
  }

  private async requirePostOwnership(
    userId: number,
    isAdmin: boolean,
    postId: number,
  ) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Không tìm thấy bài viết');
    if (post.userId !== userId && !isAdmin) {
      throw new ForbiddenException('Không có quyền thao tác với bài viết này');
    }
    return post;
  }

  private async requireCommentOwnership(
    userId: number,
    isAdmin: boolean,
    commentId: number,
  ) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });
    if (!comment) throw new NotFoundException('Không tìm thấy bình luận');
    if (comment.userId !== userId && !isAdmin) {
      throw new ForbiddenException('Không có quyền thao tác với bình luận này');
    }
    return comment;
  }

  private async demCamXucBai(
    ids: number[],
    userId: number,
  ): Promise<Map<number, CamXuc>> {
    if (!ids.length) return new Map();
    const [dem, cuaToi] = await Promise.all([
      this.prisma.postReaction.groupBy({
        by: ['postId', 'type'],
        where: { postId: { in: ids } },
        _count: { _all: true },
      }),
      this.prisma.postReaction.findMany({
        where: { userId, postId: { in: ids } },
        select: { postId: true, type: true },
      }),
    ]);
    return gopCamXuc(
      ids,
      dem.map((d) => ({ id: d.postId, type: d.type, n: d._count._all })),
      cuaToi.map((m) => ({ id: m.postId, type: m.type })),
    );
  }

  private async layTacGia(ids: number[]): Promise<Map<number, TacGia>> {
    if (!ids.length) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, name: true, avatar: true },
    });
    return new Map(users.map((u) => [u.id, u]));
  }

  private async demCamXucBinhLuan(
    ids: number[],
    userId: number,
  ): Promise<Map<number, CamXuc>> {
    if (!ids.length) return new Map();
    const [dem, cuaToi] = await Promise.all([
      this.prisma.commentReaction.groupBy({
        by: ['commentId', 'type'],
        where: { commentId: { in: ids } },
        _count: { _all: true },
      }),
      this.prisma.commentReaction.findMany({
        where: { userId, commentId: { in: ids } },
        select: { commentId: true, type: true },
      }),
    ]);
    return gopCamXuc(
      ids,
      dem.map((d) => ({ id: d.commentId, type: d.type, n: d._count._all })),
      cuaToi.map((m) => ({ id: m.commentId, type: m.type })),
    );
  }

  private mapPost(
    p: {
      id: number;
      title: string | null;
      content: string | null;
      category: string | null;
      likeCount: number;
      createdAt: Date;
      _count: { comments: number };
    },
    author: TacGia | undefined,
    cx: CamXuc | undefined,
  ) {
    return {
      id: p.id,
      title: p.title,
      content: p.content,
      category: p.category,
      likeCount: p.likeCount,
      createdAt: p.createdAt,
      author: author ?? null,
      reactions: cx?.reactions ?? {},
      my_reaction: cx?.my ?? null,
      comment_count: p._count.comments,
    };
  }

  private mapComment(
    c: {
      id: number;
      parentCommentId: number | null;
      content: string | null;
      createdAt: Date;
    },
    author: TacGia | undefined,
    cx: CamXuc | undefined,
  ) {
    return {
      id: c.id,
      content: c.content,
      createdAt: c.createdAt,
      parentCommentId: c.parentCommentId,
      author: author ?? null,
      reactions: cx?.reactions ?? {},
      my_reaction: cx?.my ?? null,
    };
  }
}
