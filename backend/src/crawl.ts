import * as cheerio from 'cheerio';
import vm from 'node:vm';

export interface CrawlConfig {
  url: string;
  depth: number; // niveles incluyendo el home
  extractor: string;
  resolver?: string | null;
}

export interface Page {
  url: string;
  depth: number;
  parentUrl?: string;
  data: Record<string, unknown>;
}

const MAX_PAGES = 200; // ponytail: tope por corrida y visita secuencial; paralelizar si un sitio no entra
const FETCH_TIMEOUT_MS = 10_000;

/** Envuelve el snippet para poder compilarlo/ejecutarlo como expresión. */
export const asExpression = (code: string) => `(${code.trim().replace(/;+$/, '')}\n)`;

// ponytail: vm NO es un sandbox de seguridad (por eso corre en el contenedor crawler); isolated-vm si se abre a desconocidos
function runSnippet(code: string, request: object, response: object): unknown {
  const json: string | undefined = vm.runInNewContext(
    `JSON.stringify(${asExpression(code)}(request, response))`,
    { request, response, URL },
    { timeout: 2000 },
  );
  return json === undefined ? undefined : JSON.parse(json);
}

function normalize(href: unknown, base?: string): string | undefined {
  if (typeof href !== 'string' || !URL.canParse(href, base)) return;
  const url = new URL(href, base);
  url.hash = '';
  return /^https?:$/.test(url.protocol) ? url.href : undefined;
}

async function load(url: string) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { 'user-agent': 'IAW-SearchService/1.0' },
  });
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`);
  if (!type.includes('text/html')) throw new Error(`No es HTML: ${url}`);
  const $ = cheerio.loadBuffer(Buffer.from(await res.arrayBuffer()), {
    encoding: { defaultEncoding: 'utf-8', transportLayerEncodingLabel: /charset=([\w-]+)/i.exec(type)?.[1] },
  });
  return { $, status: res.status, finalUrl: normalize(res.url) ?? url };
}

export async function crawl(site: CrawlConfig, onFavicon?: (url?: string) => void): Promise<Page[]> {
  const start = normalize(site.url);
  if (!start) throw new Error(`URL inválida: ${site.url}`);

  const pages: Page[] = [];
  const seen = new Set([start]);
  let level: { url: string; parentUrl?: string }[] = [{ url: start }];
  let origin: string | undefined;
  let visited = 0;

  for (let depth = 0; depth < site.depth && level.length; depth++) {
    const next: typeof level = [];
    for (const { url, parentUrl } of level) {
      if (visited++ >= MAX_PAGES) return pages;
      try {
        const { $, status, finalUrl } = await load(url);
        origin ??= new URL(finalUrl).origin;
        if (new URL(finalUrl).origin !== origin) continue; // redirigió fuera del sitio
        if (finalUrl !== url) {
          if (seen.has(finalUrl)) continue;
          seen.add(finalUrl);
        }

        if (depth === 0) onFavicon?.(normalize($('link[rel~="icon"]').attr('href') ?? '/favicon.ico', finalUrl));

        const request = { url: finalUrl };
        const response = {
          $,
          status,
          get body() {
            return $.html();
          },
        };
        for (const data of [runSnippet(site.extractor, request, response)].flat()) {
          if (data && typeof data === 'object') {
            pages.push({ url: finalUrl, depth, parentUrl, data: data as Page['data'] });
          }
        }
        if (depth + 1 >= site.depth) continue;

        let links: unknown[];
        if (site.resolver?.trim()) {
          // para que funcione `this.href` como en el ejemplo del enunciado
          $('a[href]').each((_, a) => void Object.assign(a, { href: a.attribs.href }));
          links = [runSnippet(site.resolver, request, response)].flat();
        } else {
          links = $('a[href]')
            .toArray()
            .map((a) => a.attribs.href);
        }
        for (const href of links) {
          const link = normalize(href, finalUrl);
          if (link && new URL(link).origin === origin && !seen.has(link)) {
            seen.add(link);
            next.push({ url: link, parentUrl: finalUrl });
          }
        }
      } catch (error) {
        if (depth === 0) throw error; // sin home no hay corrida; el resto se saltea
      }
    }
    level = next;
  }
  return pages;
}
