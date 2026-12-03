import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BadgeCheck, ClipboardCheck, Download, Plus, Send, ShieldAlert } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { getAuthToken } from '../../lib/api-client';
import { vehicleVerificationService, type VerificationCertificate, type VerificationItem, type VerificationWorkspace } from '../../services/vehicleVerificationService';

const initialChecklist: VerificationItem[] = [
  { key: 'identification', label: 'Identificación del vehículo', status: 'NOT_REVIEWED', method: 'NOT_APPLICABLE', evidenceIds: [] },
  { key: 'maintenance', label: 'Historial de mantenimiento', status: 'NOT_REVIEWED', method: 'NOT_APPLICABLE', evidenceIds: [] },
  { key: 'inspection', label: 'Inspección visual realizada', status: 'NOT_REVIEWED', method: 'NOT_APPLICABLE', evidenceIds: [] },
  { key: 'obd2', label: 'Lecturas de diagnóstico OBD2', status: 'NOT_REVIEWED', method: 'NOT_APPLICABLE', evidenceIds: [] },
  { key: 'evidence', label: 'Evidencias documentales', status: 'NOT_REVIEWED', method: 'NOT_APPLICABLE', evidenceIds: [] },
];

const statusLabels: Record<VerificationItem['status'], string> = {
  REVIEWED: 'Revisado', WORKSHOP_RECORDED: 'Registrado por el taller', OWNER_DECLARED: 'Declarado por el propietario',
  INSUFFICIENT_EVIDENCE: 'Evidencia insuficiente', NOT_REVIEWED: 'No revisado', INCONSISTENT: 'Información inconsistente',
};

