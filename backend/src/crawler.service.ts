import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { HydratedDocument, Model } from 'mongoose';
import { crawl } from './crawl.js';
import type { Doc, Site, Snapshot } from './schemas.js';

const TICK_MS = 15_000;

const textOf = (value: unknown): string =>
  value && typeof value === 'object' ? Object.values(value).map(textOf).join(' ') : String(value ?? '');

@Injectable()
export class CrawlerService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(CrawlerService.name);
  private timer?: NodeJS.Timeout;
  private busy = false;

  constructor(
    @InjectModel('Site') private readonly sites: Model<Site>,
    @InjectModel('Snapshot') private readonly snapshots: Model<Snapshot>,
    @InjectModel('Doc') private readonly docs: Model<Doc>,
  ) {}

  async onApplicationBootstrap() {
    // si el proceso se reinició a mitad de una corrida, no dejarla "en curso" para siempre
    await this.snapshots.updateMany(
      { status: 'running' },
      { status: 'error', error: 'Interrumpida', finishedAt: new Date() },
    );
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    void this.tick();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** Corre, de a uno, todos los sitios vencidos. ponytail: una cola (BullMQ) si hace falta correr en paralelo */
  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      let site: HydratedDocument<Site> | null;
      while ((site = await this.claim())) await this.run(site);
    } catch (error) {
      this.logger.error(error);
    } finally {
      this.busy = false;
    }
  }

  private claim() {
    // atómico: toma un sitio vencido y agenda su próxima corrida
    return this.sites.findOneAndUpdate(
      { nextRunAt: { $lte: new Date() } },
      [{ $set: { nextRunAt: { $add: ['$$NOW', { $multiply: ['$frequencyMinutes', 60_000] }] } } }],
      { sort: { nextRunAt: 1 }, returnDocument: 'after', updatePipeline: true },
    );
  }

  private async run(site: HydratedDocument<Site>) {
    const snapshot = await this.snapshots.create({
      site: site._id,
      startedAt: new Date(),
      status: 'running',
    });
    this.logger.log(`Crawleando ${site.url}`);
    try {
      let favicon: string | undefined;
      const pages = await crawl(site, (url) => (favicon = url));
      if (!(await this.sites.exists({ _id: site._id }))) {
        await snapshot.deleteOne(); // borraron el sitio mientras corría
        return;
      }
      await this.docs.insertMany(
        pages.map((page) => ({ ...page, site: site._id, snapshot: snapshot._id, text: textOf(page.data) })),
      );
      await snapshot.updateOne({ status: 'completed', docCount: pages.length, finishedAt: new Date() });
      await this.sites.updateOne(
        { _id: site._id },
        { lastSnapshotId: snapshot._id, lastRunAt: snapshot.startedAt, docCount: pages.length, favicon },
      );
      this.logger.log(`${site.url}: ${pages.length} documentos`);
    } catch (error) {
      const { message, cause } = error as Error;
      this.logger.warn(`${site.url}: ${message}`);
      await this.docs.deleteMany({ snapshot: snapshot._id });
      await snapshot.updateOne({
        status: 'error',
        error: cause instanceof Error ? `${message}: ${cause.message}` : message,
        finishedAt: new Date(),
      });
      await this.sites.updateOne({ _id: site._id }, { lastRunAt: snapshot.startedAt });
    }
  }
}
