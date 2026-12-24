import { projectAction } from './helpers/recent-projects.mjs';
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const url = new URL('../dist/index.html', import.meta.url).href;
const ready = page => page.evaluate(async () => { await projectsReady; await pendingSave; });
const list = page => page.evaluate(async () => { await projectsReady; await pendingSave; return projectStore.list(); });

test('100 projects, including ten 120-frame timelines per model, survive reopening', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto(url);
  await ready(page);
  const stats = await page.evaluate(async () => {
    const start = performance.now();
    const models = [...lightModels.keys()];
    let oldBytes = 0;
    for (let i = 0; i < 100; i++) {
      const model = models[i % models.length];
      const { width, height } = lightModels.get(model);
      const frames = Array.from({length:120}, (_, f) => {
        const pixels = Array(width * height).fill(0);
        pixels[f] = i + 1;
        return pixels;
      });
      const project = { frames, mode:'draw', fps:6, selected:77, response:'test response ' + i,
        frameNames:frames.map((_, f) => 'Frame ' + f), draft:Object.fromEntries(defaultDraft), story:storyEditor.read() };
      oldBytes += 2 * JSON.stringify({ ...project, frames:encodeTimeline(frames) }).length;
      await projectStore.write({ id:'case-' + i, model, filename:i + '.gif', edited:i }, project);
    }
    return { oldBytes, writeMs:performance.now() - start };
  });
  await expect.poll(() => page.evaluate(async () => (await projectStore.list()).projects
    .filter(entry => entry.bytes > 12000).length), {timeout:15000}).toBe(0);
  await page.reload();
  const saved = await list(page);
  expect(saved.projects).toHaveLength(100);
  const readMs = await page.evaluate(async () => {
    const start = performance.now();
    for (let i = 0; i < 100; i++) {
      const project = await projectStore.read('case-' + i);
      if (project.response !== 'test response ' + i || project.selected !== 77 ||
          project.frames.length !== 120 || project.frames.some((frame, f) => frame[f] !== i+1)) throw Error('Lost project ' + i);
    }
    return performance.now() - start;
  });
  console.log('Project benchmark', JSON.stringify({ ...stats, readMs, bytes:saved.projects.reduce((n,p) => n+p.bytes,0) }));
  await page.setViewportSize({ width: 320, height: 740 });
  await page.getByRole('button', { name: 'Recent projects' }).click();
  await expect(page.locator('#project-list button')).toHaveCount(100);
  await page.getByLabel('Search projects').fill('0.GIF');
  await page.getByLabel('Filter by model').selectOption('H6811');
  await expect(page.locator('#project-list button').filter({ hasNotText: 'H6811' })).toHaveCount(0);
  await expect(page.locator('#recent-projects-dialog')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: /^0\.gif H6811/ }).press('Enter');
  await expect(page.locator('#net-model')).toHaveValue('H6811');
  await page.locator('#speed').selectOption('4');
  await ready(page);
  expect(await page.evaluate(async () => (await projectStore.read('case-0')).fps)).toBe(4);
  await page.evaluate(async () => projectStore.remove((await projectStore.list()).projects.find(p => p.id === 'case-2')));
  await page.reload();
  expect((await list(page)).projects).toHaveLength(99);
});

test('migration retries incomplete entries, retains backups and never resurrects deleted projects', async ({ page }) => {
  await page.goto(url);
  await ready(page);
  const source = await page.evaluate(() => {
    const entry = { id:'original', model:'H6811', filename:'Snow.gif', edited:1,
      project:{...currentProjectSnapshot().project, frames:encodeTimeline([Array(480).fill(123)]), frameNames:['Snow'], response:'draft'} };
    const text = JSON.stringify({active:{H6811:entry.id},projects:[entry,{...entry,id:'bad',filename:'bad.gif',project:{frames:['?']}}]});
    localStorage.setItem(recentProjectsKey, text);
    return text;
  });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('interrupted')) {
      sessionStorage.setItem('interrupted','yes');
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function(value,key) {
        if (key === 'recent:original') { this.transaction.abort(); return; }
        return put.call(this,value,key);
      };
    }
  });
  await page.reload();
  expect((await list(page)).projects).toHaveLength(0);
  expect(await page.evaluate(() => projectStore.migrated('recent:original'))).toBeFalsy();
  await page.reload();
  await ready(page);
  const restored = await page.evaluate(async () => {
    const { active, projects } = await projectStore.list();
    return {
      active: active.H6811,
      projects: projects.map(entry => entry.id),
      migrated: await projectStore.migrated('recent:original'),
      response: projects.some(entry => entry.id === 'original')
        ? (await projectStore.read('original')).response
        : null
    };
  });
  expect(restored).toEqual({ active: 'original', projects: ['original'], migrated: true, response: 'draft' });
  await expect(page.locator('#storage-warning')).toContainText('bad.gif');
  await expect(page.locator('#art-data')).toHaveValue('draft');
  expect(await page.evaluate(() => frames[0][0])).toBe(123);
  await page.reload();
  expect((await list(page)).projects).toHaveLength(1);
  await page.evaluate(async () => projectStore.remove((await projectStore.list()).projects[0]));
  await page.reload();
  expect((await list(page)).projects).toHaveLength(0);
  expect(await page.evaluate(() => localStorage.getItem(recentProjectsKey))).toBe(source);
});

