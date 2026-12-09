import { expect, test } from '@playwright/test';

test('preventive results appear inside maintenance on mobile, survive reload, and do not require a chat', async ({ page }) => {
  // UI contract fixture only: this does not prove a real database write or DeepSeek execution.
  const vehicleId = 'cm123456789012345678901234';
  let inspections = 0;
  await page.addInitScript(() => sessionStorage.setItem('engrain_token', 'synthetic-ui-test-token'));
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let data: unknown = [];
    if (path.endsWith('/auth/me')) data = { user: { id: 'synthetic-user', name: 'Usuario de prueba', email: 'synthetic@example.test', role: 'VEHICLE_OWNER' } };
    else if (path.endsWith('/vehicles')) data = { vehicles: [{ id: vehicleId, make: 'Marca', model: 'Modelo de prueba', year: 2020, mileageKm: 46900, createdAt: '2026-12-01T12:00:00Z', updatedAt: '2026-12-09T12:00:00Z', dataSource: 'MANUAL' }] };
    else if (path.endsWith('/ai/contextual/inspect')) {
      inspections += 1;
      data = { enabled: true, task: { id: 'ctx_synthetic_task', catalogId: 'AG-04', agentId: 'maintenance', module: 'maintenance', trigger: 'CONTEXT_OPENED', status: 'COMPLETED', createdAt: '2026-12-09T12:00:00Z', errorCode: null,
        result: { answer: 'Vista de prueba con datos sintéticos. El cálculo preventivo permanece disponible sin una respuesta generativa.', provider: 'LOCAL_EVIDENCE', model: 'synthetic-ui-fixture', evidenceSufficient: true, humanReviewStatus: 'NOT_REQUIRED', limitations: ['Captura de interfaz con respuestas HTTP de prueba; no acredita una llamada real a DeepSeek ni persistencia en Supabase.'], sources: [], totalTokens: null, fallbackReason: 'PROVIDER_UNAVAILABLE', isSimulated: false } },
        preventive: { currentMileageKm: 46900, mileageRecordedAt: '2026-12-08T12:00:00Z', missingData: [], isSimulated: false, warningKm: 1500, warningDays: 30, truncated: false,
          items: [{ scheduleId: 'synthetic-plan', title: 'Cambio de aceite · datos sintéticos', status: 'UPCOMING', reason: 'Próximo por kilometraje', remainingKm: 1100, nextDueMileageKm: 48000, nextDueAt: null, sourceType: 'OWNER_CUSTOM', sourceName: 'Plan personalizado de prueba', sourceReference: null, intervalKm: 8000, intervalDays: null, lastService: { mileageKm: 40000, performedAt: '2026-09-01T12:00:00Z', recordSource: 'OWNER_DECLARED' } }] }
      };
    }
    return route.fulfill({ status: 200, json: { success: true, data } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/owner/maintenance');
  const assistance = page.getByRole('region', { name: 'Asistencia contextual ENGRAIN' });
  await expect(assistance.getByText('Cambio de aceite · datos sintéticos')).toBeVisible();
  await expect(assistance.getByText(/Restan/)).toBeVisible();
  await expect(assistance.getByText('Resumen local · sin respuesta generativa')).toBeVisible();
  await expect(assistance.getByRole('textbox')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  const first = inspections;
  await assistance.getByRole('button', { name: 'Consultar estado guardado' }).scrollIntoViewIfNeeded();
  // Reloading must reconsult the persisted-task contract instead of requiring a user prompt.
  await page.reload();
  await expect(assistance.getByText('Cambio de aceite · datos sintéticos')).toBeVisible();
  // React StrictMode can mount twice in development; the backend task key is independently tested for deduplication.
  expect(inspections).toBeGreaterThan(first);
  await assistance.scrollIntoViewIfNeeded();
  await assistance.screenshot({ path: '../docs/evidence/ai-agents-2-0-mobile-synthetic.png' });
  await page.setViewportSize({ width: 1440, height: 1080 });
  await assistance.screenshot({ path: '../docs/evidence/ai-agents-2-0-desktop-synthetic.png' });
});
