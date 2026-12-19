import { projectAction } from './helpers/recent-projects.mjs';
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { decompressFrames, parseGIF } from 'gifuct-js';

const editorUrl = new URL('../dist/index.html', import.meta.url).href;
const animation = {
  palette: { A: '#44aaff', B: '#ff8822' },
  background: [[0, 11, 'BBBB']],
  frames: Array.from({ length: 60 }, (_, index) => [[index % 40, Math.floor(index / 40), 'A']])
};
const validJson = JSON.stringify(animation);
const withRun = run => JSON.stringify({ ...animation, frames: [[run], ...animation.frames.slice(1)] });

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:/, route => route.abort());
  await page.goto(editorUrl);
  await page.evaluate(() => {
    localStorage.setItem('netlight-studio-h6811-v1', JSON.stringify({
      frames: [Array(480).fill(0)], frameNames: ['Existing frame'], fps: 6
    }));
  });
  await page.reload();
  await page.getByLabel('What should appear and how should it move?').fill('A blue pixel moves across the grid');
  await page.locator('#advanced > summary').click();
  await page.locator('#technical > summary').click();
  await page.getByRole('spinbutton', { name: 'Animation frames' }).fill('60');
  await page.getByRole('button', { name: 'Copy AI prompt' }).click();
});

async function checkResponse(page, input) {
  await page.getByLabel('AI response JSON').fill(input);
  await page.getByRole('button', { name: 'Check response' }).click();
}

test('rejects malformed JSON, off-grid runs, and undefined palette letters', async ({ page }) => {
  for (const [input, message] of [
    ['{"palette":', 'The response is not valid JSON'],
    [withRun([39, 0, 'AA']), 'Frame 1 has an invalid run'],
    [withRun([0, 0, 'A A']), 'Frame 1 has an invalid run'],
    [withRun([0, 0, 'C']), 'letter missing from the palette']
  ]) {
    await checkResponse(page, input);
    await expect(page.locator('#import-feedback')).toContainText(message);
    await expect(page.getByRole('button', { name: 'Keep existing frames and append' })).toBeHidden();
    await expect(page.locator('#frame-count')).toHaveText('1 frame');
  }
});

test('appends, enforces timeline capacity, replaces, plays, and exports 60 frames', async ({ page }) => {
  const count = page.locator('#frame-count');
  const append = page.getByRole('button', { name: 'Keep existing frames and append' });
  const replace = page.getByRole('button', { name: 'Remove existing frames and import' });

  await checkResponse(page, validJson);
  await expect(page.locator('#import-feedback')).toContainText('60 valid 40 × 12 frames');
  await append.click();
  await expect(count).toHaveText('61 frames');

  await checkResponse(page, validJson);
  await expect(append).toBeDisabled();
  await expect(append).toHaveAccessibleDescription(/would create 121 frames.*holds up to 120 frames/);
  await expect(replace).toBeEnabled();
  await expect(count).toHaveText('61 frames');
  await replace.click();
  await expect(count).toHaveText('60 frames');

  await checkResponse(page, validJson);
  await expect(append).toHaveAccessibleDescription(/120 frames · 6 FPS · 20 s/);
  await append.click();
  await expect(count).toHaveText('120 frames');
  await expect(page.getByRole('button', { name: 'Blank frame' })).toBeDisabled();

  await checkResponse(page, validJson);
  await replace.click();
  await expect(count).toHaveText('60 frames');

  const canvas = page.locator('#canvas');
  const beforePlayback = await canvas.evaluate(element => element.toDataURL());
  await page.locator('#play').click();
  await expect(page.locator('#play')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => canvas.evaluate(element => element.toDataURL())).not.toBe(beforePlayback);
  await page.locator('#play').click();

  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export GIF' }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/\.gif$/);
  const bytes = await readFile(await download.path());
  const gif = parseGIF(Uint8Array.from(bytes).buffer);
  expect([gif.lsd.width, gif.lsd.height]).toEqual([40, 12]);
  const loop = gif.frames.find(frame => frame.application?.id === 'NETSCAPE2.0');
  // Sub-block ID 1 followed by the little-endian loop count (0 means forever).
  expect(Array.from(loop?.application.blocks ?? [])).toEqual([1, 0, 0]);

  const frames = decompressFrames(gif, true);
  expect(frames).toHaveLength(60);
  // At 6 fps, each three-frame cycle lasts 50 centiseconds.
  expect(frames.map(frame => frame.delay)).toEqual(Array.from({ length: 20 }, () => [170, 160, 170]).flat());

  // Fixed H6811 export RGBAs for off, palette A (#44aaff), and palette B (#ff8822).
  const off = Buffer.from([0, 0, 0, 255]);
  const blue = Buffer.from([14, 66, 255, 255]);
  const orange = Buffer.from([255, 68, 7, 255]);
  const background = Buffer.alloc(40 * 12 * 4).fill(off);
  background.fill(orange, 40 * 11 * 4, (40 * 11 + 4) * 4);

  for (const [index, frame] of frames.entries()) {
    expect(frame.dims, `GIF frame ${index + 1} bounds`).toEqual({ left: 0, top: 0, width: 40, height: 12 });
    const expected = Buffer.from(background);
    blue.copy(expected, index * 4);
    expect(Buffer.from(frame.patch), `GIF frame ${index + 1} pixels`).toEqual(expected);
  }
});

