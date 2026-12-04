import { expect, test } from '@playwright/test';

test('las órdenes reales no muestran presupuesto o técnicos ficticios', async ({ page }) => {
  await page.route('**/api/v1/auth/login', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { accessToken: 'test-only-token', user: { id: 'test-mechanic', name: 'Mecánico de prueba', email: 'persona@example.test', role: 'MECHANIC' } } }) }));
  await page.route('**/api/v1/auth/me', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { user: { id: 'test-mechanic', name: 'Mecánico de prueba', email: 'persona@example.test', role: 'MECHANIC' } } }) }));
  await page.route('**/api/v1/vehicles', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { vehicles: [] } }) }));
  await page.route('**/api/v1/work-orders', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: [{ id: 'order-1', vehicleId: 'vehicle-1', workshopId: 'workshop-1', createdById: 'test-mechanic', title: 'Servicio de prueba', status: 'DRAFT', createdAt: '2026-11-30T12:00:00Z', updatedAt: '2026-11-30T12:00:00Z' }] }) }));
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico').fill('persona@example.test');
  await page.getByLabel('Contraseña').fill('test-password123');
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click();
  await expect(page).toHaveURL(/\/workshop$/);
  await page.goto('/workshop/work-orders');
  await expect(page.getByText('Servicio de prueba')).toBeVisible();
  await expect(page.getByText('Presupuesto:', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /Gestionar orden order-1/ }).click();
  await expect(page.getByText(/flujo detallado de presupuestos, aprobaciones y evidencias no está disponible en modo real/)).toBeVisible();
});
