import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: ['http://localhost:4200', 'http://127.0.0.1:4200'],
    credentials: false,
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('WorldPulse Alerting API')
    .setDescription(
      'World Event Alerting Platform — pluggable channels, dry-run rule matching, and admin operations.',
    )
    .setVersion('1.0')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`WorldPulse API listening on http://localhost:${port}/api (Swagger: /api/docs)`);
}

bootstrap();
