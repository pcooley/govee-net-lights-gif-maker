import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {cases} from './compact-fixtures.mjs';
const context=vm.createContext({TextEncoder, WIDTH:40, HEIGHT:12, LIMIT:120, modelId:'H6811',gridLabel:()=> '40 × 12'});
for(const file of ['compact-art','prompt-art']) vm.runInContext(fs.readFileSync(new URL('../dist/'+file+'.js',import.meta.url),'utf8'),context);
const normalize=x=>JSON.parse(JSON.stringify(x));
const clone=x=>structuredClone(x);
const load=(art,w=40,h=12)=>normalize(context.loadPromptArt(JSON.stringify(art),w,h));
const sample=()=>({version:2,palette:{A:'#FFFFFF',B:'#FF0000'},frameCount:4,background:[],sprites:{a:['AB','.A']},tracks:[{from:1,to:4,keys:[[1,0,0,'a']]}]});

test('golden sprites match independent v1 pixels on net and portrait displays',()=>{
  for(const fixture of cases) for(const [w,h] of [[20,12],[40,12],[32,48]]) {
    // Static literal scenery is clipped explicitly to the selected display.
    const art=clone(fixture.art);
    art.background=art.background.filter(([x,y])=>x<w&&y<h).map(([x,y,p])=>[x,y,p.slice(0,w-x)]);
    const expected=fixture.expected(w,h);
    if(fixture.name==='sled') expected.frames=expected.frames.map(runs=>runs.map(([x,y,p])=>[x,y,p.slice(0,w)]));
    assert.deepEqual(load(art,w,h),load(expected,w,h),fixture.name+' '+w+'x'+h);
    const converted=normalize(context.compactArtToV1(art,w,h));
    assert.deepEqual(load(converted,w,h),load(expected,w,h));
    assert.equal(load(art,w,h).length,art.frameCount);
  }
});

test('published schema and complete examples match the executable contract',()=>{
  const schema=JSON.parse(fs.readFileSync(new URL('../docs/compact-animation-v2.schema.json',import.meta.url)));
  assert.deepEqual(normalize(context.compactArtSchema(120,40,12)),schema);
  for(const fixture of cases){
    const published=JSON.parse(fs.readFileSync(new URL('../docs/fixtures/compact/'+fixture.name+'.json',import.meta.url)));
    assert.deepEqual(published,fixture.art);
    load(published);
  }
});

test('layer order, transparent dots and explicit erasure stay distinct',()=>{
  const a=sample();a.background=[[0,0,'BBBB']];a.sprites.a=['.A'];a.tracks[0].transparent=true;
  assert.deepEqual(load(a)[0].slice(0,4),[0xFF0000,0xFFFFFF,0xFF0000,0xFF0000]);
  a.tracks[0].transparent=false;
  assert.deepEqual(load(a)[0].slice(0,4),[0,0xFFFFFF,0xFF0000,0xFF0000]);
  a.tracks.push({from:2,to:3,keys:[[2,0,0,'a']]});
  a.tracks[0].keys[0][1]=1;
  assert.equal(load(a)[1][1],0xFFFFFF);
  a.palette.B='#000000';a.sprites.a=['B'];a.tracks[0].transparent=true;
  assert.equal(load(a)[0][1],0);
});

test('mirror then quarter-turns use explicit pixel pivots',()=>{
  const a=sample();a.sprites.a=['AB','A.'];
  for(const [turn,mirror,expected] of [
    [0,false,[[0xFFFFFF,0xFF0000],[0xFFFFFF,0]]],
    [90,false,[[0xFFFFFF,0xFFFFFF],[0,0xFF0000]]],
    [180,false,[[0,0xFFFFFF],[0xFF0000,0xFFFFFF]]],
    [270,false,[[0xFF0000,0],[0xFFFFFF,0xFFFFFF]]],
    [90,true,[[0,0xFF0000],[0xFFFFFF,0xFFFFFF]]]
  ]) {a.tracks[0].turn=turn;a.tracks[0].mirror=mirror;const f=load(a)[0];assert.deepEqual([f.slice(0,2),f.slice(40,42)],expected);}
  a.sprites.a=['AAA','BB.'];a.tracks[0].turn=90;a.tracks[0].mirror=false;
  const f=load(a)[0];assert.deepEqual([f.slice(0,2),f.slice(40,42),f.slice(80,82)],[[0xFF0000,0xFFFFFF],[0xFF0000,0xFFFFFF],[0,0xFFFFFF]]);
});

