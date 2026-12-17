import { BadRequestException, Controller, Get, Headers, Post, Query, Req, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Request } from 'express';
import { isObjectIdOrHexString, type Model } from 'mongoose';
import { createHash, randomUUID } from 'node:crypto';
import type { ApiKey, Doc, Site } from './schemas.js';
import { ownerOf } from './sites.controller.js';

// UUID = 122 bits aleatorios: alcanza con sha256, no hace falta bcrypt
const hash = (key: string) => createHash('sha256').update(key).digest('hex');

@Controller()
export class SearchController {
  constructor(
    @InjectModel('Site') private readonly sites: Model<Site>,
    @InjectModel('Doc') private readonly docs: Model<Doc>,
    @InjectModel('ApiKey') private readonly keys: Model<ApiKey>,
  ) {}

  /** Endpoint público para apps externas: se autentica con la API key de la cuenta. */
  @Get('search')
  async search(@Query('q') q: unknown, @Query('site') site: unknown, @Headers('authorization') authorization?: string) {
    const key = authorization?.replace(/^Bearer\s+/i, '').trim();
    const account = key ? await this.keys.findOne({ hash: hash(key) }) : null;
    if (!account) throw new UnauthorizedException('API key inválida');
    return this.find(account.owner, q, site);
  }

  /** La misma búsqueda para la consola, con el token de Auth0 (la key completa no se guarda). */
  @Get('api/search')
  searchOwn(@Req() req: Request, @Query('q') q: unknown, @Query('site') site: unknown) {
    return this.find(ownerOf(req), q, site);
  }

  @Get('api/api-key')
  async apiKey(@Req() req: Request) {
    const account = await this.keys.findOne({ owner: ownerOf(req) });
    return { last4: account?.last4 ?? null };
  }

  /** Genera o reemplaza la key: la anterior deja de funcionar. Única vez que viaja completa. */
  @Post('api/api-key')
  async generate(@Req() req: Request) {
    const key = randomUUID();
    const last4 = key.slice(-4);
    await this.keys.updateOne({ owner: ownerOf(req) }, { hash: hash(key), last4 }, { upsert: true });
    return { key, last4 };
  }

  /** Busca en la última corrida completada de cada sitio de la cuenta (o de uno, con site). */
  private async find(owner: string, q: unknown, site: unknown) {
    if (typeof q !== 'string' || !q.trim()) throw new BadRequestException('Falta el parámetro q');
    if (site !== undefined && !isObjectIdOrHexString(site)) throw new BadRequestException('Parámetro site inválido');

    const sites = await this.sites
      .find({ owner, lastSnapshotId: { $exists: true }, ...(site !== undefined && { _id: site }) }, { name: 1, lastSnapshotId: 1 })
      .lean();
    const names = new Map(sites.map((s) => [String(s._id), s.name]));
    const docs = await this.docs
      .find(
        { snapshot: { $in: sites.map((s) => s.lastSnapshotId!) }, $text: { $search: q } },
        { score: { $meta: 'textScore' } },
      )
      .sort({ score: { $meta: 'textScore' } })
      .limit(50)
      .lean();
    return docs.map((doc) => ({ url: doc.url, ...doc.data, site: { _id: doc.site, name: names.get(String(doc.site)) } }));
  }
}
