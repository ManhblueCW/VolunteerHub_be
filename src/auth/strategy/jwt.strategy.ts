import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '@prisma/prisma.service';
import { Role } from '@prisma/client';
import { Request } from 'express';

type JwtPayload = {
    sub: number;
    email: string;
    azp: Role;
    type: 'access' | 'refresh';
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(config: ConfigService, private prisma: PrismaService) {
        super({
            jwtFromRequest: ExtractJwt.fromExtractors([
                ExtractJwt.fromAuthHeaderAsBearerToken(),
                (req: Request) => req?.cookies?.refresh_token,
            ]),
            ignoreExpiration: false,
            secretOrKey: config.get<string>('JWT_SECRET') || 'defaultSecret',
        });
    }

    async validate(payload: JwtPayload) {
        try {
            if (!payload?.type) {
                throw new UnauthorizedException('Invalid token type.');
            }

            // refresh_token
            if (payload.type === 'refresh') {
                return { sub: payload.sub, email: payload.email, type: 'refresh' };
            }

            // access_token
            const user = await this.prisma.user.findUnique({
                where: { id: payload.sub },
                select: { id: true, email: true, role: true },
            });

            if (!user) {
                throw new NotFoundException('User not found.');
            }

            return { ...user, type: 'access' };
        } catch (error) {
            throw new UnauthorizedException(`Token validation failed: ${error}`);
        }
    }
}