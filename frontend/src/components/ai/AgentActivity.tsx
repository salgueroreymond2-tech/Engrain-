import { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { isExplicitDemoMode } from '../../lib/demo-mode';

type Activity = { items: Array<{ id: string; catalogId: string; module: string; trigger: string; status: string; attempts: number; createdAt: string; errorCode: string | null; provider: string | null; totalTokens: number | null; reused?: boolean }>; dailyTaskLimit: number; pricesConfigured: boolean };
const statusLabel: Record<string, string> = { PENDING: 'En cola', PROCESSING: 'Procesando', COMPLETED: 'Completado', FAILED: 'Fallido' };
const moduleLabel: Record<string, string> = { garage: 'Mi Garaje', maintenance: 'Mantenimiento', history: 'Historial', diagnostics: 'Diagnósticos', evidence: 'Evidencias', research: 'Información vehicular', purchase: 'Revisión de compra', passport: 'Pasaporte', knowledge: 'Conocimiento técnico', workshop: 'Taller' };
export function AgentActivity() {
  const [data, setData] = useState<Activity | null>(null);
  const [error, setError] = useState('');
  const demo = isExplicitDemoMode();
  useEffect(() => {
    if (demo) return;
    let active = true;
    apiClient<Activity>('/ai/contextual/activity').then((result) => { if (!Array.isArray(result?.items)) throw new Error('Invalid activity response'); if (active) setData(result); }).catch(() => { if (active) setError('No se pudo cargar la actividad de los agentes.'); });
    return () => { active = false; };
  }, [demo]);
  if (demo) return null;
  return <section className="rounded-2xl border border-line bg-surface p-5" aria-label="Actividad de agentes">
    <h2 className="text-lg font-bold">Actividad de inteligencia artificial</h2>
    <p className="mt-1 text-sm text-muted">Los análisis aparecen en cada módulo. Aquí podés revisar su ejecución.</p>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    {data && <><p className="mt-3 text-xs text-muted">Límite por usuario: {data.dailyTaskLimit} tareas nuevas diarias. Se registran tokens; no hay una tarifa configurada para calcular importes.</p>
      {!data.items.length && <p className="mt-4 text-sm text-muted">Todavía no hay ejecuciones contextuales registradas. Abrí un vehículo o un módulo autorizado para iniciar su revisión.</p>}
      <ul className="mt-4 space-y-2">{data.items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
        <div><strong>{item.catalogId} · {moduleLabel[item.module] ?? item.module}</strong><p className="mt-1 text-xs text-muted">{new Date(item.createdAt).toLocaleString('es-CR')} · Intentos: {item.attempts}</p></div>
        <div className="text-right"><span>{statusLabel[item.status] ?? item.status}</span><p className="text-xs text-muted">{item.provider === 'DEEPSEEK' ? 'DeepSeek' : item.provider === 'LOCAL_EVIDENCE' ? 'Procesamiento local' : 'Sin resultado'}{item.reused ? ' · Resultado guardado' : ''}{item.totalTokens != null ? ` · ${item.totalTokens} tokens` : ''}</p>{item.errorCode && <p className="text-xs text-red-700">{item.errorCode}</p>}</div>
      </li>)}</ul></>}
  </section>;
}
