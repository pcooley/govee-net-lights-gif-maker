import { projectAction } from './helpers/recent-projects.mjs';
import {readFile} from 'node:fs/promises';
import {test,expect} from '@playwright/test';
import {decompressFrames,parseGIF} from 'gifuct-js';
import {cases} from '../scripts/compact-fixtures.mjs';
const url=new URL('../dist/index.html',import.meta.url).href;
const walking=cases.find(c=>c.name==='walking');
const simple={palette:{A:'#FFFFFF'},background:[],frames:[[[0,0,'A']],[[1,0,'A']]]};
const ready=page=>page.evaluate(async()=>{await projectsReady;await pendingSave;});
const file=(art,name='animation.json',mimeType='application/json')=>({name,mimeType,buffer:Buffer.from(typeof art==='string'?art:JSON.stringify(art))});
async function choose(page,art,name,mime){await page.locator('#animation-file').setInputFiles(file(art,name,mime));}
async function replace(page){await page.getByRole('button',{name:'Remove existing frames and import',exact:true}).click();}
async function downloadGif(page){const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export GIF',exact:true}).click();return parseGIF(Uint8Array.from(await readFile(await(await pending).path())).buffer);}
test.beforeEach(async({page})=>{
 await page.route(/^https?:/,route=>route.abort());await page.goto(url);await ready(page);
 await page.evaluate(()=>localStorage.setItem('netlight-studio-h6811-v1',JSON.stringify({frames:[Array(480).fill(0x112233)],frameNames:['Existing'],fps:6})));
 await page.reload();await ready(page);
});

test('file and paste share compact pixels, preview before applying, append, undo and restore backups',async({page})=>{
 const original=await page.evaluate(()=>frames);
 const expected=await page.evaluate(art=>loadPromptArt(JSON.stringify(art)),walking.art);
 await choose(page,walking.art,'雪とキツネ.json');
 await expect(page.locator('#animation-file-status')).toContainText('雪とキツネ.json');
 await expect(page.locator('#response-timing')).toContainText('20 frames · 6 FPS · 3.33 s');
 expect(await page.evaluate(()=>frames)).toEqual(original);
 const canvas=page.locator('#response-preview');const before=await canvas.evaluate(e=>e.toDataURL());
 await page.getByRole('button',{name:'Play response preview',exact:true}).click();
 await expect.poll(()=>canvas.evaluate(e=>e.toDataURL())).not.toBe(before);
 await page.getByRole('button',{name:'Pause response preview',exact:true}).click();
 await page.getByRole('button',{name:'Keep existing frames and append',exact:true}).click();
 await expect(page.locator('#frame-count')).toHaveText('21 frames');
 await page.locator('#undo').click();expect(await page.evaluate(()=>frames)).toEqual(original);
 await choose(page,walking.art,'雪とキツネ.json');await replace(page);expect(await page.evaluate(()=>frames)).toEqual(expected);
 await ready(page);await page.reload();await ready(page);expect(await page.evaluate(()=>frames)).toEqual(expected);
 const pending=page.waitForEvent('download');await projectAction(page, 'download');const backup=await readFile(await(await pending).path());
 await projectAction(page, 'import');await page.locator('#project-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:backup});
 await page.locator('#import-project-form [type=submit]').click();await expect(page.locator('#import-project-dialog')).toBeHidden();expect(await page.evaluate(()=>frames)).toEqual(expected);
 await page.getByLabel('AI response JSON',{exact:true}).fill(JSON.stringify(walking.art));await page.getByRole('button',{name:'Check response',exact:true}).click();await replace(page);
 expect(await page.evaluate(()=>frames)).toEqual(expected);
});

test('120-frame files use the selected model, show settings and export all native GIF frames',async({page})=>{
 for(const [model,w,h] of [['H6810',20,12],['H6811',40,12],['H70B8',32,48]]){
  await page.locator('#net-model').selectOption(model);
  await expect.poll(()=>page.evaluate(()=>({model:modelId,switching}))).toEqual({model,switching:false});
  await ready(page);
  const art={palette:{A:'#FFFFFF'},background:[],frames:Array.from({length:120},(_,i)=>[[i%w,Math.floor(i/w),'A']])};
  const previous=await page.evaluate(()=>frames);
  await choose(page,art,'drawing.dat','application/octet-stream');
  await expect(page.locator('#review-summary')).toContainText(model+' · '+w+' × '+h+' pixels');
  await expect(page.locator('#response-timing')).toContainText('120 frames');expect(await page.evaluate(()=>frames)).toEqual(previous);
  await replace(page);const gif=await downloadGif(page);
  expect([gif.lsd.width,gif.lsd.height]).toEqual([w,h]);const decoded=decompressFrames(gif,true);expect(decoded).toHaveLength(120);
  for(const [i,f] of decoded.entries()){
   const expected=Buffer.alloc(w*h*4);for(let j=3;j<expected.length;j+=4)expected[j]=255;
   expected.fill(255,i*4,i*4+4);expect(Buffer.from(f.patch)).toEqual(expected);
  }
 }
});

test('bad files, backups, unknown formats and rendering limits keep the timeline unchanged',async({page})=>{
 await page.getByLabel('AI response JSON',{exact:true}).fill('existing draft');await ready(page);
 const original=await page.evaluate(()=>frames);
 const heavy={version:2,palette:{A:'#FFFFFF'},frameCount:120,background:[],sprites:{a:Array(96).fill('A'.repeat(96))},tracks:Array.from({length:2},()=>({from:1,to:120,keys:[[1,0,0,'a']]}))};
 for(const [art,message] of [
  ['{','not valid JSON'],[{palette:{}},'rows'],[{...simple,frames:[[[39,0,'AA']],[]]},'invalid run'],
  [{...walking.art,version:99},'Unsupported animation version'],
  [{...walking.art,tracks:[{from:1,to:20,keys:[[1,0,0,'unknown']]}]},'unknown sprite'],
  [heavy,'rendering work'],
  [{format:'netlight-studio-project',version:2,model:'H6811',project:{}},'Recent projects → Import project JSON'],
  [{model:'H6811',fps:4,frameCount:2,animation:simple},'Import only its animation object']
 ]){
  await choose(page,art);await expect(page.locator('#import-feedback')).toContainText(message);
  expect(await page.evaluate(()=>frames)).toEqual(original);await expect(page.locator('#art-data')).toHaveValue('existing draft');await expect(page.locator('#apply-prompt-step')).toBeHidden();
 }
 await choose(page,'');await expect(page.locator('#animation-file-status')).toContainText('empty');
 await page.locator('#animation-file').setInputFiles({name:'large.json',mimeType:'application/json',buffer:Buffer.alloc(4000001,32)});
 await expect(page.locator('#animation-file-status')).toContainText('4 MB');expect(await page.evaluate(()=>frames)).toEqual(original);
 await choose(page,simple);await expect(page.locator('#apply-prompt-step')).toBeVisible();
 await page.locator('#animation-file').setInputFiles([]);await expect(page.locator('#apply-prompt-step')).toBeVisible();
});

test('drop handles one file, rejects several and prevents navigation outside the drop zone',async({page})=>{
 const drop=async(target,count)=>page.evaluate(({target,count,art})=>{
  const data=new DataTransfer();for(let i=0;i<count;i++)data.items.add(new File([JSON.stringify(art)],i+'.json',{type:'application/json'}));
  const event=new DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true});document.querySelector(target).dispatchEvent(event);return event.defaultPrevented;
 },{target,count,art:simple});
 expect(await drop('#animation-drop',2)).toBe(true);await expect(page.locator('#animation-file-status')).toContainText('one animation JSON file');
 expect(await drop('#animation-drop',1)).toBe(true);await expect(page.locator('#review-summary')).toContainText('2 valid frames');
 await expect(page.locator('#animation-drop')).not.toHaveAttribute('data-drag');
 expect(await drop('body',1)).toBe(true);expect(page.url()).toBe(url);
});

