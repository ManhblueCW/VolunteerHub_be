import { ForbiddenException, Injectable } from '@nestjs/common';
import { CommentDto, CreatePost } from './dto';
import { PostMediaType } from '@prisma/client';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { PrismaService } from '@prisma/prisma.service';

@Injectable()
export class PostService {
  constructor (private prismaService: PrismaService) {}

  async getPostsByEvent (eventId: number) {
    return this.prismaService.post.findMany({
      where: { event_id: eventId },
      include: {
        media: true,
        comments: true,
        likes: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }

  async create (userId: number, req: CreatePost) {
    try {
      const data = {
        event_id: req.event_id,
        user_id: userId,
        content: req.content,
        media: req.media?.length
          ? {
              create: req.media.map((m) => ({
                file_url: m.file_url,
                file_type: m.file_type ?? PostMediaType.IMAGE,
              })),
            }
          : undefined, // no media, skip
      };
      return await this.prismaService.post.create({
        data,
        include: { media: true },
      });
    } catch (error) {
      throw `Error when create post: ${error}`;
    }
  }

  async like (postId: number, userId: number) {
    try {
      return await this.prismaService.like.create({
        data: { post_id: postId, user_id: userId },
      });
    } catch (error) {
      if (error instanceof PrismaClientKnownRequestError)
        if (error.code === 'P2002') {
          throw new ForbiddenException(
            `User ${userId} already liked this post.`,
          );
        }
      throw error;
    }
  }

  async dislike (postId: number, userId: number) {
    return await this.prismaService.like.deleteMany({
      where: { post_id: postId, user_id: userId },
    });
  }

  async comment (postId: number, userId: number, req: CommentDto) {
    try {
      const { content, parent_id } = req;
      const data = {
        post_id: postId,
        user_id: userId,
        content,
        parent_id,
      };
      return await this.prismaService.comment.create({ data });
    } catch (error) {
      throw `Error when comment: ${error}`;
    }
  }

  async getComments (postId: number) {
    return this.prismaService.post.findFirst({
      where: { id: postId },
      include: {
        comments: true,
      },
      orderBy: { created_at: 'desc' },
    });
  }
}
