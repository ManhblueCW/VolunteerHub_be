import { Injectable } from '@nestjs/common';
import { MailerService } from '@nestjs-modules/mailer';
import { PrismaService } from '@prisma/prisma.service';

@Injectable()
export class MailService {
  constructor (
    private readonly mailerService: MailerService,
    private readonly prismaService: PrismaService,
  ) {}

  async sendResetPasswordEmail (email: string, token: string) {
    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;

    try {
      const user = await this.prismaService.user.findFirst({
        where: { email },
      });

      await this.mailerService.sendMail({
        to: email,
        subject: 'Đặt lại mật khẩu - Volunteer Hub',
        template: 'reset-password',
        context: {
          name: `${user?.name}`,
          resetUrl,
          expiryMins: 5,
        },
      });

      console.log(`Reset password email sent to: ${email}`);
    } catch (error) {
      console.error('Failed to send email:', error);
      throw new Error('Failed to send reset password email');
    }
  }
}
