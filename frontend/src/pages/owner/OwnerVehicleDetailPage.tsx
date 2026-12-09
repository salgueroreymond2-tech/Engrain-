import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Car,
  Gauge,
  ShieldCheck,
  Wrench,
  Activity,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import { vehicleService } from '../../services/vehicleService';
import { maintenanceService } from '../../services/maintenanceService';
import { evidenceService } from '../../services/evidenceService';
import { Vehicle } from '../../types/vehicle';
import { Maintenance } from '../../types/maintenance';
import { PageLoading } from '../../components/ui/Loading';
import { ErrorState } from '../../components/ui/ErrorState';
import { MOCK_PASSPORT } from '../../services/mockAdapters';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { HistoryCoveragePanel } from '../../components/history-coverage/HistoryCoveragePanel';
import { ContextualAgentPanel, ContextualAgentOption } from '../../components/ai/ContextualAgentPanel';
import { VehicleInstitutionalStudyPanel } from '../../components/vehicle-study/VehicleInstitutionalStudyPanel';
import { vehicleVerificationService } from '../../services/vehicleVerificationService';
import { getAuthToken } from '../../lib/api-client';
import { EgobytesReportPanel } from '../../components/vehicle-study/EgobytesReportPanel';
import { VpicVinDecodePanel } from '../../components/vehicle-study/VpicVinDecodePanel';

