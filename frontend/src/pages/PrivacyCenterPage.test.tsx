import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const services = vi.hoisted(() => ({
  documents: vi.fn(), consents: vi.fn(), requests: vi.fn(), createRequest: vi.fn(), setConsent: vi.fn(), exportData: vi.fn(), acknowledgeExport: vi.fn()
}));
vi.mock('../services/privacyService', () => ({ privacyService: services }));

import { ToastProvider } from '../context/ToastContext';
import { PrivacyCenterPage } from './PrivacyCenterPage';

const renderPage = () => render(<MemoryRouter><ToastProvider><PrivacyCenterPage /></ToastProvider></MemoryRouter>);

describe('PrivacyCenterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    services.documents.mockResolvedValue({ documents: [] });
    services.consents.mockResolvedValue({ consents: [] });
    services.requests.mockResolvedValue({ requests: [] });
    services.createRequest.mockResolvedValue({ request: { id: 'request-1', type: 'DELETION', status: 'UNDER_REVIEW', scope: 'ACCOUNT', description: 'Solicito revisión de eliminación de mi cuenta.', createdAt: new Date().toISOString() } });
  });

  it('does not claim that documents exist when no reviewed version has been published', async () => {
    renderPage();
    expect(await screen.findByText(/Todavía no hay documentos legales publicados/)).toBeInTheDocument();
    expect(screen.getByText(/no mostramos una aceptación ni un consentimiento ficticios/)).toBeInTheDocument();
  });

  it('reauthenticates and records a deletion request without pretending that data were deleted', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText(/No tienes solicitudes registradas/);
    await user.selectOptions(screen.getByLabelText('Tipo de solicitud'), 'DELETION');
    await user.type(screen.getByLabelText('Describe qué solicitas'), 'Solicito revisión de eliminación de mi cuenta.');
    await user.type(screen.getByLabelText('Escribe SOLICITAR ELIMINACIÓN'), 'SOLICITAR ELIMINACIÓN');
    await user.type(screen.getByLabelText('Contraseña actual para verificar identidad'), 'not-a-real-password');
    await user.click(screen.getByRole('button', { name: 'Registrar solicitud' }));
    await waitFor(() => expect(services.createRequest).toHaveBeenCalledWith(expect.objectContaining({ type: 'DELETION', confirmation: 'SOLICITAR ELIMINACIÓN', password: 'not-a-real-password' })));
    expect(await screen.findByText(/El sistema no ejecutó una eliminación/)).toBeInTheDocument();
  });

  it('downloads approved access data and acknowledges the delivery', async () => {
    const user = userEvent.setup();
    services.requests.mockResolvedValue({ requests: [{ id: 'request-access', type: 'ACCESS', status: 'APPROVED', scope: 'PROFILE', description: 'Acceso a mis datos personales.', createdAt: new Date().toISOString() }] });
    services.exportData.mockResolvedValue(new Blob(['{}'], { type: 'application/json' }));
    services.acknowledgeExport.mockResolvedValue({ request: { id: 'request-access', status: 'COMPLETED' } });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:privacy-export');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Descargar mis datos' }));
    await waitFor(() => expect(services.acknowledgeExport).toHaveBeenCalledWith('request-access'));
    expect(click).toHaveBeenCalled();
  });
});
