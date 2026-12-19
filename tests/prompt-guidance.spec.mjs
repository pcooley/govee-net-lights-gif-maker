import { test, expect } from '@playwright/test';
import { fileURLToPath } from 'node:url';

for (const [model, width, height] of [['H6811',40,12], ['H6810',20,12], ['H70B8',32,48]]) {
  test(`readable guidance preserves image, animation and story contracts on ${model}`, async ({ page }) => {
    await page.addScriptTag({ content: `var WIDTH=${width}, HEIGHT=${height}, modelId=${JSON.stringify(model)}; function gridLabel() { return WIDTH + ' × ' + HEIGHT; }` });
    for (const script of ['story-plan.js', 'compact-art.js', 'prompt-art.js']) {
      await page.addScriptTag({ path: fileURLToPath(new URL('../dist/' + script, import.meta.url)) });
    }
    const cases = await page.evaluate(() => {
      const description = 'Quiet blue winter portrait. Keep the camera fixed.';
      const plan = storyPlan({ parts: 2, seconds: 20, priority: 'auto', transitions: ['Zoom'], loop: 'Return pan' });
      plan.notes = ['Personality: Natural. Scene camera: Fixed. During holds keep everything still.'];
      return [[1, undefined], [20, undefined], [plan.total, plan]].map(([count, plan]) => ({
        count, prompt: chatArtPrompt(description, count, 4, '', plan),
        schema: count === 1 ? promptArtSchema(count, plan?.cap) : compactArtSchema(count, WIDTH, HEIGHT, plan?.cap), description
      }));
    });
    for (const { prompt, schema, description, count } of cases) {
      expect(prompt).toContain(JSON.stringify(description));
      expect(prompt).toContain(JSON.stringify(schema, null, 2));
      expect(prompt).toContain('defining silhouette');
      expect(prompt).toContain('important parts connected');
      expect(schema.additionalProperties).toBe(false);
      if (count === 1) {
        expect(prompt).toContain('one still image');
        expect(prompt).not.toContain('cheerfully waving');
        expect(schema.properties.rows.minItems).toBe(height);
        expect(schema.properties.rows.items.minLength).toBe(width);
      } else {
        expect(prompt).toContain('do not add beats or override holds');
        expect(schema.properties.frameCount.const).toBe(count);
        expect(schema.properties.background.items.prefixItems[0].maximum).toBe(width-1);
        expect(schema.properties.background.items.prefixItems[1].maximum).toBe(height-1);
      }
    }
    expect(cases[2].prompt).toContain('Personality: Natural');
    expect(cases[2].prompt).toContain('During holds keep everything still');
    expect(cases[2].prompt).toContain('Return pan');
  });
}
