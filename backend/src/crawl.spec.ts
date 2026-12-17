import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { crawl } from './crawl.js';

// El ejemplo del enunciado: home -> page1, page2; page1 -> page3; page2 -> page4
const SITE: Record<string, string> = {
  '/': '<a href="/page1">1</a><a href="page2#seccion">2</a><a href="https://otro.example/x">fuera</a><a href="mailto:a@b.com">mail</a>',
  '/page1': '<a href="/page3">3</a><a href="/">home</a>',
  '/page2': '<a href="/page4">4</a><a href="/rota">rota</a>',
  '/page3': 'Page 3',
  '/page4': 'Page 4',
};

const extractor = `function extract(request, response){
  let $ = response.$;
  return [{ name: $('title').text(), url: request.url, description: $('p').text() }]
}`;

const server = createServer((req, res) => {
  const body = SITE[req.url!];
  res.writeHead(body ? 200 : 404, { 'content-type': 'text/html' });
  res.end(`<html><head><title>${req.url}</title></head><body><p>Página ñ</p>${body ?? ''}</body></html>`);
});
let url: string;

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});
afterAll(() => void server.close());

const names = async (config: { depth: number; resolver?: string }) =>
  (await crawl({ url, extractor, ...config })).map((p) => p.data.name);

test('la profundidad cuenta el home y no sale del sitio', async () => {
  expect(await names({ depth: 1 })).toEqual(['/']);
  expect(await names({ depth: 2 })).toEqual(['/', '/page1', '/page2']);
  expect(await names({ depth: 3 })).toEqual(['/', '/page1', '/page2', '/page3', '/page4']);
});

test('acepta el page resolver del enunciado', async () => {
  const resolver = `function pageResolver(request, response){
    let $ = response.$;
    var links = [];
    $("a").each(function () { if (this.href !== '/page1') links.push(this.href); });
    return links
  };`;
  expect(await names({ depth: 2, resolver })).toEqual(['/', '/page2']);
});

test('guarda padre y respeta la codificación', async () => {
  const pages = await crawl({ url, extractor, depth: 2 });
  expect(pages[1]).toMatchObject({ depth: 1, parentUrl: url, data: { description: 'Página ñ' } });
});

test('si falla el home o el extractor, falla la corrida', async () => {
  await expect(crawl({ url: `${url}rota`, depth: 2, extractor })).rejects.toThrow('HTTP 404');
  await expect(crawl({ url, depth: 2, extractor: 'function extract(){ while(true){} }' })).rejects.toThrow(
    /timed out/,
  );
});

test('informa el favicon del home', async () => {
  let favicon: string | undefined;
  await crawl({ url, extractor, depth: 1 }, (found) => (favicon = found));
  expect(favicon).toBe(`${url}favicon.ico`);
});
