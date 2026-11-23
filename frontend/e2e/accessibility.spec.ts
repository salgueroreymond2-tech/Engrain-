import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const routes = [
  ['landing', '/'], ['login', '/login'], ['register', '/register'],
  ['passport-demo', '/passport/engrain-px78912'], ['owner-dashboard', '/owner'],
  ['workshop-dashboard', '/workshop'],
] as const;

for (const [name, path] of routes) {
  test(`${name} has no serious axe violations`, async ({ page }) => {
    if (path === '/owner' || path === '/workshop') {
      const role = path === '/owner' ? 'OWNER' : 'WORKSHOP_ADMIN';
      await page.addInitScript((userRole) => localStorage.setItem('engrain_demo_user', JSON.stringify({ id: `usr-${userRole.toLowerCase()}-demo`, name: 'Cuenta de prueba', email: 'test@engrain.local', role: userRole, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })), role);
    }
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
  await expect.poll(() => page.locator('html').evaluate((element) => getComputedStyle(element).getPropertyValue('--color-background').trim())).toBe('#202830');
});

test('warm beige is the default and authenticated navigation stays graphite', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('engrain_demo_user', JSON.stringify({ id: 'usr-owner-demo', name: 'Cuenta de prueba', email: 'test@engrain.local', role: 'OWNER', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() })));
  await page.goto('/owner', { waitUntil: 'networkidle' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  const palette = await page.locator('html').evaluate((element) => {
    const styles = getComputedStyle(element);
    return { background: styles.getPropertyValue('--color-background').trim(), surface: styles.getPropertyValue('--color-surface').trim(), sidebar: styles.getPropertyValue('--color-sidebar').trim() };
  });
  expect(palette).toEqual({ background: '#D8C8B3', surface: '#F5EFE7', sidebar: '#202830' });
  await expect(page.locator('.app-shell aside').first()).toHaveCSS('background-color', 'rgb(32, 40, 48)');
});

test('landing supports narrow viewport without horizontal overflow', async ({ page }) => {
  for (const width of [320, 375, 390, 768, 1024, 1366, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  }
});
