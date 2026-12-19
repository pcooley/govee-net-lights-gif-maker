import { projectAction } from './helpers/recent-projects.mjs';
import { test, expect } from '@playwright/test';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;
const savedProjects = page => page.evaluate(async () => {
  await projectsReady;
  await pendingSave;
  return projectStore.list();
});

test('recalls separate edits by filename, local time, and model', async ({ page }) => {
  await page.goto(editorUrl);
  const model = page.getByLabel('Your Govee lights');
  const frameCount = page.locator('#frame-count');
  await projectAction(page, 'new');
  await page.getByRole('button', { name: 'Blank frame' }).click();
  await page.locator('#speed').selectOption('4');

  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export GIF' }).click();
  const filename = (await downloadEvent).suggestedFilename();
  const first = await page.evaluate(async () => {
    await pendingSave;
    const { id, edited } = (await projectStore.list()).projects[0];
    return { id, labelTime: new Date(edited).toLocaleString() };
  });
  await page.getByRole('button', { name: 'Recent projects' }).click();
  const currentEntry = page.locator('#project-list button').filter({ hasText: filename });
  await expect(currentEntry).toContainText('H6811 · ' + first.labelTime);
  await expect(currentEntry).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Recent projects' })).toBeFocused();

  await model.selectOption('H6810');
  await projectAction(page, 'new');
  await expect(frameCount).toHaveText('1 frame');
  await page.getByRole('button', { name: 'Scrolling text', exact: true }).click();
  await page.getByLabel('Message', { exact: true }).fill('Happy holidays');
  await page.locator('#scroll-speed').selectOption('10');
  await page.reload();
  await expect(model).toHaveValue('H6810');
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('Happy holidays');
  await expect(page.locator('#scroll-speed')).toHaveValue('10');

  await page.getByRole('button', { name: 'Recent projects' }).click();
  await page.locator('#project-list button[data-project-id="' + first.id + '"]').click();
  await expect(model).toHaveValue('H6811');
  await expect(frameCount).toHaveText('2 frames');
  await expect(page.locator('#speed')).toHaveValue('4');
  await page.reload();
  await expect(frameCount).toHaveText('2 frames');
  await page.getByRole('button', { name: 'Recent projects' }).click();
  await page.locator('#project-list button').filter({ hasText: 'happy-holidays-20x12.gif' }).click();
  await expect(page.getByLabel('Message', { exact: true })).toHaveValue('Happy holidays');
});

test('retains all projects beyond the old 1 MB budget', async ({ page }) => {
  await page.goto(editorUrl);
  const putResponse = count => page.locator('#art-data').evaluate((field, size) => {
    field.value = 'x'.repeat(size);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }, count);

  await putResponse(200_000);
  const oldest = (await savedProjects(page)).projects[0].id;
  for (let i = 0; i < 2; i++) {
    await projectAction(page, 'new');
    await putResponse(200_000);
  }
  await putResponse(510_000);
  const snapshot = await savedProjects(page);
  expect(snapshot.projects).toHaveLength(3);
  expect(snapshot.projects.map(project => project.id)).toContain(oldest);
  await page.reload();
  await expect(page.locator('#art-data')).toHaveValue('x'.repeat(510_000));
});

test('keeps the editor usable when IndexedDB is blocked', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => { throw new DOMException('Blocked', 'SecurityError'); };
  });
  await page.goto(editorUrl);
  await page.getByRole('button', { name: 'Blank frame' }).click();
  await expect(page.locator('#frame-count')).toHaveText('19 frames');
  await expect(page.locator('#project-status')).toContainText('Browser storage is unavailable');
});

test('cancels or deletes a chosen saved project from Recent projects', async ({ page }) => {
  await page.goto(editorUrl);
  const saved = () => savedProjects(page);
  await page.getByRole('button', { name: 'Recent projects' }).click();
  await expect(page.locator('#project-list-empty')).toHaveText('No saved projects in this browser yet.');
  await page.keyboard.press('Escape');

  await projectAction(page, 'new');
  const first = (await saved()).active.H6811;
  await page.getByLabel('Your Govee lights').selectOption('H6810');
  await projectAction(page, 'new');
  await page.getByRole('button', { name: 'Blank frame' }).click();
  const current = (await saved()).active.H6810;

  const dialog = page.getByRole('dialog', { name: 'Delete a saved project' });
  const choice = dialog.getByLabel('Project to delete');
  const remove = dialog.getByRole('button', { name: 'Delete project', exact: true });
  await projectAction(page, 'delete');
  await expect(remove).toBeDisabled();
  await choice.selectOption(first);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect((await saved()).projects.map(project => project.id)).toEqual([current, first]);

  await projectAction(page, 'delete');
  await choice.selectOption(first);
  await remove.click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('#project-status')).toContainText('Deleted');
  await expect(page.locator('#frame-count')).toHaveText('2 frames');
  expect((await saved()).active).toEqual({ H6810: current });

  await projectAction(page, 'delete');
  await choice.selectOption(current);
  await remove.click();
  await expect(page.locator('#frame-count')).toHaveText('1 frame');
  expect(await saved()).toEqual({ active: {}, projects: [] });
  await page.reload();
  await page.getByRole('button', { name: 'Recent projects' }).click();
  await expect(page.locator('#project-list-empty')).toHaveText('No saved projects in this browser yet.');
  await page.keyboard.press('Escape');
  expect((await saved()).projects).toHaveLength(0);
});

test('shares an editable project across browser contexts', async ({ page, browser }) => {
  await page.goto(editorUrl);
  await page.getByLabel('Your Govee lights').selectOption('H6810');
  await projectAction(page, 'new');
  await page.getByRole('button', { name: 'Blank frame' }).click();
  await page.locator('#speed').selectOption('4');
  const downloadStarted = page.waitForEvent('download');
  await projectAction(page, 'download');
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
    const openImport = () => projectAction(target, 'import');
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
    await expect(target.getByLabel('Your Govee lights')).toHaveValue('H6811');

    await importFile(file);
    await expect(status).toContainText('Imported');
    await expect(target.getByLabel('Your Govee lights')).toHaveValue('H6810');
    await expect(target.locator('#frame-count')).toHaveText('2 frames');
    await expect(target.locator('#speed')).toHaveValue('4');
    await importFile(file);
    await target.getByRole('button', { name: 'Recent projects' }).click();
    await expect(target.locator('#project-list button')).toHaveCount(2);
    await target.keyboard.press('Escape');
    await target.reload();
    await expect(target.locator('#frame-count')).toHaveText('2 frames');
    await target.getByRole('button', { name: 'Blank frame' }).click();
    await expect(target.locator('#frame-count')).toHaveText('3 frames');

    const readSaved = () => savedProjects(target);
    const before = await readSaved();
    await importFile({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{') });
    await expect(dialog.getByRole('alert')).toContainText('does not contain valid JSON');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect(await readSaved()).toEqual(before);

    await target.evaluate(() => {
      IDBObjectStore.prototype.put = () => { throw new DOMException('Storage full', 'QuotaExceededError'); };
    });
    await importFile(file);
    await expect(dialog.getByRole('alert')).toContainText('could not save this project');
    expect(await readSaved()).toEqual(before);
    await expect(target.locator('#frame-count')).toHaveText('3 frames');
  } finally {
    await receiver.close();
  }
});
