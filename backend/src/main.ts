import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';
import { auth } from 'express-oauth2-jwt-bearer';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import net from 'node:net';
import { AppModule } from './app.module.js';

// Node espera solo 250 ms por intento de conexión: en servidores lentos o sin IPv6 sale ETIMEDOUT hacia Auth0 o los sitios a crawlear.
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);

/** En producción la api también sirve el build de Angular (copiado a ./public). */
function serveFrontend(app: NestExpressApplication) {
  const dir = join(import.meta.dirname, '..', 'public');
  if (!existsSync(dir)) return;
  app.useStaticAssets(dir);
  app.use((req: Request, res: Response, next: NextFunction) =>
    req.method === 'GET' && !/^\/(api|search)\b/i.test(req.path) && req.accepts('html')
      ? res.sendFile(join(dir, 'index.html'))
      : next(),
  );
}

if (existsSync('.env')) process.loadEnvFile();
const { AUTH0_DOMAIN, AUTH0_AUDIENCE, PORT } = process.env;
if (!AUTH0_DOMAIN || !AUTH0_AUDIENCE) throw new Error('Faltan AUTH0_DOMAIN y/o AUTH0_AUDIENCE');

// Si el api no llega a Auth0 todas las llamadas fallan con un mensaje genérico: acá queda la causa real en el log.
const discovery = `https://${AUTH0_DOMAIN}/.well-known/openid-configuration`;
await fetch(discovery, { signal: AbortSignal.timeout(5000) }).then(
  (res) => console.log(`Auth0 ${discovery}: HTTP ${res.status}`),
  (error) => console.error(`Auth0 ${discovery}: no se pudo leer (AUTH0_DOMAIN=[${AUTH0_DOMAIN}])`, error.cause ?? error),
);

const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.enableShutdownHooks();
app.enableCors(); // /search lo consumen apps externas; /api igual exige token
const checkJwt = auth({ issuerBaseURL: `https://${AUTH0_DOMAIN}`, audience: AUTH0_AUDIENCE });
app.use('/api', (req: Request, res: Response, next: NextFunction) =>
  // respondemos acá: si el error llega a Nest lo convierte en 500
  checkJwt(req, res, (error?: any) =>
    error
      ? res
          .status(error.status ?? 500)
          .set(error.headers ?? {})
          .json({ statusCode: error.status ?? 500, message: error.message })
      : next(),
  ),
);
serveFrontend(app);
await app.listen(PORT ?? 3000, '0.0.0.0');
