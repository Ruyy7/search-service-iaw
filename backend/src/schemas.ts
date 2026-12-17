import { Schema, type Types } from 'mongoose';

export interface Site {
  owner: string;
  name: string;
  url: string;
  depth: number; // niveles a visitar, incluyendo el home
  frequencyMinutes: number;
  extractor: string;
  resolver?: string;
  nextRunAt: Date;
  lastSnapshotId?: Types.ObjectId;
  lastRunAt?: Date;
  favicon?: string;
  docCount: number;
}

export interface Snapshot {
  site: Types.ObjectId;
  startedAt: Date;
  finishedAt?: Date;
  status: 'running' | 'completed' | 'error';
  docCount: number;
  error?: string;
}

export interface Doc {
  site: Types.ObjectId;
  snapshot: Types.ObjectId;
  url: string;
  depth: number; // 0 = home
  parentUrl?: string;
  data: Record<string, unknown>; // lo que devolvió el extractor
  text: string; // valores de data concatenados, para el índice $text
}

const isHttpUrl = (v: string) => URL.canParse(v) && /^https?:$/.test(new URL(v).protocol);

export const SiteSchema = new Schema<Site>({
  owner: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true },
  url: {
    type: String,
    required: true,
    trim: true,
    validate: { validator: isHttpUrl, message: 'La URL debe ser http(s)' },
  },
  depth: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  frequencyMinutes: { type: Number, required: true, enum: [60, 360, 1440, 10080] },
  extractor: { type: String, required: true },
  resolver: String,
  nextRunAt: { type: Date, default: Date.now, index: true },
  lastSnapshotId: Schema.Types.ObjectId,
  lastRunAt: Date,
  favicon: String,
  docCount: { type: Number, default: 0 },
});

/** Una API key por cuenta: se guarda solo el hash, la key completa se muestra una vez al generarla. */
export interface ApiKey {
  owner: string;
  hash: string;
  last4: string;
}

export const ApiKeySchema = new Schema<ApiKey>({
  owner: { type: String, required: true, unique: true },
  hash: { type: String, required: true, unique: true },
  last4: { type: String, required: true },
});

export const SnapshotSchema = new Schema<Snapshot>({
  site: { type: Schema.Types.ObjectId, required: true, index: true },
  startedAt: { type: Date, required: true },
  finishedAt: Date,
  status: { type: String, enum: ['running', 'completed', 'error'], required: true },
  docCount: { type: Number, default: 0 },
  error: String,
});

export const DocSchema = new Schema<Doc>({
  site: { type: Schema.Types.ObjectId, required: true, index: true },
  snapshot: { type: Schema.Types.ObjectId, required: true, index: true },
  url: { type: String, required: true },
  depth: { type: Number, required: true },
  parentUrl: String,
  data: Schema.Types.Mixed,
  text: { type: String, select: false },
});
// 'none': sin stemming ni stopwords, sirve igual para sitios en español o inglés
DocSchema.index({ text: 'text' }, { default_language: 'none' });
