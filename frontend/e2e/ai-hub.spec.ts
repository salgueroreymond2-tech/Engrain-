import { expect, test } from '@playwright/test';

// Synthetic HTTP fixtures verify the interface contract, not live DeepSeek or Supabase.
const vehicleId = 'cm123456789012345678901234';
const vehicle = { id: vehicleId, make: 'Toyota', model: 'Corolla', year: 2020, mileageKm: 47500, plate: 'ABC123', dataSource: 'MANUAL' };
const inspection = { enabled: true, task: { id: 'ctx_synthetic', catalogId: 'AG-04', agentId: 'maintenance', module: 'garage', status: 'COMPLETED', createdAt: '2026-12-09T12:00:00Z', errorCode: null, result: { answer: 'Revisión de prueba basada en los registros disponibles.', provider: 'LOCAL_EVIDENCE', model: null, evidenceSufficient: true, humanReviewStatus: 'NOT_REQUIRED', limitations: [], sources: [], totalTokens: null, fallbackReason: null, isSimulated: false } } };

test('assistance opens vehicle results instead of diagnostics or conversational forms', async ({ page }) => {
  const inspections: Array<{ module: string; vehicleId: string }> = [];
  const legacyCalls: string[] = [];
  await page.addInitScript(() => sessionStorage.setItem('engrain_token', 'synthetic-ui-test-token'));
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path.endsWith('/auth/me')) data = { user: { id: 'synthetic-owner', name: 'Usuario de prueba', email: 'synthetic@example.test', role: 'VEHICLE_OWNER' } };
    else if (path.endsWith('/vehicles')) data = { vehicles: [vehicle] };
    else if (path.endsWith('/ai/contextual/activity')) data = { items: [], dailyTaskLimit: 8, pricesConfigured: false };
    else if (path.endsWith('/ai/contextual/inspect')) { inspections.push(route.request().postDataJSON()); data = inspection; }
    else { if (path.endsWith('/ai/chat') || path.endsWith('/execute')) legacyCalls.push(path); return route.fulfill({ status: 404, json: { success: false, error: { code: 'NOT_FOUND', message: 'Sin datos de prueba' } } }); }
    await route.fulfill({ json: { success: true, data } });
  });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/owner');
  await page.getByRole('link', { name: 'Abrir asistencia', exact: true }).click();
  await expect(page).toHaveURL(url => url.pathname === '/owner/ai-hub' && url.searchParams.get('vehicleId') === vehicleId);
  await expect(page.getByRole('heading', { name: 'Asistencia ENGRAIN', exact: true, level: 1 })).toBeVisible();
  const assistance = page.getByRole('region', { name: 'Asistencia contextual ENGRAIN' });
  await expect(assistance.getByText('Revisión de prueba basada en los registros disponibles.')).toBeVisible();
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await expect(page.getByText('Revisión manual de registros', { exact: true })).toHaveCount(0);
  await page.getByLabel('Área de asistencia').selectOption('history');
  await expect.poll(() => inspections.some(item => item.module === 'history' && item.vehicleId === vehicleId)).toBeTruthy();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.reload();
  await expect(assistance.getByText('Revisión de prueba basada en los registros disponibles.')).toBeVisible();
  expect(legacyCalls).toEqual([]);
});

test('vehicle detail restores the saved provider VIN without manual input, institutional duplicate, or paid query', async ({ page }) => {
  let vinSaved = false;
  let paidQueries = 0;
  let syncCalls = 0;
  const vin = '1HGCM82633A004352';
  await page.addInitScript(() => sessionStorage.setItem('engrain_token', 'synthetic-ui-test-token'));
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown;
    if (path.endsWith('/auth/me')) data = { user: { id: 'synthetic-owner', name: 'Usuario de prueba', email: 'synthetic@example.test', role: 'VEHICLE_OWNER' } };
    else if (path === '/api/v1/vehicles/' + vehicleId) data = { vehicle: { ...vehicle, vin: vinSaved ? vin : null } };
    else if (path.endsWith('/maintenances')) data = [];
    else if (path.includes('/vehicle-verifications/owner/vehicles/')) data = { certificates: [] };
    else if (path.endsWith('/ai/contextual/inspect')) data = inspection;
    else if (path.endsWith('/egobytes-report/sync-vin')) { vinSaved = true; syncCalls++; data = { vinSaveStatus: 'SAVED', savedVin: vin }; }
    else if (path.endsWith('/egobytes-report')) {
      if (route.request().method() === 'POST') paidQueries++;
      data = { saved: { reportId: 'a'.repeat(64), checkedAt: '2026-12-01T12:00:00Z', completeness: 'parcial', charged: false, plateClass: 'particular', report: { vehiculo: { placa: 'ABC123', marca: 'Toyota', vin } }, vinSaveStatus: vinSaved ? 'ALREADY_SET' : 'PENDING_SAVE', ...(vinSaved ? { savedVin: vin } : {}) } };
    } else return route.fulfill({ status: 404, json: { success: false, error: { code: 'NOT_FOUND', message: 'Sin datos de prueba' } } });
    await route.fulfill({ json: { success: true, data } });
  });
  await page.goto('/owner/vehicles/' + vehicleId);
  await expect(page.getByText('Placas: ABC123 • VIN: ' + vin, { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar VIN', exact: true })).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'VIN', exact: true })).toHaveCount(0);
  await expect(page.getByText('Historial de instituciones', { exact: true })).toHaveCount(0);
  expect(syncCalls).toBeGreaterThan(0);
  const previousSyncs = syncCalls;
  await page.reload();
  await expect(page.getByText('Placas: ABC123 • VIN: ' + vin, { exact: true })).toBeVisible();
  expect(syncCalls).toBe(previousSyncs);
  expect(paidQueries).toBe(0);
});
