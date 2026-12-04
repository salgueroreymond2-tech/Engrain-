import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Car, Info, Radio, Sparkles, Thermometer, Zap, Gauge } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { PageLoading } from '../../components/ui/Loading';
import { useToast } from '../../hooks/useToast';
import { diagnosticService } from '../../services/diagnosticService';
import { vehicleService } from '../../services/vehicleService';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { Diagnostic } from '../../types/diagnostic';
import { Vehicle } from '../../types/vehicle';
import { JevSimulationPanel } from '../../components/ai/JevSimulationPanel';
import { SharedDiagnosticsPanel } from '../../components/scanner/SharedDiagnosticsPanel';

type Analysis = Awaited<ReturnType<typeof diagnosticService.explain>>;

const metricValue = (scan: Diagnostic | undefined, metrics: string[]) => {
  const reading = scan?.measurements?.find((item) => metrics.includes(item.metric.toLowerCase()));
  if (!reading) return 'No disponible';
  const value = reading.normalizedValue ?? reading.rawValue;
  return value === undefined || value === null ? 'No disponible' : `${value}${reading.unit ? ` ${reading.unit}` : ''}`;
};

export const WorkshopDiagnosticsPage: React.FC = () => {
  const { error: toastError } = useToast();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [latestDiagnostic, setLatestDiagnostic] = useState<Diagnostic>();
  const [analysis, setAnalysis] = useState<Analysis>();
  const [isLoading, setIsLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [pageError, setPageError] = useState('');
  const isDemo = isExplicitDemoMode();
  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === selectedVehicleId);

  const loadVehicleDiagnostics = useCallback(async (vehicleId: string) => {
    setDiagnostics([]);
    setLatestDiagnostic(undefined);
    setAnalysis(undefined);
    if (!vehicleId) return;
    const records = await diagnosticService.getDiagnostics(vehicleId);
    setDiagnostics(records);
    if (records[0]) {
      try { setLatestDiagnostic(await diagnosticService.getDiagnostic(records[0].id)); }
      catch { setLatestDiagnostic(records[0]); }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const availableVehicles = await vehicleService.getVehicles();
        if (!active) return;
        setVehicles(availableVehicles);
        const firstVehicleId = availableVehicles[0]?.id ?? '';
        setSelectedVehicleId(firstVehicleId);
        if (firstVehicleId) await loadVehicleDiagnostics(firstVehicleId);
      } catch (cause) {
        if (active) setPageError(cause instanceof Error ? cause.message : 'No se pudieron cargar los diagnósticos.');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [loadVehicleDiagnostics]);

  const latestCodes = latestDiagnostic?.dtcs ?? [];
  const latestSource = useMemo(() => {
    if (!latestDiagnostic) return 'Sin lecturas disponibles';
    if (latestDiagnostic.isSimulated) return 'Datos de demostración';
    if (latestDiagnostic.physicalConnectionVerified) return 'Conexión física registrada';
    return latestDiagnostic.recordSource || latestDiagnostic.source;
  }, [latestDiagnostic]);

  const handleVehicleChange = async (vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    setPageError('');
    try { await loadVehicleDiagnostics(vehicleId); }
    catch (cause) { setPageError(cause instanceof Error ? cause.message : 'No se pudo consultar el historial del vehículo.'); }
  };

  const handleExplain = async () => {
    if (!selectedVehicleId || !latestDiagnostic) return;
    setIsAnalyzing(true);
    setPageError('');
    try { setAnalysis(await diagnosticService.explain(selectedVehicleId, latestDiagnostic.id)); }
    catch (cause) { toastError('No se pudo obtener la explicación', cause instanceof Error ? cause.message : 'Intenta de nuevo más tarde.'); }
    finally { setIsAnalyzing(false); }
  };

  if (isLoading) return <PageLoading message="Cargando historial de diagnósticos..." />;

  return (
    <div className="space-y-6">
      {isDemo && <div className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 p-4 text-xs text-warning"><Info className="mt-0.5 h-4 w-4 shrink-0" /><p>Modo demostración: los registros de ejemplo están marcados como simulados y no representan una lectura de este vehículo.</p></div>}
      <PageHeader
        title="Diagnósticos del vehículo"
        description="Consulta lecturas registradas, sus códigos y el origen de los datos. Una lectura OBD2 no es una inspección mecánica completa."
        actions={<Badge variant="outline" size="sm"><Radio className="mr-1.5 h-3.5 w-3.5" /> Adaptador físico no conectado</Badge>}
      />

      {pageError && <div role="alert" className="rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{pageError}</div>}

      <SharedDiagnosticsPanel demo={isDemo} />

      {vehicles.length === 0 ? (
        <Card><CardContent className="py-10 text-center"><Car className="mx-auto mb-3 h-8 w-8 text-graphite-400" /><p className="font-semibold">No hay vehículos disponibles para consultar.</p><p className="mt-1 text-sm text-graphite-400">Registra un vehículo o solicita acceso antes de revisar diagnósticos.</p></CardContent></Card>
      ) : <>
        <Card><CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><Car className="h-5 w-5 text-brand" /><div><p className="text-xs text-graphite-400">Vehículo</p><p className="font-semibold">{selectedVehicle ? `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}` : 'Selecciona un vehículo'}</p></div></div>
          <div className="w-full sm:w-80"><Select value={selectedVehicleId} onChange={(event) => void handleVehicleChange(event.target.value)} options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} /></div>
        </CardContent></Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card><CardContent className="space-y-2"><p className="flex items-center gap-2 text-xs text-graphite-400"><Radio className="h-4 w-4 text-brand" /> Origen de la última lectura</p><p className="font-semibold">{latestSource}</p><p className="text-xs text-graphite-400">{latestDiagnostic?.scannedAt ? new Date(latestDiagnostic.scannedAt).toLocaleString('es-CR') : 'Sin fecha de lectura'}</p></CardContent></Card>
          <Card><CardContent className="space-y-2"><p className="flex items-center gap-2 text-xs text-graphite-400"><Zap className="h-4 w-4 text-brand" /> Voltaje registrado</p><p className="font-mono text-xl font-bold">{metricValue(latestDiagnostic, ['voltage', 'battery_voltage'])}</p><p className="text-xs text-graphite-400">Sólo se muestra cuando existe una medición fuente.</p></CardContent></Card>
          <Card><CardContent className="space-y-2"><p className="flex items-center gap-2 text-xs text-graphite-400"><Thermometer className="h-4 w-4 text-info" /> Temperatura de refrigerante</p><p className="font-mono text-xl font-bold">{metricValue(latestDiagnostic, ['coolant_temperature', 'coolant_temp'])}</p><p className="text-xs text-graphite-400">Dato no disponible no implica estado normal.</p></CardContent></Card>
          <Card><CardContent className="space-y-2"><p className="flex items-center gap-2 text-xs text-graphite-400"><Gauge className="h-4 w-4 text-brand" /> RPM registradas</p><p className="font-mono text-xl font-bold">{metricValue(latestDiagnostic, ['rpm', 'engine_rpm'])}</p><p className="text-xs text-graphite-400">La disponibilidad depende de la lectura original.</p></CardContent></Card>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2"><CardHeader><div><CardTitle>Códigos de falla registrados</CardTitle><p className="mt-1 text-xs text-graphite-400">{diagnostics.length} lecturas disponibles para este vehículo</p></div><Badge variant={latestCodes.length ? 'warning' : 'outline'}>{latestCodes.length ? `${latestCodes.length} códigos en la última lectura` : 'Sin códigos en la última lectura'}</Badge></CardHeader><CardContent className="space-y-3">
            {!latestDiagnostic ? <p className="rounded-xl border border-graphite-700 p-4 text-sm text-graphite-400">No hay diagnósticos disponibles. Un historial vacío no indica que el vehículo esté libre de fallas.</p> : latestCodes.length ? latestCodes.map((code) => <div key={code.code} className="rounded-xl border border-graphite-700 bg-carbon-900 p-4"><div className="flex flex-wrap items-center gap-2"><AlertTriangle className="h-4 w-4 text-warning" /><span className="font-mono font-bold text-brand">{code.code}</span><Badge variant="warning" size="sm">{code.severity || 'Prioridad no disponible'}</Badge><Badge variant="outline" size="sm">{code.status}</Badge></div><p className="mt-2 text-sm text-graphite-300">{code.description}</p></div>) : <p className="rounded-xl border border-graphite-700 p-4 text-sm text-graphite-400">Esta lectura no contiene códigos registrados. Eso no demuestra que el vehículo esté libre de problemas.</p>}
          </CardContent></Card>

          <Card><CardHeader><div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-brand" /><CardTitle>Explicación asistida</CardTitle></div></CardHeader><CardContent className="space-y-4">
            <p className="text-xs text-graphite-400">La explicación consulta únicamente los registros autorizados y puede usar un proveedor local si no hay IA remota disponible.</p>
            <Button className="w-full" onClick={() => void handleExplain()} disabled={!latestDiagnostic || isAnalyzing} isLoading={isAnalyzing}>Explicar última lectura</Button>
            {analysis && <div className="space-y-3" aria-live="polite"><p className="text-sm text-graphite-200">{analysis.response.summary}</p>{analysis.response.findings.map((finding, index) => <div key={`${finding.title}-${index}`} className="rounded-lg border border-graphite-700 p-3"><p className="text-xs font-semibold">{finding.title}</p><p className="mt-1 text-xs text-graphite-400">{finding.message}</p></div>)}{analysis.supportingRecords.length > 0 && <p className="text-[11px] text-graphite-400">Fuentes: {analysis.supportingRecords.map((source) => source.label).join(' · ')}</p>}<p className="text-[11px] text-warning">No es una certificación mecánica. {analysis.simulatedDataIncluded ? 'La respuesta incluye datos simulados.' : ''}</p></div>}
          </CardContent></Card>
        </div>
      </>}
      <JevSimulationPanel isDemo={isDemo} />
    </div>
  );
};