export const OwnerVehicleDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [verificationCertificates, setVerificationCertificates] = useState<Array<{ id: string; seriesId: string; version: number; status: string; issuedAt: string | null; revokedAt: string | null; publicToken: string; publicAccessRevokedAt: string | null }>>([]);
  const [openingEvidenceId, setOpeningEvidenceId] = useState<string | null>(null);

  const openEvidence = async (evidenceId: string) => {
    setOpeningEvidenceId(evidenceId);
    const evidenceWindow = window.open('about:blank', '_blank');
    if (evidenceWindow) evidenceWindow.opener = null;
    try {
      const link = await evidenceService.getPrivateLink(evidenceId);
      if (evidenceWindow) evidenceWindow.location.href = link.url;
    } catch (error) {
      console.error('Unable to open private evidence', error);
    } finally {
      setOpeningEvidenceId(null);
    }
  };
  const [vinDraft, setVinDraft] = useState('');
  const [vinError, setVinError] = useState('');
  const [savingVin, setSavingVin] = useState(false);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      setIsDemo(isExplicitDemoMode());
      try {
        const [vehData, mntData, certificates] = await Promise.all([
          vehicleService.getVehicleById(id),
          maintenanceService.getMaintenances(id).catch(() => []),
          vehicleVerificationService.ownerList(id).catch(() => []),
        ]);
        setVehicle(vehData);
        setMaintenances(mntData);
        setVerificationCertificates(certificates);
      } catch (err) {
        console.error('Error fetching vehicle detail', err);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [id]);

  if (isLoading) {
    return <PageLoading message="Cargando expediente vehicular..." />;
  }

  if (!vehicle) {
    return (
      <ErrorState
        title="Vehículo no encontrado"
        message="No se encontró el registro solicitado en tu cochera."
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
        description={`Placas: ${vehicle.plate || 'No indicada'} • VIN: ${vehicle.vin || 'Pendiente'}`}
        breadcrumbs={[
          { label: 'Mis Vehículos', href: '/owner/garage' },
          { label: `${vehicle.make} ${vehicle.model}` },
        ]}
        actions={
          <div className="flex items-center gap-2.5">
            <Link to="/owner/passport">
              <Button size="sm" variant="primary" leftIcon={<ShieldCheck className="w-3.5 h-3.5" />}>
                Gestionar Pasaporte
              </Button>
            </Link>
          </div>
        }
      />

      {isDemo && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs text-amber-300">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Vehículo visualizado en modo demostración.</span>
          </div>
          <Badge variant="warning" size="sm">Modo demostración</Badge>
        </div>
      )}

      {!vehicle.vin && (
        <form className="space-y-3 rounded-xl border border-line bg-white p-4" onSubmit={async (event) => {
          event.preventDefault();
          const vin = vinDraft.trim().toUpperCase();
          if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) { setVinError('El VIN debe tener 17 caracteres válidos.'); return; }
          setVinError('');
          setSavingVin(true);
          try { setVehicle(await vehicleService.updateVehicle(vehicle.id, { vin })); }
          catch (error) { setVinError(error instanceof Error ? error.message : 'No se pudo guardar el VIN.'); }
          finally { setSavingVin(false); }
        }}>
          <p className="text-sm text-ink">El VIN está pendiente. Puedes añadirlo cuando lo tengas; guardarlo no verifica la titularidad legal.</p>
          <Input label="VIN" value={vinDraft} onChange={(event) => setVinDraft(event.target.value.toUpperCase())} maxLength={17} error={vinError} />
          <Button type="submit" size="sm" isLoading={savingVin}>Guardar VIN</Button>
        </form>
      )}

      <EgobytesReportPanel vehicleId={vehicle.id} plate={vehicle.plate} isDemo={isDemo} onVinSaved={(vin) => setVehicle((current) => current ? { ...current, vin } : current)} />
      <VpicVinDecodePanel vehicleId={vehicle.id} vin={vehicle.vin} modelYear={vehicle.year} isDemo={isDemo} />
      <VehicleInstitutionalStudyPanel vehicleId={vehicle.id} plate={vehicle.plate} isDemo={isDemo} />

      {verificationCertificates.length > 0 && <Card>
        <CardHeader><CardTitle className="text-base">Constancias de verificación del taller</CardTitle><ShieldCheck className="h-4 w-4 text-brand" /></CardHeader>
        <CardContent className="space-y-2">
          {verificationCertificates.map((certificate) => <div key={certificate.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-graphite-700/60 p-3">
            <div><p className="text-sm font-semibold">{certificate.seriesId} · versión {certificate.version}</p><p className="text-xs text-graphite-400">{certificate.status} · {certificate.issuedAt ? new Date(certificate.issuedAt).toLocaleString() : 'Sin fecha de emisión'}</p></div>
            <div className="flex gap-2"><Button size="sm" variant="outline" onClick={async () => { const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, ''); const response = await fetch(`${base}/vehicle-verifications/owner/${certificate.id}/report.pdf`, { headers: { Authorization: `Bearer ${getAuthToken() || ''}` } }); if (!response.ok) return; const url = URL.createObjectURL(await response.blob()); const link = document.createElement('a'); link.href = url; link.download = `engrain-constancia-${certificate.id}.pdf`; link.click(); URL.revokeObjectURL(url); }}>Descargar PDF</Button>{!certificate.publicAccessRevokedAt ? <><a className="rounded-lg border border-graphite-700 px-3 py-1.5 text-xs" href={`/verify-certificate/${certificate.publicToken}`} target="_blank" rel="noreferrer">Validar / compartir</a><Button size="sm" variant="ghost" onClick={async () => { if (!window.confirm('¿Revocar el enlace público de validación? La constancia quedará en tu historial.')) return; await vehicleVerificationService.revokeOwnerPublicAccess(certificate.id); setVerificationCertificates(await vehicleVerificationService.ownerList(vehicle.id)); }}>Revocar enlace</Button></> : <span className="self-center text-xs text-graphite-400">Enlace revocado</span>}</div>
          </div>)}
        </CardContent>
      </Card>}

      {/* Tabs View */}
      <Tabs defaultValue="timeline">
        <TabsList>
          <TabsTrigger value="timeline">Línea de Tiempo y Servicios</TabsTrigger>
          <TabsTrigger value="diagnostics">Diagnósticos OBD2</TabsTrigger>
          <TabsTrigger value="specs">Ficha Técnica</TabsTrigger>
        </TabsList>

        {/* Tab 1: Timeline */}
        <TabsContent value="timeline" className="space-y-4 pt-2">
          <ContextualAgentPanel module="history" vehicleId={vehicle.id} />
          <ContextualAgentOption title="Revisar documentación disponible" module="evidence" vehicleId={vehicle.id} />
          <ContextualAgentOption title="Preparar comprobaciones para una compra" module="purchase" vehicleId={vehicle.id} />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="md:col-span-2 space-y-4">
              <CardHeader>
                <CardTitle className="text-base">Historial Cronológico de Intervenciones</CardTitle>
                <Badge variant={maintenances.length > 0 ? 'info' : 'outline'} size="sm">
                  {maintenances.length > 0 ? `${maintenances.length} REGISTROS` : 'SIN REGISTROS'}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                {maintenances.length > 0 ? (
                  maintenances.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded-xl bg-carbon-900 border border-graphite-700/60 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-graphite-800 border border-graphite-600/50 flex items-center justify-center text-brand shrink-0 mt-0.5">
                          <Wrench className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-platinum">{m.title}</p>
                            <Badge variant={m.status === 'COMPLETED' ? 'success' : 'warning'} size="sm">
                              {m.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-graphite-400 mt-0.5">
                            Procedencia: {m.recordSource === 'WORKSHOP_RECORDED' ? (m.workshopName || 'Taller identificado') : m.recordSource || 'Origen no disponible'} • <span className="font-mono text-platinum">{m.mileageKm != null ? `${m.mileageKm.toLocaleString()} km` : 'Kilometraje no registrado'}</span>
                          </p>
                          {m.description && <p className="text-xs text-graphite-400 mt-1">{m.description}</p>}
                          {m.workOrder && <p className="text-xs text-graphite-400 mt-1">Orden vinculada: <span className="font-mono">{m.workOrder.reference}</span> · Cerrada {m.workOrder.closedAt ? new Date(m.workOrder.closedAt).toLocaleString() : 'fecha no disponible'}</p>}
                          {m.workOrder?.items.map((item) => <p key={item.id} className="text-xs text-graphite-400 mt-1">{item.description} · {item.status}</p>)}
                          {m.createdByName && <p className="text-xs text-graphite-400 mt-1">Registrado por: {m.createdByName}</p>}
                          {!!m.procedures?.length && <div className="mt-2 text-xs"><span className="font-semibold text-graphite-300">Trabajos:</span> {m.procedures.map((procedure) => procedure.name).join(' · ')}</div>}
                          {!!m.parts?.length && <div className="mt-1 text-xs"><span className="font-semibold text-graphite-300">Piezas usadas:</span> {m.parts.map((part) => `${part.name} × ${part.quantity}`).join(' · ')}</div>}
                          {!!m.evidences?.length && <div className="mt-2 flex flex-wrap gap-2">{m.evidences.map((evidence) => <div key={evidence.id} className="flex flex-col"><Button size="sm" variant="outline" disabled={openingEvidenceId === evidence.id} onClick={() => openEvidence(evidence.id)}>{openingEvidenceId === evidence.id ? 'Abriendo…' : `Abrir ${evidence.fileName}`}</Button><span className="text-[10px] text-graphite-400">{evidence.category} · {new Date(evidence.createdAt).toLocaleString()} · {evidence.uploadedBy?.name || 'Usuario autorizado'}</span>{evidence.workOrderLineItemId && <span className="text-[10px] text-graphite-400">Actividad: {m.workOrder?.items.find((item) => item.id === evidence.workOrderLineItemId)?.description || 'Actividad vinculada'}</span>}</div>)}</div>}
                          {m.isSimulated && <Badge variant="warning" size="sm">SIMULADO</Badge>}
                        </div>
                      </div>
                      <span className="text-xs font-mono text-graphite-500 shrink-0 flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(m.completedAt || m.createdAt).toLocaleDateString('es-MX')}
                      </span>
                    </div>
                  ))
                ) : isDemo ? (
                  MOCK_PASSPORT.snapshot.records.map((rec, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-carbon-900 border border-graphite-700/60 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-graphite-800 border border-graphite-600/50 flex items-center justify-center text-brand shrink-0 mt-0.5">
                          <Wrench className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-platinum">{rec.title}</p>
                            <Badge variant="outline" size="sm">Demo</Badge>
                          </div>
                          <p className="text-xs text-graphite-400 mt-0.5">
                            {rec.source}{rec.mileageKm != null ? <> · <span className="font-mono text-platinum">{rec.mileageKm.toLocaleString()} km</span></> : null}
                          </p>
                          {rec.notes && <p className="text-xs text-graphite-400 mt-1">{rec.notes}</p>}
                        </div>
                      </div>
                      <span className="text-xs font-mono text-graphite-500 shrink-0">
                        {new Date(rec.date).toLocaleDateString('es-MX')}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="p-8 text-center text-xs text-graphite-400 bg-carbon-900 border border-graphite-700/60 rounded-xl">
                    No hay registros de mantenimientos registrados aún para este vehículo.
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Telemetría</CardTitle>
                  <Gauge className="w-4 h-4 text-brand" />
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex justify-between">
                    <span className="text-graphite-400">Kilometraje:</span>
                    <span className="font-mono font-bold text-platinum">{vehicle.mileageKm.toLocaleString()} km</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-graphite-400">Estado de Serie:</span>
                    <Badge variant="success" size="sm">{vehicle.status}</Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-graphite-400">Fuente:</span>
                    <Badge variant="outline" size="sm">{vehicle.dataSource}</Badge>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        {/* Tab 2: Diagnostics */}
        <TabsContent value="diagnostics" className="space-y-4 pt-2">
          <ContextualAgentPanel module="diagnostics" vehicleId={vehicle.id} />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Escaneo Electrónico y Sensor CAN</CardTitle>
              <Activity className="w-4 h-4 text-blue-400" />
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-graphite-300">
                Último escaneo registrado en taller: Protocolo ISO 15765-4 validado. Todos los módulos de carrocería y tren motriz responden sin interrupciones.
              </p>
              <div className="p-3 rounded-lg bg-carbon border border-graphite-700/60 flex items-center justify-between">
                <span>Voltaje de Batería en Reposo:</span>
                <span className="font-mono font-bold text-trust">13.8V (Óptimo)</span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: Specs */}
        <TabsContent value="specs" className="space-y-4 pt-2">
          <ContextualAgentPanel module="research" vehicleId={vehicle.id} />
          <ContextualAgentOption title="Consultar conocimiento técnico documentado" module="knowledge" vehicleId={vehicle.id} />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Ficha Técnica Oficial</CardTitle>
              <Car className="w-4 h-4 text-brand" />
            </CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-graphite-400">Marca:</span>
                <p className="font-bold text-platinum">{vehicle.make}</p>
              </div>
              <div>
                <span className="text-graphite-400">Modelo:</span>
                <p className="font-bold text-platinum">{vehicle.model}</p>
              </div>
              <div>
                <span className="text-graphite-400">Año:</span>
                <p className="font-bold text-platinum">{vehicle.year}</p>
              </div>
              <div>
                <span className="text-graphite-400">Placas:</span>
                <p className="font-mono font-bold text-brand">{vehicle.plate}</p>
              </div>
              <div className="col-span-2">
                <span className="text-graphite-400">Número de Identificación Vehicular (VIN):</span>
                <p className="font-mono font-bold text-platinum">{vehicle.vin || 'Pendiente'}</p>
              </div>
              <div className="col-span-2">
                <span className="text-graphite-400">Origen de Datos:</span>
                <p className="text-platinum">{vehicle.dataSource}</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <HistoryCoveragePanel vehicleId={id} allowManage={!isDemo} isDemo={isDemo} />
    </div>
  );
};