test('offers copyable repair instructions and clears them when the response changes', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const response = page.getByLabel('AI response JSON');
  const instructions = page.getByLabel('Instructions to send to your AI');
  await checkResponse(page, withRun([39, 0, 'AA']));
  await expect(response).toHaveAttribute('aria-invalid', 'true');
  await expect(instructions).toHaveValue(/Frame 1 has an invalid run/);
  await expect(instructions).toHaveValue(/40 × 12 grid for the Govee H6811/);
  await page.getByRole('button', { name: 'Copy fix instructions' }).click();
  await expect(page.locator('#repair-feedback')).toHaveText('Fix instructions copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await instructions.inputValue());
  await response.fill(validJson);
  await expect(instructions).toBeHidden();
  await expect(response).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Check response' }).click();
  await expect(page.getByRole('button', { name: 'Remove existing frames and import' })).toBeVisible();
});

test('copies the exact parser error for malformed and truncated JSON', async ({ page }) => {
  await expect(page.locator('#built-prompt')).toHaveValue(/single fenced JSON code block/);
  const fence = payload => ['```json', payload, '```'].join('\n');
  for (const payload of ['{"palette": [}', '{"palette":']) {
    const expected = await page.evaluate(json => {
      try {
        JSON.parse(json);
      } catch (error) {
        return error.message;
      }
    }, payload);
    await checkResponse(page, fence(payload));
    const instructions = await page.getByLabel('Instructions to send to your AI').inputValue();
    expect(instructions).toContain(expected);
    await expect(page.getByRole('button', { name: 'Check JSON block' })).toBeHidden();
  }
});

test('checks raw or fenced eight-frame JSON and offers explicit recovery for one embedded block', async ({ page }) => {
  const json = JSON.stringify({
    palette: { A: '#ff496c' },
    background: [],
    frames: Array.from({ length: 8 }, (_, index) => [[index + 8, 4, 'AAA']])
  });
  const fenced = ['```json', json, '```'].join('\r\n');
  const recovery = page.getByRole('button', { name: 'Check JSON block' });
  for (const input of [json, fenced]) {
    await checkResponse(page, input);
    await expect(page.locator('#import-feedback')).toContainText('8 valid 40 × 12 frames');
    await expect(recovery).toBeHidden();
  }

  await checkResponse(page, fenced + '\n' + fenced);
  await expect(recovery).toBeHidden();
  await expect(page.getByLabel('Instructions to send to your AI')).toBeVisible();

  const wrapped = 'Here is the animation:\n\n' + fenced + '\n\nDone.';
  await checkResponse(page, wrapped);
  await recovery.click();
  await expect(page.getByLabel('AI response JSON')).toHaveValue(wrapped.replaceAll('\r\n', '\n'));
  await expect(page.getByLabel('Instructions to send to your AI')).toBeHidden();
  await expect(page.locator('#import-feedback')).toContainText('8 valid 40 × 12 frames');
  await page.getByRole('button', { name: 'Remove existing frames and import' }).click();
  await expect(page.locator('#frame-count')).toHaveText('8 frames');
});

