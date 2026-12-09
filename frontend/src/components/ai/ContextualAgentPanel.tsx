import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, CalendarClock, AlertCircle } from 'lucide-react';
import { apiClient } from '../../lib/api-client';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { agentReasonLabel } from './agent-outcome';

export type ContextualModule = 'garage' | 'maintenance' | 'history' | 'diagnostics' | 'evidence' | 'research' | 'purchase' | 'passport' | 'knowledge' | 'workshop';
type Result = { answer: string; provider: 'DEEPSEEK' | 'LOCAL_EVIDENCE'; model: string | null; evidenceSufficient: boolean; humanReviewStatus: string; limitations: string[]; sources: Array<{ key: string; title: string }>; totalTokens: number | null; fallbackReason: string | null; isSimulated: boolean; reused?: boolean; generatedAt?: string };
type Task = { id: string; catalogId: string; agentId: string; module: string; trigger: string; status: string; createdAt: string; errorCode: string | null; result: Result | null };
type Preventive = {
  currentMileageKm: number | null; mileageRecordedAt: string | null; missingData: string[]; isSimulated: boolean; isArchived?: boolean; warningKm: number; warningDays: number; truncated: boolean;
  items: Array<{ scheduleId: string; title: string; status: string; reason: string; remainingKm: number | null; nextDueMileageKm: number | null; nextDueAt: string | null; sourceType: string; sourceName: string; sourceReference: string | null; intervalKm: number | null; intervalDays: number | null; lastService: { mileageKm: number | null; performedAt: string | null; recordSource: string } | null }>;
};
type Inspection = { enabled: boolean; task: Task | null; preventive?: Preventive };
const labels: Record<string, string> = { UPCOMING: 'Próximo', OVERDUE: 'Vencido según la referencia', NOT_DUE: 'Sin vencimiento próximo', UNKNOWN: 'Faltan datos', POSTPONED: 'Pospuesto' };

export function ContextualAgentOption({ title, ...props }: { title: string; module: ContextualModule; vehicleId: string; revisionKey?: string | number }) {
  const [open, setOpen] = useState(false);
  return <div className="space-y-3"><button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="min-h-11 rounded-xl border border-line px-4 py-2 text-sm font-semibold text-primary-700">{open ? 'Ocultar' : title}</button>{open && <ContextualAgentPanel {...props} />}</div>;
}

