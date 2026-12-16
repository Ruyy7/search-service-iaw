import { NestFactory } from '@nestjs/core';
import { existsSync } from 'node:fs';
import { CrawlerModule } from './app.module.js';

if (existsSync('.env')) process.loadEnvFile();
const app = await NestFactory.createApplicationContext(CrawlerModule);
app.enableShutdownHooks();
