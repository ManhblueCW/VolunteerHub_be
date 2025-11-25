import { Injectable, NotFoundException } from '@nestjs/common';
import { User, UserStatus } from '@prisma/client';
import { PrismaService } from '@prisma/prisma.service';

@Injectable()
export class UserService {
  constructor (private readonly prisma: PrismaService) {}

  async findByEmail (email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async getProfile (id: number) {
    const user = this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        created_at: true,
        status: true,
      },
    });
    return user;
  }

  async getName (id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { name: true },
    });
    return user;
  }

  async status (id: number) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found.');
    }
    const status =
      user.status === UserStatus.ACTIVE ? UserStatus.LOCKED : UserStatus.ACTIVE;
    return await this.prisma.user.update({
      where: { id },
      data: { status },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
      },
    });
  }
}
