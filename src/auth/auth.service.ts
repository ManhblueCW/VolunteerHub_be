import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { SigninDto, SignupDto } from './dto';
import * as argon from 'argon2';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { JwtService } from '@nestjs/jwt';
import { Request, Response } from 'express';

const ACCESS_TOKEN_TTL = '15s'
const REFRESH_TOKEN_TTL = 14 * 24 * 3600 * 1000; // 14d

@Injectable()
export class AuthService {
    constructor(private prismaService: PrismaService, private jwtService: JwtService) { }

    async signup(signupDto: SignupDto) {
        try {
            const hashed_password = await argon.hash(signupDto.password);
            const newUser = await this.prismaService.user.create({
                data: {
                    email: signupDto.email,
                    name: signupDto.name,
                    hashed_password
                },
                select: {
                    id: true,
                    email: true,
                    created_at: true
                }
            });
            return newUser;
        } catch (error) {
            if (error instanceof PrismaClientKnownRequestError) {
                if (error.code === 'P2002') {
                    throw new ForbiddenException('Email already used.');
                }
            }
            throw error;
        }
    }
    async signin(signinDto: SigninDto, res: Response) {
        try {
            const user = await this.prismaService.user.findUnique({
                where: {
                    email: signinDto.email
                }
            });

            if (!user) {
                throw new UnauthorizedException('Invalid credentials.');
            }

            const passwdMatched = await argon.verify(user.hashed_password, signinDto.password);
            if (!passwdMatched) {
                throw new UnauthorizedException('Invalid credentials.');
            }

            const payload = { sub: user.id, email: user.email, azp: user.role };
            const access_token = await this.jwtService.signAsync(
                { ...payload, type: 'access' },
                { expiresIn: ACCESS_TOKEN_TTL },
            );
            const refresh_token = await this.jwtService.signAsync(
                { ...payload, type: 'refresh' },
                { expiresIn: REFRESH_TOKEN_TTL },
            );

            const hashed_refresh_token = await argon.hash(refresh_token);
            await this.prismaService.user.update({
                where: { id: user.id },
                data: { hashed_refresh_token }
            });

            res.cookie('refresh_token', refresh_token, {
                httpOnly: true,
                secure: true,
                sameSite: 'none',
                maxAge: REFRESH_TOKEN_TTL,
            });

            return { access_token };
        } catch (error) {
            throw `Error when sign-in ${error}`;
        }
    }
    async signout(userId: number, res: Response) {
        try {
            await this.prismaService.user.update({
                where: { id: userId },
                data: { hashed_refresh_token: null },
            });
            res.clearCookie('refresh_token');
            return { message: 'Signed out successfully' };
        } catch (error) {
            throw `Error when sign-out ${error}`;
        }
    }
    async refresh(req: Request) {
        const refresh_token = req.cookies?.refresh_token;
        if (!refresh_token) {
            throw new UnauthorizedException('Missing refresh token');
        }

        try {
            const payload = await this.jwtService.verifyAsync(refresh_token);
            const user = await this.prismaService.user.findUnique({ where: { id: payload.sub } });
            if (!user || !user.hashed_refresh_token) throw new UnauthorizedException('User or token not found.');

            const valid = await argon.verify(user.hashed_refresh_token, refresh_token);
            if (!valid) throw new UnauthorizedException('Invalid refresh token');

            const access_token = await this.jwtService.signAsync(
                { sub: user.id, email: user.email, azp: user.role, type: 'access'},
                { expiresIn: ACCESS_TOKEN_TTL },
            );
            return { access_token };
        } catch (error) {
            throw error;
        }
    }
}