test('inclusive ranges, pose steps, rounding, holds, clipping and both-axis wrap',()=>{
  const a=sample();a.sprites.b=['B'];a.sprites.a=['A'];a.tracks=[{from:2,to:3,keys:[[2,-1,0,'a'],[3,0,0,'b']],interpolation:'linear'}];
  const f=load(a);assert(f[0].every(x=>x===0));assert(f[1].every(x=>x===0));assert.equal(f[2][0],0xFF0000);assert(f[3].every(x=>x===0));
  a.tracks=[{from:1,to:4,keys:[[1,-1,0,'a'],[3,0,0,'b']],interpolation:'linear'}];
  assert.equal(load(a)[1][0],0xFFFFFF);assert.equal(load(a)[2][0],0xFF0000);assert.deepEqual(load(a)[2],load(a)[3]);
  a.tracks=[{from:1,to:4,keys:[[1,-1,-1,'a']],wrap:'both'}];assert.equal(load(a)[0][479],0xFFFFFF);
  a.tracks=[{from:1,to:4,keys:[[1,100,100,'a']]}];assert(load(a).flat().every(x=>x===0));
});

test('bounded periods, global group time and camera leave background screen-fixed',()=>{
  const a=sample();a.sprites.a=['A'];a.background=[[10,0,'B']];
  a.tracks=[{from:1,to:4,keys:[[1,1,0,'a'],[2,2,0,'a']],period:2,group:'g'}];
  a.groups={g:{keys:[[1,0,0],[4,3,0]],interpolation:'linear'}};
  a.camera={keys:[[1,0,0],[4,3,0]],interpolation:'linear'};
  const f=load(a);assert.deepEqual(f[0],f[2]);assert.deepEqual(f[1],f[3]);assert.equal(f[3][10],0xFF0000);
});

test('malformed data reports paths before allocating or altering input',()=>{
  const edits=[
    [a=>a.version=3,/Unsupported animation version/],
    [a=>a.extra=true,/\$\.extra/],
    [a=>a.frameCount=121,/frameCount/],
    [a=>a.palette.A='red',/palette.A/],
    [a=>a.palette['A\n']='#FFFFFF',/palette/],
    [a=>a.sprites.a=['A\n'],/sprites.a/],
    [a=>a.sprites.a=['AA','A'],/equal width/],
    [a=>a.sprites.a=['C'],/missing C/],
    [a=>a.tracks[0].keys[0][3]='unknown',/tracks\[0\].keys\[0\]\[3\]/],
    [a=>a.tracks[0].keys=[[2,0,0,'a']],/start at frame 1/],
    [a=>a.tracks[0].keys.push([1,1,0,'a']),/strictly increasing/],
    [a=>a.tracks[0].keys[0][1]=0.5,/whole number/],
    [a=>a.tracks[0].to=0,/tracks\[0\].to/],
    [a=>a.tracks[0].period=5,/period/],
    [a=>{a.tracks[0].period=2;a.tracks[0].keys.push([3,0,0,'a']);},/keys/],
    [a=>a.tracks[0].group='missing',/unknown group/],
    [a=>a.groups=null,/groups/],
    [a=>a.groups={g:{keys:[[1,0,0]],group:'g'}},/unknown field/],
    [a=>a.camera={keys:[[2,0,0]]},/start at frame 1/],
    [a=>a.tracks[0].wrap=true,/wrap/],
    [a=>a.tracks[0].turn=45,/turn/],
    [a=>a.tracks[0].transparent=1,/transparent/],
    [a=>a.background=[[39,0,'AA']],/background\[0\]\[2\]/],
    [a=>a.tracks.push(null),/tracks\[1\]/],
    [a=>a.sprites=JSON.parse('{"__proto__":["A"]}'),/names/],
    [a=>a.tracks[0].keys[0][3]='constructor',/unknown sprite/],
    [a=>a.tracks=Array(129).fill(a.tracks[0]),/128/],
    [a=>a.sprites.a=Array(97).fill('A'),/96/],
    [a=>{a.sprites.a=Array(96).fill('A'.repeat(96));a.sprites.b=Array(96).fill('A'.repeat(96));},/combined sprite area/],
    [a=>{a.frameCount=120;a.sprites.a=Array(96).fill('A'.repeat(96));a.tracks=Array(2).fill({from:1,to:120,keys:[[1,0,0,'a']]});},/rendering work/]
  ];
  for(const [edit,message] of edits){const a=sample();edit(a);const before=JSON.stringify(a);assert.throws(()=>load(a),message);assert.equal(JSON.stringify(a),before);}
  assert.throws(()=>context.loadPromptArt('{'+' '.repeat(262144)+JSON.stringify(sample()).slice(1)),/256 KiB/);
});

