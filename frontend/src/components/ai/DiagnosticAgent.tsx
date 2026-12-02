import React, { useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { diagnosticService } from '../../services/diagnosticService';
import type { Vehicle } from '../../types/vehicle';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

type Result = { isSimulated: boolean; data: { excludedSimulated: number; scans: Array<{ id: string; scannedAt: string; status: string; physicalConnectionVerified: boolean; troubleCodes: Array<{ code: string; severity: string; description: string | null; catalog?: { title: string } | null }> }> }; warnings: string[] };

export const DiagnosticAgent: React.FC<{ vehicles: Vehicle[]; demo: boolean }> = ({ vehicles, demo }) => {
  const [vehicleId, setVehicleId] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const run = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setResult(null);
    try {
      if (demo) {
        const scans = await diagnosticService.getDiagnostics(vehicleId);
        setResult({ isSimulated: true, data: { excludedSimulated: 0, scans: scans.map((scan) => ({
          id: scan.id, scannedAt: scan.scannedAt ?? scan.performedAt ?? scan.createdAt, status: scan.status,
          physicalConnectionVerified: false,
          troubleCodes: scan.dtcs.map((code) => ({ code: code.code, severity: code.severity ?? 'UNKNOWN', description: code.description }))
        })) }, warnings: ['Consulta local de demostración; no utiliza un proveedor de IA ni una conexión física.'] });
      } else {
        setResult(await apiClient<Result>('/ai/agents/AG-03/execute', { method: 'POST', body: JSON.stringify({ vehicleId }) }));
      }
    }
    catch (err: unknown) { setError(err instanceof Error ? err.message : 'No se pudieron consultar los diagnósticos.'); }
    finally { setLoading(false); }
  };
  return <section className="max-w-3xl rounded-2xl border border-line bg-white p-6 shadow-automotive">
    <p className="text-xs font-bold uppercase tracking-wider text-primary-700">AG-03 · Asistente de diagnóstico</p>
    <h2 className="mt-2 text-xl font-bold text-ink">Consultar diagnósticos registrados</h2>
    <p className="mt-2 text-sm leading-6 text-muted">Consulta lecturas y fichas disponibles. Esta revisión no sustituye un diagnóstico profesional.</p>
    {demo && <p className="mt-4 text-sm text-muted">Demostración local con datos simulados.</p>}
    <form onSubmit={run} className="mt-5 space-y-4">
      <Select label="Vehículo para diagnóstico" value={vehicleId} onChange={(event) => { setVehicleId(event.target.value); setResult(null); }} placeholder="Seleccioná un vehículo" required options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} />
      <Button type="submit" disabled={!vehicleId || loading} isLoading={loading}>Consultar diagnósticos</Button>
    </form>
    {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {result && <div role="status" className="mt-5 space-y-3 rounded-xl border border-line bg-carbon p-4">
      {result.isSimulated && <p className="text-sm font-bold text-amber-800">Consulta de demostración: los datos mostrados son simulados.</p>}
      {result.data.excludedSimulated > 0 && <p className="text-sm text-amber-800">Se excluyeron {result.data.excludedSimulated} escaneo(s) simulados.</p>}
      {!result.data.scans.length ? <p className="text-sm text-muted">No se encontraron escaneos en los registros consultados. Esto no demuestra ausencia de fallas.</p> : result.data.scans.map((scan) => <div key={scan.id} className="rounded-lg border border-line bg-white p-3">
        <p className="text-sm font-semibold text-ink">{new Date(scan.scannedAt).toLocaleDateString('es-CR')} · {scan.status}</p>
        <p className="mt-1 text-xs text-muted">Conexión física: {scan.physicalConnectionVerified ? 'registrada como verificada' : 'no verificada'}</p>
        {scan.troubleCodes.length ? <ul className="mt-2 space-y-1">{scan.troubleCodes.map((code, index) => <li key={`${code.code}-${index}`} className="text-sm text-ink">{code.code} · {code.catalog?.title || code.description || 'Sin ficha disponible'}</li>)}</ul> : <p className="mt-2 text-sm text-muted">Sin códigos registrados en este escaneo.</p>}
      </div>)}
      {result.warnings.map((warning) => <p key={warning} className="text-xs text-muted">{warning}</p>)}
    </div>}
  </section>;
};
