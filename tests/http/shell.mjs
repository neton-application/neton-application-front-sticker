import { createServer, request } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { validatePackFixture } from './isolation.mjs';
const upstream = new URL(process.env.STICKER_HTTP_ORIGIN ?? 'http://invalid');
if (upstream.protocol !== 'http:' || upstream.hostname !== '127.0.0.1' || !upstream.port || upstream.username || upstream.password || upstream.pathname !== '/') throw Error('Explicit isolated loopback STICKER_HTTP_ORIGIN required');
if (process.env.STICKER_HTTP_PACK_ADMIN === '1') await validatePackFixture(upstream);
else if (process.env.STICKER_TEST_DATABASE_URI !== 'postgresql://sticker_test:test@127.0.0.1:55473/sticker_test') throw Error('Isolated database confirmation required');
const root = resolve('../privchat-application-front/apps/shell/out');
await stat(`${root}/index.html`);
const mime={'.html':'text/html','.txt':'text/plain','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ico':'image/x-icon'};
createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname.startsWith('/admin/') || url.pathname.startsWith('/app/')) {
    const proxy=request(new URL(req.url,upstream),{method:req.method,headers:{...req.headers,host:upstream.host}},response=>{res.writeHead(response.statusCode??502,response.headers);response.pipe(res);});
    proxy.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end('Isolated backend unavailable');});req.on('aborted',()=>proxy.destroy());req.pipe(proxy);return;
  }
  let path;
  try {path=resolve(root,'.'+decodeURIComponent(url.pathname));} catch {res.writeHead(400);res.end();return;}
  if(path!==root && !path.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  const candidates=path===root?[`${root}/index.html`]:req.headers.rsc==='1'?[`${path}.txt`,path]:[path,`${path}.html`,`${path}/index.html`];
  for(const file of candidates) {try {if(!(await stat(file)).isFile())continue;const bytes=await readFile(file);res.setHeader('Content-Type',mime[extname(file)]??'application/octet-stream');res.setHeader('Cache-Control','no-store');res.end(req.method==='HEAD'?undefined:bytes);return;}catch{}}
  res.writeHead(404);res.end('Not found in built shell');
}).listen(3190,'127.0.0.1',()=>console.log('Built shell + real API proxy: http://127.0.0.1:3190. No shell source changes, no fetch stubs.'));
