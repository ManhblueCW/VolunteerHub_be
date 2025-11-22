import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor (configService: ConfigService) {
    super({
      datasources: {
        db: {
          url: configService.get<string>('DATABASE_URL'),
        },
      },
    });
  }

  // Consider remove when deploy for fast startup because Prisma: lazy-connect
  async onModuleInit () {
    await this.$connect();
    this.setupSessionCleanup();
    console.log('Prisma connected');
  }

  async onModuleDestroy () {
    await this.$disconnect();
    console.log('Prisma disconnected');
  }
  private setupSessionCleanup () {
    // Clean expired sessions every hour
    setInterval(async () => {
      try {
        const result = await this.session.deleteMany({
          where: {
            expires_at: {
              lt: new Date(),
            },
          },
        });

        if (result.count > 0) {
          console.log(`Cleaned ${result.count} expired sessions`);
        }
      } catch (error) {
        console.error('Session cleanup error:', error);
      }
    }, 60 * 60 * 1000); // 1 hour

    // Run immediately on startup
    this.cleanExpiredSessions();
  }

  async cleanExpiredSessions () {
    try {
      const result = await this.session.deleteMany({
        where: {
          expires_at: {
            lt: new Date(),
          },
        },
      });

      console.log(`Cleaned ${result.count} expired sessions on startup`);
    } catch (error) {
      console.error('Initial session cleanup error:', error);
    }
  }
}
