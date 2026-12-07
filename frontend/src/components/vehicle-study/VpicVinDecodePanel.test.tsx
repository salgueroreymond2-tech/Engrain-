import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../lib/api-client';
import { VpicVinDecodePanel } from './VpicVinDecodePanel';

vi.mock('../../lib/api-client', () => ({ apiClient: vi.fn() }));

describe('VpicVinDecodePanel', () => {
  beforeEach(() => vi.mocked(apiClient).mockReset());

  it('shows returned data, provider, query time and limitation', async () => {
    vi.mocked(apiClient).mockResolvedValue({
      provider: 'NHTSA vPIC', sourceUrl: 'https://vpic.nhtsa.dot.gov/api/', queriedAt: '2026-12-07T12:00:00.000Z', requestedModelYear: 2011,
      status: 'DECODED', make: 'BMW', model: 'X3', modelYear: '2011', bodyClass: 'SUV', manufacturer: null,
      engineCylinders: '6', displacementL: null, fuelTypePrimary: 'Gasoline', plantCountry: null, providerErrorCode: '0', providerMessage: null,
      limitation: 'Manufacturer-reported VIN decode only.'
    });
    render(<VpicVinDecodePanel vehicleId="vehicle-1" vin="5UXWX7C53BL123456" modelYear={2011} isDemo={false} />);

    fireEvent.click(screen.getByRole('button', { name: 'Consultar datos del VIN' }));

    expect(await screen.findByText('BMW')).toBeInTheDocument();
    expect(screen.getByText('X3')).toBeInTheDocument();
    expect(screen.getByText(/Fuente: NHTSA vPIC/)).toBeInTheDocument();
    expect(screen.getByText(/Consultado:/)).toBeInTheDocument();
    expect(screen.getByText(/Año enviado: 2011/)).toBeInTheDocument();
    expect(screen.getByText('Manufacturer-reported VIN decode only.')).toBeInTheDocument();
    expect(apiClient).toHaveBeenCalledWith('/vehicles/vehicle-1/vin-decode', { method: 'POST', body: '{}' });
  });

  it('disables queries without a VIN and in demo mode', () => {
    const { rerender } = render(<VpicVinDecodePanel vehicleId="vehicle-1" vin={null} modelYear={2011} isDemo={false} />);
    expect(screen.getByRole('button', { name: 'Consultar datos del VIN' })).toBeDisabled();
    expect(screen.getByText(/Guarda un VIN/)).toBeInTheDocument();
    rerender(<VpicVinDecodePanel vehicleId="vehicle-1" vin="5UXWX7C53BL123456" modelYear={2011} isDemo />);
    expect(screen.getByRole('button', { name: 'Consultar datos del VIN' })).toBeDisabled();
  });

  it('renders no-data and provider failure states', async () => {
    vi.mocked(apiClient).mockResolvedValueOnce({
      provider: 'NHTSA vPIC', sourceUrl: 'https://vpic.nhtsa.dot.gov/api/', queriedAt: '2026-12-07T12:00:00.000Z', requestedModelYear: 2011,
      status: 'NO_DATA', make: null, model: null, modelYear: null, bodyClass: null, manufacturer: null,
      engineCylinders: null, displacementL: null, fuelTypePrimary: null, plantCountry: null, providerErrorCode: '1', providerMessage: 'VIN not found', limitation: 'No official status.'
    }).mockRejectedValueOnce(new Error('Servicio temporalmente no disponible'));
    render(<VpicVinDecodePanel vehicleId="vehicle-1" vin="5UXWX7C53BL123456" modelYear={2011} isDemo={false} />);

    fireEvent.click(screen.getByRole('button', { name: 'Consultar datos del VIN' }));
    expect(await screen.findByText(/no devolvió datos decodificables/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Actualizar datos del VIN' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Servicio temporalmente no disponible'));
  });
});
