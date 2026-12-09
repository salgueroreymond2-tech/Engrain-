import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient } from '../../lib/api-client';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { agentReasonLabel } from './agent-outcome';

type Activity = { items: Array<{ id: string; catalogId: string; module: string; trigger: string; status: string; attempts: number; createdAt: string; errorCode: string | null; provider: string | null; totalTokens: number | null; reused?: boolean }>; dailyTaskLimit: number; pricesConfigured: boolean };
const statusLabel: Record<string, string> = { PENDING: 'En cola', PROCESSING: 'Procesando', COMPLETED: 'Completado', FAILED: 'Fallido' };
const moduleLabel: Record<string, string> = { garage: 'Mi Garaje', maintenance: 'Mantenimiento', history: 'Historial', diagnostics: 'Diagnósticos', evidence: 'Evidencias', research: 'Información vehicular', purchase: 'Revisión de compra', passport: 'Pasaporte', knowledge: 'Conocimiento técnico', workshop: 'Taller' };
const resultLabel = (item: Activity['items'][number]) => {
  if (item.status !== 'COMPLETED') return statusLabel[item.status] ?? item.status;
  if (item.provider === 'DEEPSEEK') return 'Análisis generado';
  if (item.errorCode === 'INSUFFICIENT_PREVENTIVE_DATA') return 'Faltan datos preventivos';
  if (item.errorCode === 'AI_MODEL_NOT_APPROVED') return 'IA no habilitada en esa ejecución';
  return 'Revisión local';
};
export function AgentActivity() {
  const [data, setData] = useState<Activity | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const demo = isExplicitDemoMode();
  useEffect(() => {
    if (demo) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polls = 0;
    setError('');
    const load = async () => {
      if (!active) return;
      setRefreshing(true);
      try {
        const result = await apiClient<Activity>('/ai/contextual/activity');
        if (!Array.isArray(result?.items)) throw new Error('Invalid activity response');
        if (!active) return;
        setData(result); setError('');
        if (result.items.some((item) => ['PENDING', 'PROCESSING'].includes(item.status)) && polls++ < 40) timer = setTimeout(() => { void load(); }, 15_000);
      } catch { if (active) setError('No se pudo cargar la actividad de los agentes.'); }
      finally { if (active) setRefreshing(false); }
    };
    void load();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [demo, refreshKey]);
  if (demo) return null;
  return <section className="rounded-2xl border border-line bg-[var(--color-surface)] p-5" aria-label="Actividad de agentes">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">Actividad de inteligencia artificial</h2><button type="button" disabled={refreshing} onClick={() => setRefreshKey((value) => value + 1)} className="min-h-11 text-sm font-semibold text-primary-700 underline disabled:opacity-50">{refreshing ? 'Actualizando…' : 'Actualizar actividad'}</button></div>
    <p className="mt-1 text-sm text-muted">Los análisis aparecen en cada módulo. Aquí podés revisar su ejecución.</p>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    {data && <><p className="mt-3 text-xs text-muted">Límite por usuario: {data.dailyTaskLimit} tareas nuevas diarias. Se registran tokens; no hay una tarifa configurada para calcular importes.</p>
      {!data.items.length && <p className="mt-4 text-sm text-muted">Todavía no hay ejecuciones contextuales registradas. Abrí un vehículo o un módulo autorizado para iniciar su revisión.</p>}
      <ul className="mt-4 space-y-2">{data.items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
        <div><strong>{item.catalogId} · {moduleLabel[item.module] ?? item.module}</strong><p className="mt-1 text-xs text-muted">{new Date(item.createdAt).toLocaleString('es-CR')} · Intentos: {item.attempts}</p></div>
        <div className="max-w-full text-right sm:max-w-md"><span>{resultLabel(item)}</span><p className="text-xs text-muted">{item.provider === 'DEEPSEEK' ? 'DeepSeek' : item.provider === 'LOCAL_EVIDENCE' ? 'Procesamiento local · sin generación de IA' : item.status === 'PENDING' ? 'Esperando procesamiento' : 'Pendiente de resultado'}{item.reused ? ' · Resultado guardado' : ''}{item.totalTokens != null ? ` · ${item.totalTokens} tokens` : ''}</p>{item.errorCode && <><p className="mt-1 text-xs text-muted">{agentReasonLabel(item.errorCode)}</p><details className="mt-1 text-xs text-muted"><summary className="cursor-pointer">Detalle técnico</summary><code className="break-all">{item.errorCode}</code></details>{item.errorCode === 'INSUFFICIENT_PREVENTIVE_DATA' && <Link to="/owner/maintenance" className="mt-2 inline-flex text-xs font-semibold text-primary-700 underline">Revisar mis mantenimientos</Link>}</>}</div>
      </li>)}</ul></>}
  </section>;
}