test('diagnoses the malformed Gemini snowman frame boundary and imports the corrected animation', async ({ page }) => {
  const snowman = {
    palette: { A: '#FFFDF9', B: '#1E293B', C: '#FF7A1A', D: '#EF4444', E: '#38BDF8', F: '#BAE6FD', H: '#F97316' },
    background: [],
    frames: [14, 15, 16, 16, 14, 12, 11, 13].map((x, index) => {
      const raisedArms = [2, 3, 6].includes(index);
      return [
        [x, 3, '..AAA..'], [x - 1, 4, '.AAAAA.'], [x - 1, 5, '.AB.BA.'],
        [x - 1, 6, '.AACAA.'], [x - 2, 7, 'DDDDDDDD'], [x - 3, 8, '.AAAAAA.'],
        ...(raisedArms
          ? [[x - 4, 8, 'H'], [x + 3, 8, 'H'], [x - 3, 9, '.AAAAAA.']]
          : [[x - 4, 9, 'H.AAAA.H']]),
        [x - 3, 10, '.AAAAAA.'], [x - 2, 11, '.AAAAA.'],
        [4, index + 1, 'F'], [10, index + 3, 'E'], [22, index, 'E'],
        [28, (index + 5) % 12, 'F'], [34, index + 2, 'E'], [37, (index + 8) % 12, 'F']
      ];
    })
  };
  const corrected = JSON.stringify(snowman);
  const malformed = corrected.replace(']],[[15,3,"..AAA.."]', ']],[null],[15,3,"..AAA.."]');
  const feedback = page.locator('#import-feedback');
  const count = page.locator('#frame-count');
  const response = page.getByLabel('AI response JSON');
  const instructions = page.getByLabel('Instructions to send to your AI');
  const replace = page.getByRole('button', { name: 'Remove existing frames and import' });

  await checkResponse(page, malformed);
  await expect(feedback).toContainText('The response is not valid JSON.');
  await expect(feedback).toContainText('Remove the stray [null] and add an opening [ before [15,3,"..AAA.."]');
  await expect(instructions).toHaveValue(/Each frame must be an array/);
  await expect(response).toHaveValue(malformed);
  await expect(replace).toBeHidden();
  await expect(count).toHaveText('1 frame');

  const invalidRun = JSON.stringify({ ...snowman, frames: [snowman.frames[0], [null], ...snowman.frames.slice(2)] });
  await checkResponse(page, invalidRun);
  await expect(feedback).toContainText('Frame 2, run 1 must be a [x, y, "pixels"] array.');
  await expect(count).toHaveText('1 frame');

  await checkResponse(page, corrected);
  await expect(feedback).toContainText('8 valid 40 × 12 frames');
  await replace.click();
  await expect(count).toHaveText('8 frames');
});

