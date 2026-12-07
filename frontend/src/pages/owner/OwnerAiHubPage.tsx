import React, { useEffect, useState } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { DiagnosticAgent } from '../../components/ai/DiagnosticAgent';
import { HistoryConsistencyAgent } from '../../components/ai/HistoryConsistencyAgent';
import { TriageAgent } from '../../components/ai/TriageAgent';
import { MaintenancePlanningAgent } from '../../components/ai/MaintenancePlanningAgent';
import { VehicleResearchAgent } from '../../components/ai/VehicleResearchAgent';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { vehicleService } from '../../services/vehicleService';
import type { Vehicle } from '../../types/vehicle';
import { RegisteredReadOnlyAgent } from '../../components/ai/RegisteredReadOnlyAgent';
import { GenerativeAgentChat } from '../../components/ai/GenerativeAgentChat';

export const OwnerAiHubPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [error, setError] = useState('');
  const demo = isExplicitDemoMode();
  useEffect(() => {
    if (demo) return;
    let active = true;
    vehicleService.getVehicles().then((result) => { if (active) setVehicles(result); }).catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : 'No se pudieron cargar tus vehículos.'); });
    return () => { active = false; };
  }, [demo]);
  return <div className="space-y-6">
    <PageHeader title="ENGRAIN AI HUB" description="Consultá tus registros y sus limitaciones con apoyo de herramientas especializadas." />
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {!demo && !vehicles.length && !error && <p className="text-sm text-muted">No hay vehículos disponibles para consultar.</p>}
    <GenerativeAgentChat context="vehicle" vehicles={vehicles} demo={demo} />
    <HistoryConsistencyAgent vehicles={vehicles} demo={demo} />
    <RegisteredReadOnlyAgent agentId="AG-02" vehicles={vehicles} demo={demo} />
    <DiagnosticAgent vehicles={vehicles} demo={demo} />
    <RegisteredReadOnlyAgent agentId="AG-06" vehicles={vehicles} demo={demo} />
    <TriageAgent vehicles={vehicles} demo={demo} role="PROPIETARIO" />
    <RegisteredReadOnlyAgent agentId="AG-09" vehicles={vehicles} demo={demo} />
    <RegisteredReadOnlyAgent agentId="AG-12" vehicles={vehicles} demo={demo} />
    <MaintenancePlanningAgent vehicles={vehicles} demo={demo} />
    <VehicleResearchAgent vehicles={vehicles} demo={demo} />
  </div>;
};