test('keyboard file selection works at mobile width and file-delivery prompts keep a paste fallback',async({page})=>{
 await page.setViewportSize({width:320,height:780});
 await page.locator('#animation-file').focus();const chooser=page.waitForEvent('filechooser');await page.locator('#animation-file').press('Enter');
 await(await chooser).setFiles(new URL('../docs/fixtures/compact/walking.json',import.meta.url).pathname);
 await expect(page.locator('#review-summary')).toContainText('20 valid frames');
 expect((await page.locator('#animation-file').boundingBox()).height).toBeGreaterThanOrEqual(44);
 await choose(page,simple,'a'.repeat(200)+'.json');await expect(page.locator('#review-summary')).toContainText('2 valid frames');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByLabel('What should appear and how should it move?',{exact:true}).fill('A waving snowman');
 await page.locator('#advanced > summary').click();await page.locator('#technical > summary').click();
 await page.getByLabel('AI reply delivery').selectOption('file');
 await page.getByRole('button',{name:'Copy AI prompt',exact:true}).click();
 const prompt=await page.locator('#built-prompt').inputValue();expect(prompt).toContain('create animation.json');expect(prompt).toContain('If file creation is unavailable');expect(prompt).not.toContain('Fill in every frame explicitly');
 await ready(page);await page.reload();await ready(page);
 await expect(page.locator('[data-story=delivery]')).toHaveValue('file');
});

