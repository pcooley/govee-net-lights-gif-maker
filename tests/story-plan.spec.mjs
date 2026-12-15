import { test, expect } from '@playwright/test';
const script = new URL('../dist/story-plan.js', import.meta.url).pathname;
const defaults = { parts: 3, seconds: 15, priority: 'auto', transitions: ['Auto','Auto'], loop: 'Auto' };
test('story segments cover every frame including the return', async ({ page }) => {
  await page.addScriptTag({ path: decodeURIComponent(script) });
  const plan = changes => page.evaluate(input => storyPlan(input), { ...defaults, ...changes });
  expect((await plan({})).segments.map(s => s.count)).toEqual([24,6,24,6,24,6]);
  const custom = await plan({ custom: true, times: [3,2,4,0,4,2], transitions: ['Pan','Cut'] });
  expect(custom.segments.map(s => s.count)).toEqual([18,12,24,0,24,12]);
  for (const parts of [1,2,3]) for (const seconds of [5,10,15,20,30]) {
    const result = await plan({ parts, seconds });
    expect(result.segments.filter(s => s.count).at(-1).last).toBe(result.total);
    expect(result.duration).toBe(seconds);
  }
  for (const count of [2,119,120,121]) {
    const result = await plan({ priority: 'frames', count, rate: 6, parts: 2 });
    if (count === 121) expect(result.error).toBeTruthy();
    else expect(result.total).toBe(count);
  }
  expect((await plan({ priority: 'duration', rate: 8, seconds: 20 })).error).toContain('160');
});
