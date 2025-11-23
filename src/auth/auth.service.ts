import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import {
  ForgotPasswordDto,
  ResetPasswordDto,
  SigninDto,
  SignupDto,
} from './dto';
import * as argon from 'argon2';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
import { JwtService } from '@nestjs/jwt';
import { Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { Role, UserStatus } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { MailService } from 'src/services/mail.service';

const ACCESS_TOKEN_TTL = '10m';
const REFRESH_TOKEN_TTL = 14 * 24 * 3600 * 1000; // 14d
const ACCESS_TOKEN_AGE = 10 * 60 * 1000; // 10m
const RESET_TOKEN_TTL = 5 * 60 * 1000; // 5m

@Injectable()
export class AuthService {
  constructor (
    private prismaService: PrismaService,
    private jwtService: JwtService,
    private mailService: MailService,
    private configService: ConfigService,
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
      sameSite: 'lax',
      maxAge: REFRESH_TOKEN_TTL,
    });

    res.cookie('accessToken', accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: ACCESS_TOKEN_AGE,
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
        res.clearCookie('accessToken');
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

  async forgotPassword (dto: ForgotPasswordDto) {
    const user = await this.prismaService.user.findUnique({
      where: { email: dto.email },
    });

    if (!user) {
      return { success: true };
    }

    const resetToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        azp: user.role,
      },
      {
        secret: this.configService.get('JWT_SECRET'),
        expiresIn: '5m',
      },
    );

    // Send email
    await this.mailService.sendResetPasswordEmail(user.email, resetToken);

    await this.prismaService.session.create({
      data: {
        user_id: user.id,
        refresh_token: resetToken,
        expires_at: new Date(Date.now() + RESET_TOKEN_TTL),
      },
    });

    return { success: true };
  }

  async resetPassword (dto: ResetPasswordDto) {
    try {
      const payload = await this.jwtService.verifyAsync(dto.token, {
        secret: this.configService.get('JWT_SECRET'),
      });

      const session = await this.prismaService.session.findFirst({
        where: {
          refresh_token: dto.token,
        },
      });

      if (!session) {
        throw new ForbiddenException('Invalid or expired token');
      }

      const user = await this.prismaService.user.findFirst({
        where: { id: session.user_id },
      });

      if (!user) {
        throw new BadRequestException(
          'Valid token found, but no corresponding user exists',
        );
      }

      // Update password
      const hashedPassword = await argon.hash(dto.newPassword);
      await this.prismaService.user.update({
        where: { id: user.id },
        data: {
          hashed_password: hashedPassword,
        },
      });

      // Invalidate all existing sessions
      await this.prismaService.session.deleteMany({
        where: { user_id: user.id },
      });

      return { success: true };
    } catch (error) {
      console.error(error);
      throw error;
    }
  }
}
