import React, { useState } from 'react';
import { apiClient } from '../../lib/api-client';
import type { Vehicle } from '../../types/vehicle';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

type AgentId = 'AG-02' | 'AG-06' | 'AG-09' | 'AG-12';
type Source = { sourceEntityType?: string; title?: string; excerpt?: string };
type AgentResult = {
  agentId: string;
  provider: string;
  isSimulated: boolean;
  data: Record<string, unknown>;
  sources: Source[];
  warnings: string[];
};

const configuration: Record<AgentId, { title: string; description: string; button: string }> = {
  'AG-02': { title: 'Conocimiento vehicular', description: 'Recupera fuentes Engrain autorizadas para una consulta técnica. No consulta instituciones externas.', button: 'Buscar en fuentes autorizadas' },
  'AG-06': { title: 'Revisión de evidencias', description: 'Resume metadatos de archivos vinculados al vehículo. No abre archivos ni certifica autenticidad.', button: 'Revisar metadatos' },
  'AG-09': { title: 'Revisión previa a compra', description: 'Organiza historial, diagnósticos y fuentes registradas para que revises qué falta verificar antes de una compra.', button: 'Preparar lista de verificación' },
  'AG-12': { title: 'Asistente del pasaporte digital', description: 'Compone una vista de registros autorizados de Engrain. No publica ni comparte el pasaporte.', button: 'Ver resumen del pasaporte' },
};

const asRecord = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const numberValue = (value: unknown): number => typeof value === 'number' ? value : 0;