test('plans the snowman story in seconds and retains hidden scenes', async ({ page }) => {
  const field = key => page.locator('[data-story="' + key + '"]');
  await field('priority').selectOption('auto');
  await field('parts').selectOption('3');
  await page.locator('#beats > summary').click();
  await field('text0').fill('Tip hat');
  await field('text2').fill('Fox sniffs');
  await field('text4').fill('Wave and exit');
  await field('parts').selectOption('1');
  await field('parts').selectOption('3');
  await field('move1').selectOption('Pan left');
  await field('move3').selectOption('Cut');
  await field('timing').selectOption('Custom');
  for (const [i, seconds] of [3,2,4,0,4,2].entries()) {
    if (seconds) await field('time' + i).fill(String(seconds));
  }
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#copy-animation').click();
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  for (const text of ['1–18','19–30','31–54','55–78','79–90','Wave and exit']) expect(prompt).toContain(text);
  await checkResponse(page, JSON.stringify({ ...animation, frames: animation.frames.concat(animation.frames.slice(0,30)) }));
  await expect(page.locator('#review-summary')).toHaveText('90 valid frames · H6811 · 40 × 12 pixels');
  await expect(page.locator('#replace-effect')).toContainText('90 frames · 6 FPS · 15 s');
  await page.locator('#replace-art').click();
  await expect(page.locator('#canvas-title')).toBeFocused();
  await expect(page.locator('#frame-count')).toHaveText('90 frames');
  const download = page.waitForEvent('download');
  await page.locator('#export').click();
  const gif = parseGIF(Uint8Array.from(await readFile(await (await download).path())).buffer);
  expect([gif.lsd.width, gif.lsd.height]).toEqual([40, 12]);
  expect(decompressFrames(gif, true)).toHaveLength(90);
  await page.reload();
  await expect(page.locator('#advanced')).not.toHaveAttribute('open', '');
  await expect(field('text4')).toHaveValue('Wave and exit');
  await expect(page.locator('#beat-preview')).toContainText('Total 15 s');
});

test('camera instructions ignore dormant choices and reverse within budget', async ({ page }) => {
  const field = key => page.locator('[data-story="' + key + '"]');
  await page.locator('#camera > summary').click();
  await field('camera').selectOption('Pan');
  await field('pan').selectOption('Right');
  await field('camera').selectOption('Fixed');
  await expect(field('pan')).toBeHidden();
  await page.locator('#beats > summary').click();
  await field('loop').selectOption('Reverse');
  for (const n of [60,61]) {
    await field('count').fill(String(n));
    await page.locator('#copy-animation').click();
    const prompt = await page.locator('#built-prompt').inputValue();
    expect(prompt).toContain('Scene camera: Fixed');
    expect(prompt).not.toContain('Pan Right');
    expect(prompt).toContain('32–' + n);
    expect(prompt.includes('holding the apex')).toBe(n === 61);
  }
});

for (const [model, width] of [['H6811',40],['H6810',20]]) {
  for (const rate of [4,6]) test(model + ' round trips 120 frames at ' + rate + ' FPS', async ({ page }) => {
    const el = id => page.locator('#' + id);
    if (model !== 'H6811') {
      await el('net-model').selectOption(model);
      await el('prompt-mode').click();
      await el('art-prompt').fill('Snow');
      await page.locator('#advanced > summary').click();
      await page.locator('#technical > summary').click();
    }
    await el('chat-frames').fill('120');
    await page.locator('[data-story="rate"]').selectOption(String(rate));
    await el('copy-animation').click();
    const data = { palette: { A: '#FFFFFF' }, background: [],
      frames: Array.from({length:120}, (_, i) => [[i % width, Math.floor(i / width), 'A']]) };
    await checkResponse(page, JSON.stringify(data));
    await el('replace-art').click();
    await expect(el('speed')).toHaveValue(String(rate));
    await el('play').click();
    await expect(el('play')).toHaveAttribute('aria-pressed', 'true');
    await el('play').click();
    const pending = page.waitForEvent('download');
    await projectAction(page, 'download');
    const buffer = await readFile(await (await pending).path());
    await page.reload();
    await expect(el('frame-count')).toHaveText('120 frames');
    await projectAction(page, 'import');
    await el('project-file').setInputFiles({ name:'story.json', mimeType:'application/json', buffer });
    await page.locator('#import-project-form [type="submit"]').click();
    await expect(el('import-project-dialog')).toBeHidden();
    await expect(el('chat-frames')).toHaveValue('120');
    const download = page.waitForEvent('download');
    await el('export').click();
    const gif = parseGIF(Uint8Array.from(await readFile(await (await download).path())).buffer);
    expect([gif.lsd.width,gif.lsd.height]).toEqual([width,12]);
    const decoded = decompressFrames(gif,true);
    expect(decoded).toHaveLength(120);
    expect(decoded.reduce((sum,frame) => sum + frame.delay,0)).toBe(120000 / rate);
    expect(decoded.map(frame => frame.patch.findIndex((value,i) => i % 4 === 0 && value > 0) / 4))
      .toEqual(Array.from({length:120}, (_, i) => i));
  });
}

