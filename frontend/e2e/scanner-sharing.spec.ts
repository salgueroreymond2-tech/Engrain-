import { expect, test } from '@playwright/test';

test('el propietario comparte un escaneo simulado y el taller observa hasta la revocación', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/login');
  await page.getByRole('button', { name: 'Demo Propietario' }).click();
  await page.goto('/owner/diagnostics');
  await page.getByRole('button', { name: 'Conectar simulador' }).click();
  await page.getByRole('button', { name: 'Iniciar lectura simulada' }).click();
  await page.getByRole('button', { name: 'Guardar escenario simulado' }).click();
  await expect(page.getByText('El diagnóstico simulado se guardó solamente en este navegador.')).toBeVisible();
  const card = page.locator('[data-testid^="diagnostic-demo-scan-"]').first();
  await card.getByRole('button', { name: 'Compartir con taller' }).click();
  await card.getByRole('button', { name: 'Compartir informe' }).click();
  await expect(card.getByText('Informe compartido en esta demostración local.')).toBeVisible();

  await page.getByRole('button', { name: 'Ir a Taller' }).click();
  await page.goto('/workshop/diagnostics');
  const shared = page.getByRole('article').filter({ hasText: 'Código de ejemplo generado por el simulador.' });
  await expect(shared).toBeVisible();
  await shared.getByRole('button', { name: 'Agregar observación' }).click();
  await shared.getByLabel('Observación profesional').fill('Revisar la lectura con equipo apropiado.');
  await shared.getByRole('button', { name: 'Guardar observación' }).click();
  await expect(shared.getByText('Revisar la lectura con equipo apropiado.')).toBeVisible();

  await page.getByRole('button', { name: 'Ir a Propietario' }).click();
  await page.goto('/owner/diagnostics');
  const savedCard = page.locator('[data-testid^="diagnostic-demo-scan-"]').first();
  await savedCard.getByRole('button', { name: 'Compartir con taller' }).click();
  await expect(savedCard.getByText('Revisar la lectura con equipo apropiado.')).toBeVisible();
  await savedCard.getByRole('button', { name: 'Revocar' }).click();
  await page.getByRole('button', { name: 'Ir a Taller' }).click();
  await page.goto('/workshop/diagnostics');
  await expect(page.getByText('No hay informes compartidos con este taller.')).toBeVisible();
});
