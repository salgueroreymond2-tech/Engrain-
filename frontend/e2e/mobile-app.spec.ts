import { expect, test } from '@playwright/test';
import { loginAs, mockApiDefaults, mockUnknownVehicleHistory } from './helpers/auth';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('propietario navega en móvil y usa el scanner simulado', async ({ page }) => {
  await mockApiDefaults(page);
  const vehicle = { id: 'vehicle-sim', year: 2020, make: 'Honda', model: 'Civic', mileageKm: 12000, status: 'ACTIVE', isSimulated: true };
  let diagnostics: Record<string, unknown>[] = [];
  await page.route('**/api/v1/vehicles', async (route) => route.fulfill({ json: { success: true, data: { vehicles: [vehicle] } } }));
  await mockUnknownVehicleHistory(page, vehicle.id);
  await page.route('**/api/v1/vehicles/vehicle-sim/diagnostics', async (route) => route.fulfill({ json: { success: true, data: { diagnostics } } }));
  await page.route('**/api/v1/vehicles/vehicle-sim/diagnostics/simulations', async (route) => {
    const diagnostic = { id: 'scan-e2e', vehicleId: 'vehicle-sim', status: 'COMPLETE', scannedAt: new Date().toISOString(), recordSource: 'SIMULATED', isSimulated: true, physicalConnectionVerified: false, troubleCodes: [], measurements: [] };
    diagnostics = [diagnostic];
    await route.fulfill({ json: { success: true, data: { diagnostic } } });
  });
  await loginAs(page, 'VEHICLE_OWNER');
  await expect(page.getByRole('heading', { name: 'Tu vehículo, en orden.' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Navegación principal móvil' });
  await nav.getByRole('link', { name: 'Scanner' }).click();
  await page.getByRole('button', { name: 'Conectar simulador' }).click();
  await page.getByRole('button', { name: 'Iniciar lectura simulada' }).click();
  await expect(page.getByText('LECTURA SIMULADA', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Guardar escenario simulado' }).click();
  await expect(page.getByText('El servidor generó y guardó un diagnóstico simulado en el vehículo de demostración.')).toBeVisible();
  await nav.getByRole('button', { name: 'Más' }).click();
  await page.getByRole('link', { name: 'Perfil y notificaciones' }).click();
  await expect(page.getByText('Las notificaciones aún no están disponibles en esta aplicación.')).toBeVisible();
});

test('taller tiene inicio y navegación móvil propios', async ({ page }) => {
  await mockApiDefaults(page);
  await page.route('**/api/v1/work-orders**', async (route) => route.fulfill({ json: { success: true, data: [] } }));
  await page.route('**/api/v1/vehicles', async (route) => route.fulfill({ json: { success: true, data: { vehicles: [] } } }));
  await page.route('**/api/v1/diagnostics/shared-with-me', async (route) => route.fulfill({ json: { success: true, data: { reports: [] } } }));
  await loginAs(page, 'WORKSHOP_ADMIN');
  await expect(page.getByRole('heading', { name: 'Tu taller, a mano.' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Navegación principal móvil' });
  await nav.getByRole('link', { name: 'Informes' }).click();
  await expect(page.getByText('Diagnósticos compartidos', { exact: true })).toBeVisible();
});

test('el portal se elige según el rol del servidor y no por el correo', async ({ page }) => {
  await mockApiDefaults(page);
  await page.route('**/api/v1/work-orders**', async (route) => route.fulfill({ json: { success: true, data: [] } }));
  await page.route('**/api/v1/vehicles', async (route) => route.fulfill({ json: { success: true, data: { vehicles: [] } } }));
  await loginAs(page, 'MECHANIC');
  await expect(page).toHaveURL(/\/workshop$/);
});