test('typing or switching models cancels a slow file read without overwriting the new draft',async({page})=>{
 await page.evaluate(()=>{const original=File.prototype.text;File.prototype.text=function(){return new Promise(resolve=>{window.finishAnimationRead=()=>original.call(this).then(resolve);});};});
 await choose(page,simple);await expect(page.locator('#animation-file-status')).toContainText('Reading');
 await page.getByLabel('AI response JSON',{exact:true}).fill('my newer draft');await page.evaluate(()=>window.finishAnimationRead());
 await expect(page.locator('#art-data')).toHaveValue('my newer draft');await expect(page.locator('#apply-prompt-step')).toBeHidden();
 await choose(page,simple);await page.locator('#net-model').selectOption('H6810');
 await expect.poll(()=>page.evaluate(()=>({model:modelId,switching}))).toEqual({model:'H6810',switching:false});
 await ready(page);
 await page.evaluate(()=>window.finishAnimationRead());await expect(page.locator('#art-data')).not.toHaveValue(JSON.stringify(simple));
 await expect(page.locator('#apply-prompt-step')).toBeHidden();
});

test('response preview speed follows the existing requested-story timing rules',async({page})=>{
 await page.getByLabel('What should appear and how should it move?',{exact:true}).fill('Two white dots');
 await page.locator('#advanced > summary').click();await page.locator('#technical > summary').click();
 await page.getByRole('spinbutton',{name:'Animation frames',exact:true}).fill('2');await page.locator('[data-story=rate]').selectOption('4');
 await page.getByRole('button',{name:'Copy AI prompt',exact:true}).click();
 await choose(page,simple);await expect(page.locator('#response-timing')).toContainText('2 frames · 4 FPS · 0.5 s');
 await expect(page.locator('#response-timing')).toContainText('Appending keeps the existing 6 FPS');await replace(page);await expect(page.locator('#speed')).toHaveValue('4');
});

test('all historical and named headers import implicitly from files',async({page})=>{
 for(const art of [simple,{format:'netlight-studio-animation',version:1,...simple},walking.art,{format:'netlight-studio-animation',...walking.art}]) {
  await choose(page,art);await replace(page);
  expect(await page.evaluate(()=>frames)).toEqual(await page.evaluate(a=>loadPromptArt(JSON.stringify(a)),art));
 }
 await expect(page.getByLabel('AI response format')).toHaveCount(0);
});