export function WorkshopContextualPanel({ revisionKey = '' }: { revisionKey?: string | number }) {
  const [organizations, setOrganizations] = useState<Array<{ id: string; name: string }>>([]);
  const [id, setId] = useState('');
  const [error, setError] = useState('');
  const demo = isExplicitDemoMode();
  useEffect(() => {
    if (demo) return;
    let active = true;
    apiClient<{ memberships: Array<{ organization: { id: string; name: string; type: string } }> }>('/organizations/me').then(({ memberships }) => {
      const items = memberships.map((membership) => membership.organization).filter((item) => item.type === 'WORKSHOP');
      if (active) { setOrganizations(items); setId(items[0]?.id ?? ''); }
    }).catch(() => { if (active) setError('No se pudo comprobar el taller para el análisis contextual.'); });
    return () => { active = false; };
  }, [demo]);
  if (demo) return null;
  return <div className="space-y-3">{error && <p role="alert" className="text-sm text-red-700">{error}</p>}{organizations.length > 1 && <label className="block text-sm font-semibold">Taller para el análisis<select className="ml-3 rounded-lg border border-line bg-surface p-2" value={id} onChange={(event) => setId(event.target.value)}>{organizations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}{id && <ContextualAgentPanel module="workshop" organizationId={id} revisionKey={revisionKey} />}</div>;
}

/** Mounting checks a server revision; all deduplication, permissions and provider work live in Express/PostgreSQL. */
export function ContextualAgentPanel({ module, vehicleId, organizationId, revisionKey = '', onMileageRecorded }: { module: ContextualModule; vehicleId?: string; organizationId?: string; revisionKey?: string | number; onMileageRecorded?: () => void | Promise<void> }) {
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showMileage, setShowMileage] = useState(false);
  const [mileageValue, setMileageValue] = useState('');
  const [savingMileage, setSavingMileage] = useState(false);
  const [mileageNotice, setMileageNotice] = useState('');
  const [localRevision, setLocalRevision] = useState(0);
  const currentVehicle = useRef(vehicleId);
  useEffect(() => {
    currentVehicle.current = vehicleId;
    setShowMileage(false); setMileageValue(''); setMileageNotice('');
  }, [vehicleId]);
  const demo = isExplicitDemoMode();
  useEffect(() => {
    if (demo || (!vehicleId && !organizationId)) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polls = 0;
    setError(''); setInspection(null);
    const poll = async (task: Task) => {
      if (!active || !['PENDING', 'PROCESSING'].includes(task.status) || polls++ >= 60) return;
      timer = setTimeout(async () => {
        try {
          const next = await apiClient<Task>(`/ai/contextual/tasks/${task.id}`);
          if (!active) return;
          setInspection((previous) => previous ? { ...previous, task: next } : previous);
          void poll(next);
        } catch { if (active) setError('No se pudo consultar el análisis. Podés volver a consultar su estado.'); }
      }, 5_000);
    };
    apiClient<Inspection>('/ai/contextual/inspect', { method: 'POST', body: JSON.stringify({ module, vehicleId, organizationId }) })
      .then((data) => { if (active) { setInspection(data); if (data.task) void poll(data.task); } })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'El análisis contextual no está disponible.'); });
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [module, vehicleId, organizationId, revisionKey, localRevision, demo]);

  if (demo || (!vehicleId && !organizationId)) return null;
  const task = inspection?.task;
  const result = task?.result;
  const preventive = inspection?.preventive;
  const saveMileage = async (event: FormEvent) => {
    event.preventDefault();
    const mileageKm = Number(mileageValue);
    if (!vehicleId || !mileageValue.trim() || !Number.isInteger(mileageKm) || mileageKm < 0 || mileageKm > 5_000_000) { setError('Ingresá un kilometraje entero entre 0 y 5.000.000.'); return; }
    setSavingMileage(true); setError(''); setMileageNotice('');
    try {
      const result = await apiClient<{ log: { id: string }; inconsistency: { detected: boolean } }>(`/vehicles/${vehicleId}/mileage-logs`, { method: 'POST', body: JSON.stringify({ mileageKm, recordSource: 'OWNER_DECLARED' }) });
      if (currentVehicle.current !== vehicleId) return;
      if (!result?.log?.id || typeof result.inconsistency?.detected !== 'boolean') throw new Error('El servidor no confirmó el registro de la lectura. Revisá su estado antes de repetirla.');
      setMileageNotice(result.inconsistency.detected ? 'La lectura se guardó con una discrepancia para revisión. Se conserva la última lectura válida para el cálculo.' : 'Lectura declarada guardada. Se están revisando los próximos mantenimientos.');
      setShowMileage(false); setMileageValue(''); setLocalRevision((value) => value + 1);
      if (onMileageRecorded) {
        try { await onMileageRecorded(); } catch { setMileageNotice('La lectura se guardó, pero no se pudo refrescar la ficha. Recargá la página para consultar sus datos actuales.'); }
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo registrar el kilometraje.'); }
    finally { setSavingMileage(false); }
  };
  const refresh = async () => {
    if (!task) return;
    setRefreshing(true); setError('');
    try { const next = await apiClient<Task>(`/ai/contextual/tasks/${task.id}`); setInspection((previous) => previous ? { ...previous, task: next } : previous); }
    catch { setError('No se pudo consultar el estado del análisis.'); }
    finally { setRefreshing(false); }
  };
  return <section aria-label="Asistencia contextual ENGRAIN" className="space-y-4 rounded-2xl border border-line bg-[var(--color-surface)] p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-bold text-ink"><Sparkles className="h-4 w-4 text-primary-600" />Asistencia ENGRAIN</h3><span className="text-xs text-muted">{task?.catalogId ?? (preventive ? 'AG-04' : 'Contexto autorizado')}</span></div>
    {error && <p role="alert" className="flex items-start gap-2 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
    {!inspection && !error && <p role="status" className="text-sm text-muted">Revisando los registros disponibles…</p>}
    {preventive && <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm font-semibold"><CalendarClock className="h-4 w-4 text-primary-600" />Cálculo preventivo con tus referencias</p>
      <p className="text-xs text-muted">Umbral de aviso configurado: {preventive.warningKm.toLocaleString('es-CR')} km o {preventive.warningDays} días antes del vencimiento. Este umbral no es un intervalo de servicio.</p>
      {preventive.missingData.map((message) => <p key={message} className="text-sm text-muted">{message}</p>)}
      {preventive.isSimulated && <p className="text-sm text-muted">Vehículo de demostración. No genera alertas reales.</p>}
      {preventive.currentMileageKm !== null && <p className="text-xs text-muted">Última lectura válida: {preventive.currentMileageKm.toLocaleString('es-CR')} km{preventive.mileageRecordedAt ? ` · ${new Date(preventive.mileageRecordedAt).toLocaleDateString('es-CR')}` : ''}. No se estiman recorridos posteriores.</p>}
      {!preventive.isSimulated && !preventive.isArchived && <button type="button" aria-expanded={showMileage} onClick={() => setShowMileage((value) => !value)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-primary-700">Actualizar kilometraje</button>}
      {showMileage && <form onSubmit={(event) => { void saveMileage(event); }} className="space-y-3 rounded-xl border border-line p-3">
        <label className="block text-sm font-semibold">Kilometraje observado (km)<input type="number" required min={0} max={5000000} step={1} value={mileageValue} onChange={(event) => setMileageValue(event.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-surface px-3" /></label>
        <p className="text-xs text-muted">Se guardará como una declaración tuya con la fecha del servidor. No se reemplazan lecturas anteriores ni se certifica el odómetro.</p>
        <button type="submit" disabled={savingMileage} className="min-h-11 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{savingMileage ? 'Guardando…' : 'Registrar lectura'}</button>
      </form>}
      {mileageNotice && <p role="status" className="text-sm text-primary-700">{mileageNotice}</p>}
      {preventive.items.slice(0, 6).map((item) => <article key={item.scheduleId} className="rounded-xl border border-line bg-carbon-800 p-3">
        <div className="flex flex-wrap justify-between gap-2 text-sm"><strong>{item.title}</strong><span className={item.status === 'OVERDUE' ? 'font-semibold text-red-700' : 'text-primary-700'}>{labels[item.status] ?? item.status}</span></div>
        <p className="mt-1 text-sm text-muted">{item.reason}</p>
        {item.remainingKm !== null && <p className="mt-2 text-sm">{item.remainingKm >= 0 ? `Restan ${item.remainingKm.toLocaleString('es-CR')} km` : `Supera la referencia por ${Math.abs(item.remainingKm).toLocaleString('es-CR')} km`}{item.nextDueMileageKm !== null ? ` · Próximo: ${item.nextDueMileageKm.toLocaleString('es-CR')} km` : ''}</p>}
        {item.nextDueAt && <p className="text-sm">Fecha de referencia: {new Date(item.nextDueAt).toLocaleDateString('es-CR')}</p>}
        {item.lastService && <p className="mt-2 text-xs text-muted">Último servicio registrado: {item.lastService.mileageKm != null ? `${item.lastService.mileageKm.toLocaleString('es-CR')} km` : 'sin kilometraje'}{item.lastService.performedAt ? ` · ${new Date(item.lastService.performedAt).toLocaleDateString('es-CR')}` : ''}.</p>}
        {(item.intervalKm || item.intervalDays) && <p className="text-xs text-muted">Intervalo: {item.intervalKm ? `${item.intervalKm.toLocaleString('es-CR')} km` : ''}{item.intervalKm && item.intervalDays ? ' / ' : ''}{item.intervalDays ? `${item.intervalDays} días` : ''}.</p>}
        <p className="mt-2 text-xs text-muted">Fuente: {item.sourceName}{item.sourceType === 'OWNER_CUSTOM' ? ' · Intervalo personalizado' : ''}. {item.lastService?.recordSource === 'OWNER_DECLARED' ? 'Último servicio declarado por el propietario.' : ''}</p>
      </article>)}
      {preventive.truncated && <p className="text-xs text-muted">El resumen está limitado a los registros más recientes.</p>}
      <Link to="/owner/maintenance" className="inline-flex text-sm font-bold text-primary-700 underline">Configurar intervalo o registrar servicio</Link>
    </div>}
    {task && ['PENDING', 'PROCESSING'].includes(task.status) && <p role="status" className="text-sm text-muted">{task.errorCode === 'AI_DAILY_BUDGET_REACHED' ? 'Se alcanzó el límite diario. El análisis quedó programado; el cálculo preventivo sigue disponible.' : 'El análisis está en cola. Se guarda en el servidor y continúa aunque cierres esta vista.'}</p>}
    {task?.status === 'FAILED' && <p role="alert" className="text-sm text-red-700">El análisis no se completó. Revisa los permisos y la disponibilidad del servicio. Código: {task.errorCode}.</p>}
    {inspection && !inspection.enabled && <p className="text-xs text-muted">El procesamiento contextual está desactivado. Los cálculos disponibles se muestran sin IA generativa.</p>}
    {result && <div className="space-y-3 border-t border-line pt-3">
      <div className="flex flex-wrap gap-2 text-xs text-muted"><strong>{result.provider === 'DEEPSEEK' ? result.reused ? 'Explicación DeepSeek reutilizada' : 'Explicación generativa DeepSeek' : 'Resumen local · sin respuesta generativa'}</strong>{result.isSimulated && <span>Datos de demostración</span>}<span>{(result.generatedAt || task?.createdAt) && new Date(result.generatedAt || task!.createdAt).toLocaleString('es-CR')}</span></div>
      {result.reused && <p className="text-xs text-muted">Se recuperó un análisis guardado; esta consulta no volvió a invocar al proveedor.</p>}
      <p className="whitespace-pre-wrap break-words text-sm leading-6">{result.answer}</p>
      {result.fallbackReason && <p className="text-xs text-muted">{agentReasonLabel(result.fallbackReason)}</p>}
      {result.sources.length > 0 && <details className="text-xs text-muted"><summary className="cursor-pointer font-semibold">Fuentes utilizadas ({result.sources.length})</summary><ul className="mt-2 space-y-1">{result.sources.map((source) => <li key={source.key}>[{source.key}] {source.title}</li>)}</ul></details>}
      {result.limitations.map((message) => <p key={message} className="text-xs leading-5 text-muted">{message}</p>)}
      {result.humanReviewStatus === 'PENDING_HUMAN_REVIEW' && <p className="text-xs font-semibold text-primary-700">Requiere revisión humana.</p>}
    </div>}
    {task && <button type="button" onClick={() => { void refresh(); }} disabled={refreshing} className="min-h-11 text-sm font-semibold text-primary-700 underline disabled:opacity-50">{refreshing ? 'Consultando…' : 'Consultar estado guardado'}</button>}
  </section>;
}