test('literal v1 and still-image import remain unchanged; compact prompts use one contract',()=>{
  assert.equal(load({palette:{A:'#FFFFFF'},rows:Array(12).fill('A'.repeat(40))})[0][0],0xFFFFFF);
  assert.equal(load({palette:{},background:[],frames:[[],[]]}).length,2);
  const plan={total:20,rate:4,cap:3,format:'compact',segments:[{first:1,last:20,count:20,label:'Scene 1',text:'Wave'}],notes:['Use up to 3 colors.','Shared scenery. Redraw changing pixels in every frame.']};
  const p=context.chatArtPrompt('Snow',20,4,'',plan);
  assert(p.includes('"version"'));assert(p.includes('"const": 2'));assert(p.includes('"maxProperties": 3'));assert(!p.includes('Fill in every frame explicitly'));assert(!p.includes('Redraw changing pixels in every frame'));assert(!p.includes('"frames":'));
  assert(p.includes('Frames 1–20'));assert(p.includes('4 frames per second'));
  assert(p.includes('Sprite dots are transparent unless'));assert(!p.includes('A dot turns an LED off.'));
  const literal=context.chatArtPrompt('Snow',20,4,'',{...plan,format:'literal'});assert(literal.includes('Fill in every frame explicitly'));assert(literal.includes('"frames":'));
  const still=context.chatArtPrompt('Snow',1,4,'',plan);assert(!still.includes('"version"'));assert(still.includes('"rows"'));
});

test('animation file and paste share limits and distinguish backups and settings envelopes',()=>{
  assert.throws(()=>load({format:'netlight-studio-project',version:2,model:'H6811',project:{}}),/Recent projects → Import project JSON/);
  assert.throws(()=>load({model:'H6811',animation:{},fps:6,frameCount:2}),/Import only its animation object/);
  assert.throws(()=>context.loadPromptArt(' '.repeat(262145)),/256 KiB/);
  assert.throws(()=>load({palette:{A:'#FFFFFF'},background:[],frames:[Array.from({length:16385},()=>[0,0,'A']),[]]}),/16384 pixel-run/);
  assert.throws(()=>load({palette:{},background:[],frames:Array.from({length:120},()=>[])},96,96),/expanded pixel/);
});

test('optional file prompts request a real download with complete JSON fallback',()=>{
  const plan={total:20,rate:4,cap:12,delivery:'file',segments:[],notes:[]};
  for(const format of ['literal','compact']){
    const text=context.chatArtPrompt('Snow',20,4,'https://example.com/',{...plan,format});
    assert(text.startsWith('If your chat can create downloadable files'));
    assert(text.includes('animation.json'));assert(text.includes('If file creation is unavailable'));
    assert(!text.includes('import gzip'));assert(!text.includes('Return exactly one complete JSON object in a single fenced JSON code block. Put no text before or after'));
    assert.equal(text.includes('Fill in every frame explicitly'),format==='literal');
  }
});
