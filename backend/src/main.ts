import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response, NextFunction } from 'express';
import { auth } from 'express-oauth2-jwt-bearer';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import net from 'node:net';
import { AppModule } from './app.module.js';

// Node espera solo 250 ms por intento de conexión: en servidores lentos o sin IPv6 sale ETIMEDOUT hacia Auth0 o los sitios a crawlear.
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);

// ponytail: diagnóstico temporal de salida a Internet (el api necesita Auth0; el crawler, los sitios). Borrar cuando ande.
async function networkCheck(auth0: string) {
  const tcp = (host: string, port: number) =>
    new Promise<string>((resolve) => {
      const start = Date.now();
      const socket = net.connect({ host, port, timeout: 10_000 });
      socket.once('connect', () => (socket.destroy(), resolve(`ok ${Date.now() - start}ms`)));
      socket.once('timeout', () => (socket.destroy(), resolve('timeout')));
      socket.once('error', (error: NodeJS.ErrnoException) => resolve(error.code ?? error.message));
    });
  const http = (url: string) =>
    fetch(url, { signal: AbortSignal.timeout(15_000) }).then(
      (res) => `HTTP ${res.status}`,
      (error) => String(error.cause?.code ?? error.cause?.errors?.map((e: NodeJS.ErrnoException) => e.code).join('/') ?? error.name),
    );
  const checks = {
    'tcp 1.1.1.1:443': tcp('1.1.1.1', 443),
    'tcp 8.8.8.8:443': tcp('8.8.8.8', 443),
    'tcp 104.18.43.182:443': tcp('104.18.43.182', 443),
    'http example.com': http('http://example.com'),
    'https google.com': http('https://www.google.com'),
    'https auth0': http(`https://${auth0}/.well-known/openid-configuration`),
  };
  const result: Record<string, string> = {};
  for (const [name, check] of Object.entries(checks)) result[name] = await check;
  try {
    result.mtu = readFileSync('/sys/class/net/eth0/mtu', 'utf8').trim();
  } catch {}
  console.log('Diagnóstico de red', JSON.stringify(result));
}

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
void networkCheck(AUTH0_DOMAIN);
