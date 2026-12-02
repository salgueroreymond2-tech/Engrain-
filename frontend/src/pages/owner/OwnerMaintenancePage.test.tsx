import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OwnerMaintenancePage } from './OwnerMaintenancePage';

const { load } = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('../../services/maintenanceService', () => ({ maintenanceService: { getMaintenances: load } }));
vi.mock('../../services/workOrderService', () => ({ workOrderService: { getWorkOrders: vi.fn().mockResolvedValue([]) } }));

describe('Mantenimientos del propietario', () => {
  afterEach(() => { load.mockReset(); vi.clearAllMocks(); localStorage.clear(); });

  it('no inventa recomendaciones cuando no hay registros', async () => {
    load.mockResolvedValueOnce([]);
    render(<OwnerMaintenancePage />);
    expect(await screen.findByText(/No hay mantenimientos registrados/)).toBeInTheDocument();
    expect(screen.queryByText(/1,200 km/)).not.toBeInTheDocument();
  });

  it('muestra el fallo de consulta sin presentarlo como historial vacío', async () => {
    load.mockRejectedValueOnce(new Error('No hay conexión'));
    render(<OwnerMaintenancePage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No hay conexión');
    expect(screen.queryByText(/No hay mantenimientos registrados/)).not.toBeInTheDocument();
  });
});
