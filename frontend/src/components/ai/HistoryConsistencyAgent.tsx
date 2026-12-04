import React, { useState } from 'react';
import { apiClient } from '../../lib/api-client';
import type { Vehicle } from '../../types/vehicle';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

type Analysis = {
  isSimulated: boolean;
  data: {
    status: string;
    historyAvailability: { message: string };
    inconsistencies: Array<{ type: string; message: string; recordIds: string[] }>;
    missingDocumentation: Array<{ serviceName: string; limitation: string }>;
  };
  warnings: string[];
};

export const HistoryConsistencyAgent: React.FC<{ vehicles: Vehicle[]; demo: boolean }> = ({ vehicles, demo }) => {
  const [vehicleId, setVehicleId] = useState('');
  const [result, setResult] = useState<Analysis | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const analyze = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(''); setResult(null); setLoading(true);
    try {
      const data = await apiClient<Analysis>('/ai/agents/AG-05/execute', { method: 'POST', body: JSON.stringify({ vehicleId }) });
      setResult(data);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'No se pudo consultar el historial.'); }
    finally { setLoading(false); }
  };

  return <section className="max-w-3xl rounded-2xl border border-line bg-white p-6 shadow-automotive">
    <p className="text-xs font-bold uppercase tracking-wider text-primary-700">AG-05 · Consistencia del historial</p>
    <h2 className="mt-2 text-xl font-bold text-ink">Revisar registros disponibles</h2>
    <p className="mt-2 text-sm leading-6 text-muted">Busca inconsistencias y constancias faltantes mediante reglas sobre datos autorizados. Los indicios requieren revisión humana.</p>
    {demo ? <p className="mt-4 text-sm text-muted">Disponible con una sesión real y un vehículo autorizado.</p> : <form onSubmit={analyze} className="mt-5 space-y-4">
      <Select label="Vehículo para analizar" value={vehicleId} onChange={(event) => { setVehicleId(event.target.value); setResult(null); }} placeholder="Seleccioná un vehículo" required options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} />
      <Button type="submit" disabled={!vehicleId || loading} isLoading={loading}>Analizar historial</Button>
    </form>}
    {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {result && <div className="mt-5 space-y-3 rounded-xl border border-line bg-carbon p-4" role="status">
      {result.isSimulated && <p className="text-sm font-bold text-amber-800">El análisis incluye datos de demostración.</p>}
      <p className="text-sm text-ink">{result.data.historyAvailability.message}</p>
      <h3 className="font-bold text-ink">Indicios para revisión</h3>
      {result.data.inconsistencies.length ? <ul className="space-y-2">{result.data.inconsistencies.map((item, index) => <li key={`${item.type}-${index}`} className="text-sm text-ink">{item.message}</li>)}</ul> : <p className="text-sm text-muted">No se detectaron inconsistencias en los registros consultados; esto no confirma que el historial esté completo.</p>}
      <h3 className="font-bold text-ink">Servicios esperados sin constancia</h3>
      {result.data.missingDocumentation.length ? <ul className="space-y-2">{result.data.missingDocumentation.map((item, index) => <li key={`${item.serviceName}-${index}`} className="text-sm text-ink">{item.serviceName}: {item.limitation}</li>)}</ul> : <p className="text-sm text-muted">No se identificaron constancias faltantes con los intervalos disponibles. Esto no demuestra que el historial esté completo.</p>}
      <details className="text-sm text-muted"><summary className="cursor-pointer font-semibold">Limitaciones del análisis</summary><ul className="mt-2 list-disc space-y-1 pl-5">{result.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul></details>
    </div>}
  </section>;
};
