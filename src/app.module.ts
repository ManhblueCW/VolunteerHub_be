import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '@prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UserModule } from './user/user.module';
import { EventModule } from './event/event.module';
import { PostModule } from './post/post.module';
import { EventRegistrationModule } from "./event-registration/event-registration.module";
import { ExportModule } from './export/export.module';
import { MailerModule } from '@nestjs-modules/mailer';
import { join } from 'path';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/dist/adapters/handlebars.adapter';
import {NotificationModule} from "./notification/notification.module";

@Module({
    imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        MailerModule.forRoot({
            transport: {
                host: 'smtp.gmx.com',
                port: 587,
                secure: false,
                auth: {
                    user: process.env.MAIL_USER,
                    pass: process.env.MAIL_PASS,
                },
            },
            defaults: {
                from: `"Volunteer Hub" <${process.env.MAIL_USER}>`,
            },
            template: {
                dir: join(__dirname, 'templates'),
                adapter: new HandlebarsAdapter(),
                options: { strict: true },
            },
        }),
        PrismaModule,
        AuthModule,
        UserModule,
        EventModule,
        PostModule,
        EventRegistrationModule,
        ExportModule,
        NotificationModule,
    ],
})
export class AppModule { }
