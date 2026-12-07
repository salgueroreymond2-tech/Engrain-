import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const documents = vi.hoisted(() => vi.fn());
vi.mock('../services/privacyService', () => ({ privacyService: { documents } }));
import { LegalDocumentsPage } from './LegalDocumentsPage';

const renderPage = () => render(<MemoryRouter initialEntries={['/legal/privacy']}><Routes><Route path="/legal/:type" element={<LegalDocumentsPage />} /></Routes></MemoryRouter>);

describe('LegalDocumentsPage', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('shows the current published policy from the public API', async () => {
    documents.mockResolvedValue({ documents: [{ id: 'doc-1', type: 'PRIVACY_POLICY', version: '1.2', title: 'Política', content: 'Contenido publicado', contentSha256: 'a'.repeat(64), effectiveAt: '2026-12-01T00:00:00.000Z', publishedAt: '2026-12-01T00:00:00.000Z' }] });
    renderPage();
    expect(await screen.findByText('Contenido publicado')).toBeInTheDocument();
    expect(screen.getByText('Versión 1.2')).toBeInTheDocument();
  });

  it('does not fabricate a policy while none has been published', async () => {
    documents.mockResolvedValue({ documents: [] });
    renderPage();
    expect(await screen.findByText('No hay una versión vigente publicada.')).toBeInTheDocument();
  });

  it('shows a real load error instead of a success or placeholder document', async () => {
    documents.mockRejectedValue(new Error('API sin conexión'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('API sin conexión');
  });
});
