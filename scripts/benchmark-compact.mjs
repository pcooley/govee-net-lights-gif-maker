// Optional manual measurement; tokenizer is external, not a production dependency.
// node scripts/benchmark-compact.mjs /absolute/path/to/js-tiktoken/dist/index.js
import fs from 'node:fs';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {cases} from './compact-fixtures.mjs';
if(!process.argv[2]) throw Error('Pass an installed js-tiktoken module path. No live AI calls are made.');
const {getEncoding}=await import(pathToFileURL(process.argv[2]));
const enc=getEncoding('o200k_base');
const c=vm.createContext({TextEncoder,WIDTH:40,HEIGHT:12,LIMIT:120,modelId:'H6811',gridLabel:()=> '40 × 12'});
for(const name of ['compact-art','prompt-art']) vm.runInContext(fs.readFileSync(new URL('../dist/'+name+'.js',import.meta.url),'utf8'),c);
const tokens=x=>enc.encode(typeof x==='string'?x:JSON.stringify(x)).length;
const results=[];
for(const fixture of cases){
  // Give v1 a shared background for every invariant pixel and sparse runs.
  // This avoids attributing poor literal authoring to the format itself.
  const literal=fixture.expected(40,12);
  const grids=literal.frames.map(runs=>{
    const p=Array(480).fill('.');
    for(const [x,y,row] of runs) for(let i=0;i<row.length;i++) p[y*40+x+i]=row[i];
    return p;
  });
  const shared=grids[0].map((p,i)=>grids.every(g=>g[i]===p)?p:'.');
  const runs=grid=>Array.from({length:12},(_,y)=>[...grid.slice(y*40,(y+1)*40).join('').matchAll(/[^.]+/g)].map(m=>[m.index,y,m[0]])).flat();
  const expanded={palette:literal.palette,background:runs(shared),frames:grids.map(g=>runs(g.map((p,i)=>shared[i]!=='.'?'.':p)))};
  fixture.art={format:'netlight-studio-animation',...fixture.art};
  const plan={total:fixture.art.frameCount,rate:6,cap:12,segments:[{first:1,last:fixture.art.frameCount,count:fixture.art.frameCount,label:'Scene 1'}],notes:[]};
  const prompt=format=>c.chatArtPrompt(fixture.name,plan.total,6,'',{...plan,format},format==='literal'?1:2);
  results.push({fixture:fixture.name,frames:plan.total,v1Bytes:Buffer.byteLength(JSON.stringify(expanded)),v2Bytes:Buffer.byteLength(JSON.stringify(fixture.art)),v1ResponseTokens:tokens(expanded),v2ResponseTokens:tokens(fixture.art),v1TotalTokens:tokens(prompt('literal'))+tokens(expanded),v2TotalTokens:tokens(prompt('compact'))+tokens(fixture.art)});
}
console.log(JSON.stringify({tokenizer:'o200k_base',samples:results.length,results},null,2));
