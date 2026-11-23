import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, CircleHelp, FileWarning, Plus, RefreshCw, Wrench } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { historyCoverageService } from '../../services/historyCoverageService';
import { CreateMaintenanceExpectation, HistoryCoverageResult } from '../../types/history-coverage';

type Props = {
  vehicleId?: string;
  coverage?: HistoryCoverageResult;
  allowManage?: boolean;
  isDemo?: boolean;
};

const dateLabel = (value: string | null | undefined) => value
  ? new Date(value).toLocaleDateString('es-CR', { year: 'numeric', month: 'short', day: 'numeric' })
  : 'Sin fecha disponible';

const statusLabel = (status: string) => ({
  DOCUMENTED: 'Registros disponibles',
  EXPECTED_WITHOUT_RECORD: 'Faltan constancias esperadas',
  UNKNOWN_HISTORY: 'Historial desconocido',
  OWNER_DECLARED: 'Incluye declaraciones del propietario',
  UNDER_REVIEW: 'Hay datos por revisar',
}[status] ?? status.replaceAll('_', ' ').toLowerCase());

const sourceLabel = (source: string) => ({
  MAINTENANCE_RECORD: 'Mantenimientos',
  MILEAGE_LOG: 'Kilometrajes',
  DIAGNOSTIC: 'Diagnósticos OBD2',
  WORK_ORDER: 'Órdenes de trabajo',
  INSPECTION: 'Inspecciones',
  AUTHORIZED_VEHICLE_STUDY: 'Fuentes del estudio vehicular',
}[source] ?? source.replaceAll('_', ' ').toLowerCase());

