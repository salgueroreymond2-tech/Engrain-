import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContextualAgentOption, ContextualAgentPanel } from './ContextualAgentPanel';
import { AgentActivity } from './AgentActivity';

const { request, demo } = vi.hoisted(() => ({ request: vi.fn(), demo: vi.fn() }));
vi.mock('../../lib/api-client', () => ({ apiClient: request }));
vi.mock('../../lib/demo-mode', () => ({ isExplicitDemoMode: demo }));
const task = { id: 'ctx_test', catalogId: 'AG-04', agentId: 'maintenance', status: 'COMPLETED', module: 'maintenance', trigger: 'CONTEXT_OPENED', createdAt: '2026-12-09T12:00:00Z', errorCode: null,
  result: { answer: 'Referencia documentada disponible [S1].', provider: 'DEEPSEEK', model: 'configured-model', evidenceSufficient: true, humanReviewStatus: 'PENDING_HUMAN_REVIEW', limitations: ['No certifica el estado mecánico.'], sources: [{ key: 'S1', title: 'Plan personalizado' }], totalTokens: 123, fallbackReason: null, isSimulated: false } };
beforeEach(() => { vi.clearAllMocks(); demo.mockReturnValue(false); request.mockResolvedValue({ enabled: true, task }); });
afterEach(() => vi.useRealTimers());