test('technical overrides show corrections and constrain only the request', async ({ page }) => {
  const field = key => page.locator('[data-story="' + key + '"]');
  await field('seconds').selectOption('20');
  await field('rate').selectOption('8');
  await expect(page.locator('#story-status')).toContainText('160 frames');
  await page.locator('#shorter').click();
  await field('cap').fill('3');
  await page.locator('#copy-animation').click();
  const prompt = await page.locator('#built-prompt').inputValue();
  expect(prompt).toContain('"maxProperties": 3');
  expect(prompt).toContain('120 frames');
  await expect(page.locator('#story-prompt')).toHaveValue(prompt);
});

test('beginner path and keyboard disclosure work at 320px and desktop', async ({ page }) => {
  await page.locator('#story-reset').click();
  for (const width of [320,1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.reload();
    await expect(page.locator('#chat-frames')).toBeHidden();
    const advanced = page.locator('#advanced > summary');
    await advanced.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#chat-frames')).toBeHidden();
    await expect(page.locator('#camera > summary')).toBeVisible();
    await page.locator('#technical > summary').click();
    await page.locator('[data-story="colors"]').fill('bad');
    await advanced.click();
    await page.locator('#copy-animation').click();
    await expect(page.locator('[data-story="colors"]')).toBeFocused();
    await page.locator('#story-reset').click();
    await page.locator('#copy-animation').click();
    await expect(page.locator('#built-prompt')).toHaveValue(/exactly 30 frames/);
    const rect = await page.locator('#story').boundingBox();
    expect(rect.x + rect.width).toBeLessThanOrEqual(width + 1);
  }
  await page.locator('#net-model').selectOption('H70B8');
  await page.locator('#prompt-mode').click();
  await page.locator('#art-prompt').fill('Twinkling lights');
  await page.locator('#copy-animation').click();
  await expect(page.locator('#built-prompt')).toHaveValue(/32 × 48/);
});

test('manual copy stays in Studio and selects the prompt when clipboard access fails', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('popup', () => errors.push('Unexpected popup'));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { throw Error('Denied'); } } });
  });
  for (const width of [320,1280]) {
    await page.setViewportSize({width, height:800});
    await page.reload();
    await expect(page.locator('#create-chatgpt')).toHaveCount(0);
    await page.locator('#advanced > summary').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#copy-animation')).toBeFocused();
    await page.keyboard.press('Enter');
    const manual = page.locator('#built-prompt');
    await expect(manual).toBeVisible();
    await expect(manual).toBeFocused();
    expect(await manual.evaluate(el => el.selectionStart === 0 && el.selectionEnd === el.value.length && !!el.value)).toBe(true);
    await expect(page.getByRole('link', {name:'ChatGPT', exact:true})).toHaveAttribute('href','https://chatgpt.com/');
  }
  expect(errors).toEqual([]);
});

