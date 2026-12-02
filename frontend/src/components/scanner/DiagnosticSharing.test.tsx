import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShareDiagnosticPanel } from './ShareDiagnosticPanel';
import { SharedDiagnosticsPanel } from './SharedDiagnosticsPanel';

describe('Compartir diagnósticos en demostración', () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem('engrain_demo_mode', 'true'); localStorage.setItem('engrain_demo_user', JSON.stringify({ role: 'OWNER' })); });
  afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

  it('comparte un informe simulado con el taller y permite revocar el permiso', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch');
    const user = userEvent.setup();
    const owner = render(<ShareDiagnosticPanel diagnosticId="diag-001" demo />);
    await user.click(screen.getByRole('button', { name: 'Compartir con taller' }));
    await user.click(await screen.findByRole('button', { name: 'Compartir informe' }));
    expect(await screen.findByText('Informe compartido en esta demostración local.')).toBeInTheDocument();
    owner.unmount();

    localStorage.setItem('engrain_demo_user', JSON.stringify({ role: 'WORKSHOP_ADMIN' }));
    const workshop = render(<MemoryRouter><SharedDiagnosticsPanel demo /></MemoryRouter>);
    expect(await screen.findByText(/Catalyst System Efficiency Below Threshold/)).toBeInTheDocument();
    expect(screen.getByText('SIMULADO')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agregar observación' }));
    await user.type(screen.getByLabelText('Observación profesional'), 'Revisar el sensor con el vehículo en taller.');
    await user.selectOptions(screen.getByLabelText('Orden relacionada (opcional)'), 'wo-7821');
    await user.click(screen.getByRole('button', { name: 'Guardar observación' }));
    expect(await screen.findByText('Revisar el sensor con el vehículo en taller.')).toBeInTheDocument();
    workshop.unmount();

    localStorage.setItem('engrain_demo_user', JSON.stringify({ role: 'OWNER' }));
    const ownerAgain = render(<ShareDiagnosticPanel diagnosticId="diag-001" demo />);
    await user.click(screen.getByRole('button', { name: 'Compartir con taller' }));
    expect(await screen.findByText('Revisar el sensor con el vehículo en taller.')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Revocar' }));
    expect(await screen.findByText('Permiso retirado de esta demostración local.')).toBeInTheDocument();
    ownerAgain.unmount();

    localStorage.setItem('engrain_demo_user', JSON.stringify({ role: 'WORKSHOP_ADMIN' }));
    render(<MemoryRouter><SharedDiagnosticsPanel demo /></MemoryRouter>);
    expect(await screen.findByText('No hay informes compartidos con este taller.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
