import { build } from 'esbuild';
import { createServer } from 'node:http';
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
const dir = resolve('output/browser');
await mkdir(dir, { recursive: true });
await build({ entryPoints: ['tests/browser/app.tsx'], bundle: true, outfile: `${dir}/app.js`, jsx: 'automatic', define: { 'process.env': '{"NODE_ENV":"development"}' } });
const assets = resolve('../privchat-application-front/apps/shell/out/_next/static/chunks');
let styles = '';
try { for (const file of await readdir(assets)) if (file.endsWith('.css')) styles += await readFile(`${assets}/${file}`, 'utf8'); } catch { console.warn('Build shell first to include its CSS.'); }
await writeFile(`${dir}/app.css`, styles);
await writeFile(`${dir}/index.html`, '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sticker component fixture</title><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');
createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const file = name === '/app.js' || name === '/app.css' ? name.slice(1) : 'index.html';
  res.setHeader('Content-Type', extname(file) === '.js' ? 'text/javascript' : extname(file) === '.css' ? 'text/css' : 'text/html');
  res.end(await readFile(`${dir}/${file}`));
}).listen(3188, '127.0.0.1', () => console.log('Stub component test: http://127.0.0.1:3188 (?fail, ?no-author, ?no-read, ?authors, ?empty). Not backend E2E.'));
