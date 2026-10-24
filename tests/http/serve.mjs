import { build } from 'esbuild';
import { createServer, request } from 'node:http';
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validatePackFixture } from './isolation.mjs';
const upstream = new URL(process.env.STICKER_HTTP_ORIGIN ?? 'http://invalid');
if (upstream.protocol !== 'http:' || upstream.hostname !== '127.0.0.1' || !upstream.port || upstream.username || upstream.password || upstream.pathname !== '/') throw Error('Set STICKER_HTTP_ORIGIN to the explicitly prepared isolated http://127.0.0.1:PORT host. No default/remote backend allowed.');
const legacyDatabase = process.env.STICKER_TEST_DATABASE_URI === 'postgresql://sticker_test:test@127.0.0.1:55473/sticker_test';
let packDatabase = false;
if (process.env.STICKER_HTTP_PACK_ADMIN === '1') { await validatePackFixture(upstream); packDatabase = true; }
if (!legacyDatabase && !packDatabase) throw Error('Explicit known disposable database acknowledgement required; confirm backend uses it too.');
const dir = resolve('output/http'); await mkdir(dir, { recursive: true });
await build({ entryPoints: ['tests/http/app.tsx'], bundle: true, outfile: `${dir}/app.js`, jsx: 'automatic', define: { 'process.env': '{"NODE_ENV":"development"}' } });
const assets = resolve('../privchat-application-front/apps/shell/out/_next/static/chunks');
let css = ''; for (const file of await readdir(assets)) if (file.endsWith('.css')) css += await readFile(`${assets}/${file}`, 'utf8');
await writeFile(`${dir}/app.css`, css);
await writeFile(`${dir}/index.html`, '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sticker real HTTP test</title><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://127.0.0.1').pathname;
  if (pathname.startsWith('/admin/') || pathname.startsWith('/app/')) {
    const proxy = request(new URL(req.url, upstream), { method: req.method, headers: { ...req.headers, host: upstream.host } }, response => {
      res.writeHead(response.statusCode ?? 502, response.headers); response.pipe(res);
    });
    proxy.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('Isolated test backend unavailable'); });
    req.on('aborted', () => proxy.destroy()); req.pipe(proxy); return;
  }
  const file = pathname === '/app.js' || pathname === '/app.css' ? pathname.slice(1) : 'index.html';
  res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html');
  res.end(await readFile(`${dir}/${file}`));
}).listen(3189, '127.0.0.1', () => console.log(`Real HTTP component host http://127.0.0.1:3189 -> ${upstream.origin}. No stubs; no production data.`));
