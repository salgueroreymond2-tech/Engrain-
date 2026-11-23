# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: frontend\e2e\accessibility.spec.ts >> landing has no serious axe violations
- Location: frontend\e2e\accessibility.spec.ts:11:3

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/", waiting until "networkidle"

```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import AxeBuilder from '@axe-core/playwright';
  3  | 
  4  | const routes = [
  5  |   ['landing', '/'], ['login', '/login'], ['register', '/register'],
  6  |   ['passport-demo', '/passport/engrain-px78912'], ['owner-dashboard', '/owner'],
  7  |   ['workshop-dashboard', '/workshop'],
  8  | ] as const;
  9  | 
  10 | for (const [name, path] of routes) {
  11 |   test(`${name} has no serious axe violations`, async ({ page }) => {
> 12 |     await page.goto(path, { waitUntil: 'networkidle' });
     |                ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  13 |     const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  14 |     const serious = results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''));
  15 |     expect(serious.map((violation) => violation.id), JSON.stringify(serious)).toEqual([]);
  16 |   });
  17 | }
  18 | 
  19 | test('accessibility panel is keyboard reachable and persists settings', async ({ page }) => {
  20 |   await page.goto('/');
  21 |   const trigger = page.getByRole('button', { name: /abrir opciones de accesibilidad/i });
  22 |   await trigger.focus();
  23 |   await expect(trigger).toBeFocused();
  24 |   await page.keyboard.press('Enter');
  25 |   await expect(page.getByRole('heading', { name: 'Accesibilidad' })).toBeVisible();
  26 |   await page.getByRole('combobox', { name: 'Tema' }).selectOption('dark');
  27 |   await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  28 | });
  29 | 
  30 | test('landing supports narrow viewport without horizontal overflow', async ({ page }) => {
  31 |   for (const width of [320, 375, 390, 768, 1024, 1366, 1440]) {
  32 |     await page.setViewportSize({ width, height: 800 });
  33 |     await page.goto('/');
  34 |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  35 |   }
  36 | });
  37 | 
```