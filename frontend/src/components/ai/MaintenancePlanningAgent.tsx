import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import type { Vehicle } from '../../types/vehicle';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';

type Schedule = { id: string; title: string; dueDate?: string; mileageKm?: number; recordType: string; scheduleStatus?: string };
type Draft = { vehicleId: string; title: string; dueDate?: string; mileageKm?: number; status: 'SCHEDULED' };

export const MaintenancePlanningAgent: React.FC<{ vehicles: Vehicle[]; demo: boolean }> = ({ vehicles, demo }) => {
  const [vehicleId, setVehicleId] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [mileage, setMileage] = useState('');
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [scheduleInfo, setScheduleInfo] = useState<{ isSimulated: boolean; truncated: boolean } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    setDraft(null); setSchedules([]); setScheduleInfo(null); setError(''); setMessage('');
    if (!vehicleId || demo) return;
    let active = true;
    setLoading(true);
    apiClient<{ isSimulated: boolean; data: { schedules: Schedule[]; truncated: boolean } }>('/ai/agents/AG-04/execute', { method: 'POST', body: JSON.stringify({ vehicleId }) })
      .then((result) => { if (active) { setSchedules(result.data.schedules); setScheduleInfo({ isSimulated: result.isSimulated, truncated: result.data.truncated }); } })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron consultar las programaciones.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [vehicleId, demo, reloadToken]);

  const prepare = (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setMessage('');
    if (!title.trim()) { setError('Indicá el servicio que querés planificar.'); return; }
    if (!date && !mileage) { setError('Indicá una fecha o un kilometraje objetivo.'); return; }
    const mileageNumber = mileage ? Number(mileage) : undefined;
    if (mileageNumber !== undefined && (!Number.isInteger(mileageNumber) || mileageNumber < 0 || mileageNumber > 5_000_000)) {
      setError('El kilometraje debe ser un número entero entre 0 y 5.000.000.'); return;
    }
    setDraft({ vehicleId, title: title.trim(), ...(date ? { dueDate: new Date(`${date}T12:00:00`).toISOString() } : {}), ...(mileageNumber !== undefined ? { mileageKm: mileageNumber } : {}), status: 'SCHEDULED' });
  };

  const confirm = async () => {
    if (!draft || saving) return;
    setSaving(true); setError('');
    try {
      const saved = await apiClient<Schedule>('/maintenances', { method: 'POST', body: JSON.stringify(draft) });
      setSchedules((current) => [saved, ...current]); setDraft(null); setTitle(''); setDate(''); setMileage('');
      setMessage('Programación guardada. No se enviará ningún recordatorio automático.');
    } catch (cause: unknown) {
      setDraft(null);
      setError(`${cause instanceof Error ? cause.message : 'No se pudo confirmar la programación.'} Revisá la lista antes de intentar de nuevo, por si se guardó.`);
    }
    finally { setSaving(false); }
  };

  return <section className="max-w-3xl rounded-2xl border border-line bg-white p-6 shadow-automotive">
    <p className="text-xs font-bold uppercase tracking-wider text-primary-700">AG-04 · Mantenimiento</p>
    <h2 className="mt-2 text-xl font-bold text-ink">Planificar un servicio</h2>
    <p className="mt-2 text-sm leading-6 text-muted">Guardá una fecha o kilometraje elegido por vos. Esta programación no registra un servicio realizado ni envía recordatorios automáticos.</p>
    {demo ? <p className="mt-4 text-sm text-muted">Disponible con una sesión real y un vehículo autorizado.</p> : <>
      <form onSubmit={prepare} className="mt-5 space-y-4">
        <Select label="Vehículo para mantenimiento" value={vehicleId} onChange={(event) => { setVehicleId(event.target.value); setDraft(null); }} placeholder="Seleccioná un vehículo" disabled={saving} required options={vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }))} />
        <Input label="Servicio a planificar" value={title} onChange={(event) => { setTitle(event.target.value); setDraft(null); }} maxLength={160} disabled={saving} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Fecha objetivo (opcional)" type="date" value={date} onChange={(event) => { setDate(event.target.value); setDraft(null); }} disabled={saving} />
          <Input label="Kilometraje objetivo (opcional)" type="number" min={0} max={5000000} step={1} value={mileage} onChange={(event) => { setMileage(event.target.value); setDraft(null); }} disabled={saving} />
        </div>
        <Button type="submit" disabled={!vehicleId || saving}>Revisar programación</Button>
      </form>
      {draft && <div className="mt-4 rounded-xl border border-primary-200 bg-primary-50 p-4">
        <p className="font-bold text-ink">Confirmá la programación</p>
        <p className="mt-2 text-sm text-ink">{draft.title}{draft.dueDate ? ` · ${new Date(draft.dueDate).toLocaleDateString('es-CR')}` : ''}{draft.mileageKm !== undefined ? ` · ${draft.mileageKm.toLocaleString('es-CR')} km` : ''}</p>
        <Button type="button" className="mt-3" onClick={confirm} disabled={saving} isLoading={saving}>Guardar programación</Button>
      </div>}
      {error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {message && <p role="status" className="mt-4 rounded-xl bg-primary-50 p-3 text-sm text-primary-700">{message}</p>}
      {vehicleId && <div className="mt-6"><h3 className="font-bold text-ink">Programaciones guardadas</h3>
        <Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => setReloadToken((value) => value + 1)} disabled={loading || saving}>Actualizar lista</Button>
        {scheduleInfo?.isSimulated && <p className="mt-2 text-sm text-amber-800">Estas programaciones pertenecen a un vehículo simulado.</p>}
        {scheduleInfo?.truncated && <p className="mt-2 text-sm text-muted">Se muestran solamente las primeras 200 programaciones.</p>}
        {loading ? <p role="status" className="mt-2 text-sm text-muted">Cargando programaciones…</p> : schedules.length ? <ul className="mt-3 space-y-2">{schedules.map((item) => <li key={item.id} className="rounded-lg border border-line p-3 text-sm text-ink"><span className="font-semibold">{item.title}</span>{item.dueDate && ` · ${new Date(item.dueDate).toLocaleDateString('es-CR')}`}{item.mileageKm !== undefined && ` · ${item.mileageKm.toLocaleString('es-CR')} km`}{item.scheduleStatus === 'PAUSED' && ' · Pausada'}</li>)}</ul> : !error && <p className="mt-2 text-sm text-muted">No hay programaciones guardadas para este vehículo.</p>}
      </div>}
    </>}
  </section>;
};
