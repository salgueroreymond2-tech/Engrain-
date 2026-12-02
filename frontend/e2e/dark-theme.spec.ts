import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

for (const scenario of [
  { name: 'login', path: '/login', role: null, width: 1360, heading: /Acceso a la plataforma/ },
  { name: 'owner', path: '/owner', role: 'VEHICLE_OWNER', width: 1360, heading: /Mi espacio ENGRAIN/ },
  { name: 'workshop on mobile', path: '/workshop', role: 'WORKSHOP_ADMIN', width: 390, heading: /Tu taller, a mano/ },
] as const) {
  test(`dark theme keeps ${scenario.name} readable`, async ({ page }) => {
    await page.setViewportSize({ width: scenario.width, height: 900 });
    await page.addInitScript((role) => {
      localStorage.setItem('engrain-accessibility', JSON.stringify({ version: 4, theme: 'dark' }));
      if (role) {
        sessionStorage.setItem('engrain_token', 'test-token');
      }
    }, scenario.role);
    if (scenario.role) {
      await page.route('**/api/v1/**', (route) => route.fulfill({ json: { success: true, data: [] } }));
      // Later routes take precedence, so keep these specific responses last.
      await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: { success: true, data: { user: { id: 'test-user', name: 'Prueba', email: 'demo@example.test', role: scenario.role } } } }));
      await page.route('**/api/v1/vehicles', (route) => route.fulfill({ json: { success: true, data: { vehicles: [] } } }));
    }
    await page.goto(scenario.path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('heading', { name: scenario.heading })).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('--color-background', '#172019');
    const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(results.violations, JSON.stringify(results.violations)).toEqual([]);
  });
}
