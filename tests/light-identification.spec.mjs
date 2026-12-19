import {test,expect} from '@playwright/test';
const url=new URL('../dist/index.html',import.meta.url).href;
test.beforeEach(async({page})=>{await page.route(/^https?:/,r=>r.abort());await page.goto(url);});

test('buyers choose concise product sizes under Govee headings, with pixels on a separate line',async({page})=>{
 const picker=page.getByLabel('Your Govee lights',{exact:true});
 await expect(picker).toHaveValue('H6811');
 await expect(picker.locator('option:checked')).toHaveText('Net Lights · 9.4×2.8 ft [H6811]');
 await expect(page.locator('#light-profile')).toHaveText('Net Lights [H6811] · 9.4×2.8 ft');
 await expect(page.locator('#light-canvas')).toHaveText('Canvas: 40×12 pixels (480 total)');
 await expect(picker).toHaveAccessibleDescription(/40×12 pixels.*product name and size/);
 await picker.selectOption('H6810');
 await expect(picker.locator('option:checked')).toHaveText('Net Lights · 4.7×2.8 ft [H6810]');
 await expect(page.locator('#light-profile')).toHaveText('Net Lights [H6810] · 4.7×2.8 ft');
 await expect(page.locator('#light-canvas')).toHaveText('Canvas: 20×12 pixels (240 total)');
 await page.reload();await expect(picker).toHaveValue('H6810');await expect(page.locator('#light-profile')).toContainText('[H6810]');
 await page.getByText('Not sure which lights you have?',{exact:true}).click();await expect(page.locator('#light-picker-help')).toBeVisible();
});

test('Govee group headings avoid repeated branding and uncertain physical sizes remain omitted',async({page})=>{
 const picker=page.getByLabel('Your Govee lights',{exact:true});
 const options=await picker.locator('option').allTextContents();expect(options).toHaveLength(9);
 expect(await picker.locator('optgroup').evaluateAll(groups=>groups.map(g=>g.label))).toEqual(['Govee','Govee · Experimental profiles']);
 for(const text of options){expect(text).not.toMatch(/Govee|Outdoor| × /);expect(text).toMatch(/\[H[A-Z0-9]+\]$/);}
 await picker.selectOption('H70B4');await expect(page.locator('#light-profile')).toContainText('Curtain Lights 2 [H70B4] · 9.8×6.6 ft');
 await expect(page.locator('#light-canvas')).toHaveText('Canvas: 40×26 pixels (1040 total)');
 await expect(page.locator('#model-compatibility')).toBeVisible();
 await picker.selectOption('H70B8');await expect(page.locator('#light-profile')).toContainText('Lightwall [H70B8]');
 await expect(picker.locator('option:checked')).toHaveText('Lightwall · 32×48 px [H70B8]');
 await picker.selectOption('H70BC');await expect(page.locator('#light-canvas')).toHaveText('Canvas: 20×20 pixels (400 total)');
 await expect(page.locator('#model-compatibility')).toBeVisible();
 expect(await page.locator('#light-profile').innerText()).not.toContain(' ft');
});

test('full selected-light details stay readable and the header does not cover the mobile workspace',async({page})=>{
 await page.setViewportSize({width:320,height:780});
 const picker=page.getByLabel('Your Govee lights',{exact:true});
 await picker.selectOption('H70B5');await expect(page.locator('#light-profile')).toContainText('Curtain Lights 2 [H70B5]');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect((await picker.boundingBox()).height).toBeGreaterThanOrEqual(44);
 expect((await page.locator('#light-profile').boundingBox()).width).toBeGreaterThan(250);
 await expect(page.locator('.header')).toHaveCSS('position','static');
 await page.setViewportSize({width:1280,height:800});await expect(page.locator('.header')).toHaveCSS('position','sticky');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
