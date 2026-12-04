import React, { useState } from 'react';
import type { Vehicle } from '../../types/vehicle';
import { Select } from '../ui/Select';
import { Button } from '../ui/Button';
import { apiClient } from '../../lib/api-client';
import { VehicleInstitutionalStudyPanel } from '../vehicle-study/VehicleInstitutionalStudyPanel';

type StudyResult = { isSimulated: boolean; data: { available: boolean; sections?: Array<{ key: string; status: string; source?: string }> }; warnings: string[] };

export const VehicleResearchAgent: React.FC<{ vehicles: Vehicle[]; demo: boolean }> = ({ vehicles, demo }) => {
  const [vehicleId, setVehicleId] = useState('');
  const [result, setResult] = useState<StudyResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const selected = vehicles.find((vehicle) => vehicle.id === vehicleId);
  const run = async () => {
    if (!vehicleId || loading) return;
    setError(''); setResult(null); setLoading(true);
    try { setResult(await apiClient<StudyResult>('/ai/agents/AG-08/execute', { method: 'POST', body: JSON.stringify({ vehicleId }) })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo consultar el estudio guardado.'); }
    finally { setLoading(false); }
  };
  return <section className="max-w-3xl space-y-4 rounded-2xl border border-line bg-white p-6 shadow-automotive">
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-primary-700">AG-08 · Fuentes vehiculares</p>
      <h2 className="mt-2 text-xl font-bold text-ink">Consultar el estado de las fuentes</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Revisá la información guardada en Engrain y las consultas oficiales que deben hacerse manualmente.</p>
    </div>
    {demo ? <p className="text-sm text-muted">Disponible con una sesión real y un vehículo autorizado.</p> : <Select label="Vehículo para consultar fuentes" value={vehicleId} onChange={(event) => { setVehicleId(event.target.value); setResult(null); setError(''); }} placeholder="Seleccioná un vehículo" disabled={loading} options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} />}
    {selected && !demo && <Button type="button" size="sm" onClick={() => void run()} disabled={loading} isLoading={loading}>Revisar estudio guardado</Button>}
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {result && <div role="status" className="space-y-2 rounded-xl border border-line bg-carbon p-4 text-sm text-ink">
      {result.isSimulated && <p className="font-bold">El estudio contiene datos simulados.</p>}
      {!result.data.available ? <p>No hay un estudio guardado para este vehículo.</p> : <>
        <p className="font-bold">Estado de las secciones guardadas</p>
        <ul className="space-y-1">{result.data.sections?.map((section) => <li key={section.key}>{section.key.replaceAll('_', ' ')} · {section.status.replaceAll('_', ' ')}</li>)}</ul>
      </>}
      {result.warnings.map((warning) => <p key={warning} className="text-xs text-muted">{warning}</p>)}
    </div>}
    {selected && <VehicleInstitutionalStudyPanel key={selected.id} vehicleId={selected.id} plate={selected.plate} isDemo={false} />}
  </section>;
};
