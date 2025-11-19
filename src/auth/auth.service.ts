import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { ResetPasswordDto, SigninDto, SignupDto } from './dto';
import * as argon from 'argon2';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { JwtService } from '@nestjs/jwt';
import { Request, Response } from 'express';
import { UserService } from 'src/user/user.service';
import { v4 as uuid } from 'uuid';
import { MailerService } from '@nestjs-modules/mailer';
import { Role, UserStatus } from '@prisma/client';

const ACCESS_TOKEN_TTL = '10m';
const REFRESH_TOKEN_TTL = 14 * 24 * 3600 * 1000; // 14d
const ACCESS_TOKEN_AGE = 10 * 60 * 1000; // 10m

@Injectable()
export class AuthService {
  constructor (
    private prismaService: PrismaService,
    private jwtService: JwtService,
    private userService: UserService,
    private mailerService: MailerService,
  ) {}

  async signup (signupDto: SignupDto) {
    try {
      const hashed_password = await argon.hash(signupDto.password);
      const newUser = await this.prismaService.user.create({
        data: {
          email: signupDto.email,
          name: signupDto.name,
          hashed_password,
          ...(signupDto.role && { role: signupDto.role }),
        },
        select: {
          id: true,
          email: true,
          created_at: true,
          role: true,
        },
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

  async signin (signinDto: SigninDto, res: Response) {
    const user = await this.prismaService.user.findUnique({
      where: {
        email: signinDto.email,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    if (user.status === UserStatus.LOCKED) {
      throw new ForbiddenException('You banned =))');
    }

    const passwdMatched = await argon.verify(
      user.hashed_password,
      signinDto.password,
    );
    if (!passwdMatched) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    const payload = { sub: user.id, email: user.email, azp: user.role };
    const accessToken = await this.jwtService.signAsync(
      { ...payload },
      { expiresIn: ACCESS_TOKEN_TTL },
    );
    const refreshToken = uuid();
    await this.prismaService.session.create({
      data: {
        user_id: user.id,
        refresh_token: refreshToken,
        expires_at: new Date(Date.now() + REFRESH_TOKEN_TTL),
      },
    });
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      maxAge: REFRESH_TOKEN_TTL,
    });

    return { accessToken };
  }

  async signout (req: Request, res: Response) {
    try {
      const refreshToken = req.cookies?.refreshToken;
      if (refreshToken) {
        await this.prismaService.session.deleteMany({
          where: {
            refresh_token: refreshToken,
          },
        });
        res.clearCookie('refreshToken');
      }
      return { message: 'Signed out successfully' };
    } catch (error) {
      throw `Error when sign-out ${error}`;
    }
  }

  async refresh (req: Request) {
    try {
      const refreshToken = req.cookies?.refreshToken;
      const session = await this.prismaService.session.findUnique({
        where: { refresh_token: refreshToken },
      });
      if (!session) {
        throw new ForbiddenException('Refresh token not found');
      }
      if (session.expires_at < new Date()) {
        throw new ForbiddenException('Expired refresh token');
      }
      const user = await this.prismaService.user.findUnique({
        where: { id: session.user_id },
      });
      if (!user) {
        throw new ForbiddenException('Invalid refresh token');
      }
      const accessToken = await this.jwtService.signAsync(
        {
          sub: user.id,
          email: user.email,
          azp: user.role,
        },
        { expiresIn: ACCESS_TOKEN_TTL },
      );
      return { accessToken };
    } catch (error) {
      console.error(error);
    }
  }

  async forgotPassword (email: string) {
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

  async resetPassword (dto: ResetPasswordDto) {
    const user = await this.userService.findByResetToken(dto.token);
    if (!user) {
      throw new BadRequestException('Invalid token.');
    }
    const hashed_password = await argon.hash(dto.newPassword);
    await this.userService.updatePassword(user.id, hashed_password);
  }
}
