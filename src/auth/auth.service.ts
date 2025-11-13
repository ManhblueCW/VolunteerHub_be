import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { ResetPasswordDto, SigninDto, SignupDto } from './dto';
import * as argon from 'argon2';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { JwtService } from '@nestjs/jwt';
import { Request, Response } from 'express';
import { UserService } from 'src/user/user.service';
import { v4 as uuid } from 'uuid';
import { MailerService } from '@nestjs-modules/mailer';
import { UserStatus } from '@prisma/client';

const ACCESS_TOKEN_TTL = '10m'
const REFRESH_TOKEN_TTL = 14 * 24 * 3600 * 1000; // 14d
const ACCESS_TOKEN_AGE = 10 * 60 * 1000; // 10m

@Injectable()
export class AuthService {
    constructor(private prismaService: PrismaService, private jwtService: JwtService, private userService: UserService, private mailerService: MailerService) { }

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
        const user = await this.prismaService.user.findUnique({
            where: {
                email: signinDto.email
            }
        });

        if (!user) {
            throw new UnauthorizedException('Invalid credentials.');
        }

        if (user.status === UserStatus.LOCKED) {
            throw new ForbiddenException('You banned =))');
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
            secure: false,
            sameSite: 'lax',
            maxAge: REFRESH_TOKEN_TTL,
        });

        res.cookie('access_token', access_token, {
            httpOnly: true,
            secure: false,       
            sameSite: 'lax',
            maxAge: ACCESS_TOKEN_AGE,
        });

        return { access_token };
    }
    async signout(userId: number, res: Response) {
        try {
            await this.prismaService.user.update({
                where: { id: userId },
                data: { hashed_refresh_token: null },
            });
            res.clearCookie('refresh_token');
            res.clearCookie('access_token');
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
                { sub: user.id, email: user.email, azp: user.role, type: 'access' },
                { expiresIn: ACCESS_TOKEN_TTL },
            );
            return { access_token };
        } catch (error) {
            throw error;
        }
    }
    async forgotPassword(email: string) {
        try {
            const user = await this.userService.findByEmail(email);
            if (!user) throw new NotFoundException('User not found');
            const token = uuid();
            await this.userService.saveResetToken(user.id, token);
            await this.mailerService.sendMail({
                to: email,
                subject: 'Reset password Request',
                template: './reset-password',
                context: {
                    resetUrl: `https://app.com/reset-password?token=${token}`, // frontend
                },
            });
            return { message: `your token: ${token}` }; // xóa khi deploy
        } catch (error) {
            throw error;
        }
    }
    async resetPassword(dto: ResetPasswordDto) {
        const user = await this.userService.findByResetToken(dto.token);
        if (!user) {
            throw new BadRequestException('Invalid token.');
        }
        const hashed_password = await argon.hash(dto.newPassword);
        await this.userService.updatePassword(user.id, hashed_password);
    }
}
