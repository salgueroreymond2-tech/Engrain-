import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../lib/api-client';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { vehicleService } from '../../services/vehicleService';
import type { Vehicle } from '../../types/vehicle';
import { PageHeader } from '../../components/ui/PageHeader';
import { AgentActivity } from '../../components/ai/AgentActivity';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { HistoryConsistencyAgent } from '../../components/ai/HistoryConsistencyAgent';
import { DiagnosticAgent } from '../../components/ai/DiagnosticAgent';
import { TriageAgent } from '../../components/ai/TriageAgent';
import { MaintenancePlanningAgent } from '../../components/ai/MaintenancePlanningAgent';
import { VehicleResearchAgent } from '../../components/ai/VehicleResearchAgent';
import { RegisteredReadOnlyAgent } from '../../components/ai/RegisteredReadOnlyAgent';
import { WorkshopOperationsAgent } from '../../components/ai/WorkshopOperationsAgent';

type Preview = {
  executionId: string;
  draft: { vehicleId: string; workshopId: string; title: string; description: string; status: 'DRAFT' };
  classification: { category: string; label: string; basis: string };
  missing: string[];
  warnings: string[];
};
type PlannedAgent = { id: string; name: string; category: string; status: 'IN_DEVELOPMENT' | 'AVAILABLE' | 'PARTIAL'; executable: boolean };