describe('contextual agent results inside modules', () => {
  it('starts with the resource context, never asks for a question and does not rerun on a plain render', async () => {
    const tree = <MemoryRouter><ContextualAgentPanel module="maintenance" vehicleId="vehicle-1" /></MemoryRouter>;
    const { rerender } = render(tree);
    expect(await screen.findByText('Referencia documentada disponible [S1].')).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('/ai/contextual/inspect', expect.objectContaining({ method: 'POST', body: JSON.stringify({ module: 'maintenance', vehicleId: 'vehicle-1' }) }));
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    rerender(tree); expect(request).toHaveBeenCalledTimes(1);
  });
  it('does not execute the optional purchase analysis until the action is opened', async () => {
    render(<MemoryRouter><ContextualAgentOption title="Preparar comprobaciones" module="purchase" vehicleId="vehicle-1" /></MemoryRouter>);
    expect(request).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Preparar comprobaciones' }));
    await screen.findByText('Referencia documentada disponible [S1].'); expect(request).toHaveBeenCalledTimes(1);
  });
  it('keeps numeric maintenance alerts visible when DeepSeek fails', async () => {
    request.mockResolvedValue({ enabled: true, task: { ...task, result: { ...task.result, provider: 'LOCAL_EVIDENCE', fallbackReason: 'AI_MODEL_NOT_APPROVED' } },
      preventive: { currentMileageKm: 46900, mileageRecordedAt: '2026-12-08T12:00:00Z', missingData: [], isSimulated: false, warningKm: 1500, warningDays: 30, truncated: false,
        items: [{ scheduleId: 's1', title: 'Cambio de aceite', status: 'UPCOMING', reason: 'Próximo por kilometraje', remainingKm: 1100, nextDueMileageKm: 48000, nextDueAt: null, sourceType: 'OWNER_CUSTOM', sourceName: 'Plan personalizado', intervalKm: 8000, intervalDays: null, lastService: { mileageKm: 40000, performedAt: '2026-09-01T12:00:00Z', recordSource: 'OWNER_DECLARED' } }] } });
    render(<MemoryRouter><ContextualAgentPanel module="maintenance" vehicleId="vehicle-1" /></MemoryRouter>);
    expect(await screen.findByText(/Restan 1[\s.,]?100 km/)).toBeInTheDocument();
    expect(screen.getByText('Resumen local · sin respuesta generativa')).toBeInTheDocument();
    expect(screen.getByText(/Intervalo personalizado/)).toBeInTheDocument();
    expect(screen.getByText(/Último servicio declarado por el propietario/)).toBeInTheDocument();
  });
  it('displays missing odometer information without inventing a reading', async () => {
    request.mockResolvedValue({ enabled: false, task: null, preventive: { currentMileageKm: null, missingData: ['Actualizá el kilometraje para revisar tus próximos mantenimientos.'], items: [], isSimulated: false, warningKm: 500, warningDays: 30 } });
    render(<MemoryRouter><ContextualAgentPanel module="garage" vehicleId="vehicle-1" /></MemoryRouter>);
    expect(await screen.findByText('Actualizá el kilometraje para revisar tus próximos mantenimientos.')).toBeInTheDocument();
    expect(screen.queryByText(/Última lectura válida/)).not.toBeInTheDocument();
  });
  it('polls a stored task without enqueuing another job', async () => {
    vi.useFakeTimers();
    request.mockResolvedValueOnce({ enabled: true, task: { ...task, status: 'PROCESSING', result: null } }).mockResolvedValueOnce(task);
    render(<MemoryRouter><ContextualAgentPanel module="maintenance" vehicleId="vehicle-1" /></MemoryRouter>);
    await act(async () => { await Promise.resolve(); });
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(request).toHaveBeenCalledTimes(2); expect(request.mock.calls[1][0]).toBe('/ai/contextual/tasks/ctx_test');
    expect(screen.getByText('Referencia documentada disponible [S1].')).toBeInTheDocument();
  });
  it('does not make real calls in explicit demonstration mode', () => {
    demo.mockReturnValue(true);
    render(<MemoryRouter><ContextualAgentPanel module="garage" vehicleId="vehicle-1" /></MemoryRouter>);
    expect(request).not.toHaveBeenCalled();
  });
  it('registers an explicit odometer declaration through the real existing contract and preserves discrepancy warnings', async () => {
    const onMileageRecorded = vi.fn();
    request.mockImplementation(async (path: string) => path.endsWith('/mileage-logs') ? { log: { id: 'saved-reading' }, inconsistency: { detected: true } } : {
      enabled: true, task, preventive: { currentMileageKm: null, items: [], missingData: ['Actualizá el kilometraje.'], isSimulated: false, warningKm: 500, warningDays: 30 }
    });
    render(<MemoryRouter><ContextualAgentPanel module="garage" vehicleId="vehicle-1" onMileageRecorded={onMileageRecorded} /></MemoryRouter>);
    await userEvent.click(await screen.findByRole('button', { name: 'Actualizar kilometraje' }));
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Kilometraje observado (km)' }), '46900');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar lectura' }));
    expect(await screen.findByText(/La lectura se guardó con una discrepancia/)).toBeInTheDocument();
    expect(request).toHaveBeenCalledWith('/vehicles/vehicle-1/mileage-logs', { method: 'POST', body: JSON.stringify({ mileageKm: 46900, recordSource: 'OWNER_DECLARED' }) });
    expect(onMileageRecorded).toHaveBeenCalledTimes(1);
  });
  it('identifies reused generative answers instead of presenting them as a new paid model call', async () => {
    request.mockResolvedValue({ enabled: true, task: { ...task, result: { ...task.result, reused: true, totalTokens: null } } });
    render(<MemoryRouter><ContextualAgentPanel module="history" vehicleId="vehicle-1" /></MemoryRouter>);
    expect(await screen.findByText('Explicación DeepSeek reutilizada')).toBeInTheDocument();
    expect(screen.getByText(/esta consulta no volvió a invocar al proveedor/)).toBeInTheDocument();
  });
  it('shows a failure without generating a success result', async () => {
    request.mockRejectedValue(new Error('No disponible'));
    render(<MemoryRouter><ContextualAgentPanel module="history" vehicleId="vehicle-1" /></MemoryRouter>);
    expect(await screen.findByRole('alert')).toHaveTextContent('No disponible');
    expect(screen.queryByText('Explicación generativa DeepSeek')).not.toBeInTheDocument();
  });
  it('renders an empty activity list honestly and handles invalid responses', async () => {
    request.mockResolvedValue({ items: [], dailyTaskLimit: 8, pricesConfigured: false });
    const { unmount } = render(<AgentActivity />);
    expect(await screen.findByText(/Todavía no hay ejecuciones contextuales registradas/)).toBeInTheDocument();
    unmount(); request.mockResolvedValue({ unexpected: true }); render(<AgentActivity />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar la actividad'));
  });
});
