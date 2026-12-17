export interface Site {
  _id: string;
  name: string;
  url: string;
  depth: number;
  frequencyMinutes: number;
  extractor: string;
  resolver?: string;
  nextRunAt: string;
  lastRunAt?: string;
  favicon?: string;
  docCount: number;
}

export interface Snapshot {
  _id: string;
  startedAt: string;
  finishedAt?: string;
  status: 'running' | 'completed' | 'error';
  docCount: number;
  error?: string;
}

export interface CrawlDoc {
  _id: string;
  url: string;
  depth: number;
  parentUrl?: string;
  data: Record<string, unknown>;
}

export const FREQUENCIES = [
  { minutes: 60, label: 'Cada hora' },
  { minutes: 360, label: 'Cada 6h' },
  { minutes: 1440, label: 'Diaria' },
  { minutes: 10080, label: 'Semanal' },
];

export const STATUS_LABELS = { running: 'En curso', completed: 'Completado', error: 'Error' };

export const frequencyLabel = (minutes: number) => FREQUENCIES.find((f) => f.minutes === minutes)?.label ?? `${minutes} min`;

const relativeFormat = new Intl.RelativeTimeFormat('es', { numeric: 'auto' });

/** "hace 2 horas", "dentro de 3 días" */
export function relative(date?: string): string {
  if (!date) return '—';
  const seconds = (Date.parse(date) - Date.now()) / 1000;
  const abs = Math.abs(seconds);
  const [size, unit]: [number, Intl.RelativeTimeFormatUnit] =
    abs < 60 ? [1, 'second'] : abs < 3600 ? [60, 'minute'] : abs < 86400 ? [3600, 'hour'] : [86400, 'day'];
  return relativeFormat.format(Math.round(seconds / size), unit);
}

/** "Próxima corrida en 5 horas"; vencida = el crawler todavía no la tomó. */
export function nextRun(date: string, running: boolean): string {
  if (running) return 'Corrida en curso';
  const seconds = (Date.parse(date) - Date.now()) / 1000;
  if (seconds <= 0) return 'Próxima corrida: en cola';
  if (seconds < 60) return 'Próxima corrida en menos de un minuto';
  const [size, unit] = seconds < 3600 ? [60, 'minute'] : seconds < 86400 ? [3600, 'hour'] : [86400, 'day'];
  return `Próxima corrida en ${new Intl.NumberFormat('es', { style: 'unit', unit, unitDisplay: 'long' }).format(Math.round(seconds / size))}`;
}

export const docTitle = (doc: CrawlDoc) => String(doc.data['name'] || doc.data['title'] || doc.url);

export const errorMessage = (error: any): string => error?.error?.message ?? error?.message ?? 'Error inesperado';