export const RegisteredReadOnlyAgent: React.FC<{ agentId: AgentId; vehicles: Vehicle[]; demo: boolean }> = ({ agentId, vehicles, demo }) => {
  const [vehicleId, setVehicleId] = useState('');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<AgentResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const selected = vehicles.find((vehicle) => vehicle.id === vehicleId);
  const config = configuration[agentId];

  const run = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!vehicleId || loading) return;
    setError(''); setResult(null); setLoading(true);
    try {
      setResult(await apiClient<AgentResult>(`/ai/agents/${agentId}/execute`, {
        method: 'POST',
        body: JSON.stringify({ vehicleId, ...(agentId === 'AG-02' && question.trim() ? { question: question.trim() } : {}) })
      }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo completar la consulta autorizada.');
    } finally { setLoading(false); }
  };

  const vehicleData = asRecord(result?.data.getVehicleInformation);
  const historyData = asRecord(result?.data.getVehicleHistory);
  const maintenanceData = asRecord(result?.data.getMaintenanceRecords);
  const diagnosticData = asRecord(result?.data.getDiagnosticScans);
  const coverageData = asRecord(result?.data.getVehicleHistoryCoverage);
  const purchaseReview = Array.isArray(result?.data.institutionalSectionsForManualReview) ? result.data.institutionalSectionsForManualReview as Array<{ key?: string; status?: string }> : [];
  const historyAvailability = asRecord(coverageData.historyAvailability);
  const byType = asRecord(result?.data.byType);

  return <section className="max-w-3xl space-y-4 rounded-2xl border border-line bg-white p-6 shadow-automotive">
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-primary-700">{agentId} · {config.title}</p>
      <h2 className="mt-2 text-xl font-bold text-ink">{config.title}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">{config.description}</p>
    </div>
    {demo ? <p className="rounded-xl bg-primary-50 p-4 text-sm text-ink">Disponible con una sesión real y un vehículo autorizado; este módulo no genera resultados simulados.</p> : <form onSubmit={run} className="space-y-4">
      <Select label="Vehículo autorizado" value={vehicleId} onChange={(event) => { setVehicleId(event.target.value); setResult(null); setError(''); }} placeholder="Seleccioná un vehículo" disabled={loading} required options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} />
      {agentId === 'AG-02' && <label className="block space-y-1.5"><span className="text-xs font-semibold uppercase tracking-wider text-muted">Consulta técnica (opcional)</span><textarea value={question} onChange={(event) => setQuestion(event.target.value.slice(0, 800))} rows={3} maxLength={800} className="w-full rounded-xl border border-line bg-white p-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" placeholder="Ej. ¿Qué fuente autorizada explica este código?" /></label>}
      <Button type="submit" disabled={!vehicleId || loading} isLoading={loading}>{config.button}</Button>
    </form>}
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {result && <div role="status" className="space-y-3 rounded-xl border border-line bg-carbon p-4 text-sm text-ink">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">Resultado · {result.provider === 'LOCAL_EVIDENCE' ? 'consulta local de fuentes' : result.provider}</p>
      {result.isSimulated && <p className="font-bold text-amber-800">Los registros incluyen contenido de demostración.</p>}
      {agentId === 'AG-02' && <p>Fuentes recuperadas: <strong>{numberValue(result.data.resultCount)}</strong>. Estrategia: <strong>{String(result.data.retrievalStrategy ?? 'no indicada')}</strong>.</p>}
      {agentId === 'AG-06' && <><p>Evidencias registradas: <strong>{numberValue(result.data.evidenceCount)}</strong>.</p><p>Revisión limitada a metadatos; binarios consultados: <strong>No</strong>.</p><ul className="list-disc pl-5">{Object.entries(byType).map(([type, count]) => <li key={type}>{type}: {String(count)}</li>)}</ul></>}
      {agentId === 'AG-12' && <><p className="font-semibold">{[vehicleData.year, vehicleData.make, vehicleData.model].filter(Boolean).join(' ') || 'Ficha de vehículo autorizada'}</p><dl className="grid gap-2 sm:grid-cols-2">{[
        ['Eventos', numberValue(historyData.count)], ['Mantenimientos', numberValue(maintenanceData.count)], ['Diagnósticos', numberValue(diagnosticData.count)], ['Cobertura', String(coverageData.status ?? historyAvailability.state ?? 'Sin datos')]
      ].map(([label, value]) => <div key={label} className="rounded-lg border border-line bg-white p-3"><dt className="text-xs text-muted">{label}</dt><dd className="font-bold">{value}</dd></div>)}</dl></>}
      {agentId === 'AG-09' && <><p className="font-semibold">Lista de revisión informativa</p><dl className="grid gap-2 sm:grid-cols-2">{[
        ['Eventos de historial', numberValue(result.data.historyEventCount)], ['Mantenimientos registrados', numberValue(result.data.maintenanceRecordCount)], ['Lecturas diagnósticas', numberValue(result.data.diagnosticScanCount)], ['Evidencias vinculadas', numberValue(result.data.evidenceCount)]
      ].map(([label, value]) => <div key={label} className="rounded-lg border border-line bg-white p-3"><dt className="text-xs text-muted">{label}</dt><dd className="font-bold">{value}</dd></div>)}</dl><p>Secciones institucionales que requieren verificación: <strong>{purchaseReview.length}</strong>.</p>{purchaseReview.length > 0 && <ul className="list-disc pl-5">{purchaseReview.map((section, index) => <li key={`${section.key}-${index}`}>{String(section.key ?? 'Fuente')} · {String(section.status ?? 'Pendiente')}</li>)}</ul>}</>}
      {result.sources.length > 0 && <details><summary className="cursor-pointer font-semibold">Fuentes consultadas ({result.sources.length})</summary><ul className="mt-2 space-y-2">{result.sources.slice(0, 12).map((source, index) => <li key={`${source.sourceEntityType}-${index}`} className="rounded-lg border border-line bg-white p-3"><span className="font-semibold">{source.title ?? source.sourceEntityType ?? 'Fuente Engrain'}</span>{source.excerpt && <p className="mt-1 text-xs leading-5 text-muted">{source.excerpt}</p>}</li>)}</ul></details>}
      <ul className="space-y-1 text-xs text-muted">{result.warnings.map((warning) => <li key={warning}>• {warning}</li>)}</ul>
      {selected && <p className="text-[11px] text-muted">Consulta limitada a {selected.year} {selected.make} {selected.model} y a los permisos vigentes de esta sesión.</p>}
    </div>}
  </section>;
};
