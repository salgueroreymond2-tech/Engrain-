import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Select } from '../../components/ui/Select';
import { AgentActivity } from '../../components/ai/AgentActivity';
import { ContextualAgentPanel, type ContextualModule } from '../../components/ai/ContextualAgentPanel';
import { vehicleService } from '../../services/vehicleService';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import type { Vehicle } from '../../types/vehicle';

const areas: Array<{ value: ContextualModule; label: string }> = [
  { value: 'garage', label: 'Mantenimiento preventivo' },
  { value: 'history', label: 'Historial del vehículo' },
  { value: 'diagnostics', label: 'Diagnósticos registrados' },
  { value: 'research', label: 'Información registrada' },
];

export function OwnerAiHubPage() {
  const [params] = useSearchParams();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [module, setModule] = useState<ContextualModule>('garage');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const demo = isExplicitDemoMode();
  useEffect(() => {
    if (demo) { setLoading(false); return; }
    let active = true;
    vehicleService.getVehicles()
      .then((items) => { if (active) setVehicles(items); })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron cargar tus vehículos.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [demo]);
  const vehicle = vehicles.find((item) => item.id === selectedId)
    ?? vehicles.find((item) => item.id === params.get('vehicleId')) ?? vehicles[0];

  return <div className="space-y-6">
    <PageHeader title="Asistencia ENGRAIN" description="Resultados y alertas del motor de inteligencia artificial, a partir de los registros autorizados de tu vehículo." />
    {loading && <p role="status" className="text-sm text-muted">Cargando tus vehículos…</p>}
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {demo && <p className="text-sm text-muted">La asistencia real requiere una sesión y registros autorizados.</p>}
    {!loading && !demo && !error && !vehicle && <p className="text-sm text-muted">Registrá un vehículo para consultar su asistencia.</p>}
    {vehicle && <>
      <div className="grid gap-4 rounded-2xl border border-line bg-[var(--color-surface)] p-5 sm:grid-cols-2">
        <Select label="Vehículo para asistencia" value={vehicle.id} onChange={(event) => setSelectedId(event.target.value)} options={vehicles.map((item) => ({ value: item.id, label: item.year + ' ' + item.make + ' ' + item.model + (item.plate ? ' · ' + item.plate : '') }))} />
        <Select label="Área de asistencia" value={module} onChange={(event) => setModule(event.target.value as ContextualModule)} options={areas} />
      </div>
      <ContextualAgentPanel key={vehicle.id + ':' + module} module={module} vehicleId={vehicle.id} onMileageRecorded={async () => { setVehicles(await vehicleService.getVehicles()); }} />
    </>}
    <AgentActivity />
  </div>;
}
