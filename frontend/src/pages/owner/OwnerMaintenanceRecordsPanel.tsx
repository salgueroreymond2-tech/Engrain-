import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { Car, Check, ClipboardList, ExternalLink, FileText, Plus, Wrench, X } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { ContextualAgentPanel } from '../../components/ai/ContextualAgentPanel';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { PageLoading } from '../../components/ui/Loading';
import { vehicleService } from '../../services/vehicleService';
import { maintenanceService, type ManualMaintenanceInput } from '../../services/maintenanceService';
import { diagnosticService } from '../../services/diagnosticService';
import type { Maintenance, MaintenanceCategory, MaintenanceResponsibleType } from '../../types/maintenance';
import type { Vehicle } from '../../types/vehicle';
import type { Diagnostic } from '../../types/diagnostic';
import { isExplicitDemoMode } from '../../lib/demo-mode';
import { useAuth } from '../../context/AuthContext';

const categoryOptions: { value: MaintenanceCategory; label: string }[] = [
  { value: 'OIL_CHANGE', label: 'Cambio de aceite' }, { value: 'FILTER_CHANGE', label: 'Cambio de filtro' },
  { value: 'BRAKES', label: 'Frenos' }, { value: 'BATTERY', label: 'Batería' }, { value: 'TIRES', label: 'Llantas' },
  { value: 'TRANSMISSION', label: 'Transmisión' }, { value: 'SUSPENSION', label: 'Suspensión' },
  { value: 'COOLING', label: 'Sistema de refrigeración' }, { value: 'GENERAL_INSPECTION', label: 'Inspección general' },
  { value: 'MECHANICAL_REPAIR', label: 'Reparación mecánica' }, { value: 'ELECTRICAL_REPAIR', label: 'Reparación eléctrica' },
  { value: 'OTHER', label: 'Otro' },
];
const responsibleOptions: { value: MaintenanceResponsibleType; label: string }[] = [
  { value: 'OWNER', label: 'Realizado por mí' }, { value: 'WORKSHOP_DECLARED', label: 'Taller (declarado)' },
  { value: 'MECHANIC_DECLARED', label: 'Mecánico particular (declarado)' }, { value: 'UNSPECIFIED', label: 'No especificado' },
];
const sourceLabel: Record<string, string> = {
  OWNER_DECLARED: 'Declarado por propietario', EVIDENCE_BACKED: 'Declaración con evidencia',
  WORKSHOP_RECORDED: 'Registrado por taller', OBD2_DEVICE: 'Diagnóstico OBD2', SIMULATED: 'Simulado',
};
const categoryLabel = (category?: string) => categoryOptions.find((item) => item.value === category)?.label ?? 'Mantenimiento';
const today = new Date().toISOString().slice(0, 10);

type Draft = {
  vehicleId: string; title: string; category: MaintenanceCategory; description: string; performedAt: string;
  mileageKm: string; responsibleType: MaintenanceResponsibleType; responsibleLabel: string; laborCost: string;
  currency: 'CRC' | 'USD'; correctionReason: string; parts: Array<{ name: string; partNumber: string; quantity: string; unitCost: string }>; nextDueDate: string; nextDueMileageKm: string; nextNotes: string;
};
const blankDraft = (vehicleId: string): Draft => ({
  vehicleId, title: '', category: 'OIL_CHANGE', description: '', performedAt: today, mileageKm: '',
  responsibleType: 'OWNER', responsibleLabel: '', laborCost: '', currency: 'CRC', correctionReason: '', parts: [],
  nextDueDate: '', nextDueMileageKm: '', nextNotes: '',
});
const moneyToCents = (value: string): number | undefined => value.trim() === '' ? undefined : Math.round(Number(value) * 100);
const localDate = (value?: string) => value ? new Date(value).toLocaleDateString('es-CR', { year: 'numeric', month: 'long', day: 'numeric' }) : 'Fecha no indicada';
const isOwnerEditable = (record: Maintenance, userId?: string) => Boolean(
  userId && record.createdById === userId && ['OWNER_DECLARED', 'EVIDENCE_BACKED'].includes(record.recordSource ?? '') &&
  record.integrityStatus === 'FINALIZED' && !record.isSimulated && record.recordType !== 'MAINTENANCE_SCHEDULE'
);

