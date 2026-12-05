import { expect, test } from '@playwright/test';

test('el registro de taller requiere y envía invitación más aceptación legal vigente', async ({ page }) => {
  let payload: Record<string, unknown> | undefined;
  await page.route('**/api/v1/**', async (route) => route.fulfill({ json: { success: true, data: [] } }));
  await page.route('**/api/v1/privacy/documents', async (route) => route.fulfill({ json: { success: true, data: { documents: [
    { id: 'cm000000000000000000000001', type: 'TERMS', version: '1.0', title: 'Términos', content: 'Términos de prueba', contentSha256: 'hash-terms', effectiveAt: '2026-12-01T00:00:00.000Z', publishedAt: '2026-12-01T00:00:00.000Z' },
    { id: 'cm000000000000000000000002', type: 'PRIVACY_POLICY', version: '1.0', title: 'Privacidad', content: 'Política de prueba', contentSha256: 'hash-privacy', effectiveAt: '2026-12-01T00:00:00.000Z', publishedAt: '2026-12-01T00:00:00.000Z' }
  ] } } }));
  await page.route('**/api/v1/auth/register', async (route) => {
    payload = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { success: true, data: { accessToken: 'test-only-token', user: { id: 'test-workshop', name: 'Persona de prueba', email: 'persona@example.test', role: 'WORKSHOP_ADMIN' } } } });
  });
  await page.route('**/api/v1/vehicles', async (route) => route.fulfill({ json: { success: true, data: { vehicles: [] } } }));
  await page.route('**/api/v1/work-orders**', async (route) => route.fulfill({ json: { success: true, data: [] } }));
  await page.goto('/register');
  await page.getByRole('button', { name: /Taller Mecánico/ }).click();
  await page.getByLabel('Nombre Completo').fill('Persona de prueba');
  await page.getByLabel('Correo Electrónico').fill('persona@example.test');
  await page.getByLabel('Nombre del taller').fill('Taller de prueba');
  await page.getByLabel('Código de invitación').fill('e2e-only-workshop-invitation-code-123456789');
  await page.getByRole('textbox', { name: 'Contraseña' }).fill('test-password123');
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  await page.getByRole('button', { name: 'Crear Cuenta' }).click();
  await expect(page).toHaveURL(/\/workshop$/);
  expect(payload).toMatchObject({ role: 'WORKSHOP_ADMIN', workshopName: 'Taller de prueba', workshopInviteCode: 'e2e-only-workshop-invitation-code-123456789', acceptedDocumentIds: ['cm000000000000000000000001', 'cm000000000000000000000002'] });
});

test('la persona puede solicitar un enlace de recuperación sin revelar si el correo existe', async ({ page }) => {
  let payload: Record<string, unknown> | undefined;
  await page.route('**/api/v1/auth/password-reset/request', async (route) => {
    payload = route.request().postDataJSON();
    await route.fulfill({ json: { success: true, data: { message: 'If the account exists, a reset link will be sent.' } } });
  });
  await page.goto('/login');
  await page.getByRole('link', { name: '¿Olvidaste tu contraseña?' }).click();
  await expect(page.getByRole('heading', { name: 'Recuperar contraseña' })).toBeVisible();
  await page.getByLabel('Correo electrónico').fill('persona@example.test');
  await page.getByRole('button', { name: 'Enviar enlace' }).click();
  await expect(page.getByRole('status')).toContainText('Si el correo corresponde a una cuenta activa');
  expect(payload).toEqual({ email: 'persona@example.test' });
});
