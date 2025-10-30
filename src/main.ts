import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import * as cookieParser from 'cookie-parser';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    const configService = app.get(ConfigService);

    // Global prefix
    app.setGlobalPrefix('api');

    // Validation pipe: whitelist + transform
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

    // Get cookie from request
    app.use(cookieParser());

    // Swagger setup
    const swaggerConfig = new DocumentBuilder()
        .setTitle('VolunteerHub API')
        .setDescription('API for volunteer registration system')
        .setVersion('1.0')
        .addBearerAuth()
        .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);

    const port = configService.get<number>('PORT') || 3001;
    await app.listen(port);

    console.log(`Server started on http://localhost:${port}`);
}

bootstrap();
