import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QrScanner } from './QrScanner';

vi.mock('html5-qrcode', () => ({ Html5Qrcode: class { isScanning = false; static getCameras = vi.fn().mockResolvedValue([]); start = vi.fn(); stop = vi.fn(); } }));
describe('QrScanner', () => {
  it('shows a manual fallback when camera access is unavailable', async () => {
    render(<QrScanner onResult={vi.fn()} onClose={vi.fn()} />);
    expect(await screen.findByPlaceholderText(/pegar enlace/i)).toBeInTheDocument();
    expect(await screen.findByText(/no se pudo abrir la cámara/i)).toBeInTheDocument();
  });
});
