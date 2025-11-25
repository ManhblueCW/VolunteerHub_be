import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AccessTokenGuard } from 'src/common/guards';
import { CommentDto, CreatePost } from './dto';
import { PostService } from './post.service';
import { GetUser } from 'src/common/decorators';

@UseGuards(AccessTokenGuard)
@ApiBearerAuth()
@Controller('posts')
export class PostController {
  constructor (private readonly postService: PostService) {}

  @Get()
  async getPosts (@Query('event_id', ParseIntPipe) eventId: number) {
    return await this.postService.getPostsByEvent(eventId);
  }

  @Post()
  async create (@GetUser('id') userId: number, @Body() body: CreatePost) {
    // let front-end upload media, receive file_url and file_type only
    return await this.postService.create(userId, body);
  }

  @Post(':id/like')
  async like (
    @Param('id', ParseIntPipe) postId: number,
    @GetUser('id') userId: number,
  ) {
    return await this.postService.like(postId, userId);
  }

  @Delete(':id/like')
  async dislike (
    @Param('id', ParseIntPipe) postId: number,
    @GetUser('id') userId: number,
  ) {
    return await this.postService.dislike(postId, userId);
  }

  @Post(':id/comment')
  async comment (
    @Param('id', ParseIntPipe) postId: number,
    @GetUser('id') userId: number,
    @Body() body: CommentDto,
  ) {
    return await this.postService.comment(postId, userId, body);
  }

  @Get(':id/comments')
  async getComments (@Param('id', ParseIntPipe) postId: number) {
    return await this.postService.getComments(postId);
  }
}
