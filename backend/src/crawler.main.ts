import { NestFactory } from '@nestjs/core';
import { existsSync } from 'node:fs';
import net from 'node:net';
import { CrawlerModule } from './app.module.js';

// Node espera solo 250 ms por intento de conexión: en servidores lentos o sin IPv6 sale ETIMEDOUT hacia Auth0 o los sitios a crawlear.
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);

if (existsSync('.env')) process.loadEnvFile();
const app = await NestFactory.createApplicationContext(CrawlerModule);
app.enableShutdownHooks();
