import { expect, test } from '@playwright/test';

test('login no ofrece cuentas de demostración ni restaura una sesión simulada', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('engrain_demo_mode', 'true');
    localStorage.setItem('engrain_demo_user', JSON.stringify({ id: 'demo', role: 'OWNER' }));
  });
  await page.goto('/owner');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('button', { name: /demo/i })).toHaveCount(0);
  await expect(page.getByText(/acceso rápido para pruebas/i)).toHaveCount(0);
});

test('el propietario confirma el archivo y solo se retira el vehículo si la API responde correctamente', async ({ page }) => {
  let removeRequests = 0;
  let shouldFail = true;
  await page.addInitScript(() => sessionStorage.setItem('engrain_token', 'test-token'));
  await page.route('**/api/v1/**', (route) => route.fulfill({ json: { success: true, data: [] } }));
  await page.route('**/api/v1/catalog/brands?**', (route) => route.fulfill({ json: { success: true, data: { brands: [] } } }));
  await page.route('**/api/v1/auth/me', (route) => route.fulfill({ json: { success: true, data: { user: { id: 'owner-test', name: 'Prueba', email: 'test@example.test', role: 'VEHICLE_OWNER' } } } }));
  await page.route('**/api/v1/vehicles', (route) => route.fulfill({ json: { success: true, data: { vehicles: [{ id: 'vehicle-test', make: 'Honda', model: 'Civic', year: 2020, mileageKm: 1000, status: 'ACTIVE', dataSource: 'MANUAL' }] } } }));
  await page.route('**/api/v1/vehicles/vehicle-test', async (route) => {
    if (route.request().method() !== 'DELETE') return route.continue();
    removeRequests++;
    if (shouldFail) return route.fulfill({ status: 403, json: { success: false, error: { code: 'FORBIDDEN', message: 'Sin permiso' } } });
    return route.fulfill({ status: 204, body: '' });
  });
  await page.goto('/owner/garage');
  const remove = page.getByRole('button', { name: /Eliminar vehículo 2020 Honda Civic/ });
  await remove.click();
  await expect(page.getByRole('dialog')).toContainText('Los enlaces de pasaporte existentes no se revocan automáticamente');
  await page.getByRole('button', { name: 'Cancelar' }).click();
  expect(removeRequests).toBe(0);
  await remove.click();
  await page.getByRole('button', { name: 'Archivar vehículo' }).click();
  await expect(page.getByRole('alert')).toContainText('Sin permiso');
  await expect(remove).toBeVisible();
  shouldFail = false;
  await page.getByRole('button', { name: 'Archivar vehículo' }).click();
  await expect(remove).toHaveCount(0);
  expect(removeRequests).toBe(2);
});

test('el pasaporte público se adapta a pantallas estrechas y muestra el VIN completo compartido', async ({ page }) => {
  const token = 'test-public-token-with-a-very-long-string-1234567890';
  await page.route('**/api/v1/passports/public/**', (route) => route.fulfill({ json: { success: true, data: { passport: { id: 'test', publicToken: token, status: 'ACTIVE', vehicle: { year: 1998, make: 'Hyundai', model: 'Elantra', vinMasked: 'KMH*************3', plateMasked: 'No compartida', mileageKm: 0 } } } } }));
  for (const width of [320, 375, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(`/passport/${token}`);
    await expect(page.getByRole('heading', { name: 'Pasaporte vehicular compartido' })).toBeVisible();
    await expect(page.getByText('KMH*************3', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await expect(page.getByText(token, { exact: false })).toHaveCount(0);
  }
});
