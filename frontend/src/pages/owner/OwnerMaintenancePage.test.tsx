import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OwnerMaintenancePage } from './OwnerMaintenancePage';

const mocks = vi.hoisted(() => ({
  getMaintenances: vi.fn(), getDiagnostics: vi.fn(), getVehicles: vi.fn(),
  createManualMaintenance: vi.fn(), correctManualMaintenance: vi.fn(), getEvidenceLink: vi.fn(),
}));

vi.mock('../../services/maintenanceService', () => ({ maintenanceService: mocks }));
vi.mock('../../services/diagnosticService', () => ({ diagnosticService: { getDiagnostics: mocks.getDiagnostics } }));
vi.mock('../../services/vehicleService', () => ({ vehicleService: { getVehicles: mocks.getVehicles } }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner-1' } }) }));

const vehicle = { id: 'vehicle-1', year: 2022, make: 'Toyota', model: 'Corolla', mileageKm: 45000, plate: 'ABC123' };

describe('Mantenimientos del propietario', () => {
  afterEach(() => { vi.clearAllMocks(); localStorage.clear(); });

  it('no presenta un historial vacío como prueba de que nunca se hicieron servicios', async () => {
    mocks.getVehicles.mockResolvedValue([vehicle]);
    mocks.getMaintenances.mockResolvedValue([]);
    mocks.getDiagnostics.mockResolvedValue([]);
    render(<OwnerMaintenancePage />);
    expect(await screen.findByText(/No hay mantenimientos registrados/)).toBeInTheDocument();
    expect(screen.getByText(/no indica que nunca se hayan realizado/i)).toBeInTheDocument();
  });

  it('muestra el fallo de consulta sin presentarlo como historial vacío', async () => {
    mocks.getVehicles.mockResolvedValue([vehicle]);
    mocks.getMaintenances.mockRejectedValue(new Error('No hay conexión'));
    mocks.getDiagnostics.mockResolvedValue([]);
    render(<OwnerMaintenancePage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No hay conexión');
    expect(screen.queryByText(/No hay mantenimientos registrados/)).not.toBeInTheDocument();
  });

  it('permite registrar un mantenimiento declarado desde el dashboard', async () => {
    const user = userEvent.setup();
    mocks.getVehicles.mockResolvedValue([vehicle]);
    mocks.getMaintenances.mockResolvedValueOnce([]).mockResolvedValue([]);
    mocks.getDiagnostics.mockResolvedValue([]);
    mocks.createManualMaintenance.mockResolvedValue({ id: 'maintenance-1' });
    render(<OwnerMaintenancePage />);

    await user.click(await screen.findByRole('button', { name: /agregar mantenimiento/i }));
    await user.type(screen.getByLabelText(/servicio realizado/i), 'Cambio de aceite y filtro');
    fireEvent.change(screen.getByLabelText(/fecha del servicio/i), { target: { value: '2026-11-15' } });
    await user.click(screen.getByRole('button', { name: /guardar mantenimiento/i }));

    await waitFor(() => expect(mocks.createManualMaintenance).toHaveBeenCalledWith(expect.objectContaining({
      vehicleId: 'vehicle-1', title: 'Cambio de aceite y filtro', category: 'OIL_CHANGE',
      responsibleType: 'OWNER', evidenceFiles: [], parts: [],
    })));
    expect(await screen.findByRole('status')).toHaveTextContent('registrado como declaración del propietario');
  });
});
