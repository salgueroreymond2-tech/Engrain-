import { expect, test } from '@playwright/test';
import { loginAs, mockApiDefaults, mockUnknownVehicleHistory } from './helpers/auth';

test('el propietario comparte una lectura simulada y puede revocar el acceso del taller', async ({ browser }) => {
  test.setTimeout(90_000);
  const vehicle = { id: 'vehicle-sim', year: 2020, make: 'Honda', model: 'Civic', mileageKm: 12000, status: 'ACTIVE', isSimulated: true };
  const diagnostic = {
    id: 'scan-e2e', vehicleId: vehicle.id, status: 'COMPLETE', scannedAt: '2026-12-04T12:00:00.000Z',
    recordSource: 'SIMULATED', isSimulated: true, physicalConnectionVerified: false, measurements: [],
    troubleCodes: [{ code: 'P0300', status: 'ACTIVE', severity: 'HIGH', description: 'Código de ejemplo generado por el simulador.' }],
  };
  let saved = false;
  let granted = false;
  const observations: Array<{ id: string; shareId: string; description: string; createdAt: string; workshopName: string; authorName: string; workOrderId: null; workOrderReference: null }> = [];

  const openAs = async (role: 'VEHICLE_OWNER' | 'WORKSHOP_ADMIN') => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await mockApiDefaults(page);
    const user = { id: 'e2e-user', name: 'Usuario de prueba', email: role === 'VEHICLE_OWNER' ? 'owner@example.test' : 'workshop@example.test', role };
    await page.route('**/api/v1/auth/me', async (route) => route.fulfill({ json: { success: true, data: { user } } }));
    await page.route('**/api/v1/vehicles', async (route) => route.fulfill({ json: { success: true, data: { vehicles: [vehicle] } } }));
    await mockUnknownVehicleHistory(page, vehicle.id);
    await page.route('**/api/v1/vehicles/vehicle-sim/diagnostics', async (route) => route.fulfill({ json: { success: true, data: { diagnostics: saved ? [diagnostic] : [] } } }));
    await page.route('**/api/v1/vehicles/vehicle-sim/diagnostics/simulations', async (route) => { saved = true; await route.fulfill({ json: { success: true, data: { diagnostic } } }); });
    await page.route('**/api/v1/diagnostics/workshop-directory', async (route) => route.fulfill({ json: { success: true, data: { workshops: [{ id: 'workshop-e2e', name: 'Taller de prueba' }] } } }));
    await page.route('**/api/v1/diagnostics/scan-e2e/shares', async (route) => {
      if (route.request().method() === 'POST') { granted = true; return route.fulfill({ json: { success: true, data: { share: { id: 'share-e2e', diagnosticId: diagnostic.id, workshopId: 'workshop-e2e', workshopName: 'Taller de prueba', grantedAt: '2026-12-04T12:01:00.000Z' } } } }); }
      return route.fulfill({ json: { success: true, data: { shares: granted ? [{ id: 'share-e2e', diagnosticId: diagnostic.id, workshopId: 'workshop-e2e', workshopName: 'Taller de prueba', grantedAt: '2026-12-04T12:01:00.000Z' }] : [] } } });
    });
    await page.route('**/api/v1/diagnostics/scan-e2e/shares/share-e2e', async (route) => { granted = false; await route.fulfill({ status: 204, body: '' }); });
    await page.route('**/api/v1/diagnostics/scan-e2e/observations', async (route) => route.fulfill({ json: { success: true, data: { observations } } }));
    await page.route('**/api/v1/diagnostics/shared-with-me', async (route) => route.fulfill({ json: { success: true, data: { reports: granted && saved ? [{
      shareId: 'share-e2e', workshopId: 'workshop-e2e', workshopName: 'Taller de prueba', grantedAt: '2026-12-04T12:01:00.000Z', observations,
      diagnostic: { id: diagnostic.id, vehicleId: vehicle.id, scannedAt: diagnostic.scannedAt, status: diagnostic.status, isSimulated: true, recordSource: 'SIMULATED', physicalConnectionVerified: false,
        vehicle: { make: vehicle.make, model: vehicle.model, year: vehicle.year, isSimulated: true }, troubleCodes: diagnostic.troubleCodes, measurements: [] }
    }] : [] } } }));
    await page.route('**/api/v1/diagnostics/shares/share-e2e/observations', async (route) => {
      const body = route.request().postDataJSON() as { description: string };
      observations.unshift({ id: 'note-e2e', shareId: 'share-e2e', description: body.description, createdAt: '2026-12-04T12:02:00.000Z', workshopName: 'Taller de prueba', authorName: 'Mecánico de prueba', workOrderId: null, workOrderReference: null });
      await route.fulfill({ json: { success: true, data: {} } });
    });
    await page.route('**/api/v1/work-orders**', async (route) => route.fulfill({ json: { success: true, data: [] } }));
    await loginAs(page, role, user.email);
    await expect(page).toHaveURL(role === 'VEHICLE_OWNER' ? /\/owner$/ : /\/workshop$/);
    return { context, page };
  };

  const owner = await openAs('VEHICLE_OWNER');
  await owner.page.goto('/owner/diagnostics');
  await expect(owner.page.getByRole('heading', { name: 'ENGRAIN Scanner' })).toBeVisible();
  await owner.page.getByRole('button', { name: 'Conectar simulador' }).click();
  await owner.page.getByRole('button', { name: 'Iniciar lectura simulada' }).click();
  await owner.page.getByRole('button', { name: 'Guardar escenario simulado' }).click();
  await expect(owner.page.getByText('El servidor generó y guardó un diagnóstico simulado en el vehículo de demostración.')).toBeVisible();
  const card = owner.page.locator('[data-testid="diagnostic-scan-e2e"]');
  await card.getByRole('button', { name: 'Compartir con taller' }).click();
  await card.getByRole('button', { name: 'Compartir informe' }).click();
  await expect(card.getByText('El diagnóstico se compartió con el taller.')).toBeVisible();

  const workshop = await openAs('WORKSHOP_ADMIN');
  await workshop.page.goto('/workshop/diagnostics');
  const shared = workshop.page.getByRole('article').filter({ hasText: 'Código de ejemplo generado por el simulador.' });
  await expect(shared).toBeVisible();
  await shared.getByRole('button', { name: 'Agregar observación' }).click();
  await shared.getByLabel('Observación profesional').fill('Revisar la lectura con equipo apropiado.');
  await shared.getByRole('button', { name: 'Guardar observación' }).click();
  await expect(shared.getByText('Revisar la lectura con equipo apropiado.')).toBeVisible();

  await card.getByRole('button', { name: 'Revocar' }).click();
  await workshop.page.reload();
  await expect(workshop.page.getByText('No hay informes compartidos con este taller.')).toBeVisible();
  await owner.context.close();
  await workshop.context.close();
});
