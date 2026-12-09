import { expect, test } from '@playwright/test';

// Synthetic HTTP state verifies navigation, payload and reload. No production
// account is created, deleted, or submitted for deletion by this browser test.
for (const portal of ['owner', 'workshop'] as const) {
  test(`${portal}: requests account deletion and sees the persisted request after reload`, async ({ page }) => {
    let requests: Array<Record<string, unknown>> = [];
    let submissions = 0;
    let admin = false;
    await page.addInitScript(() => sessionStorage.setItem('engrain_token', 'synthetic-ui-test-token'));
    await page.route('**/api/v1/**', async (route) => {
      const path = new URL(route.request().url()).pathname;
      let data: unknown;
      if (path.endsWith('/auth/me')) data = { user: { id: admin ? 'synthetic-admin' : 'synthetic-subject', name: 'Usuario de prueba', email: 'synthetic@example.test', role: admin ? 'SUPER_ADMIN' : portal === 'owner' ? 'VEHICLE_OWNER' : 'WORKSHOP_ADMIN' } };
      else if (path.endsWith('/notifications')) data = [];
      else if (path.endsWith('/privacy/documents')) data = { documents: [] };
      else if (path.endsWith('/privacy/me/consents')) data = { consents: [] };
      else if (path.endsWith('/privacy/me/requests')) {
        if (route.request().method() === 'POST') {
          const body = route.request().postDataJSON();
          expect(body).toMatchObject({ type: 'DELETION', scope: 'ACCOUNT', password: 'synthetic-password', confirmation: 'SOLICITAR ELIMINACIÓN' });
          expect(body).not.toHaveProperty('subjectUserId');
          submissions++;
          const { password: _password, confirmation: _confirmation, ...publicFields } = body;
          requests = [{ ...publicFields, id: 'synthetic-privacy-request', status: 'UNDER_REVIEW', identityVerifiedAt: '2026-12-09T12:00:00Z', createdAt: '2026-12-09T12:00:00Z', updatedAt: '2026-12-09T12:00:00Z' }];
          data = { request: requests[0] };
        } else data = { requests };
      } else if (path.endsWith('/privacy/admin/documents')) data = { documents: [] };
      else if (path.endsWith('/privacy/admin/requests')) data = { requests: requests.map((item) => ({ ...item, subject: { id: 'synthetic-subject', name: 'Usuario de prueba', email: 'synthetic@example.test' } })), counts: { UNDER_REVIEW: requests.length } };
      else return route.fulfill({ status: 404, json: { success: false, error: { code: 'NOT_FOUND', message: 'Sin datos sintéticos para esta consulta.' } } });
      await route.fulfill({ json: { success: true, data } });
    });
    await page.setViewportSize(portal === 'owner' ? { width: 1366, height: 900 } : { width: 390, height: 844 });
    await page.goto(`/${portal}/account`);
    await page.getByRole('link', { name: 'Solicitar eliminación de mi cuenta', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `/${portal}/account/privacy` && url.searchParams.get('request') === 'deletion');
    await expect(page.getByRole('heading', { name: 'Solicitar eliminación de mi cuenta', exact: true })).toBeVisible();
    const submit = page.getByRole('button', { name: 'Registrar solicitud', exact: true });
    await expect(submit).toBeDisabled();
    await page.getByLabel('Contraseña actual para verificar identidad').fill('synthetic-password');
    await page.getByLabel('Escribe SOLICITAR ELIMINACIÓN').fill('SOLICITAR ELIMINACIÓN');
    await submit.click();
    await expect(page.getByText('Ya tenés una solicitud de eliminación en curso.', { exact: false })).toBeVisible();
    await expect(page.getByText('En revisión', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText('En revisión', { exact: true })).toBeVisible();
    await expect(submit).toBeDisabled();
    expect(submissions).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    admin = true;
    await page.goto('/admin/privacy');
    await expect(page.getByText('synthetic-privacy-request', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Aprobar para tratamiento', exact: true })).toBeVisible();
    expect(submissions).toBe(1);
  });
}
