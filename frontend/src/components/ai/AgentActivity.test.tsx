import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AgentActivity } from './AgentActivity';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));
vi.mock('../../lib/demo-mode', () => ({ isExplicitDemoMode: () => false }));
const task = { id: 'synthetic-task', catalogId: 'AG-03', module: 'diagnostics', trigger: 'CONTEXT_OPENED', attempts: 0, createdAt: '2026-12-09T12:00:00Z', errorCode: null, provider: null, totalTokens: null };
const activity = (items: unknown[]) => ({ items, dailyTaskLimit: 8, pricesConfigured: false });

describe('Actividad del motor de agentes', () => {
  afterEach(() => { vi.useRealTimers(); vi.resetAllMocks(); });

  it('explains local outcomes without presenting them as completed generative analysis', async () => {
    request.mockResolvedValue(activity([
      { ...task, id: 'one', module: 'garage', catalogId: 'AG-04', status: 'COMPLETED', provider: 'LOCAL_EVIDENCE', errorCode: 'INSUFFICIENT_PREVENTIVE_DATA' },
      { ...task, id: 'two', module: 'history', catalogId: 'AG-05', status: 'COMPLETED', provider: 'LOCAL_EVIDENCE', errorCode: 'AI_MODEL_NOT_APPROVED' },
    ]));
    render(<MemoryRouter><AgentActivity /></MemoryRouter>);
    expect(await screen.findByText('Faltan datos preventivos')).toBeVisible();
    expect(screen.getByText('IA no habilitada en esa ejecución')).toBeVisible();
    expect(screen.getByText(/Falta un plan preventivo/)).toBeVisible();
    expect(screen.queryByText('Completado', { exact: true })).not.toBeInTheDocument();
    expect(screen.queryByText('Análisis generado', { exact: true })).not.toBeInTheDocument();
  });

  it('refreshes queued tasks until a result arrives, stops polling, and cleans up on unmount', async () => {
    vi.useFakeTimers();
    request.mockResolvedValueOnce(activity([{ ...task, status: 'PENDING' }]))
      .mockResolvedValue(activity([{ ...task, status: 'COMPLETED', attempts: 1, provider: 'DEEPSEEK', totalTokens: 150 }]));
    let view: ReturnType<typeof render>;
    await act(async () => { view = render(<MemoryRouter><AgentActivity /></MemoryRouter>); });
    expect(screen.getByText('En cola')).toBeVisible();
    await act(async () => { vi.advanceTimersByTime(15_000); });
    expect(screen.getByText('Análisis generado')).toBeVisible();
    expect(screen.queryByText('En cola')).not.toBeInTheDocument();
    expect(screen.getByText('DeepSeek · 150 tokens')).toBeVisible();
    await act(async () => { vi.advanceTimersByTime(30_000); });
    expect(request).toHaveBeenCalledTimes(2);
    view!.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
