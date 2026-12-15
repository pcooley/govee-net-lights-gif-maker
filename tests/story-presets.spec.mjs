import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { parseGIF, decompressFrames } from 'gifuct-js';

const editor = new URL('../dist/index.html', import.meta.url).href;

test('each category leads with balanced stories on every supported display', async ({page}) => {
  await page.goto(editor);
  const groups = await page.evaluate(async () => {
    await projectsReady;
    const titles = new Set();
    for (const [model, profile] of lightModels) {
      const { width, height } = profile;
      const catalog = profile.curtain ? curtainGallery : netGallery;
      for (const [group, scenes] of Object.entries(catalog)) {
        const stories = scenes.filter(scene => scene[2] === 'story');
        if (stories.length !== 3) throw Error(group);
        for (const [index, story] of stories.entries()) {
          const [title, description, , spec] = story;
          titles.add(title);
          const frames = buildStoryReel(spec,width,height);
          if (spec.cast.length !== index+1 || frames.length !== (index+1)*30 ||
              !description.includes((index+1)+'-part') ||
              frames.some(frame => frame.length !== width*height || !frame.some(Boolean) ||
                frame.some(rgb => !Number.isInteger(rgb) || rgb < 0 || rgb > 0xffffff)) ||
              new Set(frames.map(String)).size < 20) throw Error(model + ' ' + title);
        }
      }
    }
    return titles.size;
  });
  expect(groups).toBe(33);
});

for (const [id,width,height] of [['H6810',20,12],['H6811',40,12],['H70B8',32,48]]) {
  test('story previews, GIF timing and timeline replacement on ' + id, async ({page}) => {
    await page.goto(editor);
    await page.locator('#net-model').selectOption(id);
    await page.getByRole('button',{name:'Browse presets'}).click();
    const cards = page.locator('#preset-gallery button');
    for (const parts of [1,2,3]) {
      const card = cards.nth(parts-1);
      await expect(card).toContainText(parts+'-part');
      await card.click();
      await expect(page.locator('#preset-description')).toContainText(parts*5+' seconds');
      const event = page.waitForEvent('download');
      await page.locator('#preset-download').click();
      const bytes = await readFile(await (await event).path());
      const gif = parseGIF(Uint8Array.from(bytes).buffer);
      expect([gif.lsd.width,gif.lsd.height]).toEqual([width,height]);
      const frames = decompressFrames(gif,true);
      expect(frames).toHaveLength(parts*30);
      expect(frames.reduce((n,f)=>n+f.delay,0)).toBe(parts*5000);
    }
    await page.locator('#preset-placement').selectOption('replace');
    await page.locator('#preset-load').click();
    await expect(page.locator('#frame-count')).toHaveText('90 frames');
  });
}
