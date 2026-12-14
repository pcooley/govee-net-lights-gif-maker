import { test, expect } from '@playwright/test';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;
const storageKey = 'netlight-studio-recent-projects-v1';

test('recalls separate edits by filename, local time, and model', async ({ page }) => {
  await page.goto(editorUrl);
  const projects = page.getByLabel('Recent projects');
  const model = page.getByLabel('Net light model');
  const frameCount = page.locator('#frame-count');
  await projects.selectOption('new');
  await page.getByRole('button', { name: 'Blank frame' }).click();
  await page.locator('#speed').selectOption('4');

  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export GIF' }).click();
  const filename = (await downloadEvent).suggestedFilename();
  const first = await page.evaluate(key => {
    const { id, edited } = JSON.parse(localStorage.getItem(key)).projects[0];
    return { id, labelTime: new Date(edited).toLocaleString() };
  }, storageKey);
  await expect(projects.locator('option').filter({ hasText: filename })).toHaveText(
    filename + ' · ' + first.labelTime + ' · H6811'
  );

  await model.selectOption('H6810');
  await projects.selectOption('new');
  await expect(frameCount).toHaveText('1 frame');
  await page.getByRole('button', { name: 'Scrolling text', exact: true }).click();
  await page.getByLabel('Message', { exact: true }).fill('Happy holidays');
  await page.locator('#scroll-speed').selectOption('10');
  await page.reload();
  await expect(model).toHaveValue('H6810');
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('Happy holidays');
  await expect(page.locator('#scroll-speed')).toHaveValue('10');

  await projects.selectOption(first.id);
  await expect(model).toHaveValue('H6811');
  await expect(frameCount).toHaveText('2 frames');
  await expect(page.locator('#speed')).toHaveValue('4');
  await page.reload();
  await expect(frameCount).toHaveText('2 frames');
  await projects.selectOption(await projects.locator('option').filter({ hasText: 'happy-holidays-20x12.gif' }).getAttribute('value'));
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('Happy holidays');
});

test('evicts oldest projects inside the 1 MB budget and keeps the previous save on an oversized edit', async ({ page }) => {
  await page.goto(editorUrl);
  const projects = page.getByLabel('Recent projects');
  const putResponse = count => page.locator('#art-data').evaluate((field, size) => {
    field.value = 'x'.repeat(size);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }, count);

  await putResponse(200_000);
  const oldest = await projects.locator('option').last().getAttribute('value');
  for (let i = 0; i < 2; i++) {
    await projects.selectOption('new');
    await putResponse(200_000);
  }
  const snapshot = await page.evaluate(key => localStorage.getItem(key), storageKey);
  expect(2 * (storageKey.length + snapshot.length)).toBeLessThanOrEqual(1_000_000);
  expect(JSON.parse(snapshot).projects).toHaveLength(2);
  expect(JSON.parse(snapshot).projects.map(project => project.id)).not.toContain(oldest);

  await putResponse(510_000);
  await expect(page.locator('#project-status')).toContainText('too large to save');
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(snapshot);
});

test('keeps the editor usable when local storage refuses writes', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Storage full', 'QuotaExceededError'); };
  });
  await page.goto(editorUrl);
  await page.getByRole('button', { name: 'Blank frame' }).click();
  await expect(page.locator('#frame-count')).toHaveText('19 frames');
  await expect(page.locator('#project-status')).toContainText('Browser storage is unavailable');
});

test('cancels or deletes a chosen saved project from Recent projects', async ({ page }) => {
  await page.goto(editorUrl);
  const projects = page.getByLabel('Recent projects');
  const saved = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
  await expect(projects.locator('option[value="delete"]')).toHaveCount(0);

  await projects.selectOption('new');
  const first = (await saved()).active.H6811;
  await page.getByLabel('Net light model').selectOption('H6810');
  await projects.selectOption('new');
  await page.getByRole('button', { name: 'Blank frame' }).click();
  const current = (await saved()).active.H6810;

  const dialog = page.getByRole('dialog', { name: 'Delete a saved project' });
  const choice = dialog.getByLabel('Project to delete');
  const remove = dialog.getByRole('button', { name: 'Delete project', exact: true });
  await projects.selectOption('delete');
  await expect(remove).toBeDisabled();
  await choice.selectOption(first);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect((await saved()).projects.map(project => project.id)).toEqual([current, first]);

  await projects.selectOption('delete');
  await choice.selectOption(first);
  await remove.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#project-status')).toContainText('Deleted');
  await expect(page.locator('#frame-count')).toHaveText('2 frames');
  expect((await saved()).active).toEqual({ H6810: current });

  await projects.selectOption('delete');
  await choice.selectOption(current);
  await remove.click();
  await expect(page.locator('#frame-count')).toHaveText('1 frame');
  expect(await saved()).toEqual({ active: {}, projects: [] });
  await page.reload();
  await expect(projects.locator('option')).toHaveCount(4);
});

test('shares an editable project across browser contexts', async ({ page, browser }) => {
  await page.goto(editorUrl);
  const projects = page.getByLabel('Recent projects');
  await page.getByLabel('Net light model').selectOption('H6810');
  await projects.selectOption('new');
  await page.getByRole('button', { name: 'Blank frame' }).click();
  await page.locator('#speed').selectOption('4');
  const downloadStarted = page.waitForEvent('download');
  await projects.selectOption('download');
  const download = await downloadStarted;
  expect(download.suggestedFilename()).toMatch(/\.netlight\.json$/);
  const file = await download.path();

  const receiver = await browser.newContext();
  try {
    const target = await receiver.newPage();
    await target.goto(editorUrl);
    const dialog = target.getByRole('dialog', { name: 'Import project JSON' });
    const input = dialog.getByLabel('Project JSON file');
    const submit = dialog.getByRole('button', { name: 'Import project', exact: true });
    const openImport = () => target.getByLabel('Recent projects').selectOption('import');
    const importFile = async file => {
      await openImport();
      await input.setInputFiles(file);
      await submit.click();
    };
    const status = target.locator('#project-status');
    await openImport();
    await expect(dialog).toBeVisible();
    const picker = target.waitForEvent('filechooser');
    await input.click();
    await (await picker).setFiles([]);
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(target.getByLabel('Net light model')).toHaveValue('H6811');

    await importFile(file);
    await expect(status).toContainText('Imported');
    await expect(target.getByLabel('Net light model')).toHaveValue('H6810');
    await expect(target.locator('#frame-count')).toHaveText('2 frames');
    await expect(target.locator('#speed')).toHaveValue('4');
    await importFile(file);
    await expect(target.locator('#recent-projects optgroup[label="Saved projects"] option')).toHaveCount(2);
    await target.reload();
    await expect(target.locator('#frame-count')).toHaveText('2 frames');
    await target.getByRole('button', { name: 'Blank frame' }).click();
    await expect(target.locator('#frame-count')).toHaveText('3 frames');

    const readSaved = () => target.evaluate(key => localStorage.getItem(key), storageKey);
    const before = await readSaved();
    await importFile({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{') });
    await expect(dialog.getByRole('alert')).toContainText('does not contain valid JSON');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect(await readSaved()).toBe(before);

    await target.evaluate(() => {
      Storage.prototype.setItem = () => { throw new DOMException('Storage full', 'QuotaExceededError'); };
    });
    await importFile(file);
    await expect(dialog.getByRole('alert')).toContainText('could not save this project');
    expect(await readSaved()).toBe(before);
    await expect(target.locator('#frame-count')).toHaveText('3 frames');
  } finally {
    await receiver.close();
  }
});
