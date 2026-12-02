import { expect, test } from '@playwright/test';

test('el registro informa que los talleres aún no están disponibles', async ({ page }) => {
  let payload: Record<string, unknown> | undefined;
  await page.route('**/api/v1/auth/register', async (route) => {
    payload = route.request().postDataJSON();
    await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({ success: true, data: { accessToken: 'test-only-token', user: { id: 'test-owner', name: 'Persona de prueba', email: 'persona@example.test', role: 'VEHICLE_OWNER' } } }) });
  });
  await page.route('**/api/v1/vehicles', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { vehicles: [] } }) }));
  await page.goto('/register');
  await expect(page.getByRole('button', { name: /Taller Mecánico/ })).toBeDisabled();
  await expect(page.getByText(/registro de talleres todavía no está disponible/)).toBeVisible();
  await page.getByLabel('Nombre Completo').fill('Persona de prueba');
  await page.getByLabel('Correo Electrónico').fill('persona@example.test');
  await page.getByLabel('Contraseña').fill('test-password123');
  await page.getByRole('button', { name: 'Crear Cuenta' }).click();
  await expect(page).toHaveURL(/\/owner$/);
  expect(payload).not.toHaveProperty('role');
});

test('la recuperación de contraseña se muestra como no disponible', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByText('Recuperación de contraseña no disponible')).toBeVisible();
});
