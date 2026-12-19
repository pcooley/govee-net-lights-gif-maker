import { projectAction } from './helpers/recent-projects.mjs';
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { decompressFrames, parseGIF } from 'gifuct-js';
import { cases } from '../scripts/compact-fixtures.mjs';
const url=new URL('../dist/index.html',import.meta.url).href;
const walking=cases.find(x=>x.name==='walking');
const fox=cases.find(x=>x.name==='snowman-fox-cut');
test.beforeEach(async({page})=>{
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(url);
  await page.evaluate(()=>localStorage.setItem('netlight-studio-h6811-v1',JSON.stringify({frames:[Array(480).fill(0x112233)],frameNames:['Existing'],fps:6})));
  await page.reload();
});
async function prompt(page){
  await page.getByLabel('What should appear and how should it move?').fill('A snowman waves as a fox passes');
  await page.locator('#advanced > summary').click();
  await page.locator('#technical > summary').click();
  await page.getByRole('button',{name:'Copy AI prompt',exact:true}).click();
}
async function check(page,art){
  await page.getByLabel('AI response JSON').fill(JSON.stringify(art));
  await page.getByRole('button',{name:'Check response',exact:true}).click();
}
async function gif(page){
  const waiting=page.waitForEvent('download');await page.getByRole('button',{name:'Export GIF',exact:true}).click();
  return parseGIF(Uint8Array.from(await readFile(await(await waiting).path())).buffer);
}
test('current prompts are automatic without a version selector',async({page})=>{
  await expect(page.getByLabel('AI response format')).toHaveCount(0);
  await prompt(page);
  await expect(page.locator('#built-prompt')).toHaveValue(/netlight-studio-animation/);
  const text=await page.locator('#built-prompt').inputValue();
  expect(text).not.toContain('Fill in every frame explicitly');expect(text).toContain('"tracks":');
  await page.getByRole('button',{name:'Restore automatic settings'}).click();
  await page.getByRole('button',{name:'Copy AI prompt',exact:true}).click();
  await expect(page.locator('#built-prompt')).toHaveValue(/netlight-studio-animation/);
});
test('compact import supports append, replace, undo and repair without damaging the timeline',async({page})=>{
  await prompt(page);
  await check(page,walking.art);
  await page.getByRole('button',{name:'Keep existing frames and append'}).click();
  await expect(page.locator('#frame-count')).toHaveText('21 frames');
  await page.locator('#undo').click();await expect(page.locator('#frame-count')).toHaveText('1 frame');
  const invalid=structuredClone(walking.art);invalid.tracks[0].keys[0][3]='missing';
  await check(page,invalid);
  await expect(page.locator('#import-feedback')).toContainText('tracks[0].keys[0][3]');
  await expect(page.locator('#repair-prompt')).toHaveValue(/keep version:2/);
  expect(await page.evaluate(()=>frames[0][0])).toBe(0x112233);
  await check(page,walking.art);
  await page.getByRole('button',{name:'Remove existing frames and import'}).click();
  await expect(page.locator('#frame-count')).toHaveText('20 frames');
  const expected=await page.evaluate(art=>loadPromptArt(JSON.stringify(art)),walking.expected(40,12));
  expect(await page.evaluate(()=>frames)).toEqual(expected);
  await page.evaluate(async()=>{await pendingSave;});
  await page.reload();
  await page.evaluate(async()=>{await projectsReady;});
  expect(await page.evaluate(()=>frames)).toEqual(expected);
  const pending=page.waitForEvent('download');await projectAction(page, 'download');
  const backup=await readFile(await(await pending).path());
  expect(backup.length).toBeGreaterThan(0);
  await projectAction(page, 'import');
  await page.locator('#project-file').setInputFiles({name:'compact-project.json',mimeType:'application/json',buffer:backup});
  await page.locator('#import-project-form [type="submit"]').click();
  await expect(page.locator('#import-project-dialog')).toBeHidden();
  expect(await page.evaluate(()=>frames)).toEqual(expected);
});
test('90-frame cut imports and exports the same GIF pixels and timing as literal v1',async({page})=>{
  await prompt(page);await check(page,fox.art);
  await page.getByRole('button',{name:'Remove existing frames and import'}).click();
  const compact=await gif(page);
  expect([compact.lsd.width,compact.lsd.height]).toEqual([40,12]);
  const compactFrames=decompressFrames(compact,true);expect(compactFrames).toHaveLength(90);
  await page.locator('#play').click();await expect(page.locator('#play')).toHaveAttribute('aria-pressed','true');await page.locator('#play').click();
  await check(page,fox.expected(40,12));
  await page.getByRole('button',{name:'Remove existing frames and import'}).click();
  const literal=decompressFrames(await gif(page),true);
  expect(compactFrames.map(f=>({dims:f.dims,delay:f.delay,patch:[...f.patch]}))).toEqual(literal.map(f=>({dims:f.dims,delay:f.delay,patch:[...f.patch]})));
});

test('animation export uses edited pixels and current headers, with an older-app option',async({page})=>{
  await prompt(page);await check(page,walking.expected(40,12));
  await page.getByRole('button',{name:'Remove existing frames and import'}).click();
  await page.evaluate(()=>{frames[0][0]=0xFF0000;});
  const expected=await page.evaluate(()=>frames);
  for(const [id,canonical] of [['animation-json-export',true],['animation-legacy-export',false]]) {
    await page.locator('#export-options > summary').click();
    const waiting=page.waitForEvent('download');await page.locator('#'+id).click();
    const art=JSON.parse(await readFile(await(await waiting).path(),'utf8'));
    expect(art.format).toBe(canonical?'netlight-studio-animation':undefined);
    expect(await page.evaluate(a=>loadPromptArt(JSON.stringify(a)),art)).toEqual(expected);
  }
  await check(page,{format:'netlight-studio-animation',version:99});
  await expect(page.locator('#import-feedback')).toContainText('Update Netlight Studio');
  expect(await page.evaluate(()=>frames)).toEqual(expected);
});
