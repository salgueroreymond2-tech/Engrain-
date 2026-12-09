import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Car, Cpu, Info, Radio } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { ContextualAgentPanel } from '../../components/ai/ContextualAgentPanel';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Select } from '../../components/ui/Select';
import { PageLoading } from '../../components/ui/Loading';
import { diagnosticService } from '../../services/diagnosticService';
import { vehicleService } from '../../services/vehicleService';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { Diagnostic } from '../../types/diagnostic';
import { Vehicle } from '../../types/vehicle';
import { JevSimulationPanel } from '../../components/ai/JevSimulationPanel';
import { ScannerPanel } from '../../components/scanner/ScannerPanel';
import { ShareDiagnosticPanel } from '../../components/scanner/ShareDiagnosticPanel';
import { DiagnosticMeasurements } from '../../components/scanner/DiagnosticMeasurements';

export const OwnerDiagnosticsPage: React.FC = () => {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const isDemo = isExplicitDemoMode();

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const availableVehicles = await vehicleService.getVehicles();
        if (!active) return;
        setVehicles(availableVehicles);
        const firstVehicleId = availableVehicles[0]?.id ?? '';
        setSelectedVehicleId(firstVehicleId);
        if (firstVehicleId) setDiagnostics(await diagnosticService.getDiagnostics(firstVehicleId));
      } catch (cause) {
        if (active) setPageError(cause instanceof Error ? cause.message : 'No se pudieron cargar los diagnósticos.');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const handleVehicleChange = async (vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    setDiagnostics([]);
    setPageError('');
    try { setDiagnostics(await diagnosticService.getDiagnostics(vehicleId)); }
    catch (cause) { setPageError(cause instanceof Error ? cause.message : 'No se pudo consultar el historial del vehículo.'); }
  };

  if (isLoading) return <PageLoading message="Cargando historial de diagnósticos..." />;

  return (
    <div className="space-y-6">
      <PageHeader title="Diagnósticos del vehículo" description="Consulta lecturas electrónicas y códigos registrados. La ausencia de datos no confirma que el vehículo esté libre de fallas." actions={<Badge variant="outline" size="sm"><Radio className="mr-1.5 h-3.5 w-3.5" /> Sin adaptador físico</Badge>} />
      {isDemo && <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-4 text-xs text-warning"><Info className="mt-0.5 h-4 w-4 shrink-0" /><p>Modo demostración: los diagnósticos de ejemplo son simulados y no son lecturas de un vehículo conectado.</p></div>}
      {pageError && <div role="alert" className="rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{pageError}</div>}
      {selectedVehicleId && <ContextualAgentPanel module="diagnostics" vehicleId={selectedVehicleId} revisionKey={diagnostics.map((item) => item.id).join(',')} />}

      <nav aria-label="Secciones del Scanner" className="flex gap-2 overflow-x-auto pb-1 text-xs font-bold md:hidden">
        <a className="shrink-0 rounded-full border border-line bg-white px-4 py-3 text-primary-700" href="#scanner-conexion">Conexión y sensores</a>
        <a className="shrink-0 rounded-full border border-line bg-white px-4 py-3 text-primary-700" href="#scanner-historial">Historial y reportes</a>
        <Link className="shrink-0 rounded-full border border-line bg-white px-4 py-3 text-primary-700" to="/owner/ai-hub">Asistente</Link>
      </nav>

      {vehicles.length === 0 ? <Card><CardContent className="py-10 text-center"><Car className="mx-auto mb-3 h-8 w-8 text-graphite-400" /><p className="font-semibold">No hay vehículos disponibles.</p><p className="mt-1 text-sm text-graphite-400">Registra un vehículo para consultar su historial electrónico.</p></CardContent></Card> : <>
        {vehicles.length > 1 && <Card><CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"><p className="font-semibold">Vehículo consultado</p><div className="w-full sm:w-80"><Select value={selectedVehicleId} onChange={(event) => void handleVehicleChange(event.target.value)} options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} /></div></CardContent></Card>}
        <div id="scanner-conexion" className="scroll-mt-24"><ScannerPanel vehicle={vehicles.find((vehicle) => vehicle.id === selectedVehicleId)} demo={isDemo} onSaved={async () => { setDiagnostics(await diagnosticService.getDiagnostics(selectedVehicleId)); }} /></div>
        <div id="scanner-historial" className="scroll-mt-24"><h2 className="text-lg font-extrabold">Historial de diagnósticos</h2><p className="mt-1 text-sm text-muted">Consultá los códigos registrados y compartí un informe con un taller.</p></div>
        {diagnostics.length === 0 ? <Card><CardContent className="py-10 text-center"><Cpu className="mx-auto mb-3 h-8 w-8 text-graphite-400" /><p className="font-semibold">No hay lecturas documentadas para este vehículo.</p><p className="mt-1 text-sm text-graphite-400">El historial vacío no es una inspección ni un resultado sin fallas. La conexión física OBD2 no está habilitada en esta versión.</p></CardContent></Card> : diagnostics.map((diagnostic) => <Card key={diagnostic.id} data-testid={`diagnostic-${diagnostic.id}`}>
          <CardHeader><div className="flex items-center gap-2.5"><Cpu className="h-4 w-4 text-brand" /><CardTitle className="text-base">Lectura del {new Date(diagnostic.scannedAt ?? diagnostic.performedAt ?? diagnostic.createdAt).toLocaleString('es-CR')}</CardTitle></div><Badge variant={diagnostic.isSimulated ? 'warning' : 'info'} size="sm">{diagnostic.isSimulated ? 'SIMULADO' : diagnostic.recordSource ?? diagnostic.source}</Badge></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-3 text-xs text-graphite-400"><span>Estado: {diagnostic.status}</span>{diagnostic.mileageKm != null && <span>{diagnostic.mileageKm.toLocaleString('es-CR')} km</span>}<span>{diagnostic.physicalConnectionVerified ? 'Conexión física registrada' : 'Hardware no verificado'}</span></div>
            {diagnostic.dtcs.length ? diagnostic.dtcs.map((dtc) => <div key={dtc.code} className="rounded-xl border border-warning/25 bg-warning/5 p-3"><div className="flex flex-wrap items-center gap-2"><AlertTriangle className="h-4 w-4 text-warning" /><span className="font-mono font-bold text-brand">{dtc.code}</span><Badge variant="warning" size="sm">{dtc.severity ?? 'Prioridad no disponible'}</Badge><Badge variant="outline" size="sm">{dtc.status}</Badge></div><p className="mt-2 text-sm text-graphite-300">{dtc.description}</p></div>) : <p className="rounded-lg border border-graphite-700 p-3 text-sm text-graphite-400">Esta lectura no contiene códigos de falla registrados; no es una certificación de que el vehículo esté libre de fallas.</p>}
            <DiagnosticMeasurements diagnosticId={diagnostic.id} />
            <ShareDiagnosticPanel diagnosticId={diagnostic.id} demo={isDemo} />
          </CardContent>
        </Card>)}
      </>}
      <JevSimulationPanel isDemo={isDemo} />
    </div>
  );
};
