import React, { FormEvent, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, CircleAlert, Clock3, Plus, Wrench } from 'lucide-react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageLoading } from '../../components/ui/Loading';
import { maintenanceService } from '../../services/maintenanceService';
import { vehicleService } from '../../services/vehicleService';
import { notificationService, EngrainNotification } from '../../services/notificationService';
import { Maintenance } from '../../types/maintenance';
import { Vehicle } from '../../types/vehicle';
import { ContextualAgentPanel } from '../../components/ai/ContextualAgentPanel';

const statusLabel: Record<string, string> = {
  UPCOMING: 'Próximo', OVERDUE: 'Vencido', POSTPONED: 'Pospuesto', NOT_DUE: 'Al día', UNKNOWN: 'Pendiente de datos', CANCELLED: 'Cancelado',
};

export const OwnerPreventiveMaintenancePanel: React.FC = () => {
  const [maintenances, setMaintenances] = useState<Maintenance[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [notifications, setNotifications] = useState<EngrainNotification[]>([]);
  const [contextVehicleId, setContextVehicleId] = useState('');

  const reload = async () => {
    const [scheduleData, vehicleData] = await Promise.all([maintenanceService.getMaintenances(), vehicleService.getVehicles()]);
    setMaintenances(scheduleData);
    setVehicles(vehicleData);
    try { setNotifications(await notificationService.list()); } catch { setNotifications([]); }
  };

  useEffect(() => {
    void reload().catch(() => setError('No se pudo cargar el mantenimiento. Revisá tu conexión y volvé a intentar.'))
      .finally(() => setIsLoading(false));
  }, []);

  const handleCreate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(''); setNotice(''); setIsSaving(true);
    const form = new FormData(event.currentTarget);
    const vehicleId = String(form.get('vehicleId') || '');
    const title = String(form.get('title') || '').trim();
    const dueDate = String(form.get('dueDate') || '');
    const mileage = String(form.get('mileageKm') || '');
    const intervalKm = String(form.get('intervalKm') || '');
    const intervalDays = String(form.get('intervalDays') || '');
    const reminderEnabled = form.get('reminderEnabled') === 'on';
    try {
      await maintenanceService.createMaintenance({
        vehicleId, title, status: 'SCHEDULED',
        ...(dueDate ? { dueDate: new Date(dueDate).toISOString() } : {}),
        ...(mileage ? { mileageKm: Number(mileage) } : {}),
        ...(intervalKm ? { intervalKm: Number(intervalKm) } : {}),
        ...(intervalDays ? { intervalDays: Number(intervalDays) } : {}),
        reminderEnabled,
        sourceName: 'Configurado por el propietario',
      } as Partial<Maintenance>);
      setNotice(reminderEnabled ? 'Recordatorio guardado. Las notificaciones usarán la fecha o el kilometraje configurados.' : 'Mantenimiento preventivo guardado.');
      setShowForm(false);
      await reload();
    } catch {
      setError('No se pudo guardar el recordatorio. Confirmá los datos y que el vehículo esté disponible.');
    } finally { setIsSaving(false); }
  };

  const handleNotify = async (item: Maintenance) => {
    setError(''); setNotice('');
    try {
      const result = await maintenanceService.notifyReminder(item.id);
      setNotice(result.created ? 'La alerta se agregó al centro de notificaciones.' : `No se creó una alerta nueva: ${result.reason}.`);
      setNotifications(await notificationService.list());
    } catch {
      setError('No se pudo crear la notificación. Verificá que el consentimiento esté activo y que exista una fecha o kilometraje próximo.');
    }
  };

  const handleNotificationRead = async (id: string) => {
    try {
      await notificationService.markRead(id);
      setNotifications((items) => items.map((item) => item.id === id ? { ...item, readAt: new Date().toISOString() } : item));
    } catch { setError('No se pudo actualizar el estado de la notificación.'); }
  };

  const handlePostpone = async (item: Maintenance) => {
    const until = new Date();
    until.setDate(until.getDate() + 7);
    try {
      await maintenanceService.updateMaintenance(item.id, { postponedUntil: until.toISOString() });
      setNotice('Recordatorio pospuesto por siete días.');
      await reload();
    } catch { setError('No se pudo posponer el recordatorio.'); }
  };

  const schedules = maintenances.filter((item) => item.recordType === 'MAINTENANCE_SCHEDULE' || !item.recordType);
  const records = maintenances.filter((item) => item.recordType === 'MAINTENANCE_RECORD');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader title="Mantenimiento preventivo" description="Recordatorios configurados con fechas, kilometrajes e intervalos que podés verificar." />
        <Button onClick={() => setShowForm((visible) => !visible)} className="shrink-0"><Plus className="mr-2 h-4 w-4" />Nuevo recordatorio</Button>
      </div>

      {vehicles.length > 1 && <label className="block text-sm font-semibold">Vehículo para el análisis<select className="ml-3 rounded-lg border border-line bg-surface p-2" value={contextVehicleId || vehicles[0]?.id} onChange={(event) => setContextVehicleId(event.target.value)}>{vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.make} {vehicle.model} · {vehicle.plate || vehicle.year}</option>)}</select></label>}
      {vehicles[0] && <ContextualAgentPanel module="maintenance" vehicleId={contextVehicleId || vehicles[0].id} revisionKey={maintenances.map((item) => `${item.id}:${item.updatedAt}`).join(',')} onMileageRecorded={reload} />}
      {error && <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/20 p-3 text-sm text-red-200">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-brand/30 bg-brand/10 p-3 text-sm text-brand-100">{notice}</div>}

      {showForm && <Card className="border-brand/30">
        <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2">
          <label className="text-sm text-platinum">Vehículo
            <select required name="vehicleId" className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon p-2.5 text-platinum">
              <option value="">Elegí un vehículo</option>
              {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.year} {vehicle.make} {vehicle.model}{vehicle.plate ? ` · ${vehicle.plate}` : ''}</option>)}
            </select>
          </label>
          <label className="text-sm text-platinum">Servicio o revisión
            <input required name="title" maxLength={160} placeholder="Ej. Cambio de aceite" className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon p-2.5 text-platinum" />
          </label>
          <label className="text-sm text-platinum">Fecha de referencia
            <input type="date" name="dueDate" className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon p-2.5 text-platinum" />
          </label>
          <label className="text-sm text-platinum">Kilometraje objetivo
            <input type="number" min="0" max="5000000" name="mileageKm" placeholder="Ej. 85000" className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon p-2.5 text-platinum" />
          </label>
          <label className="text-sm text-platinum">Intervalo personalizado (km)
            <input type="number" min="100" max="500000" name="intervalKm" placeholder="Opcional" className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon p-2.5 text-platinum" />
          </label>
          <label className="text-sm text-platinum">Intervalo personalizado (días)
            <input type="number" min="1" max="3650" name="intervalDays" placeholder="Opcional" className="mt-1 w-full rounded-lg border border-graphite-600 bg-carbon p-2.5 text-platinum" />
          </label>
          <label className="flex items-start gap-2 text-sm text-graphite-200 md:col-span-2">
            <input type="checkbox" name="reminderEnabled" className="mt-1 accent-brand" />
            Acepto recibir una notificación dentro de ENGRAIN cuando este recordatorio esté próximo o vencido.
          </label>
          <p className="text-xs text-graphite-400 md:col-span-2">Los intervalos se guardan como personalizados. ENGRAIN no inventa intervalos del fabricante; para usar una fuente técnica se requiere documentación comprobable.</p>
          <div className="flex gap-2 md:col-span-2">
            <Button type="submit" disabled={isSaving || vehicles.length === 0}>{isSaving ? 'Guardando…' : 'Guardar recordatorio'}</Button>
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancelar</Button>
          </div>
        </form>
        {vehicles.length === 0 && !isLoading && <p className="mt-3 text-xs text-amber-200">Registrá un vehículo para configurar recordatorios.</p>}
      </Card>}

      {isLoading ? <PageLoading message="Cargando mantenimientos…" /> : <>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-platinum">Centro de notificaciones</h2>
          {notifications.length === 0 ? <Card><p className="text-sm text-graphite-300">No hay notificaciones de mantenimiento.</p></Card> : notifications.filter((item) => item.type === 'MAINTENANCE_DUE').map((item) => <Card key={item.id} className={item.readAt ? 'opacity-70' : 'border-brand/30'}>
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-platinum">{item.title}</p><p className="mt-1 text-sm text-graphite-300">{item.body}</p><p className="mt-1 text-xs text-graphite-500">{new Date(item.createdAt).toLocaleString('es-CR')}</p></div>{!item.readAt && <Button size="sm" variant="outline" onClick={() => void handleNotificationRead(item.id)}>Marcar leída</Button>}</div>
          </Card>)}
        </section>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-platinum">Recordatorios</h2>
          {schedules.length === 0 ? <Card><p className="text-sm text-graphite-300">Todavía no configuraste recordatorios. No se mostrarán recomendaciones sin una fecha, kilometraje o fuente confirmada.</p></Card> : schedules.map((item) => {
            const status = item.reminderStatus || 'UNKNOWN';
            const vehicle = vehicles.find((entry) => entry.id === item.vehicleId);
            return <Card key={item.id} className="hover:border-graphite-500">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 gap-3">
                  <div className="mt-0.5 rounded-lg border border-brand/20 bg-brand/10 p-2 text-brand"><Wrench className="h-4 w-4" /></div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-platinum">{item.title}</h3><Badge variant={status === 'OVERDUE' ? 'danger' : status === 'UPCOMING' ? 'warning' : 'outline'} size="sm">{statusLabel[status] || status}</Badge></div>
                    <p className="mt-1 text-xs text-graphite-400">{vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : 'Vehículo'} · Fuente: {item.sourceName || 'Configurado por el propietario'}</p>
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-graphite-300">
                      {item.dueDate && <span><Calendar className="mr-1 inline h-3.5 w-3.5" />{new Date(item.dueDate).toLocaleDateString('es-CR')}</span>}
                      {item.mileageKm != null && <span>{item.mileageKm.toLocaleString()} km</span>}
                      {item.intervalKm && <span>Cada {item.intervalKm.toLocaleString()} km</span>}
                      {item.intervalDays && <span>Cada {item.intervalDays} días</span>}
                    </p>
                    {item.sourceType === 'OWNER_CUSTOM' && <p className="mt-2 text-xs text-amber-200">Intervalo personalizado; no es una especificación oficial del fabricante.</p>}
                  </div>
                </div>
                <div className="flex gap-2">
                  {item.scheduleStatus !== 'CANCELLED' && <Button size="sm" variant="outline" onClick={() => void handlePostpone(item)}>Posponer 7 días</Button>}
                  {item.reminderEnabled && item.scheduleStatus === 'ACTIVE' && <Button size="sm" variant="outline" onClick={() => void handleNotify(item)}><Clock3 className="mr-1.5 h-4 w-4" />Crear alerta</Button>}
                </div>
              </div>
            </Card>;
          })}
        </section>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-platinum">Servicios registrados</h2>
          {records.length === 0 ? <Card><p className="text-sm text-graphite-300">No hay servicios registrados en el historial disponible.</p></Card> : records.map((item) => <Card key={item.id}>
            <div className="flex items-start gap-3"><CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-brand" /><div><p className="font-semibold text-platinum">{item.title}</p><p className="mt-1 text-xs text-graphite-400">{item.completedAt ? `Registrado ${new Date(item.completedAt).toLocaleDateString('es-CR')}` : 'Fecha no disponible'}{item.mileageKm != null ? ` · ${item.mileageKm.toLocaleString()} km` : ''}</p>{item.isSimulated && <p className="mt-1 text-xs text-amber-200"><CircleAlert className="mr-1 inline h-3.5 w-3.5" />Dato de demostración</p>}</div></div>
          </Card>)}
        </section>
      </>}
    </div>
  );
};
