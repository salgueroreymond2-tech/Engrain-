import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EgobytesReportPanel } from './EgobytesReportPanel';

const { query, pdf } = vi.hoisted(() => ({ query: vi.fn(), pdf: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: query, apiClientPdf: pdf }));

describe('Consulta registral vehicular', () => {
  it('requires an explicit plate class and shows unknown and estimated information faithfully', async () => {
    query.mockResolvedValueOnce({ saved: null }).mockResolvedValueOnce({ reportId: 'a'.repeat(64), checkedAt: '2026-12-01T00:00:00Z', completeness: 'parcial', charged: false, report: { vehiculo: { marca: 'TEST', valor_hacienda: '5000000' }, propietarios: [{ nombre: 'Persona ficticia' }], gravamenes: { posee: null }, infracciones: { posee: true, items: [{ tipo: 'REGISTRAL' }] }, vencimiento_dekra: { estado: 'SIN_CONFIRMAR' }, estimaciones: { marchamo: { total: 12345, referencial: true } } } });
    const user = userEvent.setup();
    render(<EgobytesReportPanel vehicleId="vehicle-1" plate="ABC123" isDemo={false} />);
    expect(screen.getByRole('button', { name: 'Consultar información' })).toBeDisabled();
    await user.selectOptions(screen.getByLabelText('Clase de placa'), 'particular');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Consultar información' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Consultar información' }));
    expect(await screen.findByText('Persona ficticia')).toBeInTheDocument();
    expect(screen.getByText('SIN_CONFIRMAR')).toBeInTheDocument();
    expect(screen.getByText('12345')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hacienda · Valor fiscal' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'INS · Marchamo estimado' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'DEKRA · Revisión técnica' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'COSEVI · Multas' })).toBeInTheDocument();
    expect(screen.getByText('Información registral; no es una consulta de multas a COSEVI.')).toBeInTheDocument();
    expect(screen.getByText('La consulta de multas de COSEVI no está disponible en esta respuesta.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Descargar reporte PDF' })).toBeEnabled();
    expect(query).toHaveBeenCalledWith('/vehicles/vehicle-1/egobytes-report', expect.objectContaining({ method: 'POST', body: JSON.stringify({ plateClass: 'particular' }) }));
  });
  it('shows when the VIN was saved and updates the parent vehicle', async () => {
    const onVinSaved = vi.fn();
    query.mockResolvedValueOnce({ saved: null }).mockResolvedValueOnce({ reportId: 'a'.repeat(64), checkedAt: '2026-12-01T00:00:00Z', completeness: 'completa', charged: false, report: { vehiculo: { vin: '1HGCM82633A004352' } }, vinSaveStatus: 'SAVED', savedVin: '1HGCM82633A004352' });
    const user = userEvent.setup();
    render(<EgobytesReportPanel vehicleId="vehicle-2" plate="ABC123" isDemo={false} onVinSaved={onVinSaved} />);
    await user.selectOptions(screen.getByLabelText('Clase de placa'), 'particular');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Consultar información' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Consultar información' }));
    expect(await screen.findByText('El VIN se guardó en la información del vehículo.')).toBeInTheDocument();
    expect(onVinSaved).toHaveBeenCalledWith('1HGCM82633A004352');
  });
  it('loads the saved report without a new paid query and preserves it on update failure', async () => {
    query.mockClear();
    query.mockResolvedValueOnce({ saved: { reportId: 'b'.repeat(64), checkedAt: '2026-12-01T00:00:00Z', completeness: 'completa', charged: true, plateClass: 'particular', report: { vehiculo: { marca: 'MARCA GUARDADA' } } } }).mockRejectedValueOnce(new Error('Fuente no disponible'));
    const user = userEvent.setup();
    render(<EgobytesReportPanel vehicleId="vehicle-3" plate="ABC123" isDemo={false} />);
    expect(await screen.findByText('MARCA GUARDADA')).toBeInTheDocument();
    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith('/vehicles/vehicle-3/egobytes-report');
    await user.click(screen.getByRole('button', { name: 'Actualizar información' }));
    expect(await screen.findByText('Fuente no disponible')).toBeInTheDocument();
    expect(screen.getByText('MARCA GUARDADA')).toBeInTheDocument();
  });
});
