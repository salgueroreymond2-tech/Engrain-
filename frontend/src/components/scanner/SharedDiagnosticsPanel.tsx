import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { diagnosticShareService, type SharedDiagnosticReport } from '../../services/diagnosticShareService';
import { workOrderService } from '../../services/workOrderService';
import type { WorkOrder } from '../../types/workshop';

const ObservationForm: React.FC<{ report: SharedDiagnosticReport; onSaved: () => Promise<void> }> = ({ report, onSaved }) => {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [workOrderId, setWorkOrderId] = useState('');
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const requestKey = useRef('');

  const show = async () => {
    setOpen(true); setNotice(''); setError('');
    try {
      const available = await workOrderService.getWorkOrders({ vehicleId: report.diagnostic.vehicleId });
      setOrders(available.filter((order) => order.vehicleId === report.diagnostic.vehicleId && order.workshopId === report.workshopId && order.status !== 'CANCELLED'));
    } catch { setNotice('No se pudieron consultar órdenes; podés guardar la observación sin vincular una.'); }
  };
  const save = async () => {
    const value = description.trim();
    if (value.length < 3 || value.length > 2000) { setError('Escribí una observación de entre 3 y 2000 caracteres.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      if (!requestKey.current) requestKey.current = crypto.randomUUID();
      await diagnosticShareService.addObservation(report.shareId, { description: value, idempotencyKey: requestKey.current, ...(workOrderId ? { workOrderId } : {}) });
      setDescription(''); setWorkOrderId(''); requestKey.current = '';
      try { await onSaved(); setNotice('Observación guardada.'); }
      catch { setNotice('Observación guardada; no se pudo actualizar la lista. Recargá la página.'); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo guardar la observación.'); }
    finally { setBusy(false); }
  };
  return <div className="space-y-2 border-t border-line pt-3">
    {!open ? <Button type="button" size="sm" variant="secondary" onClick={() => void show()}>Agregar observación</Button> : <>
      <label className="block text-xs font-semibold" htmlFor={`note-${report.shareId}`}>Observación profesional</label>
      <textarea id={`note-${report.shareId}`} className="w-full rounded-xl border border-graphite-600 bg-white p-3 text-sm text-ink" value={description} maxLength={2000} onChange={(event) => { setDescription(event.target.value); requestKey.current = ''; }} />
      <Select label="Orden relacionada (opcional)" value={workOrderId} options={[{ value: '', label: 'Sin vincular' }, ...orders.map((order) => ({ value: order.id, label: order.title }))]} onChange={(event) => { setWorkOrderId(event.target.value); requestKey.current = ''; }} />
      <p className="text-xs text-graphite-400">La observación queda asociada al informe y no modifica el historial. Para adjuntar evidencia o crear órdenes se requieren los permisos habituales del vehículo.</p>
      {notice && <p role="status" className="text-xs text-graphite-400">{notice}</p>}
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
      <div className="flex flex-wrap gap-2"><Button type="button" size="sm" onClick={() => void save()} isLoading={busy}>Guardar observación</Button><Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Cerrar</Button><Link className="self-center text-xs font-semibold text-brand hover:underline" to="/workshop/work-orders">Ver órdenes y evidencias</Link></div>
    </>}
  </div>;
};

export const SharedDiagnosticsPanel: React.FC<{ demo: boolean }> = ({ demo }) => {
  const [reports, setReports] = useState<SharedDiagnosticReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    diagnosticShareService.sharedWithMe().then((result) => { if (active) setReports(result); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los informes.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [demo]);

  return <Card><CardHeader><div><CardTitle>Diagnósticos compartidos</CardTitle><p className="mt-1 text-xs text-graphite-400">Informes concedidos a tu taller para consulta.</p></div></CardHeader><CardContent className="space-y-3">
    {demo && <p className="text-xs text-warning">Demostración local: los permisos e informes se guardan solamente en este navegador.</p>}
    {loading && <p className="text-sm text-graphite-400">Cargando informes compartidos...</p>}
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
    {!loading && !error && reports.length === 0 && <p className="text-sm text-graphite-400">No hay informes compartidos con este taller.</p>}
    {reports.map(({ shareId, workshopName, diagnostic }) => <article key={shareId} className="space-y-2 rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{diagnostic.vehicle.year} {diagnostic.vehicle.make} {diagnostic.vehicle.model}</p><Badge variant={diagnostic.isSimulated ? 'warning' : 'info'} size="sm">{diagnostic.isSimulated ? 'SIMULADO' : diagnostic.recordSource}</Badge></div>
      <p className="text-xs text-graphite-400">{workshopName} · {new Date(diagnostic.scannedAt).toLocaleString('es-CR')} · {diagnostic.physicalConnectionVerified ? 'Conexión física registrada' : 'Hardware no verificado'}</p>
      {diagnostic.troubleCodes.length ? diagnostic.troubleCodes.map((code) => <p key={code.code} className="text-sm"><strong>{code.code}</strong> · {code.description ?? 'Sin descripción disponible'}</p>) : <p className="text-sm text-graphite-400">No se registraron códigos en este informe.</p>}
      {diagnostic.measurements.map((item, index) => <p key={`${item.metric}-${index}`} className="text-xs">{item.label ?? item.metric}: {item.normalizedValue ?? item.rawValue ?? 'No disponible'} {item.unit ?? ''}</p>)}
      <p className="text-xs text-graphite-400">Una lectura compartida no confirma reparaciones ni certifica el estado mecánico.</p>
      {reports.find((item) => item.shareId === shareId)?.observations.map((note) => <div key={note.id} className="rounded-lg border border-line p-3 text-xs"><p>{note.description}</p><p className="mt-1 text-graphite-400">{note.authorName} · {new Date(note.createdAt).toLocaleString('es-CR')}{note.workOrderReference ? ` · Orden ${note.workOrderReference}` : ''}</p></div>)}
      <ObservationForm report={reports.find((item) => item.shareId === shareId)!} onSaved={async () => { setReports(await diagnosticShareService.sharedWithMe()); }} />
    </article>)}
  </CardContent></Card>;
};
