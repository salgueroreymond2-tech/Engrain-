import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test('propietario navega en móvil y usa el scanner simulado', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Demo Propietario' }).click();
  await expect(page.getByRole('heading', { name: 'Tu vehículo, en orden.' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Navegación principal móvil' });
  await nav.getByRole('link', { name: 'Scanner' }).click();
  await page.getByRole('button', { name: 'Conectar simulador' }).click();
  await page.getByRole('button', { name: 'Iniciar lectura simulada' }).click();
  await expect(page.getByText('LECTURA SIMULADA', { exact: true })).toBeVisible();
  await nav.getByRole('button', { name: 'Más' }).click();
  await page.getByRole('link', { name: 'Perfil y notificaciones' }).click();
  await expect(page.getByText('Las notificaciones aún no están disponibles en esta aplicación.')).toBeVisible();
});

test('taller tiene inicio y navegación móvil propios', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Demo Taller' }).click();
  await expect(page.getByRole('heading', { name: 'Tu taller, a mano.' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Navegación principal móvil' });
  await nav.getByRole('link', { name: 'Informes' }).click();
  await expect(page.getByText('Diagnósticos compartidos', { exact: true })).toBeVisible();
});

test('el portal se elige según el rol del servidor y no por el correo', async ({ page }) => {
  await page.route('**/auth/login', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { accessToken: 'test-only-token', user: { id: 'test-user', name: 'Prueba', email: 'persona@example.test', role: 'MECHANIC' } } }) }));
  await page.route('**/api/v1/work-orders**', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { workOrders: [] } }) }));
  await page.route('**/api/v1/vehicles**', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { vehicles: [] } }) }));
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico').fill('persona@example.test');
  await page.getByLabel('Contraseña').fill('prueba123');
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click();
  await expect(page).toHaveURL(/\/workshop$/);
});
