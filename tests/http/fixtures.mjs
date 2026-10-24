import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const dir = resolve('output/http/fixtures'); await mkdir(dir, { recursive: true });
const suffix = Date.now().toString(36);
const author = `Sticker HTTP ${suffix}`, packId = `http-zip-${suffix}`;
const crc = bytes => { let c = 0xffffffff; for (const b of bytes) { c ^= b; for (let n=0;n<8;n++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); } return (c ^ 0xffffffff) >>> 0; };
const chunk = (name, data) => { const type = Buffer.from(name), size = Buffer.alloc(4), sum = Buffer.alloc(4); size.writeUInt32BE(data.length); sum.writeUInt32BE(crc(Buffer.concat([type,data]))); return Buffer.concat([size,type,data,sum]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(16,0); ihdr.writeUInt32BE(16,4); ihdr[8]=8; ihdr[9]=6;
const pixels = Buffer.alloc(16*(1+16*4)); for(let y=0;y<16;y++) for(let x=0;x<16;x++) { const i=y*65+1+x*4; pixels[i]=32;pixels[i+1]=130;pixels[i+2]=200;pixels[i+3]=255; }
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
await writeFile(`${dir}/cover.png`,png); await writeFile(`${dir}/smile.png`,png);
await writeFile(`${dir}/manifest.json`, JSON.stringify({pack_id:packId,name:{en:'HTTP ZIP pack'},author,version:1,cover:'cover.png',default_install:1,stickers:[{key:'smile',file:'smile.png',width:16,height:16}]}));
execFileSync('zip',['-q',`${dir}/${packId}.zip`,'manifest.json','cover.png','smile.png'],{cwd:dir});
await writeFile(`${dir}/run.json`,JSON.stringify({author,packId,image:`${dir}/smile.png`,zip:`${dir}/${packId}.zip`,singlePackId:`http-image-${suffix}`},null,2));
console.log(`Generated isolated HTTP fixture metadata: ${dir}/run.json`);
