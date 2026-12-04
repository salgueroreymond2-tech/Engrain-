import React, { useState } from 'react';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { diagnosticShareService, type DiagnosticObservation, type DiagnosticShare, type ScannerWorkshop } from '../../services/diagnosticShareService';

export const ShareDiagnosticPanel: React.FC<{ diagnosticId: string; demo: boolean }> = ({ diagnosticId, demo }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [workshops, setWorkshops] = useState<ScannerWorkshop[]>([]);
  const [selected, setSelected] = useState('');
  const [shares, setShares] = useState<DiagnosticShare[]>([]);
  const [observations, setObservations] = useState<DiagnosticObservation[]>([]);

  const show = async () => {
    setOpen(true); setBusy(true); setError(''); setMessage('');
    try {
      const [available, current, notes] = await Promise.all([diagnosticShareService.workshops(), diagnosticShareService.list(diagnosticId), diagnosticShareService.observations(diagnosticId)]);
      setWorkshops(available); setShares(current); setObservations(notes); setSelected(available[0]?.id ?? '');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los permisos.'); }
    finally { setBusy(false); }
  };
  const grant = async () => {
    if (!selected) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const share = await diagnosticShareService.grant(diagnosticId, selected);
      setShares((previous) => [share, ...previous.filter((item) => item.workshopId !== share.workshopId)]);
      setMessage(demo ? 'Informe compartido en esta demostración local.' : 'El diagnóstico se compartió con el taller.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo compartir el diagnóstico.'); }
    finally { setBusy(false); }
  };
  const revoke = async (shareId: string) => {
    setBusy(true); setError(''); setMessage('');
    try {
      await diagnosticShareService.revoke(diagnosticId, shareId);
      setShares((previous) => previous.filter((share) => share.id !== shareId));
      setMessage(demo ? 'Permiso retirado de esta demostración local.' : 'Se retiró el permiso de este informe.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo retirar el permiso.'); }
    finally { setBusy(false); }
  };
  return <div className="space-y-3 border-t border-line pt-3">
    {!open ? <Button type="button" size="sm" variant="secondary" onClick={() => void show()}>Compartir con taller</Button> : <>
      <p className="text-xs text-graphite-400">El taller puede consultar este informe y añadir observaciones. No obtiene acceso al vehículo ni a otros registros. Otros permisos otorgados al vehículo no cambian al revocar este permiso.{demo ? ' Demostración local: no se envía información al servidor.' : ''}</p>
      {busy && <p role="status" className="text-xs text-graphite-400">Actualizando permisos...</p>}
      {error && <p role="alert" className="text-xs text-error">{error}</p>}
      {message && <p role="status" className="text-xs text-graphite-300">{message}</p>}
      {workshops.length > 0 && <div className="flex flex-col gap-2 sm:flex-row sm:items-end"><Select label="Taller para compartir" value={selected} options={workshops.map(({ id, name }) => ({ value: id, label: name }))} onChange={(event) => setSelected(event.target.value)} /><Button type="button" size="sm" onClick={() => void grant()} disabled={busy || !selected}>Compartir informe</Button></div>}
      {!busy && !error && workshops.length === 0 && <p className="text-xs text-graphite-400">No hay talleres disponibles.</p>}
      {shares.map((share) => <div key={share.id} className="flex items-center justify-between gap-3 rounded-lg border border-line p-3"><span className="text-xs">{share.workshopName}</span><Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => void revoke(share.id)}>Revocar</Button></div>)}
      {observations.length > 0 && <div className="space-y-2"><p className="text-xs font-semibold">Observaciones conservadas del taller</p>{observations.map((note) => <div key={note.id} className="rounded-lg border border-line p-3 text-xs"><p>{note.description}</p><p className="mt-1 text-graphite-400">{note.workshopName} · {note.authorName} · {new Date(note.createdAt).toLocaleString('es-CR')}{note.workOrderReference ? ` · Orden ${note.workOrderReference}` : ''}</p></div>)}</div>}
      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>Cerrar</Button>
    </>}
  </div>;
};
