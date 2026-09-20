import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { AppModule } from './app.module';

const certDir = path.resolve(__dirname, '../../../certs');
const uploadRoot = path.resolve(process.cwd(), 'uploads');

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    httpsOptions: {
      key: fs.readFileSync(path.join(certDir, 'localhost+2-key.pem')),
      cert: fs.readFileSync(path.join(certDir, 'localhost+2.pem')),
    },
  });

  app.setGlobalPrefix('api');
  // Use the dto validation pipes
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? 'https://localhost:5173',
    credentials: true,
  });

  // Event photos are served outside the /api prefix as plain static files,
  // where the filenames are random
  fs.mkdirSync(uploadRoot, { recursive: true });
  app.useStaticAssets(uploadRoot, { prefix: '/uploads/', index: false, maxAge: '7d' });

  SwaggerModule.setup(
    'api/docs',
    app,
    SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('TEDI API').setVersion('1.0').addBearerAuth().build(),
    ),
  );

  await app.listen(Number(process.env.PORT ?? 3030));
  console.log(`API -> https://localhost:${process.env.PORT ?? 3030}/api`);
}
void bootstrap();