test('review cancellation and an edited reply leave the animation intact until explicitly applied', async ({ page }) => {
  const canvas = page.locator('#canvas');
  const snapshot = () => canvas.evaluate(element => element.toDataURL());
  const original = await snapshot();
  const reply = page.getByLabel('AI response JSON');
  const chooseReplacement = page.locator('#replace-art');

  await checkResponse(page, 'invalid');
  await expect(reply).toHaveValue('invalid');
  await expect(reply).toHaveAttribute('aria-invalid', 'true');
  expect(await snapshot()).toBe(original);

  await checkResponse(page, validJson);
  await expect(page.locator('#review-title')).toBeFocused();
  await page.getByRole('button', { name: 'Cancel review' }).click();
  await expect(reply).toHaveValue(validJson);
  await expect(chooseReplacement).toBeHidden();
  expect(await snapshot()).toBe(original);

  await checkResponse(page, validJson);
  const shortReply = JSON.stringify({ ...animation, frames: animation.frames.slice(0, 2) });
  await reply.fill(shortReply);
  await expect(reply).toBeFocused();
  await expect(chooseReplacement).toBeHidden();
  await expect(page.locator('#import-feedback')).toHaveText('Response changed. Check it again before importing.');
  expect(await snapshot()).toBe(original);

  await page.getByRole('button', { name: 'Check response' }).click();
  await expect(page.locator('#review-warning')).toContainText('The prompt requested 60 frames. This reply has 2.');
  await chooseReplacement.click();
  await expect(page.locator('#frame-count')).toHaveText('2 frames');
  expect(await snapshot()).not.toBe(original);
  await page.getByRole('button', { name: 'Undo import' }).click();
  await expect(page.locator('#frame-count')).toHaveText('1 frame');
  await expect(reply).toBeFocused();
  await expect(reply).toHaveValue(shortReply);
  expect(await snapshot()).toBe(original);
});

test('append and replace both use a blank placeholder and explain the result', async ({ page }) => {
  await page.getByRole('button', { name: 'Draw by hand' }).click();
  await page.getByRole('button', { name: 'Duplicate frame' }).click();
  await page.getByRole('button', { name: 'Delete all frames' }).click();
  await page.getByRole('button', { name: 'Create with AI' }).click();
  await expect(page.locator('#frame-count')).toHaveText('1 frame');
  const reply = JSON.stringify({ ...animation, frames: animation.frames.slice(0, 2) });
  await checkResponse(page, reply);
  await expect(page.locator('#append-effect')).toContainText('Uses the blank placeholder. Result: 2 frames · 6 FPS · 0.33 s.');
  await expect(page.locator('#replace-effect')).toContainText('Uses the blank placeholder. Result: 2 frames · 6 FPS · 0.33 s.');
  await page.locator('#load-art').click();
  await expect(page.locator('#frame-count')).toHaveText('2 frames');
});

test('apply verifies the checked text before importing', async ({ page }) => {
  await checkResponse(page, validJson);
  await page.locator('#art-data').evaluate(field => { field.value = 'different'; });
  await page.locator('#replace-art').click();
  await expect(page.locator('#frame-count')).toHaveText('1 frame');
  await expect(page.locator('#check-art')).toBeFocused();
  await expect(page.locator('#import-feedback')).toContainText('Check it again');
});

test('preset capacity reflects the proposed edit and undo restores the timeline', async ({page}) => {
  await checkResponse(page, JSON.stringify({...animation, frames:[...animation.frames,...animation.frames]}));
  await page.locator('#replace-art').click();
  await page.locator('#preset-mode').click();
  await page.locator('#preset-gallery button').first().click();
  await page.locator('#preset-placement').selectOption('append');
  await expect(page.locator('#capacity')).toContainText('150 / 120');
  await expect(page.locator('#preset-load')).toBeDisabled();
  await expect(page.locator('#preset-download')).toBeEnabled();
  await page.locator('#preset-placement').selectOption('replace');
  await expect(page.locator('#capacity')).toContainText('30 / 120');
  await page.locator('#preset-load').click();
  await expect(page.locator('#frame-count')).toHaveText('30 frames');
  await page.locator('#undo').click();
  await expect(page.locator('#frame-count')).toHaveText('120 frames');
});
