import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Vehicle } from '../../../types/vehicle';
import type { WorkOrder } from '../../../types/workshop';
import { WorkOrderList } from './WorkOrderList';

const vehicle: Vehicle = {
  id: 'vehicle-1', vin: '1HGCM82633A004352', plate: 'ABC123', make: 'Honda', model: 'Civic', year: 2020,
  mileageKm: 45000, status: 'ACTIVE', dataSource: 'MANUAL', createdAt: '2026-01-01', updatedAt: '2026-01-01',
};

const orders: WorkOrder[] = [
  { id: 'WO-100', vehicleId: vehicle.id, workshopId: 'workshop-1', createdById: 'user-1', status: 'IN_PROGRESS', title: 'Cambio de aceite', createdAt: '2026-01-01', updatedAt: '2026-01-01' },
  { id: 'WO-200', vehicleId: vehicle.id, workshopId: 'workshop-1', createdById: 'user-1', status: 'COMPLETED', title: 'Diagnóstico de batería', createdAt: '2026-01-02', updatedAt: '2026-01-02' },
];

describe('WorkOrderList', () => {
  it('keeps status and text filters working and opens the selected order', async () => {
    const user = userEvent.setup();
    const onSelectOrder = vi.fn();
    render(<WorkOrderList orders={orders} vehicles={[vehicle]} isLoading={false} onSelectOrder={onSelectOrder} />);

    expect(screen.getByRole('button', { name: /Gestionar orden WO-100/ })).toBeInTheDocument();
    expect(screen.getAllByText('2020 Honda Civic (ABC123)')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Completadas' }));
    expect(screen.queryByRole('button', { name: /Gestionar orden WO-100/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gestionar orden WO-200/ })).toBeInTheDocument();

    fireEvent.change(screen.getByRole('textbox', { name: 'Buscar órdenes de trabajo' }), { target: { value: 'batería' } });
    expect(screen.getByRole('button', { name: /Gestionar orden WO-200/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Gestionar orden WO-200/ }));
    expect(onSelectOrder).toHaveBeenCalledWith(orders[1]);
  });
});
