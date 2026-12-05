import type { Page } from '@playwright/test';

type PublicRole = 'VEHICLE_OWNER' | 'WORKSHOP_ADMIN' | 'MECHANIC';

export async function mockApiDefaults(page: Page) {
  await page.route('**/api/v1/**', async (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, data: [] }),
  }));
  await page.route('**/api/v1/auth/logout', async (route) => route.fulfill({ status: 204, body: '' }));
}

export async function mockUnknownVehicleHistory(page: Page, vehicleId: string) {
  await page.route(`**/api/v1/vehicles/${vehicleId}/history-coverage`, async (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, data: {
      vehicleId,
      analysisDate: '2026-12-04T12:00:00.000Z',
      status: 'UNKNOWN_HISTORY',
      isSimulated: false,
      metrics: {
        totalRecordCount: 0,
        workshopIdentifiedRecordCount: 0,
        evidenceBackedRecordCount: 0,
        expectedServicesWithoutRecordCount: 0,
        inconsistencyCount: 0,
        firstKnownRecordAt: null,
        lastKnownRecordAt: null,
        currentMileageKm: 12000,
        coveredCalendarYears: [],
        calendarYearsWithoutEngrainEvents: [],
      },
      historyAvailability: { state: 'UNKNOWN_HISTORY', availableFrom: null, message: 'No hay registros de historial disponibles.' },
      dataSources: [],
      expectedServices: [],
      documentedServices: [],
      missingDocumentation: [],
      inconsistencies: [],
      records: [],
      calculationMethod: 'E2E fixture',
      limitations: [],
    } }),
  }));
}

export async function loginAs(page: Page, role: PublicRole, email = 'persona@example.test') {
  await page.route('**/api/v1/auth/login', async (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, data: {
      accessToken: 'e2e-only-token',
      user: { id: 'e2e-user', name: 'Usuario de prueba', email, role },
    } }),
  }));
  await page.goto('/login');
  await page.getByLabel('Correo Electrónico').fill(email);
  await page.getByRole('textbox', { name: 'Contraseña' }).fill('test-password123');
  await page.getByRole('button', { name: 'Iniciar Sesión' }).click();
}
