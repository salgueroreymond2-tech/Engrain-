import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { ProtectedRoute } from './ProtectedRoute';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: false, isLoading: false }) }));

describe('ProtectedRoute', () => {
  it('redirects unauthenticated users and does not render private content', () => {
    render(<MemoryRouter initialEntries={['/owner']}><Routes><Route element={<ProtectedRoute />}><Route path="/owner" element={<p>Privado</p>} /></Route><Route path="/login" element={<p>Login</p>} /></Routes></MemoryRouter>);
    expect(screen.queryByText('Privado')).not.toBeInTheDocument();
    expect(screen.getByText('Login')).toBeInTheDocument();
  });
});
