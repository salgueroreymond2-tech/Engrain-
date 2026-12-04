import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ScannerPanel } from './ScannerPanel';
import type { Vehicle } from '../../types/vehicle';

const { save } = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock('../../services/diagnosticService', () => ({ diagnosticService: { saveSimulation: save } }));

describe('ENGRAIN Scanner', () => {
  it('muestra la simulación sin ofrecer guardarla para un vehículo real', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ScannerPanel vehicle={{ id: 'v1', isSimulated: false } as Vehicle} demo={false} onSaved={vi.fn()} /></MemoryRouter>);
    expect(screen.getByText(/MODO DEMOSTRACIÓN/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Conectar simulador' }));
    await user.click(screen.getByRole('button', { name: 'Iniciar lectura simulada' }));
    expect(screen.getByText('Códigos: P0300')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar escenario simulado' })).not.toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
  });

  it('identifica una sesión interrumpida', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><ScannerPanel vehicle={{ id: 'v1' } as Vehicle} demo={true} onSaved={vi.fn()} /></MemoryRouter>);
    await user.selectOptions(screen.getByLabelText('Escenario de simulación'), 'connection_loss');
    await user.click(screen.getByRole('button', { name: 'Conectar simulador' }));
    await user.click(screen.getByRole('button', { name: 'Iniciar lectura simulada' }));
    expect(screen.getByText('SESIÓN INTERRUMPIDA')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar lectura simulada' })).toBeDisabled();
  });

  it('guarda una sola vez en un vehículo de demostración y actualiza el historial', async () => {
    save.mockResolvedValueOnce({ id: 'sim-1' });
    const refresh = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<MemoryRouter><ScannerPanel vehicle={{ id: 'v1', isSimulated: true } as Vehicle} demo={false} onSaved={refresh} /></MemoryRouter>);
    await user.click(screen.getByRole('button', { name: 'Conectar simulador' }));
    await user.click(screen.getByRole('button', { name: 'Iniciar lectura simulada' }));
    await user.click(screen.getByRole('button', { name: 'Guardar escenario simulado' }));
    expect(await screen.findByRole('button', { name: 'Escenario guardado' })).toBeDisabled();
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('v1', 'misfire', expect.any(String));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
