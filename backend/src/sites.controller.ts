import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Put,
  Req,
  UnauthorizedException,
  Catch,
  UseFilters,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { InjectModel, ParseObjectIdPipe } from '@nestjs/mongoose';
import type { Request, Response } from 'express';
import mongoose, { type Model, type Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';
import { asExpression } from './crawl.js';
import type { Doc, Site, Snapshot } from './schemas.js';

// lista blanca: el cliente nunca puede escribir owner, apiKey, etc.
const EDITABLE = ['name', 'url', 'depth', 'frequencyMinutes', 'extractor', 'resolver'] as const;

function editable(body: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = {};
  for (const key of EDITABLE) if (body[key] !== undefined) data[key] = body[key];
  for (const key of ['extractor', 'resolver']) {
    if (!data[key]) continue;
    try {
      new vm.Script(asExpression(String(data[key]))); // solo compila, no ejecuta
    } catch (error) {
      throw new BadRequestException(`${key}: ${(error as Error).message}`);
    }
  }
  return data;
}

function ownerOf(req: Request): string {
  const sub = req.auth?.payload.sub;
  if (!sub) throw new UnauthorizedException();
  return sub;
}

@Catch(mongoose.Error.ValidationError)
class ValidationFilter implements ExceptionFilter {
  catch(error: mongoose.Error.ValidationError, host: ArgumentsHost) {
    host.switchToHttp().getResponse<Response>().status(400).json({ statusCode: 400, message: error.message });
  }
}

@Controller('api/sites')
@UseFilters(ValidationFilter)
export class SitesController {
  constructor(
    @InjectModel('Site') private readonly sites: Model<Site>,
    @InjectModel('Snapshot') private readonly snapshots: Model<Snapshot>,
    @InjectModel('Doc') private readonly docs: Model<Doc>,
  ) {}

  private async find(req: Request, id: Types.ObjectId) {
    const site = await this.sites.findOne({ _id: id, owner: ownerOf(req) });
    if (!site) throw new NotFoundException('Sitio no encontrado');
    return site;
  }

  @Get()
  list(@Req() req: Request) {
    return this.sites.find({ owner: ownerOf(req) }).sort({ name: 1 });
  }

  @Get(':id')
  get(@Req() req: Request, @Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    return this.find(req, id);
  }

  @Post()
  create(@Req() req: Request, @Body() body: Record<string, unknown>) {
    return this.sites.create({ ...editable(body), owner: ownerOf(req), apiKey: randomUUID() });
  }

  @Put(':id')
  async update(
    @Req() req: Request,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() body: Record<string, unknown>,
  ) {
    const site = await this.find(req, id);
    site.set(editable(body));
    if (site.isModified('frequencyMinutes')) {
      site.nextRunAt = new Date(Date.now() + site.frequencyMinutes * 60_000);
    }
    return site.save();
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Req() req: Request, @Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    await (await this.find(req, id)).deleteOne();
    await this.snapshots.deleteMany({ site: id });
    await this.docs.deleteMany({ site: id });
  }

  /** El crawler la toma en el próximo tick. */
  @Post(':id/run')
  async run(@Req() req: Request, @Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    const site = await this.find(req, id);
    site.nextRunAt = new Date();
    return site.save();
  }

  @Post(':id/api-key')
  async apiKey(@Req() req: Request, @Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    const site = await this.find(req, id);
    site.apiKey = randomUUID();
    return site.save();
  }

  @Get(':id/snapshots')
  async listSnapshots(@Req() req: Request, @Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    await this.find(req, id);
    // ponytail: últimas 100; paginar si hace falta ver más
    return this.snapshots.find({ site: id }).sort({ startedAt: -1 }).limit(100);
  }

  @Get(':id/snapshots/:snapshotId/docs')
  async listDocs(
    @Req() req: Request,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Param('snapshotId', ParseObjectIdPipe) snapshotId: Types.ObjectId,
  ) {
    await this.find(req, id);
    return this.docs.find({ site: id, snapshot: snapshotId }).sort({ depth: 1, url: 1 });
  }
}
