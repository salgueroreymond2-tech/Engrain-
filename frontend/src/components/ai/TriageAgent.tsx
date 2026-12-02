import React, { useState } from 'react';
import { apiClient } from '../../lib/api-client';
import type { Vehicle } from '../../types/vehicle';
import type { VehicleTriageEvaluation } from '../../services/vehicleTriageService';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

const symptoms = ['Ruido al frenar', 'Dificultad para arrancar', 'Luz de advertencia encendida', 'Vibración durante la marcha', 'Mantenimiento solicitado'] as const;

export const TriageAgent: React.FC<{ vehicles: Vehicle[]; demo: boolean; role: 'PROPIETARIO' | 'TALLER' }> = ({ vehicles, demo, role }) => {
  const [vehicleId, setVehicleId] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [vehicleType, setVehicleType] = useState('Automóvil');
  const [result, setResult] = useState<VehicleTriageEvaluation | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const run = async (event: React.FormEvent) => {
    event.preventDefault(); setLoading(true); setError(''); setResult(null);
    try {
      const response = await apiClient<{ evaluation: VehicleTriageEvaluation }>('/triage-vehicular', {
        method: 'POST', body: JSON.stringify({ vehicleId, descripcionProblema: selected.join('; '), sintomas: selected, tipoVehiculo: vehicleType, codigosOBD: [], origenReporte: role })
      });
      setResult(response.evaluation);
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'No se pudo procesar el reporte.'); }
    finally { setLoading(false); }
  };
  return <section className="max-w-3xl rounded-2xl border border-line bg-white p-6 shadow-automotive">
    <p className="text-xs font-bold uppercase tracking-wider text-primary-700">AG-10 · Priorización de reportes</p>
    <h2 className="mt-2 text-xl font-bold text-ink">Preparar una revisión</h2>
    <p className="mt-2 text-sm leading-6 text-muted">Seleccioná los síntomas observados. La evaluación requiere revisión humana y no autoriza circular ni confirma reparaciones.</p>
    {demo ? <p className="mt-4 text-sm text-muted">Disponible con una sesión real y un vehículo autorizado.</p> : <form onSubmit={run} className="mt-5 space-y-4">
      <Select label="Vehículo del reporte" value={vehicleId} onChange={(event) => { setVehicleId(event.target.value); setResult(null); }} placeholder="Seleccioná un vehículo" required options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} />
      <Select label="Tipo de vehículo" value={vehicleType} onChange={(event) => { setVehicleType(event.target.value); setResult(null); }} options={['Automóvil', 'Motocicleta', 'Vehículo comercial'].map((value) => ({ value, label: value }))} />
      <fieldset className="space-y-2"><legend className="text-xs font-semibold uppercase tracking-wider text-graphite-400">Síntomas observados</legend>{symptoms.map((symptom) => <label key={symptom} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={selected.includes(symptom)} onChange={(event) => { setSelected((current) => event.target.checked ? [...current, symptom] : current.filter((item) => item !== symptom)); setResult(null); }} />{symptom}</label>)}</fieldset>
      <Button type="submit" disabled={!vehicleId || !selected.length || loading} isLoading={loading}>Evaluar reporte</Button>
    </form>}
    {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {result && <div role="status" className="mt-5 space-y-2 rounded-xl border border-line bg-carbon p-4 text-sm text-ink">
      {result.execution.mode === 'unavailable' ? <p className="font-bold">El proveedor no está disponible. El reporte requiere revisión manual.</p> : <>
        <p className="font-bold">{result.execution.isSimulated ? 'Resultado simulado con reglas locales' : 'Resultado del proveedor configurado'}</p>
        <p>Clasificación: {result.evaluation.tipoMantenimiento.replaceAll('_', ' ')}</p>
        <p>Prioridad: {result.evaluation.nivelUrgencia?.replaceAll('_', ' ') ?? 'Información insuficiente'}</p>
      </>}
      {result.policies.alertaSeguridadVial && <p className="font-bold text-red-800">Se detectó una señal que requiere atención humana prioritaria.</p>}
      {result.policies.recommendedAction && <p>{result.policies.recommendedAction}</p>}
      <p className="text-muted">Siempre requiere revisión humana; no es un diagnóstico ni una certificación de seguridad.</p>
    </div>}
  </section>;
};
