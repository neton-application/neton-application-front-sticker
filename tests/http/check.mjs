import { execFileSync } from 'node:child_process';
import { readFile, writeFile, unlink, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import scenarios from './scenarios.mjs';
if (!process.env.STICKER_HTTP_TOKEN_LOG) throw Error('STICKER_HTTP_TOKEN_LOG must name the isolated host token log; tokens are never printed.');
const log = await readFile(process.env.STICKER_HTTP_TOKEN_LOG, 'utf8');
const credentialsPath = log.match(/STICKER_HTTP_CREDENTIALS=([^\s]+)/)?.[1];
if (!credentialsPath || !credentialsPath.startsWith('/tmp/sticker-http-credentials-')) throw Error('Missing private fixture credential path');
const credentials = JSON.parse(await readFile(credentialsPath, 'utf8'));
const token = name => { if (!credentials[name]) throw Error('Missing fixture credential '+name); return credentials[name]; };

const shell = process.env.STICKER_FULL_SHELL === '1';
const fixture = JSON.parse(await readFile('output/http/fixtures/run.json', 'utf8'));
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
  const origin='http://127.0.0.1:55474';
  const image=await fetch(origin+'/app/sticker/resource/get/'+evidence.stickerId);
  if(image.status!==200) throw Error('Offline historical resource unavailable anonymously');
  const actual=Buffer.from(await image.arrayBuffer()), expected=await readFile(fixture.image);
  if(!actual.equals(expected)) throw Error('Historical original bytes changed');
  const negatives=[];
  for(const role of ['READONLY','ACCOUNT','REFRESH']) {
    const denied=await fetch(origin+'/admin/sticker/author/create',{method:'POST',headers:{Authorization:'Bearer '+token(role),'Content-Type':'application/json','X-Neton-Csrf':'1'},body:JSON.stringify({name:'must-not-create-'+role,bio:'',status:1})});
    if(denied.status!==401 && denied.status!==403) throw Error(role+' write not denied');
    negatives.push({role,httpStatus:denied.status});
  }
  const csrf=await fetch(origin+'/admin/sticker/author/create',{method:'POST',headers:{Cookie:'neton_session='+token('ADMIN'),'Content-Type':'application/json'},body:JSON.stringify({name:'must-not-create-no-csrf',bio:'',status:1})});
  if(csrf.status!==401 && csrf.status!==403) throw Error('Cookie write without CSRF not denied');
  await writeFile(dir+(shell?'/shell-evidence.json':'/evidence.json'),JSON.stringify({...evidence,anonymousHistoricalImage:{httpStatus:image.status,bytesEqual:true},negativeAuthorization:negatives,missingCsrf:csrf.status},null,2));
  console.log('REAL_HTTP_RESOURCE_AND_AUTHORIZATION_PASSED');
  if(shell){
    await writeFile(statePath,JSON.stringify({cookies:[{name:'neton_session',value:token('READONLY'),domain:'127.0.0.1',path:'/',expires:Math.floor(Date.now()/1000)+3600,httpOnly:true,secure:false,sameSite:'Lax'}],origins:[]}),{mode:0o600});
    run('state-load',statePath);run('reload');
    const readOnly=run('run-code',`async page=>{await page.getByRole('heading',{name:'Authors',exact:true}).waitFor();if(await page.getByRole('button',{name:'Create author',exact:true}).count())throw Error('Read-only author create visible');await page.getByRole('navigation').getByRole('link',{name:'Sticker packs',exact:true}).click();await page.getByRole('heading',{name:'Sticker packs',exact:true}).waitFor();for(const name of ['Create draft','Import ZIP pack','Create from image','Publish','Take offline'])if(await page.getByRole('button',{name,exact:true}).count())throw Error('Read-only action visible: '+name);await page.screenshot({path:'output/http/shell-readonly.png',fullPage:true});return 'BUILT_SHELL_READONLY_UI_PASSED';}`);
    await writeFile(dir+'/shell-readonly.log',readOnly);console.log(readOnly);
  }
} finally { await unlink(statePath).catch(()=>{}); }
