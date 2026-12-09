import { expect, test } from '@playwright/test';

test('el propietario consulta AG-05 y ve las limitaciones sin datos simulados', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('engrain_token', 'test-token'));
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path.endsWith('/auth/me')) data = { user: { id: 'test-user', name: 'Usuario de prueba', email: 'demo@example.test', role: 'OWNER' } };
    else if (path.endsWith('/vehicles')) data = { vehicles: [{ id: 'vehicle-test', make: 'Marca', model: 'Modelo', year: 2020, mileageKm: 1000 }] };
    else if (path.endsWith('/ai/agents/AG-05/execute')) data = { isSimulated: false, data: { historyAvailability: { message: 'Historial desconocido' }, inconsistencies: [], missingDocumentation: [] }, warnings: ['La ausencia de registros no prueba ausencia de servicios.'] };
    else return route.fulfill({ status: 404, json: { success: false, error: { code: 'NOT_FOUND', message: 'No disponible' } } });
    return route.fulfill({ status: 200, json: { success: true, data } });
  });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/owner/ai-hub');
  await page.getByText('Revisión manual de registros', { exact: true }).click();
  await page.getByLabel('Vehículo para analizar').selectOption('vehicle-test');
  await page.getByRole('button', { name: 'Analizar historial' }).click();
  await expect(page.getByText('Historial desconocido')).toBeVisible();
  await expect(page.getByText(/no confirma que el historial esté completo/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});

test('planifica mantenimiento sólo después de confirmar', async ({ page }) => {
  let saves = 0;
  await page.addInitScript(() => localStorage.setItem('engrain_token', 'test-token'));
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path.endsWith('/auth/me')) data = { user: { id: 'test-user', name: 'Usuario de prueba', email: 'demo@example.test', role: 'OWNER' } };
    else if (path.endsWith('/vehicles')) data = { vehicles: [{ id: 'vehicle-test', make: 'Marca', model: 'Modelo', year: 2020, mileageKm: 1000 }] };
    else if (path.endsWith('/maintenances') && route.request().method() === 'GET') data = [];
    else if (path.endsWith('/maintenances') && route.request().method() === 'POST') { saves += 1; data = { id: 'schedule-test', title: 'Cambio de aceite', recordType: 'MAINTENANCE_SCHEDULE', mileageKm: 50000 }; }
    else return route.fulfill({ status: 404, json: { success: false, error: { code: 'NOT_FOUND', message: 'No disponible' } } });
    return route.fulfill({ status: 200, json: { success: true, data } });
  });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/owner/ai-hub');
  await page.getByText('Revisión manual de registros', { exact: true }).click();
  await page.getByLabel('Vehículo para mantenimiento').selectOption('vehicle-test');
  await page.getByLabel('Servicio a planificar').fill('Cambio de aceite');
  await page.getByLabel('Kilometraje objetivo (opcional)').fill('50000');
  await page.getByRole('button', { name: 'Revisar programación' }).click();
  expect(saves).toBe(0);
  await page.getByRole('button', { name: 'Guardar programación' }).click();
  await expect(page.getByText(/No se enviará ningún recordatorio automático/)).toBeVisible();
  expect(saves).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});
