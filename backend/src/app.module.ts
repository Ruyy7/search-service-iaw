import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CrawlerService } from './crawler.service.js';
import { ApiKeySchema, DocSchema, SiteSchema, SnapshotSchema } from './schemas.js';
import { SearchController } from './search.controller.js';
import { SitesController } from './sites.controller.js';

const database = MongooseModule.forRootAsync({
  useFactory: () => ({ uri: process.env.MONGO_URI ?? 'mongodb://localhost:27017/search' }),
});
const models = MongooseModule.forFeature([
  { name: 'Site', schema: SiteSchema },
  { name: 'Snapshot', schema: SnapshotSchema },
  { name: 'Doc', schema: DocSchema },
  { name: 'ApiKey', schema: ApiKeySchema },
]);

/** Microservicio api: administración + /search */
@Module({ imports: [database, models], controllers: [SitesController, SearchController] })
export class AppModule {}

/** Microservicio crawler: el job programado */
@Module({ imports: [database, models], providers: [CrawlerService] })
export class CrawlerModule {}