export const HistoryCoveragePanel: React.FC<Props> = ({ vehicleId, coverage: sharedCoverage, allowManage = false, isDemo = false }) => {
  const [coverage, setCoverage] = useState<HistoryCoverageResult | undefined>(sharedCoverage);
  const [loading, setLoading] = useState(Boolean(vehicleId && !sharedCoverage && !isDemo));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showDeclaration, setShowDeclaration] = useState(false);
  const [serviceName, setServiceName] = useState('');
  const [intervalKm, setIntervalKm] = useState('');
  const [intervalDays, setIntervalDays] = useState('');
  const [declarationTitle, setDeclarationTitle] = useState('');
  const [declarationDetails, setDeclarationDetails] = useState('');
  const [declarationDate, setDeclarationDate] = useState('');
  const [declarationMileage, setDeclarationMileage] = useState('');
  const [declarationFiles, setDeclarationFiles] = useState<File[]>([]);
  const [disputeRecordId, setDisputeRecordId] = useState('');
  const [disputeDetails, setDisputeDetails] = useState('');
  const [showSchedule, setShowSchedule] = useState(false);
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleMileage, setScheduleMileage] = useState('');
  const [scheduleSaved, setScheduleSaved] = useState(false);

  const refresh = useCallback(async () => {
    if (!vehicleId || isDemo) return;
    setError('');
    const result = await historyCoverageService.get(vehicleId);
    setCoverage(result);
  }, [vehicleId, isDemo]);

  useEffect(() => {
    if (sharedCoverage) {
      setCoverage(sharedCoverage);
      setLoading(false);
      return;
    }
    if (!vehicleId || isDemo) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    historyCoverageService.get(vehicleId).then((result) => {
      if (!active) return;
      setCoverage(result);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'No se pudo consultar la cobertura del historial.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [vehicleId, sharedCoverage, isDemo]);

  const handleRecalculate = async () => {
    if (!vehicleId) return;
    setSaving(true);
    try {
      const result = await historyCoverageService.recalculate(vehicleId);
      setCoverage(result);
      setError('');
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar una nueva evaluación.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateExpectation = async (event: FormEvent) => {
    event.preventDefault();
    if (!vehicleId || !serviceName.trim()) return;
    const key = serviceName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
    const payload: CreateMaintenanceExpectation = { serviceKey: key, name: serviceName.trim() };
    if (intervalKm) payload.intervalKm = Number(intervalKm);
    if (intervalDays) payload.intervalDays = Number(intervalDays);
    setSaving(true);
    try {
      await historyCoverageService.createExpectation(vehicleId, payload);
      setServiceName('');
      setIntervalKm('');
      setIntervalDays('');
      setShowForm(false);
      await refresh();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el intervalo personalizado.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeclareMaintenance = async (event: FormEvent) => {
    event.preventDefault();
    if (!vehicleId || !declarationTitle.trim()) return;
    const allowedMimeTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (declarationFiles.some((file) => !allowedMimeTypes.includes(file.type) || file.size > 10 * 1024 * 1024)) {
      setError('Adjunta PDF, JPEG, PNG o WebP de hasta 10 MB cada uno.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const uploaded = await Promise.all(declarationFiles.map((file) => historyCoverageService.uploadEvidence(vehicleId, file)));
      const { maintenance } = await historyCoverageService.createOwnerDeclaredMaintenance(vehicleId, {
        title: declarationTitle.trim(),
        description: declarationDetails.trim() || undefined,
        performedAt: declarationDate ? new Date(`${declarationDate}T12:00:00`).toISOString() : undefined,
        mileageKm: declarationMileage ? Number(declarationMileage) : undefined,
        evidenceIds: uploaded.map((item) => item.evidence.id),
      });
      await historyCoverageService.finalizeMaintenance(maintenance.id);
      setShowDeclaration(false);
      setDeclarationTitle('');
      setDeclarationDetails('');
      setDeclarationDate('');
      setDeclarationMileage('');
      setDeclarationFiles([]);
      await refresh();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar la declaración del propietario.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenDispute = async (event: FormEvent) => {
    event.preventDefault();
    if (!disputeRecordId || disputeDetails.trim().length < 10) return;
    setSaving(true);
    try {
      await historyCoverageService.openMaintenanceDispute(disputeRecordId, 'Solicitud de revisión del propietario', disputeDetails.trim());
      setDisputeRecordId('');
      setDisputeDetails('');
      await refresh();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'No se pudo enviar la solicitud de revisión.');
    } finally {
      setSaving(false);
    }
  };

  const handleSchedule = async (event: FormEvent) => {
    event.preventDefault();
    if (!vehicleId || !scheduleTitle.trim() || (!scheduleDate && !scheduleMileage)) return;
    setSaving(true);
    setError('');
    try {
      await historyCoverageService.scheduleMaintenance(vehicleId, {
        title: scheduleTitle.trim(),
        dueDate: scheduleDate ? new Date(`${scheduleDate}T12:00:00`).toISOString() : undefined,
        mileageKm: scheduleMileage ? Number(scheduleMileage) : undefined,
      });
      setScheduleTitle('');
      setScheduleDate('');
      setScheduleMileage('');
      setShowSchedule(false);
      setScheduleSaved(true);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'No se pudo programar el servicio.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card aria-labelledby="history-coverage-title">
      <CardHeader className="flex-wrap">
        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-brand/30 bg-brand/10 p-2 text-brand"><CalendarClock className="h-5 w-5" aria-hidden="true" /></div>
          <div>
            <CardTitle id="history-coverage-title">Transparencia del historial</CardTitle>
            <p className="mt-1 text-xs text-graphite-400">Cobertura de los datos disponibles en Engrain; no mide el estado mecánico.</p>
          </div>
        </div>
        {coverage && <Badge variant={coverage.isSimulated ? 'warning' : coverage.status === 'UNDER_REVIEW' ? 'warning' : 'info'}>{coverage.isSimulated ? 'Incluye simulación' : statusLabel(coverage.status)}</Badge>}
      </CardHeader>
      <CardContent>
        {loading ? <p role="status" className="text-sm text-graphite-300">Consultando registros autorizados…</p> : null}
        {isDemo && !sharedCoverage ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            <AlertTriangle className="mr-2 inline h-4 w-4" aria-hidden="true" />La ficha de demostración no se usa para afirmar cobertura real. El historial verificable requiere datos del backend.
          </div>
        ) : null}
        {!vehicleId && !sharedCoverage ? (
          <div className="flex items-start gap-2 rounded-xl border border-graphite-600/60 bg-carbon p-4 text-sm text-graphite-300">
            <CircleHelp className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />El propietario no incluyó la sección de cobertura del historial en este enlace.
          </div>
        ) : null}
        {error && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
        {!loading && coverage && (
          <>
            {coverage.isSimulated && <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-100">Este análisis contiene datos simulados; no representa un historial real.</p>}
            <p className="text-sm leading-6 text-graphite-200" role="status">{coverage.historyAvailability.message}</p>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ['Registros disponibles', coverage.metrics.totalRecordCount],
                ['Taller identificado', coverage.metrics.workshopIdentifiedRecordCount],
                ['Con evidencias', coverage.metrics.evidenceBackedRecordCount],
                ['Servicios esperados sin constancia', coverage.metrics.expectedServicesWithoutRecordCount],
                ['Inconsistencias por revisar', coverage.metrics.inconsistencyCount],
                ['Años con registros', coverage.metrics.coveredCalendarYears.length],
              ].map(([label, value]) => <div key={label} className="rounded-xl border border-graphite-700/60 bg-carbon p-3">
                <dt className="text-[11px] leading-4 text-graphite-400">{label}</dt>
                <dd className="mt-1 text-lg font-bold text-platinum">{value}</dd>
              </div>)}
            </dl>
            <div className="grid gap-4 md:grid-cols-2">
              <section aria-labelledby="history-date-range" className="rounded-xl border border-graphite-700/60 p-4">
                <h4 id="history-date-range" className="text-sm font-bold text-platinum">Período conocido</h4>
                <p className="mt-2 text-xs text-amber-100">Años entre registros sin eventos en Engrain: {coverage.metrics.calendarYearsWithoutEngrainEvents.length ? coverage.metrics.calendarYearsWithoutEngrainEvents.join(', ') : 'No se identificaron años calendario intermedios sin eventos.'}</p>
                <p className="mt-1 text-[11px] text-graphite-400">Esto describe los datos disponibles en Engrain y no indica que el vehículo no recibiera servicios en esos años.</p>
                <p className="mt-2 text-xs text-graphite-300">Primer registro: {dateLabel(coverage.metrics.firstKnownRecordAt)}</p>
                <p className="mt-1 text-xs text-graphite-300">Último registro: {dateLabel(coverage.metrics.lastKnownRecordAt)}</p>
                <p className="mt-2 text-[11px] text-graphite-400">Un año con eventos registrados no significa que todos sus meses estén cubiertos.</p>
              </section>
              <section aria-labelledby="history-sources" className="rounded-xl border border-graphite-700/60 p-4">
                <h4 id="history-sources" className="text-sm font-bold text-platinum">Fuentes consultadas</h4>
                <ul className="mt-2 space-y-1.5 text-xs text-graphite-300">
                  {coverage.dataSources.map((source) => <li key={source.type} className="flex justify-between gap-3"><span>{sourceLabel(source.type)}</span><span>{source.availableCount} disponibles{source.simulatedCount ? ` · ${source.simulatedCount} simulados` : ''}</span></li>)}
                </ul>
              </section>
            </div>
            <section aria-labelledby="history-intervals-title" className="rounded-xl border border-graphite-700/60 p-4">
              <h4 id="history-intervals-title" className="text-sm font-bold text-platinum">Intervalos utilizados</h4>
              {coverage.expectedServices.length === 0 ? <p className="mt-2 text-xs text-graphite-400">Intervalo no disponible: no hay un plan verificado ni personalizado para este vehículo.</p> : <ul className="mt-2 space-y-2">
                {coverage.expectedServices.map((item) => <li key={item.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs"><span className="font-medium text-platinum">{item.name}</span><span className="text-graphite-300">{[item.intervalKm ? `${item.intervalKm.toLocaleString()} km` : null, item.intervalDays ? `${item.intervalDays} días` : null].filter(Boolean).join(' o ')} · {item.sourceName}{item.sourceVerified ? ' · fuente revisada' : ' · personalizado'}</span></li>)}
              </ul>}
            </section>
            <section aria-labelledby="history-gaps-title" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 id="history-gaps-title" className="flex items-center gap-2 text-sm font-bold text-platinum"><FileWarning className="h-4 w-4 text-brand" aria-hidden="true" />Servicios esperados sin constancia</h4>
                {allowManage && vehicleId && <div className="flex flex-wrap gap-2"><Button type="button" variant="ghost" size="sm" onClick={() => setShowDeclaration((value) => !value)} leftIcon={<Plus className="h-3.5 w-3.5" />}>Declarar servicio previo</Button><Button type="button" variant="ghost" size="sm" onClick={() => setShowForm((value) => !value)} leftIcon={<Plus className="h-3.5 w-3.5" />}>Configurar intervalo</Button><Button type="button" variant="ghost" size="sm" onClick={() => setShowSchedule((value) => !value)} leftIcon={<CalendarClock className="h-3.5 w-3.5" />}>Programar servicio</Button></div>}
              </div>
              {scheduleSaved && <p role="status" className="rounded-lg border border-teal-500/30 bg-teal-500/10 p-3 text-xs text-teal-100">El servicio quedó programado en la agenda del vehículo; no se agrega como mantenimiento realizado.</p>}
              <p className="text-xs leading-5 text-graphite-400">La ausencia de un registro en Engrain no demuestra que el servicio no se haya realizado fuera del sistema.</p>
              {coverage.missingDocumentation.length === 0 ? <p className="rounded-lg bg-carbon p-3 text-xs text-graphite-300">No se identificaron servicios esperados sin registro con los intervalos disponibles. Esto no demuestra que el historial esté completo.</p> : (
                <ul className="space-y-2">
                  {coverage.missingDocumentation.map((gap, index) => <li key={`${gap.expectationId}-${gap.intervalBasis}-${index}`} className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3">
                    <p className="text-sm font-semibold text-platinum">{gap.serviceName} · {gap.expectedMileageKm !== null ? `${gap.expectedMileageKm.toLocaleString()} km` : dateLabel(gap.expectedAt)}</p>
                    <p className="mt-1 text-xs text-graphite-300">Intervalo: {gap.intervalBasis === 'KILOMETER_INTERVAL' ? 'kilometraje' : 'tiempo'} · fuente: {gap.sourceName}</p>
                    <p className="mt-1 text-xs text-graphite-400">{gap.limitation}</p>
                  </li>)}
                </ul>
              )}
              {showForm && allowManage && <form onSubmit={handleCreateExpectation} className="grid gap-3 rounded-xl border border-brand/30 bg-carbon p-4 sm:grid-cols-3">
                <label className="text-xs text-graphite-300">Servicio<input required maxLength={160} value={serviceName} onChange={(event) => setServiceName(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" placeholder="Ej. cambio de aceite" /></label>
                <label className="text-xs text-graphite-300">Cada cuántos kilómetros<input type="number" min={100} max={500000} value={intervalKm} onChange={(event) => setIntervalKm(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" placeholder="Opcional" /></label>
                <label className="text-xs text-graphite-300">O cada cuántos días<input type="number" min={1} max={3650} value={intervalDays} onChange={(event) => setIntervalDays(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" placeholder="Opcional" /></label>
                <p className="text-[11px] text-graphite-400 sm:col-span-3">Este intervalo será una configuración personalizada, no una recomendación del fabricante.</p>
                <div className="flex gap-2 sm:col-span-3"><Button type="submit" size="sm" isLoading={saving} disabled={!intervalKm && !intervalDays}>Guardar intervalo</Button><Button type="button" size="sm" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button></div>
              </form>}
              {showDeclaration && allowManage && <form onSubmit={handleDeclareMaintenance} className="grid gap-3 rounded-xl border border-brand/30 bg-carbon p-4 sm:grid-cols-2">
                <label className="text-xs text-graphite-300">Servicio declarado<input required maxLength={160} value={declarationTitle} onChange={(event) => setDeclarationTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" placeholder="Ej. cambio de aceite previo" /></label>
                <label className="text-xs text-graphite-300">Fecha aproximada<input type="date" value={declarationDate} onChange={(event) => setDeclarationDate(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" /></label>
                <label className="text-xs text-graphite-300">Kilometraje conocido<input type="number" min={0} max={5000000} value={declarationMileage} onChange={(event) => setDeclarationMileage(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" placeholder="Opcional" /></label>
                <label className="text-xs text-graphite-300">Facturas o fotografías<input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" multiple onChange={(event) => setDeclarationFiles(Array.from(event.target.files ?? []))} className="mt-1 block w-full text-xs text-graphite-300 file:mr-2 file:rounded-md file:border-0 file:bg-graphite-700 file:px-2 file:py-1 file:text-platinum" /><span className="mt-1 block text-[10px] text-graphite-500">Hasta 10 MB por archivo. El hash no demuestra autenticidad.</span></label>
                <label className="text-xs text-graphite-300 sm:col-span-2">Detalles adicionales<textarea maxLength={10000} value={declarationDetails} onChange={(event) => setDeclarationDetails(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" rows={3} /></label>
                <p className="text-[11px] text-amber-100 sm:col-span-2">El registro quedará como declaración del propietario, aunque adjuntes archivos. No se marcará como verificación independiente.</p>
                <div className="flex gap-2 sm:col-span-2"><Button type="submit" size="sm" isLoading={saving}>Guardar declaración</Button><Button type="button" size="sm" variant="outline" onClick={() => setShowDeclaration(false)}>Cancelar</Button></div>
              </form>}
              {showSchedule && allowManage && <form onSubmit={handleSchedule} className="grid gap-3 rounded-xl border border-teal-500/30 bg-carbon p-4 sm:grid-cols-3">
                <label className="text-xs text-graphite-300">Servicio<input required maxLength={160} value={scheduleTitle} onChange={(event) => setScheduleTitle(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" /></label>
                <label className="text-xs text-graphite-300">Fecha objetivo<input type="date" value={scheduleDate} onChange={(event) => setScheduleDate(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" /></label>
                <label className="text-xs text-graphite-300">O kilometraje objetivo<input type="number" min={0} max={5000000} value={scheduleMileage} onChange={(event) => setScheduleMileage(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" /></label>
                <p className="text-[11px] text-graphite-400 sm:col-span-3">Agenda un recordatorio; no cambia el historial ni confirma que el servicio se haya realizado.</p>
                <div className="flex gap-2 sm:col-span-3"><Button type="submit" size="sm" isLoading={saving} disabled={!scheduleDate && !scheduleMileage}>Guardar programación</Button><Button type="button" size="sm" variant="outline" onClick={() => setShowSchedule(false)}>Cancelar</Button></div>
              </form>}
            </section>
            <section aria-labelledby="history-timeline-title" className="space-y-2">
              <h4 id="history-timeline-title" className="flex items-center gap-2 text-sm font-bold text-platinum"><Wrench className="h-4 w-4 text-brand" aria-hidden="true" />Cronología disponible</h4>
              {coverage.records.length === 0 ? <p className="rounded-lg bg-carbon p-3 text-xs text-graphite-300">No hay información técnica disponible. El historial es desconocido, no limpio.</p> : (
                <ol className="space-y-2">
                  {coverage.records.slice(0, 12).map((record) => <li key={record.id} className="flex items-start gap-3 rounded-lg border border-graphite-700/60 p-3">
                    <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${record.type === 'EXPECTED_SERVICE' ? 'bg-amber-400' : record.status === 'UNDER_REVIEW' ? 'bg-red-400' : 'bg-teal-400'}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1"><p className="text-xs font-semibold text-platinum">{record.name ?? record.label ?? (record.type === 'MAINTENANCE' ? 'Mantenimiento registrado' : record.type.replaceAll('_', ' '))}</p><p className="mt-1 text-[11px] text-graphite-400">{record.occurredAt ? dateLabel(record.occurredAt) : 'Fecha no disponible'}{record.mileageKm != null ? ` · ${record.mileageKm.toLocaleString()} km` : record.expectedMileageKm != null ? ` · esperado cerca de ${record.expectedMileageKm.toLocaleString()} km` : ''}{record.source ? ` · ${record.source}` : ''}</p>{record.limitation && <p className="mt-1 text-[11px] text-amber-100">{record.limitation}</p>}</div>
                    <span className="sr-only">Estado: {statusLabel(record.status)}</span>
                    <div className="flex shrink-0 flex-col items-end gap-2"><Badge variant={record.type === 'EXPECTED_SERVICE' ? 'warning' : record.status === 'UNDER_REVIEW' ? 'danger' : 'outline'} size="sm">{record.type === 'EXPECTED_SERVICE' ? 'Sin constancia' : statusLabel(record.status)}</Badge>{allowManage && record.type === 'MAINTENANCE' && <Button type="button" size="sm" variant="ghost" onClick={() => setDisputeRecordId(record.id)}>Reportar discrepancia</Button>}</div>
                  </li>)}
                </ol>
              )}
              {disputeRecordId && <form onSubmit={handleOpenDispute} className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                <p className="text-sm font-semibold text-platinum">Solicitar revisión de este registro</p>
                <label className="block text-xs text-graphite-300">Describe la discrepancia<textarea required minLength={10} maxLength={4000} value={disputeDetails} onChange={(event) => setDisputeDetails(event.target.value)} className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon-900 px-3 py-2 text-sm text-platinum" rows={3} /></label>
                <div className="flex gap-2"><Button type="submit" size="sm" isLoading={saving}>Enviar para revisión</Button><Button type="button" size="sm" variant="outline" onClick={() => setDisputeRecordId('')}>Cancelar</Button></div>
                <p className="text-[11px] text-graphite-400">La solicitud se registra para revisión y no modifica el evento original.</p>
              </form>}
            </section>
            {allowManage && vehicleId && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-graphite-700/60 pt-3">
              <p className="text-[11px] text-graphite-400">El análisis puede cambiar al incorporarse nueva información autorizada.</p>
              <Button type="button" variant="outline" size="sm" onClick={handleRecalculate} isLoading={saving} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>Guardar evaluación</Button>
            </div>}
            {coverage.limitations.length > 0 && <details className="rounded-lg border border-graphite-700/60 px-3 py-2 text-xs text-graphite-400"><summary className="cursor-pointer font-semibold text-graphite-300">Limitaciones de este análisis</summary><ul className="mt-2 list-disc space-y-1 pl-5">{coverage.limitations.map((item) => <li key={item}>{item}</li>)}</ul></details>}
          </>
        )}
      </CardContent>
    </Card>
  );
};
