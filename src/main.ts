import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ConfigService } from '@nestjs/config';
import cookieParser = require('cookie-parser');

async function bootstrap () {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  // Global prefix
  app.setGlobalPrefix('api');

  // CORS configuration based on NODE_ENV
  const corsOptions = {
    origin:
      process.env.NODE_ENV === 'production'
        ? [
            'https://your-production-domain.com',
            'https://www.your-production-domain.com',
          ]
        : [
            'http://localhost:3000',
            'http://127.0.0.1:3000',
            'http://localhost:5173',
            'http://localhost:8080',
          ],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    credentials: true,
  };

  app.enableCors(corsOptions);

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
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const port = configService.get<number>('PORT') || 3001;
  await app.listen(port);

  console.log(`Server started on http://localhost:${port}`);
}

bootstrap();
