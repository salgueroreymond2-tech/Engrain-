import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { auth, list, markRead } = vi.hoisted(() => ({
  auth: { user: { id: 'owner-1', name: 'Propietario de prueba', email: 'owner@example.test', role: 'VEHICLE_OWNER' }, isDemo: false, logout: vi.fn() },
  list: vi.fn(),
  markRead: vi.fn(),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../services/notificationService', () => ({ notificationService: { list, markRead } }));

import { MobileAccountPage } from './MobileAccountPage';

const renderPage = () => render(<MemoryRouter><MobileAccountPage /></MemoryRouter>);

describe('MobileAccountPage notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.isDemo = false;
    list.mockResolvedValue([{ id: 'notice-1', type: 'SYSTEM', title: 'Mantenimiento registrado', body: 'El taller guardó el servicio.', createdAt: '2026-12-04T10:00:00.000Z', readAt: null }]);
    markRead.mockResolvedValue({ id: 'notice-1', read: true });
  });

  it('loads account notifications from the API and persists the read action', async () => {
    renderPage();
    expect(await screen.findByText('Mantenimiento registrado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Marcar leída' }));
    await waitFor(() => expect(markRead).toHaveBeenCalledWith('notice-1'));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Marcar leída' })).not.toBeInTheDocument());
  });

  it('does not call the real notifications API in demo mode', async () => {
    auth.isDemo = true;
    renderPage();
    expect(await screen.findByText(/no se consultan en modo demostración/)).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it('shows a connection error and offers a retry instead of claiming an empty inbox', async () => {
    list.mockRejectedValueOnce(new Error('network failure')).mockResolvedValueOnce([]);
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar las notificaciones');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('No tienes notificaciones registradas.')).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });
});
