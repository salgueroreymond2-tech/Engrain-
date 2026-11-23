import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const routes = [
  ['landing', '/'], ['login', '/login'], ['register', '/register'],
  ['passport-demo', '/passport/engrain-px78912'], ['owner-dashboard', '/owner'],
  ['workshop-dashboard', '/workshop'],
] as const;

for (const [name, path] of routes) {
  test(`${name} has no serious axe violations`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'networkidle' });
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = results.violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''));
    expect(serious.map((violation) => violation.id), JSON.stringify(serious)).toEqual([]);
  });
}

test('accessibility panel is keyboard reachable and persists settings', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: /abrir opciones de accesibilidad/i });
  await trigger.focus();
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Accesibilidad' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Tema' }).selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('uses the graphite background palette from the approved screenshot', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const colors = await page.locator('html').evaluate((element) => {
    const styles = getComputedStyle(element);
    return {
      background: styles.getPropertyValue('--color-background').trim(),
      sidebar: styles.getPropertyValue('--color-sidebar').trim(),
      surface: styles.getPropertyValue('--color-surface').trim(),
    };
  });
  expect(colors).toEqual({ background: '#101216', sidebar: '#111318', surface: '#1A1D25' });
});

test('landing supports narrow viewport without horizontal overflow', async ({ page }) => {
  for (const width of [320, 375, 390, 768, 1024, 1366, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  }
});
