import { execFileSync } from 'node:child_process';
import { readFile, writeFile, unlink, mkdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import scenarios from './scenarios.mjs';
import { validatePackFixture } from './isolation.mjs';
const packAdmin = process.env.STICKER_HTTP_PACK_ADMIN === '1';
let credentialsPath;
if (packAdmin) {
  credentialsPath = process.env.STICKER_HTTP_CREDENTIALS_FILE;
  if (!/^\/tmp\/sticker-packs\.[A-Za-z0-9]+\/(?:[A-Za-z0-9_-]+\/)*handoff-[A-Za-z0-9]+$/.test(credentialsPath ?? '')) throw Error('Use the dedicated disposable frontend handoff file.');
} else {
  if (!process.env.STICKER_HTTP_TOKEN_LOG) throw Error('STICKER_HTTP_TOKEN_LOG must name the isolated host token log; tokens are never printed.');
  const log = await readFile(process.env.STICKER_HTTP_TOKEN_LOG, 'utf8');
  credentialsPath = log.match(/STICKER_HTTP_CREDENTIALS=([^\s]+)/)?.[1];
  if (!credentialsPath || !credentialsPath.startsWith('/tmp/sticker-http-credentials-')) throw Error('Missing private fixture credential path');
}
if ((await stat(credentialsPath)).mode & 0o077) throw Error('Fixture credentials must not be accessible by group or other users.');
const credentials = JSON.parse(await readFile(credentialsPath, 'utf8'));
const origin = process.env.STICKER_HTTP_ORIGIN ?? 'http://127.0.0.1:55474';
const target = new URL(origin);
if (target.protocol !== 'http:' || target.hostname !== '127.0.0.1' || target.username || target.password || target.pathname !== '/' || target.search || target.hash) throw Error('Only the explicitly prepared loopback backend is allowed.');
if (packAdmin) await validatePackFixture(target);
const token = name => { if (!credentials[name]) throw Error('Missing fixture credential '+name); return credentials[name]; };

const shell = process.env.STICKER_FULL_SHELL === '1';
const fixture = JSON.parse(await readFile('output/http/fixtures/run.json', 'utf8'));
const database = new URL(process.env.STICKER_TEST_DATABASE_URI ?? 'postgresql://127.0.0.1:55473/sticker_test');
fixture.isolation = `${database.hostname}:${database.port}${database.pathname}`;
fixture.backendOrigin = target.origin;
const dir = resolve('output/http'); await mkdir(dir, {recursive:true});
const statePath = `${dir}/admin-state.json`;
await writeFile(statePath, JSON.stringify({cookies:[{name:'neton_session',value:token('ADMIN'),domain:'127.0.0.1',path:'/',expires:Math.floor(Date.now()/1000)+3600,httpOnly:true,secure:false,sameSite:'Lax'}],origins:[]}),{mode:0o600});
const run = (...args) => {
  let result;
  try { result = execFileSync('npx',['--yes','--package','@playwright/cli','playwright-cli','-s=sticker-real',...args],{encoding:'utf8',maxBuffer:8*1024*1024}); }
  catch { throw Error(`Browser operation failed: ${args[0]}. Inspect local browser state without printing credentials.`); }
  if(result.includes('### Error')) throw Error(`Browser ${args[0]} failed: ${result}`);
  return result;
};
try {
  run('open',shell ? 'http://127.0.0.1:3190/sticker/author' : 'http://127.0.0.1:3189/'); run('state-load',statePath);
  run('reload'); console.log(run('snapshot'));
  const result = run('run-code',`async page => {const run=${scenarios.toString()}; return run(page,${JSON.stringify(fixture)},${shell});}`);
  await writeFile(`${dir}/${shell ? "shell-" : ""}browser-result.log`,result);
  if (!result.includes(shell ? 'BUILT_SHELL_REAL_FLOW_PASSED' : 'REAL_HTTP_COMPONENT_FLOW_PASSED')) throw Error('Real-flow success marker absent');
  console.log(result);
  const match=result.match(/### Result\n([\s\S]*?)\n###/);
  const evidence=match ? JSON.parse(match[1]) : null;
  if (!evidence?.stickerId) throw Error('Missing structured resource evidence');
  const image=await fetch(origin+'/app/sticker/resource/get/'+evidence.stickerId);
  if(image.status!==200) throw Error('Offline historical resource unavailable anonymously');
  const actual=Buffer.from(await image.arrayBuffer()), expected=await readFile(fixture.image);
  if(!actual.equals(expected)) throw Error('Historical original bytes changed');
  const negatives=[];
  const imageBytes=await readFile(fixture.image),zipBytes=await readFile(fixture.zip);
  const multipart=mode=>{const f=new FormData();f.set('authorId',evidence.authorId);f.set('file',new Blob([mode==='make'?imageBytes:zipBytes]),mode==='make'?'image.png':'pack.zip');if(mode==='make')for(const[k,v]of Object.entries({packId:'denied-image',name:'{"en":"Denied"}',version:'1',key:'first',defaultInstall:'0'}))f.set(k,v);return f;};
  const writes=[
    ['author/create','POST',()=>({name:'must-not-create',bio:'',status:1})],
    ['author/update','PUT',()=>({id:evidence.authorId,name:fixture.author,bio:'denied',status:1})],
    [`author/delete/${evidence.authorId}`,'DELETE',()=>undefined],
    ['pack/create','POST',()=>({packId:'must-not-create',name:{en:'Denied'},authorId:evidence.authorId,version:1,defaultInstall:0})],
    ['pack/update','PUT',()=>({id:evidence.zipPackId,packId:fixture.packId,name:{en:'Denied'},authorId:evidence.authorId,version:1,defaultInstall:1})],
    [`pack/delete/${evidence.packId}`,'DELETE',()=>undefined],
    ['pack/make','POST',()=>multipart('make')],['pack/import','POST',()=>multipart('import')],
    ['pack/publish','POST',()=>({id:evidence.zipPackId})],['pack/offline','POST',()=>({id:evidence.zipPackId})],
  ];
  for(const role of ['READONLY','ACCOUNT','REFRESH']) for(const[path,method,bodyFactory]of writes) {
    let body=bodyFactory();const headers={Authorization:'Bearer '+token(role),'X-Neton-Csrf':'1'};
    if(body && !(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body);}
    const denied=await fetch(origin+'/admin/sticker/'+path,{method,headers,body});
    const expectedStatus=role==='READONLY'?403:401;
    if(denied.status!==expectedStatus) throw Error(`${role} ${method} ${path}: expected${expectedStatus}, got${denied.status}`);
    negatives.push({role,path,method,httpStatus:denied.status});
  }
  const csrf=await fetch(origin+'/admin/sticker/author/create',{method:'POST',headers:{Cookie:'neton_session='+token('ADMIN'),'Content-Type':'application/json'},body:JSON.stringify({name:'must-not-create-no-csrf',bio:'',status:1})});
  if(csrf.status!==401 && csrf.status!==403) throw Error('Cookie write without CSRF not denied');
  await writeFile(dir+(shell?'/shell-evidence.json':'/evidence.json'),JSON.stringify({...evidence,anonymousHistoricalImage:{httpStatus:image.status,bytesEqual:true},negativeAuthorization:negatives,missingCsrf:csrf.status},null,2));
  console.log('REAL_HTTP_RESOURCE_AND_AUTHORIZATION_PASSED');
  {
    await writeFile(statePath,JSON.stringify({cookies:[{name:'neton_session',value:token('READONLY'),domain:'127.0.0.1',path:'/',expires:Math.floor(Date.now()/1000)+3600,httpOnly:true,secure:false,sameSite:'Lax'}],origins:[]}),{mode:0o600});
    run('state-load',statePath);run('reload');
    const readOnly=run('run-code',`async page=>{await page.getByRole('heading',{name:'Authors',exact:true}).waitFor();await page.getByRole('row').filter({hasText:${JSON.stringify(fixture.author)}}).waitFor();for(const name of ['Create author','Edit','Delete'])if(await page.getByRole('button',{name,exact:true}).count())throw Error('Read-only author action visible: '+name);if(${shell})await page.getByRole('navigation').getByRole('link',{name:'Sticker packs',exact:true}).click();else await page.getByRole('button',{name:'Packs page',exact:true}).click();await page.getByRole('heading',{name:'Sticker packs',exact:true}).waitFor();await page.getByRole('row').filter({hasText:${JSON.stringify(fixture.singlePackId)}}).waitFor();for(const name of ['Create draft','Import ZIP pack','Create from image','Publish','Take offline','Edit','Delete'])if(await page.getByRole('button',{name,exact:true}).count())throw Error('Read-only pack action visible: '+name);await page.screenshot({path:'output/http/${shell?'shell-':''}readonly.png',fullPage:true});return '${shell?'BUILT_SHELL_READONLY_UI_PASSED':'REAL_COMPONENT_READONLY_UI_PASSED'}';}`);
    await writeFile(dir+`/${shell?'shell-':''}readonly.log`,readOnly);console.log(readOnly);
  }
} finally {
  try { run('close'); } finally { await unlink(statePath).catch(()=>{}); }
}