test('a stale tab cannot overwrite edits or resurrect a deleted record', async ({page,context}) => {
  await page.goto(url);
  await page.locator('#art-prompt').fill('initial');
  const entry = (await list(page)).projects[0];
  const other = await context.newPage();
  await other.goto(url);
  await expect(other.locator('#art-prompt')).toHaveValue('initial');
  await page.locator('#art-prompt').fill('winner');
  await ready(page);
  await other.locator('#art-prompt').fill('stale');
  await expect(other.locator('#project-status')).toContainText('another tab');
  expect(await page.evaluate(async id => (await projectStore.read(id)).draft['art-prompt'], entry.id)).toBe('winner');
  await page.evaluate(async () => projectStore.remove((await projectStore.list()).projects[0]));
  await other.locator('#art-prompt').fill('later');
  expect((await list(other)).projects).toHaveLength(0);
});

test('v1 and v2 downloadable projects preserve rapid edits and can both be imported', async ({page}) => {
  await page.goto(url);
  await page.locator('#art-prompt').fill('Final idea');
  await page.locator('[data-story="parts"]').selectOption('3');
  await ready(page);
  for (const [action, version] of [['legacy',1],['download',2]]) {
    const pending = page.waitForEvent('download');
    await projectAction(page, action);
    const path = await (await pending).path();
    const file = JSON.parse(await readFile(path,'utf8'));
    expect(file.version).toBe(version);
    expect(file.project.story.parts).toBe('3');
    await projectAction(page, 'import');
    await page.locator('#project-file').setInputFiles(path);
    await page.locator('#import-project-form [type=submit]').click();
    await expect(page.locator('#import-project-dialog')).toBeHidden();
    await expect(page.locator('#art-prompt')).toHaveValue('Final idea');
  }
  expect((await list(page)).projects).toHaveLength(3);
});

test('reload recovers a pending edit even if the last database write never completed', async ({page}) => {
  await page.goto(url);
  await ready(page);
  await page.evaluate(() => {
    projectStore.write = () => new Promise(() => {});
  });
  await page.locator('#art-prompt').fill('Recover my latest draft');
  await page.reload();
  await expect(page.locator('#art-prompt')).toHaveValue('Recover my latest draft');
  expect((await list(page)).projects).toHaveLength(1);
  await page.reload();
  expect((await list(page)).projects).toHaveLength(1);
  expect(await page.evaluate(() => sessionStorage.getItem(recoveryKey))).toBeNull();
});

test('failed autosave keeps the last good record and lets the user export', async ({page}) => {
  await page.goto(url);
  await page.locator('#art-prompt').fill('Saved');
  const before = (await list(page)).projects[0];
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function(...args) {
      if (this.name === 'payloads') return this.transaction.abort();
      return put.apply(this, args);
    };
  });
  await page.locator('#art-prompt').fill('Recoverable');
  await expect(page.locator('#project-status')).toContainText('Unsaved edits');
  await expect(page.locator('#art-prompt')).toHaveValue('Recoverable');
  expect(await page.evaluate(async id => (await projectStore.read(id)).draft['art-prompt'], before.id)).toBe('Saved');
  const pending = page.waitForEvent('download');
  await projectAction(page, 'download');
  const file = JSON.parse(await readFile(await (await pending).path(),'utf8'));
  expect(file.project.draft['art-prompt']).toBe('Recoverable');
});

test('two tabs keep their own model selection when reloaded', async ({ page, context }) => {
  await page.goto(url);
  await ready(page);
  const other = await context.newPage();
  await other.goto(url);
  await ready(other);
  await page.locator('#net-model').selectOption('H6810');
  await expect(page.locator('#editor-size')).toContainText('20 × 12');
  await other.locator('#net-model').selectOption('H70B8');
  await expect(other.locator('#editor-size')).toContainText('32 × 48');
  await page.reload();
  await expect(page.locator('#net-model')).toHaveValue('H6810');
  await other.reload();
  await expect(other.locator('#net-model')).toHaveValue('H70B8');
});

test('older browsers can reopen compressed records using the local decoder', async ({ page }) => {
  await page.goto(url);
  await ready(page);
  await page.evaluate(async () => {
    const frames = Array.from({length:120}, () => Array(480).fill(0x8844ff));
    await projectStore.write({ id:'older', model:'H6811', filename:'purple.gif', edited:1 },
      { frames, fps:4, mode:'draw', response:'purple', frameNames:frames.map(() => 'purple') });
  });
  await expect.poll(() => page.evaluate(async () => (await projectStore.list()).projects[0].bytes)).toBeLessThan(5000);
  await page.addInitScript(() => { window.DecompressionStream = undefined; });
  await page.reload();
  await expect(page.locator('#frame-count')).toHaveText('120 frames');
  expect(await page.evaluate(() => frames[119][479])).toBe(0x8844ff);
});
