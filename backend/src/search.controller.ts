import { BadRequestException, Controller, Get, Headers, Query, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { Doc, Site } from './schemas.js';

/** Endpoint público para apps externas: se autentica con la API key del sitio. */
@Controller('search')
export class SearchController {
  constructor(
    @InjectModel('Site') private readonly sites: Model<Site>,
    @InjectModel('Doc') private readonly docs: Model<Doc>,
  ) {}

  @Get()
  async search(@Query('q') q: unknown, @Headers('authorization') authorization?: string) {
    const apiKey = authorization?.replace(/^Bearer\s+/i, '').trim();
    const site = apiKey ? await this.sites.findOne({ apiKey }) : null;
    if (!site) throw new UnauthorizedException('API key inválida');
    if (typeof q !== 'string' || !q.trim()) throw new BadRequestException('Falta el parámetro q');
    if (!site.lastSnapshotId) return [];

    const docs = await this.docs
      .find({ snapshot: site.lastSnapshotId, $text: { $search: q } }, { score: { $meta: 'textScore' } })
      .sort({ score: { $meta: 'textScore' } })
      .limit(50)
      .lean();
    return docs.map((doc) => ({ url: doc.url, ...doc.data }));
  }
}