export const WorkshopAiHubPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [vehicleId, setVehicleId] = useState('');
  const [reason, setReason] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [service, setService] = useState('');
  const [observations, setObservations] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [planned, setPlanned] = useState<PlannedAgent[]>([]);
  const [catalogError, setCatalogError] = useState('');
  const demo = isExplicitDemoMode();

  useEffect(() => {
    if (demo) return;
    let active = true;
    vehicleService.getVehicles().then((items) => { if (active) setVehicles(items); }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : 'No se pudieron cargar los vehículos.');
    });
    apiClient<{ plannedAgents?: PlannedAgent[] }>('/ai/agents').then((data) => { if (active) setPlanned(Array.isArray(data.plannedAgents) ? data.plannedAgents : []); }).catch(() => {
      if (active) setCatalogError('No se pudo cargar el catálogo de capacidades en desarrollo.');
    });
    return () => { active = false; };
  }, [demo]);

  const prepare = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(''); setPreview(null); setCreated(false); setBusy(true);
    try {
      const result = await apiClient<Preview>('/work-orders/reception-preview', {
        method: 'POST', body: JSON.stringify({ vehicleId, reason, symptoms, requestedService: service, observations })
      });
      setPreview(result);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'No se pudo preparar la recepción.'); }
    finally { setBusy(false); }
  };

  const confirm = async () => {
    if (!preview || busy) return;
    setBusy(true); setError('');
    try {
      await apiClient('/work-orders', { method: 'POST', body: JSON.stringify({ ...preview.draft, idempotencyKey: preview.executionId }) });
      setPreview(null); setCreated(true);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'No se pudo crear el borrador.'); }
    finally { setBusy(false); }
  };

  return <div className="space-y-6">
    <PageHeader title="Actividad de inteligencia artificial" description="Supervisá los análisis automáticos del taller y revisá los resultados." />
    <AgentActivity />
    <section className="max-w-3xl rounded-2xl border border-line bg-white p-6 shadow-automotive">
      <p className="text-xs font-bold uppercase tracking-wider text-primary-700">AG-13 · Recepción asistida</p>
      <h2 className="mt-2 text-xl font-bold text-ink">Preparar una orden para revisión</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Organiza los datos declarados mediante reglas. Esta primera versión no realiza diagnósticos ni usa un proveedor de IA.</p>
      {demo ? <p className="mt-5 rounded-xl bg-primary-50 p-4 text-sm text-ink">La recepción real requiere una sesión de taller y un vehículo autorizado; no está disponible en modo demostración.</p> : <>
        {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {created && <p role="status" className="mt-4 rounded-xl bg-primary-50 p-3 text-sm text-primary-700">Se creó el borrador. <Link to="/workshop/work-orders" className="font-bold underline">Ver órdenes</Link></p>}
        <form onSubmit={prepare} className="mt-6 space-y-4">
          <Select label="Vehículo autorizado" value={vehicleId} onChange={(e) => { setVehicleId(e.target.value); setPreview(null); }} placeholder="Seleccioná un vehículo" options={vehicles.map((v) => ({ value: v.id, label: `${v.year} ${v.make} ${v.model}${v.plate ? ` · ${v.plate}` : ''}` }))} required />
          {!vehicles.length && <p className="text-sm text-muted">No hay vehículos disponibles para seleccionar.</p>}
          <Input label="Motivo de visita" value={reason} minLength={5} maxLength={2000} required onChange={(e) => { setReason(e.target.value); setPreview(null); }} />
          <Input label="Síntomas declarados (opcional)" value={symptoms} maxLength={3000} onChange={(e) => { setSymptoms(e.target.value); setPreview(null); }} />
          <Input label="Servicio solicitado (opcional)" value={service} maxLength={160} onChange={(e) => { setService(e.target.value); setPreview(null); }} />
          <Input label="Observaciones (opcional)" value={observations} maxLength={3000} onChange={(e) => { setObservations(e.target.value); setPreview(null); }} />
          <Button type="submit" disabled={busy || !vehicleId} isLoading={busy && !preview}>Preparar resumen</Button>
        </form>
        {preview && <div className="mt-6 rounded-xl border border-primary-200 bg-primary-50 p-5">
          <h3 className="font-bold text-ink">Revisá antes de crear el borrador</h3>
          <p className="mt-3 text-sm font-semibold text-ink">{preview.draft.title}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{preview.draft.description}</p>
          <p className="mt-3 text-sm text-ink">Clasificación orientativa: <span className="font-semibold">{preview.classification.label}</span>. {preview.classification.basis}</p>
          {preview.missing.length > 0 && <p className="mt-4 text-sm text-muted">Podés completar: {preview.missing.join('; ')}.</p>}
          {preview.warnings.map((warning) => <p key={warning} className="mt-2 text-sm text-muted">{warning}</p>)}
          <Button className="mt-4" onClick={confirm} disabled={busy} isLoading={busy}>Confirmar y crear borrador</Button>
        </div>}
      </>}
    </section>
    <details className="rounded-xl border border-line bg-surface p-4"><summary className="cursor-pointer font-semibold">Revisión manual de registros</summary><div className="mt-4 space-y-6">
    <HistoryConsistencyAgent vehicles={vehicles} demo={demo} />
    <RegisteredReadOnlyAgent agentId="AG-02" vehicles={vehicles} demo={demo} />
    <DiagnosticAgent vehicles={vehicles} demo={demo} />
    <RegisteredReadOnlyAgent agentId="AG-06" vehicles={vehicles} demo={demo} />
    <TriageAgent vehicles={vehicles} demo={demo} role="TALLER" />
    <WorkshopOperationsAgent demo={demo} />
    <RegisteredReadOnlyAgent agentId="AG-12" vehicles={vehicles} demo={demo} />
    <MaintenancePlanningAgent vehicles={vehicles} demo={demo} />
    <VehicleResearchAgent vehicles={vehicles} demo={demo} />
    </div></details>
    {!demo && <section className="max-w-3xl rounded-2xl border border-line bg-white p-6 shadow-automotive">
      <h2 className="text-lg font-bold text-ink">Catálogo de capacidades</h2>
      <p className="mt-2 text-sm text-muted">Las capacidades en desarrollo se habilitarán cuando sus funciones estén conectadas y verificadas.</p>
      {catalogError && <p role="alert" className="mt-3 text-sm text-red-800">{catalogError}</p>}
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">{planned.map((agent) => <li key={agent.id} className="rounded-xl border border-line p-3 text-sm text-ink"><span className="font-bold">{agent.id} · {agent.name}</span><span className="mt-1 block text-xs text-muted">{agent.category} · {agent.status === 'PARTIAL' ? 'Funciones limitadas' : agent.executable ? 'Disponible' : 'En desarrollo'}</span></li>)}</ul>
    </section>}
  </div>;
};