export const OwnerMaintenanceRecordsPanel: React.FC = () => {
  const { user } = useAuth();
  const demo = isExplicitDemoMode();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [records, setRecords] = useState<Maintenance[]>([]);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [loading, setLoading] = useState(true);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [pageError, setPageError] = useState('');
  const [diagnosticError, setDiagnosticError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<Maintenance | null>(null);
  const [detailsRecord, setDetailsRecord] = useState<Maintenance | null>(null);
  const [scheduleEditor, setScheduleEditor] = useState<Maintenance | null>(null);
  const [scheduleDraft, setScheduleDraft] = useState({ title: '', dueDate: '', mileageKm: '', notes: '' });
  const [scheduleError, setScheduleError] = useState('');
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [draft, setDraft] = useState<Draft>(blankDraft(''));
  const [files, setFiles] = useState<File[]>([]);
  const [formError, setFormError] = useState('');
  const [mileageWarning, setMileageWarning] = useState('');
  const [saving, setSaving] = useState(false);

  const reloadVehicleHistory = useCallback(async (vehicleId: string) => {
    if (!vehicleId) { setRecords([]); setDiagnostics([]); return; }
    setRecordsLoading(true);
    setPageError('');
    const [maintenanceResult, diagnosticsResult] = await Promise.allSettled([
      maintenanceService.getMaintenances(vehicleId), diagnosticService.getDiagnostics(vehicleId),
    ]);
    if (maintenanceResult.status === 'fulfilled') setRecords(maintenanceResult.value);
    else setPageError(maintenanceResult.reason instanceof Error ? maintenanceResult.reason.message : 'No se pudo consultar el historial.');
    if (diagnosticsResult.status === 'fulfilled') setDiagnostics(diagnosticsResult.value);
    else { setDiagnostics([]); setDiagnosticError(diagnosticsResult.reason instanceof Error ? diagnosticsResult.reason.message : 'No se pudieron consultar los diagnósticos.'); }
    if (diagnosticsResult.status === 'fulfilled') setDiagnosticError('');
    setRecordsLoading(false);
  }, []);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const available = await vehicleService.getVehicles();
        if (!mounted) return;
        setVehicles(available);
        const initialId = available[0]?.id ?? '';
        setSelectedVehicleId(initialId);
        if (initialId) await reloadVehicleHistory(initialId);
      } catch (error) {
        if (mounted) setPageError(error instanceof Error ? error.message : 'No se pudieron cargar tus vehículos.');
      } finally { if (mounted) setLoading(false); }
    };
    void load();
    return () => { mounted = false; };
  }, [reloadVehicleHistory]);

  const selectedVehicle = vehicles.find((vehicle) => vehicle.id === selectedVehicleId);
  const priorMileage = Math.max(0, ...records.filter((item) => item.mileageKm != null && (item.performedAt ?? item.completedAt ?? item.createdAt) <= `${draft.performedAt}T23:59:59.999Z`).map((item) => item.mileageKm ?? 0));
  const filteredRecords = useMemo(() => records.filter((record) => {
    if (filterCategory && record.category !== filterCategory) return false;
    if (filterSource && record.recordSource !== filterSource) return false;
    const date = record.completedAt ?? record.createdAt;
    if (filterFrom && date < new Date(`${filterFrom}T00:00:00`).toISOString()) return false;
    if (filterTo && date > new Date(`${filterTo}T23:59:59`).toISOString()) return false;
    return true;
  }).sort((left, right) => (right.completedAt ?? right.createdAt).localeCompare(left.completedAt ?? left.createdAt)), [records, filterCategory, filterSource, filterFrom, filterTo]);

  const openNew = () => {
    setEditingRecord(null); setDraft(blankDraft(selectedVehicleId)); setFiles([]); setFormError(''); setMileageWarning(''); setEditorOpen(true);
  };
  const openEdit = (record: Maintenance) => {
    setEditingRecord(record);
    setDraft({
      ...blankDraft(record.vehicleId), title: record.title, category: record.category ?? 'OTHER',
      description: record.description ?? '', performedAt: (record.performedAt ?? record.completedAt ?? record.createdAt).slice(0, 10),
      mileageKm: record.mileageKm?.toString() ?? '', responsibleType: record.responsibleType ?? 'UNSPECIFIED',
      responsibleLabel: record.responsibleLabel ?? '', laborCost: record.laborCostCents == null ? '' : (record.laborCostCents / 100).toFixed(2),
      currency: record.currency ?? 'CRC',
      correctionReason: '',
      parts: (record.parts ?? []).map((part) => ({ name: part.name, partNumber: part.partNumber ?? '', quantity: String(part.quantity), unitCost: part.unitCostCents == null ? '' : (part.unitCostCents / 100).toFixed(2) })),
    });
    setFiles([]); setFormError(''); setMileageWarning(''); setEditorOpen(true);
  };
  const openScheduleEditor = (record: Maintenance) => {
    setScheduleEditor(record);
    setScheduleDraft({ title: record.title, dueDate: record.dueDate?.slice(0, 10) ?? '', mileageKm: record.mileageKm?.toString() ?? '', notes: record.description ?? '' });
    setScheduleError('');
  };
  const saveSchedule = async (event: FormEvent) => {
    event.preventDefault();
    if (!scheduleEditor) return;
    const km = scheduleDraft.mileageKm.trim() ? Number(scheduleDraft.mileageKm) : undefined;
    if (!scheduleDraft.title.trim() || (!scheduleDraft.dueDate && km === undefined)) { setScheduleError('Indica un nombre y al menos una fecha o kilometraje estimado.'); return; }
    if (km !== undefined && (!Number.isInteger(km) || km < 0 || km > 5_000_000)) { setScheduleError('El kilometraje estimado no es válido.'); return; }
    setScheduleSaving(true); setScheduleError('');
    try {
      await maintenanceService.updateMaintenance(scheduleEditor.id, {
        title: scheduleDraft.title.trim(),
        dueDate: scheduleDraft.dueDate ? new Date(`${scheduleDraft.dueDate}T12:00:00`).toISOString() : undefined,
        mileageKm: km,
        description: scheduleDraft.notes,
      });
      setScheduleEditor(null); await reloadVehicleHistory(scheduleEditor.vehicleId); setSuccessMessage('Se actualizó el recordatorio estimado.');
    } catch (error) { setScheduleError(error instanceof Error ? error.message : 'No se pudo actualizar el recordatorio.'); }
    finally { setScheduleSaving(false); }
  };

  useEffect(() => {
    const raw = draft.mileageKm.trim();
    const km = raw ? Number(raw) : undefined;
    setMileageWarning(km !== undefined && km < priorMileage
      ? `Este kilometraje es menor que otro servicio registrado en esa fecha (${priorMileage.toLocaleString('es-CR')} km). Puedes guardarlo si corresponde a una corrección; revisa que el dato sea correcto.`
      : '');
  }, [draft.mileageKm, priorMileage]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(''); setSuccessMessage('');
    if (!draft.vehicleId) { setFormError('Selecciona un vehículo.'); return; }
    if (editingRecord && draft.correctionReason.trim().length < 10) { setFormError('Explica brevemente por qué estás corrigiendo este registro (mínimo 10 caracteres).'); return; }
    if (!draft.title.trim()) { setFormError('Escribe el servicio realizado.'); return; }
    if (!draft.performedAt || draft.performedAt > today) { setFormError('Indica una fecha de servicio válida, no futura.'); return; }
    const mileage = draft.mileageKm.trim() ? Number(draft.mileageKm) : undefined;
    if (mileage !== undefined && (!Number.isInteger(mileage) || mileage < 0 || mileage > 5_000_000)) { setFormError('El kilometraje debe ser un número entero entre 0 y 5.000.000 km.'); return; }
    if (draft.parts.some((part) => !part.name.trim() || Number(part.quantity) < 1 || !Number.isInteger(Number(part.quantity)))) { setFormError('Revisa el nombre y la cantidad de cada repuesto.'); return; }
    if (files.length > 12) { setFormError('Puedes adjuntar hasta 12 archivos.'); return; }
    if (files.some((file) => file.size > 10 * 1024 * 1024 || !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.type))) {
      setFormError('Cada archivo debe ser PDF, JPG, PNG o WebP y pesar como máximo 10 MB.'); return;
    }
    const partPayload = draft.parts.map((part) => ({
      name: part.name.trim(), ...(part.partNumber.trim() ? { partNumber: part.partNumber.trim() } : {}),
      quantity: Number(part.quantity), ...(moneyToCents(part.unitCost) !== undefined ? { unitCostCents: moneyToCents(part.unitCost) } : {}),
    }));
    const input: ManualMaintenanceInput = {
      vehicleId: draft.vehicleId, title: draft.title.trim(), category: draft.category,
      ...(editingRecord ? { correctionReason: draft.correctionReason.trim() } : {}),
      ...(editingRecord ? { description: draft.description.trim() } : (draft.description.trim() ? { description: draft.description.trim() } : {})),
      performedAt: new Date(`${draft.performedAt}T12:00:00`).toISOString(), ...(mileage !== undefined ? { mileageKm: mileage } : {}),
      responsibleType: draft.responsibleType,
      ...(editingRecord ? { responsibleLabel: draft.responsibleLabel.trim(), laborCostCents: moneyToCents(draft.laborCost) ?? null } : {
        ...(draft.responsibleLabel.trim() ? { responsibleLabel: draft.responsibleLabel.trim() } : {}),
        ...(moneyToCents(draft.laborCost) !== undefined ? { laborCostCents: moneyToCents(draft.laborCost) } : {}),
      }),
      currency: draft.currency, parts: partPayload, evidenceFiles: files,
      ...(!editingRecord && draft.nextDueDate ? { nextDueDate: new Date(`${draft.nextDueDate}T12:00:00`).toISOString() } : {}),
      ...(!editingRecord && draft.nextDueMileageKm.trim() ? { nextDueMileageKm: Number(draft.nextDueMileageKm) } : {}),
      ...(!editingRecord && draft.nextNotes.trim() ? { nextNotes: draft.nextNotes.trim() } : {}),
    };
    if (input.nextDueMileageKm !== undefined && (!Number.isInteger(input.nextDueMileageKm) || input.nextDueMileageKm < 0 || input.nextDueMileageKm > 5_000_000)) {
      setFormError('El kilometraje del próximo servicio no es válido.'); return;
    }
    setSaving(true);
    try {
      const saved = editingRecord
        ? await maintenanceService.correctManualMaintenance(editingRecord.id, input)
        : await maintenanceService.createManualMaintenance(input);
      await reloadVehicleHistory(draft.vehicleId);
      setEditorOpen(false); setFiles([]);
      setSuccessMessage(saved.scheduleWarning ?? (editingRecord ? 'Se guardó una nueva versión de corrección. El registro anterior sigue disponible en el historial.' : 'El mantenimiento quedó registrado como declaración del propietario.'));
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'No se pudo guardar el mantenimiento.');
    } finally { setSaving(false); }
  };

  const openEvidence = async (evidenceId: string) => {
    try {
      const link = await maintenanceService.getEvidenceLink(evidenceId);
      window.open(link.url, '_blank', 'noopener,noreferrer');
    } catch (error) { setPageError(error instanceof Error ? error.message : 'No se pudo abrir el documento privado.'); }
  };

  if (loading) return <PageLoading message="Cargando tus vehículos e historial..." />;

  return <div className="space-y-6">
    <PageHeader title="Historial de mantenimiento" description="Registra servicios declarados, adjunta comprobantes y conserva las correcciones sin borrar el historial." actions={<Button onClick={openNew} disabled={!vehicles.length} leftIcon={<Plus className="h-4 w-4" />}>Agregar mantenimiento</Button>} />
    {selectedVehicleId && <ContextualAgentPanel module="maintenance" vehicleId={selectedVehicleId} revisionKey={records.map((item) => `${item.id}:${item.updatedAt}`).join(',')} onMileageRecorded={async () => { setVehicles(await vehicleService.getVehicles()); }} />}
    {demo && <Badge variant="warning">Modo demostración: no se guardan registros reales ni documentos privados</Badge>}
    {pageError && <div role="alert" className="rounded-xl border border-error/30 bg-error/10 p-4 text-sm text-error">{pageError}</div>}
    {successMessage && <div role="status" className="rounded-xl border border-trust/30 bg-trust/5 p-4 text-sm text-trust-800">{successMessage}</div>}

    {vehicles.length === 0 ? <Card><div className="py-7 text-center"><Car className="mx-auto h-8 w-8 text-primary" /><h2 className="mt-3 font-semibold">Agrega un vehículo para empezar</h2><p className="mt-1 text-sm text-muted">El historial de mantenimiento se organiza por vehículo.</p></div></Card> : <>
      <Card className="space-y-4">
        <div className="grid gap-4 md:grid-cols-[minmax(240px,1fr)_repeat(3,minmax(140px,0.7fr))]">
          <Select label="Vehículo" value={selectedVehicleId} onChange={(event) => { setSelectedVehicleId(event.target.value); void reloadVehicleHistory(event.target.value); }} options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} />
          <Select label="Categoría" value={filterCategory} onChange={(event) => setFilterCategory(event.target.value)} placeholder="Todas" options={categoryOptions} />
          <Select label="Procedencia" value={filterSource} onChange={(event) => setFilterSource(event.target.value)} placeholder="Todas" options={[{ value: 'OWNER_DECLARED', label: 'Declarado por propietario' }, { value: 'EVIDENCE_BACKED', label: 'Declaración con evidencia' }, { value: 'WORKSHOP_RECORDED', label: 'Registrado por taller' }, { value: 'OBD2_DEVICE', label: 'Diagnóstico OBD2' }, { value: 'SIMULATED', label: 'Simulado' }]} />
          <div className="grid grid-cols-2 gap-2"><Input label="Desde" type="date" value={filterFrom} onChange={(event) => setFilterFrom(event.target.value)} /><Input label="Hasta" type="date" value={filterTo} onChange={(event) => setFilterTo(event.target.value)} /></div>
        </div>
        <p className="text-xs text-muted">Las evidencias se guardan en almacenamiento privado. Una declaración, factura o fotografía no equivale a una verificación mecánica independiente.</p>
      </Card>

      <section aria-labelledby="maintenance-list-title" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2"><div><h2 id="maintenance-list-title" className="text-lg font-bold text-ink">Intervenciones</h2><p className="text-sm text-muted">{selectedVehicle ? `${selectedVehicle.year} ${selectedVehicle.make} ${selectedVehicle.model}` : ''}</p></div><Badge variant="outline">{filteredRecords.length} registros</Badge></div>
        {recordsLoading ? <p role="status" className="py-8 text-center text-sm text-muted">Cargando historial…</p> : pageError ? <Card><p className="py-5 text-sm text-muted">No se pudo cargar este historial. Revisa tu conexión e inténtalo de nuevo.</p></Card> : filteredRecords.length === 0 ? <Card><div className="py-8 text-center"><ClipboardList className="mx-auto h-8 w-8 text-primary" /><p className="mt-3 font-semibold">No hay mantenimientos registrados</p><p className="mt-1 text-sm text-muted">Un historial vacío significa que ENGRAIN todavía no tiene registros de servicios para este vehículo; no indica que nunca se hayan realizado.</p></div></Card> : filteredRecords.map((record) => {
          const editable = isOwnerEditable(record, user?.id);
          const isSchedule = record.recordType === 'MAINTENANCE_SCHEDULE';
          const totalCents = (record.laborCostCents ?? 0) + (record.parts ?? []).reduce((sum, part) => sum + (part.unitCostCents ?? 0) * part.quantity, 0);
          return <Card key={record.id} className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex gap-3"><div className="mt-0.5 rounded-xl bg-primary-50 p-2 text-primary"><Wrench className="h-5 w-5" /></div><div>
                <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-ink">{record.title}</h3><Badge variant={isSchedule ? 'info' : 'outline'}>{isSchedule ? 'Programado' : record.status === 'COMPLETED' ? 'Registrado' : record.status}</Badge>{record.isSimulated && <Badge variant="warning">Simulado</Badge>}{record.version && record.version > 1 && <Badge variant="outline">Versión {record.version}</Badge>}</div>
                <p className="mt-1 text-sm text-muted">{localDate(record.completedAt ?? record.dueDate ?? record.createdAt)}{record.mileageKm != null ? ` · ${record.mileageKm.toLocaleString('es-CR')} km` : ''}</p>
                {!isSchedule && <p className="mt-1 text-xs text-muted">{categoryLabel(record.category)} · {sourceLabel[record.recordSource ?? ''] ?? 'Procedencia no indicada'}{record.responsibleLabel ? ` · Responsable declarado: ${record.responsibleLabel}` : ''}</p>}
                {record.description && <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{record.description}</p>}
                {!isSchedule && (record.laborCostCents != null || (record.parts?.length ?? 0) > 0) && <p className="mt-2 text-sm text-muted">Costo anotado: {new Intl.NumberFormat('es-CR', { style: 'currency', currency: record.currency ?? 'CRC' }).format(totalCents / 100)}</p>}
                {!isSchedule && record.evidences?.length ? <p className="mt-2 flex items-center gap-1.5 text-xs text-muted"><FileText className="h-3.5 w-3.5" />{record.evidences.length} archivo{record.evidences.length === 1 ? '' : 's'} privado{record.evidences.length === 1 ? '' : 's'}</p> : null}
                {record.supersedesId && <p className="mt-2 text-xs text-muted">Corrección trazable. Motivo: {record.correctionReason ?? 'actualización del propietario'}</p>}
              </div></div>
              <div className="flex shrink-0 flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setDetailsRecord(record)}>Ver detalles</Button>{editable && <Button size="sm" variant="secondary" onClick={() => openEdit(record)}>Corregir</Button>}{isSchedule && record.createdById === user?.id && <Button size="sm" variant="secondary" onClick={() => openScheduleEditor(record)}>Editar recordatorio</Button>}</div>
            </div>
          </Card>;
        })}
      </section>

      <section aria-labelledby="diagnostic-history-title" className="space-y-3">
        <div><h2 id="diagnostic-history-title" className="text-lg font-bold text-ink">Diagnósticos OBD2</h2><p className="text-sm text-muted">Fuente electrónica separada; una lectura no prueba que se haya realizado una reparación.</p></div>
        {diagnosticError && <p role="alert" className="text-sm text-error">{diagnosticError}</p>}
        {diagnostics.length === 0 ? <Card><p className="py-3 text-sm text-muted">No hay lecturas OBD2 registradas para este vehículo. El adaptador físico no está habilitado aquí.</p></Card> : diagnostics.slice(0, 10).map((scan) => <Card key={scan.id} className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium text-ink">Lectura · {localDate(scan.scannedAt ?? scan.performedAt ?? scan.createdAt)}</p><p className="mt-1 text-sm text-muted">{scan.dtcs.length ? `${scan.dtcs.length} código${scan.dtcs.length === 1 ? '' : 's'} DTC` : 'Sin códigos registrados en esta lectura'}{scan.mileageKm != null ? ` · ${scan.mileageKm.toLocaleString('es-CR')} km` : ''}</p></div><Badge variant={scan.isSimulated ? 'warning' : 'outline'}>{scan.isSimulated ? 'Simulado' : scan.recordSource ?? scan.source}</Badge></Card>)}
      </section>
    </>}

    {editorOpen && <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/60 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setEditorOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="maintenance-form-title" className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-[var(--color-surface)] text-ink p-5 shadow-2xl sm:rounded-2xl sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-3"><div><h2 id="maintenance-form-title" className="text-xl font-bold text-ink">{editingRecord ? 'Corregir mantenimiento' : 'Registrar mantenimiento'}</h2><p className="mt-1 text-sm text-muted">Se guarda como declaración del propietario; no certifica una reparación.</p></div><button type="button" aria-label="Cerrar formulario" className="rounded-lg p-2 text-muted hover:bg-secondary-100" onClick={() => setEditorOpen(false)} disabled={saving}><X className="h-5 w-5" /></button></div>
        <form className="space-y-5" onSubmit={(event) => void handleSubmit(event)}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Vehículo" value={draft.vehicleId} onChange={(event) => setDraft({ ...draft, vehicleId: event.target.value })} options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} />
            <Select label="Categoría" value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as MaintenanceCategory })} options={categoryOptions} />
            <Input label="Servicio realizado" required maxLength={160} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} placeholder="Ej.: Cambio de aceite y filtro" />
            <Input label="Fecha del servicio" required type="date" max={today} value={draft.performedAt} onChange={(event) => setDraft({ ...draft, performedAt: event.target.value })} />
            <Input label="Kilometraje (opcional)" type="number" min={0} max={5000000} step={1} value={draft.mileageKm} onChange={(event) => setDraft({ ...draft, mileageKm: event.target.value })} placeholder="km" />
            <Select label="Responsable declarado" value={draft.responsibleType} onChange={(event) => setDraft({ ...draft, responsibleType: event.target.value as MaintenanceResponsibleType })} options={responsibleOptions} />
            <Input label="Nombre del taller o responsable (opcional)" maxLength={160} value={draft.responsibleLabel} onChange={(event) => setDraft({ ...draft, responsibleLabel: event.target.value })} placeholder="Nombre declarado; no verificado por Engrain" />
            <Select label="Moneda de los costos" value={draft.currency} onChange={(event) => setDraft({ ...draft, currency: event.target.value as 'CRC' | 'USD' })} options={[{ value: 'CRC', label: 'Colones (CRC)' }, { value: 'USD', label: 'Dólares (USD)' }]} />
          </div>
          {mileageWarning && <p role="status" className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm text-warning-800">{mileageWarning}</p>}
          <label className="block space-y-1.5"><span className="block text-xs font-semibold uppercase tracking-wider text-muted">Descripción y observaciones (opcional)</span><textarea maxLength={10000} rows={3} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/30" value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></label>
          {editingRecord && <label className="block space-y-1.5"><span className="block text-xs font-semibold uppercase tracking-wider text-muted">Motivo de la corrección</span><textarea required minLength={10} maxLength={2000} rows={2} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/30" value={draft.correctionReason} onChange={(event) => setDraft({ ...draft, correctionReason: event.target.value })} placeholder="Explica qué dato estás corrigiendo" /></label>}

          <div className="space-y-3 rounded-xl border border-line p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-ink">Costos de repuestos (opcional)</h3><Button type="button" size="sm" variant="outline" onClick={() => setDraft({ ...draft, parts: [...draft.parts, { name: '', partNumber: '', quantity: '1', unitCost: '' }] })}><Plus className="h-4 w-4" /> Agregar repuesto</Button></div>
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Mano de obra" type="number" min={0} step="0.01" value={draft.laborCost} onChange={(event) => setDraft({ ...draft, laborCost: event.target.value })} placeholder="0.00" />{draft.parts.length === 0 && <p className="self-end pb-2 text-xs text-muted">Los costos son declarados y no se validan con una factura.</p>}</div>
            {draft.parts.map((part, index) => <div key={index} className="grid gap-2 rounded-lg bg-secondary-50 p-3 sm:grid-cols-[1.4fr_1fr_0.55fr_0.8fr_auto]"><Input label="Repuesto" value={part.name} onChange={(event) => setDraft({ ...draft, parts: draft.parts.map((item, i) => i === index ? { ...item, name: event.target.value } : item) })} /><Input label="N.º de parte" value={part.partNumber} onChange={(event) => setDraft({ ...draft, parts: draft.parts.map((item, i) => i === index ? { ...item, partNumber: event.target.value } : item) })} /><Input label="Cantidad" type="number" min={1} step={1} value={part.quantity} onChange={(event) => setDraft({ ...draft, parts: draft.parts.map((item, i) => i === index ? { ...item, quantity: event.target.value } : item) })} /><Input label={`Costo (${draft.currency})`} type="number" min={0} step="0.01" value={part.unitCost} onChange={(event) => setDraft({ ...draft, parts: draft.parts.map((item, i) => i === index ? { ...item, unitCost: event.target.value } : item) })} /><button type="button" className="self-end rounded-lg p-2 text-error hover:bg-error/10" aria-label={`Quitar ${part.name || 'repuesto'}`} onClick={() => setDraft({ ...draft, parts: draft.parts.filter((_, i) => i !== index) })}><X className="h-4 w-4" /></button></div>)}
          </div>

          <label className="block space-y-1.5"><span className="block text-xs font-semibold uppercase tracking-wider text-muted">Facturas y fotografías (opcional)</span><input type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setFiles(Array.from(event.target.files ?? []))} className="block w-full rounded-xl border border-line bg-white p-3 text-sm" /><span className="block text-xs text-muted">Máximo 12 archivos, 10 MB cada uno. PDF, JPG, PNG o WebP. Los archivos quedan privados.</span></label>
          {files.length > 0 && <ul className="space-y-1 text-sm text-ink">{files.map((file, index) => <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2"><span className="truncate">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</span><button type="button" aria-label={`Quitar ${file.name}`} className="rounded p-1 text-muted hover:bg-secondary-100" onClick={() => setFiles(files.filter((_, i) => i !== index))}><X className="h-4 w-4" /></button></li>)}</ul>}

          {!editingRecord && <fieldset className="space-y-3 rounded-xl border border-line p-4"><legend className="px-1 font-semibold text-ink">Próximo mantenimiento estimado (opcional)</legend><div className="grid gap-4 sm:grid-cols-2"><Input label="Fecha estimada" type="date" min={today} value={draft.nextDueDate} onChange={(event) => setDraft({ ...draft, nextDueDate: event.target.value })} /><Input label="Kilometraje estimado" type="number" min={0} max={5000000} step={1} value={draft.nextDueMileageKm} onChange={(event) => setDraft({ ...draft, nextDueMileageKm: event.target.value })} /><Input className="sm:col-span-2" label="Nota del recordatorio" maxLength={10000} value={draft.nextNotes} onChange={(event) => setDraft({ ...draft, nextNotes: event.target.value })} /></div><p className="text-xs text-muted">Es una estimación que ingresas tú; Engrain no aplica intervalos universales.</p></fieldset>}

          {formError && <p role="alert" className="rounded-xl border border-error/30 bg-error/10 p-3 text-sm text-error">{formError}</p>}
          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end"><Button type="button" variant="outline" onClick={() => setEditorOpen(false)} disabled={saving}>Cancelar</Button><Button type="submit" isLoading={saving} leftIcon={<Check className="h-4 w-4" />}>{editingRecord ? 'Guardar corrección' : 'Guardar mantenimiento'}</Button></div>
        </form>
      </section>
    </div>}

    {scheduleEditor && <div className="fixed inset-0 z-[85] flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="schedule-editor-title" className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-[var(--color-surface)] text-ink p-5 sm:rounded-2xl"><h2 id="schedule-editor-title" className="text-xl font-bold text-ink">Editar recordatorio estimado</h2><p className="mt-1 text-sm text-muted">Este plazo lo definiste tú; no es un intervalo universal de fabricante.</p><form className="mt-5 space-y-4" onSubmit={(event) => void saveSchedule(event)}><Input label="Servicio" required value={scheduleDraft.title} onChange={(event) => setScheduleDraft({ ...scheduleDraft, title: event.target.value })} /><div className="grid gap-4 sm:grid-cols-2"><Input label="Fecha estimada" type="date" min={today} value={scheduleDraft.dueDate} onChange={(event) => setScheduleDraft({ ...scheduleDraft, dueDate: event.target.value })} /><Input label="Kilometraje estimado" type="number" min={0} max={5000000} step={1} value={scheduleDraft.mileageKm} onChange={(event) => setScheduleDraft({ ...scheduleDraft, mileageKm: event.target.value })} /></div><label className="block space-y-1.5"><span className="text-xs font-semibold uppercase tracking-wider text-muted">Nota</span><textarea rows={3} maxLength={10000} value={scheduleDraft.notes} onChange={(event) => setScheduleDraft({ ...scheduleDraft, notes: event.target.value })} className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/30" /></label>{scheduleError && <p role="alert" className="rounded-xl border border-error/30 bg-error/10 p-3 text-sm text-error">{scheduleError}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setScheduleEditor(null)} disabled={scheduleSaving}>Cancelar</Button><Button type="submit" isLoading={scheduleSaving}>Guardar recordatorio</Button></div></form></section></div>}

    {detailsRecord && <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetailsRecord(null); }}><section role="dialog" aria-modal="true" aria-labelledby="maintenance-details-title" className="max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-[var(--color-surface)] text-ink p-5 sm:rounded-2xl"><div className="flex items-start justify-between gap-3"><div><h2 id="maintenance-details-title" className="text-xl font-bold text-ink">{detailsRecord.title}</h2><p className="mt-1 text-sm text-muted">{sourceLabel[detailsRecord.recordSource ?? ''] ?? 'Programación'} · {localDate(detailsRecord.completedAt ?? detailsRecord.dueDate ?? detailsRecord.createdAt)}</p></div><button aria-label="Cerrar detalles" className="rounded-lg p-2 text-muted hover:bg-secondary-100" onClick={() => setDetailsRecord(null)}><X className="h-5 w-5" /></button></div><div className="mt-5 space-y-3 text-sm"><p><strong>Estado:</strong> {detailsRecord.integrityStatus === 'FINALIZED' ? 'Declarado y finalizado en Engrain' : detailsRecord.status}</p>{detailsRecord.integrityStatus === 'FINALIZED' && <p className="text-xs text-muted">La finalización conserva la integridad del registro; no es una certificación ni inspección mecánica.</p>}{detailsRecord.category && <p><strong>Categoría:</strong> {categoryLabel(detailsRecord.category)}</p>}{detailsRecord.performedAt && <p><strong>Fecha del servicio:</strong> {localDate(detailsRecord.performedAt)}</p>}{detailsRecord.mileageKm != null && <p><strong>Kilometraje:</strong> {detailsRecord.mileageKm.toLocaleString('es-CR')} km</p>}{detailsRecord.responsibleType && <p><strong>Responsable declarado:</strong> {responsibleOptions.find((item) => item.value === detailsRecord.responsibleType)?.label ?? 'No especificado'}{detailsRecord.responsibleLabel ? ` · ${detailsRecord.responsibleLabel}` : ''}</p>}{detailsRecord.description && <p className="whitespace-pre-wrap"><strong>Observaciones:</strong> {detailsRecord.description}</p>}{detailsRecord.parts?.length ? <div><strong>Repuestos anotados:</strong><ul className="mt-1 list-inside list-disc">{detailsRecord.parts.map((part) => <li key={part.id ?? part.name}>{part.name} × {part.quantity}{part.unitCostCents != null ? ` · ${new Intl.NumberFormat('es-CR', { style: 'currency', currency: detailsRecord.currency ?? 'CRC' }).format(part.unitCostCents * part.quantity / 100)}` : ''}</li>)}</ul></div> : null}{detailsRecord.laborCostCents != null && <p><strong>Mano de obra anotada:</strong> {new Intl.NumberFormat('es-CR', { style: 'currency', currency: detailsRecord.currency ?? 'CRC' }).format(detailsRecord.laborCostCents / 100)}</p>}{detailsRecord.evidences?.length ? <div><strong>Documentos privados</strong><ul className="mt-2 space-y-2">{detailsRecord.evidences.map((evidence) => <li key={evidence.id} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-white p-2"><span className="min-w-0 truncate">{evidence.fileName}</span><Button size="sm" variant="outline" onClick={() => void openEvidence(evidence.id)}><ExternalLink className="h-3.5 w-3.5" /> Abrir</Button></li>)}</ul><p className="mt-2 text-xs text-muted">Los enlaces son firmados y temporales.</p></div> : <p className="text-muted">No hay documentos adjuntos.</p>}{detailsRecord.supersedesId && <p className="rounded-lg bg-secondary-50 p-3 text-xs text-muted">Esta versión corrige el registro anterior. La versión previa se conserva.</p>}</div></section></div>}
  </div>;
};