export const WorkshopVehicleVerificationPage: React.FC = () => {
  const { vehicleId = '' } = useParams();
  const [workspace, setWorkspace] = useState<VerificationWorkspace | null>(null);
  const [certificates, setCertificates] = useState<VerificationCertificate[]>([]);
  const [selected, setSelected] = useState<VerificationCertificate | null>(null);
  const [checklist, setChecklist] = useState(initialChecklist);
  const [findings, setFindings] = useState('');
  const [limitations, setLimitations] = useState('');
  const [inspectedAt, setInspectedAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const evidence = useMemo(() => workspace?.evidence ?? [], [workspace]);

  const load = async () => {
    setError('');
    try {
      const [workspaceData, list] = await Promise.all([vehicleVerificationService.workspace(vehicleId), vehicleVerificationService.list(vehicleId)]);
      setWorkspace(workspaceData); setCertificates(list);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo cargar la verificación.'); }
  };
  useEffect(() => { void load(); }, [vehicleId]);

  const pick = (certificate: VerificationCertificate | null) => {
    setSelected(certificate); setChecklist(certificate?.checklist ?? initialChecklist);
    setFindings(certificate?.findings ?? ''); setLimitations(certificate?.limitations ?? '');
    setInspectedAt(certificate?.inspectedAt ? new Date(certificate.inspectedAt).toISOString().slice(0, 16) : '');
  };
  const perform = async (action: () => Promise<unknown>) => { setSaving(true); setError(''); try { await action(); await load(); } catch (err) { setError(err instanceof Error ? err.message : 'La operación no se completó.'); } finally { setSaving(false); } };
  const createDraft = () => perform(async () => { const created = await vehicleVerificationService.create(vehicleId, { checklist: initialChecklist }); setSelected(created); pick(created); });
  const saveDraft = () => selected && perform(async () => { const updated = await vehicleVerificationService.update(selected.id, { checklist, findings, limitations, inspectedAt: inspectedAt || undefined }); setSelected(updated); });
  const download = async (id: string) => {
    try {
      const base = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1').replace(/\/+$/, '');
      const response = await fetch(`${base}/vehicle-verifications/${id}/report.pdf`, { headers: { Authorization: `Bearer ${getAuthToken() || ''}` } });
      if (!response.ok) throw new Error('No se pudo descargar la constancia.');
      const blob = await response.blob(); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `engrain-constancia-${id}.pdf`; link.click(); URL.revokeObjectURL(url);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo descargar el PDF.'); }
  };

  if (!workspace && !error) return <div className="p-8 text-sm text-graphite-300">Cargando información del vehículo…</div>;
  return <div className="space-y-6 text-platinum">
    <Link to="/workshop/vehicles" className="inline-flex items-center gap-2 text-sm text-graphite-300 hover:text-white"><ArrowLeft size={16}/> Vehículos del taller</Link>
    {error && <div role="alert" className="rounded-xl border border-red-400/50 bg-red-950/30 p-4 text-sm text-red-200">{error}</div>}
    {workspace && <>
      <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs uppercase tracking-widest text-brand">Constancia vehicular</p><h1 className="mt-2 text-2xl font-bold">{workspace.vehicle.year} {workspace.vehicle.make} {workspace.vehicle.model}</h1><p className="mt-1 text-sm text-graphite-300">Placa {workspace.vehicle.plate || 'no registrada'} · VIN {workspace.vehicle.vin} · {workspace.workshop.name}</p></div><button disabled={saving} onClick={createDraft} className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><Plus size={16}/> Iniciar verificación</button></header>
      <section className="grid gap-4 md:grid-cols-3">
        <Summary title="Mantenimientos" count={workspace.maintenance.length} detail="Los registros conservan su procedencia." />
        <Summary title="Órdenes de trabajo" count={workspace.workOrders.length} detail="Órdenes de este taller autorizadas." />
        <Summary title="Lecturas OBD2" count={workspace.diagnostics.length} detail="La lectura no prueba reparaciones ni ausencia de fallas." />
      </section>
      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          {selected ? <article className="space-y-5 rounded-2xl border border-graphite-700 bg-carbon-900 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Borrador {selected.seriesId} · v{selected.version}</h2><p className="text-xs text-graphite-400">Estado: {selected.status}</p></div>{selected.status === 'ISSUED' && <button onClick={() => void download(selected.id)} className="inline-flex items-center gap-2 rounded-lg border border-graphite-600 px-3 py-2 text-sm"><Download size={15}/> Descargar PDF</button>}</div>
            {selected.status === 'DRAFT' ? <>
              <label className="block text-sm">Fecha de inspección<input type="datetime-local" value={inspectedAt} onChange={(e) => setInspectedAt(e.target.value)} className="mt-1 block w-full rounded-lg border border-graphite-600 bg-carbon px-3 py-2"/></label>
              <div className="space-y-3">{checklist.map((item, index) => <div key={item.key} className="rounded-xl border border-graphite-700 p-4"><h3 className="font-semibold">{item.label}</h3><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs text-graphite-300">Resultado<select value={item.status} onChange={(e) => setChecklist((rows) => rows.map((row, i) => i === index ? { ...row, status: e.target.value as VerificationItem['status'] } : row))} className="mt-1 block w-full rounded-lg border border-graphite-600 bg-carbon px-3 py-2 text-sm">{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="text-xs text-graphite-300">Método<select value={item.method} onChange={(e) => setChecklist((rows) => rows.map((row, i) => i === index ? { ...row, method: e.target.value as VerificationItem['method'] } : row))} className="mt-1 block w-full rounded-lg border border-graphite-600 bg-carbon px-3 py-2 text-sm">{['DOCUMENT','VISUAL','SYSTEM_RECORD','OBD2_READ','OWNER_DECLARATION','NOT_APPLICABLE'].map((value) => <option key={value}>{value}</option>)}</select></label></div><textarea aria-label={`Notas de ${item.label}`} value={item.note ?? ''} onChange={(e) => setChecklist((rows) => rows.map((row, i) => i === index ? { ...row, note: e.target.value } : row))} placeholder="Observaciones de la revisión" className="mt-3 min-h-20 w-full rounded-lg border border-graphite-600 bg-carbon px-3 py-2 text-sm"/><label className="mt-3 block text-xs text-graphite-300">IDs de evidencia autorizada, separados por coma<input value={item.evidenceIds.join(', ')} onChange={(e) => setChecklist((rows) => rows.map((row, i) => i === index ? { ...row, evidenceIds: e.target.value.split(',').map((id) => id.trim()).filter(Boolean) } : row))} className="mt-1 block w-full rounded-lg border border-graphite-600 bg-carbon px-3 py-2 font-mono text-xs"/></label></div>)}</div>
              <label className="block text-sm">Hallazgos<textarea value={findings} onChange={(e) => setFindings(e.target.value)} maxLength={5000} className="mt-1 min-h-24 w-full rounded-lg border border-graphite-600 bg-carbon px-3 py-2"/></label>
              <label className="block text-sm">Limitaciones de la revisión<textarea value={limitations} onChange={(e) => setLimitations(e.target.value)} maxLength={5000} className="mt-1 min-h-20 w-full rounded-lg border border-graphite-600 bg-carbon px-3 py-2"/></label>
              <div className="flex flex-wrap gap-2"><button disabled={saving} onClick={saveDraft} className="rounded-lg border border-graphite-600 px-3 py-2 text-sm">Guardar borrador</button><button disabled={saving} onClick={() => void perform(async () => { await vehicleVerificationService.update(selected.id, { checklist, findings, limitations, inspectedAt: inspectedAt || undefined }); await vehicleVerificationService.submit(selected.id); pick(null); })} className="inline-flex items-center gap-2 rounded-lg bg-brand px-3 py-2 text-sm font-semibold"><Send size={14}/> Enviar a aprobación</button></div>
            </> : <><p className="rounded-xl bg-carbon p-4 text-sm">Este registro está en estado <strong>{selected.status}</strong>. Las constancias emitidas conservan una copia inmutable de los datos consultados y las evidencias referenciadas.</p>{selected.status === 'PENDING_REVIEW' && workspace.role === 'WORKSHOP_ADMIN' && <button disabled={saving} onClick={() => void perform(async () => { await vehicleVerificationService.issue(selected.id); pick(null); })} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold"><BadgeCheck size={16}/> Aprobar y emitir</button>}{selected.status === 'ISSUED' && workspace.role === 'WORKSHOP_ADMIN' && <div className="flex flex-wrap gap-2"><button disabled={saving} onClick={() => void perform(async () => { const revision = await vehicleVerificationService.revise(selected.id); await load(); pick(revision); })} className="rounded-lg border border-graphite-600 px-3 py-2 text-sm">Crear versión correctiva</button><button disabled={saving} onClick={() => { const reason = window.prompt('Motivo de revocación (mínimo 8 caracteres):'); if (reason && reason.trim().length >= 8) void perform(async () => { await vehicleVerificationService.revoke(selected.id, reason.trim()); pick(null); }); }} className="rounded-lg border border-red-500/50 px-3 py-2 text-sm text-red-300">Revocar constancia</button></div>}</>}
          </article> : <div className="rounded-2xl border border-dashed border-graphite-600 p-8 text-center"><ClipboardCheck className="mx-auto text-brand"/><h2 className="mt-3 font-semibold">Inicia una verificación documentada</h2><p className="mt-1 text-sm text-graphite-300">Cada resultado indica método, procedencia y evidencia disponible.</p></div>}
          <div className="rounded-2xl border border-graphite-700 bg-carbon-900 p-5"><h2 className="font-semibold">Información consultada</h2><div className="mt-3 space-y-2">{workspace.maintenance.map((item) => <div key={item.id} className="flex flex-wrap justify-between gap-2 border-b border-graphite-800 py-2 text-sm"><span>{item.title} <small className="text-graphite-400">· {item.workshopName} · {item.source}{item.isSimulated ? ' · SIMULADO' : ''}</small></span><span className="text-xs text-graphite-300">{item.evidence.length} evidencias</span></div>)}{workspace.diagnostics.map((scan) => <div key={scan.id} className="flex justify-between border-b border-graphite-800 py-2 text-sm"><span>OBD2 · {new Date(scan.scannedAt).toLocaleString()}{scan.isSimulated ? ' · SIMULADO' : ''}</span><span className="text-xs">{scan.troubleCodes.length} DTC</span></div>)}</div>{evidence.length > 0 && <div className="mt-4 space-y-2"><h3 className="text-xs font-semibold text-graphite-300">Evidencias privadas (enlaces temporales)</h3>{evidence.slice(0, 50).map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-graphite-800 p-2 text-xs"><span className="min-w-0 truncate">{item.fileName} · {item.type} · SHA-256 {item.sha256.slice(0, 12)}…</span><button onClick={async () => { const preview = window.open('about:blank', '_blank', 'noopener,noreferrer'); try { const link = await vehicleVerificationService.getEvidenceLink(item.id); if (preview) preview.location.href = link.url; } catch { preview?.close(); setError('No se pudo generar un enlace privado para esta evidencia.'); } }} className="rounded border border-graphite-700 px-2 py-1 text-brand">Abrir</button></div>)}</div>}</div>
        </div>
        <aside className="space-y-4 rounded-2xl border border-graphite-700 bg-carbon-900 p-4"><h2 className="font-semibold">Versiones y constancias</h2>{certificates.length === 0 && <p className="text-sm text-graphite-400">Todavía no hay documentos para este vehículo.</p>}{certificates.map((cert) => <button key={cert.id} onClick={() => pick(cert)} className="block w-full rounded-xl border border-graphite-700 p-3 text-left hover:border-brand"><div className="flex items-center justify-between gap-2"><span className="font-mono text-xs">{cert.seriesId} · v{cert.version}</span><span className="text-xs">{cert.status}</span></div><p className="mt-1 text-xs text-graphite-400">{new Date(cert.createdAt).toLocaleString()}</p></button>)}<p className="rounded-lg bg-carbon p-3 text-xs text-graphite-300"><ShieldAlert size={15} className="mb-1 text-brand"/>La constancia documenta lo revisado; no es certificación oficial, peritaje ni garantía mecánica.</p></aside>
      </section>
    </>}
  </div>;
};

const Summary: React.FC<{ title: string; count: number; detail: string }> = ({ title, count, detail }) => <div className="rounded-xl border border-graphite-700 bg-carbon-900 p-4"><div className="flex items-center justify-between"><span className="text-sm text-graphite-300">{title}</span><strong className="text-xl">{count}</strong></div><p className="mt-2 text-xs text-graphite-400">{detail}</p></div>;
