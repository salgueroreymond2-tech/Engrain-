import React, { useEffect, useState } from 'react';
import { Activity, Building2, CarFront, ClipboardCheck, Users, Wrench, Bot, Workflow, TriangleAlert } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { AdminError, AdminLoading, AdminPageHeader } from '../components/AdminStates';
import type { AdminOverview } from '../types';
import { AgentActivity } from '../../../components/ai/AgentActivity';

const dateTime = (value: string) => new Date(value).toLocaleString('es-CR', { dateStyle: 'medium', timeStyle: 'short' });

export const AdminDashboardPage: React.FC = () => {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { apiClient<AdminOverview>('/admin/overview').then(setData).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'No se pudo consultar el resumen administrativo.')); }, []);
  return <>
    <AdminPageHeader title="Centro de control" description="Resumen agregado del sistema. Los datos se consultan desde ENGRAIN y los estados operativos se muestran sólo cuando existe evidencia disponible." />
    <div className="mb-5"><AgentActivity /></div>
    {error ? <AdminError message={error} /> : !data ? <AdminLoading /> : <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><Badge variant="outline">Datos consultados · {dateTime(data.generatedAt)}</Badge><p className="text-xs text-muted">Vehículos simulados se contabilizan por separado.</p></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={Users} label="Usuarios" value={data.metrics.users.total} detail={`${data.metrics.users.active} activos · ${data.metrics.users.inactive} inactivos`} />
        <Metric icon={Building2} label="Talleres" value={data.metrics.organizations.workshops.total} detail={`${data.metrics.organizations.workshops.active} habilitados`} />
        <Metric icon={CarFront} label="Vehículos" value={data.metrics.vehicles.real} detail={`${data.metrics.vehicles.simulated} simulados, separados`} />
        <Metric icon={Wrench} label="Órdenes de trabajo" value={data.metrics.workOrders.total} detail={`${data.metrics.workOrders.completed} completadas`} />
        <Metric icon={ClipboardCheck} label="Mantenimientos registrados" value={data.metrics.maintenanceRecords} detail="Registros persistidos en el historial" />
        <Metric icon={Bot} label="Ejecuciones IA registradas" value={data.metrics.ai.loggedExecutions} detail={`${data.metrics.ai.failedExecutions} fallidas según bitácora`} />
        <Metric icon={Activity} label="Agentes del catálogo real" value={data.metrics.ai.registeredAgents} detail={`${data.metrics.ai.plannedAgents} agentes planificados en el roadmap`} />
        <Metric icon={Workflow} label="Workflows documentados" value={data.metrics.workflows.catalogEntries} detail={data.metrics.workflows.evidenceAvailable ? `${data.metrics.workflows.verifiedExecutions} ejecuciones verificadas` : 'Sin evidencia de ejecución conectada'} />
      </div>
      <section className="mt-7"><div className="mb-3 flex items-end justify-between"><div><h2 className="text-xl font-bold">Actividad reciente</h2><p className="mt-1 text-sm text-muted">Eventos de auditoría registrados por el servidor.</p></div><Badge variant="outline">{data.latestActivity.length} eventos</Badge></div>
        <Card className="overflow-hidden p-0"><div className="divide-y divide-line">{data.latestActivity.length ? data.latestActivity.map((event) => <div key={event.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5"><div className="flex min-w-0 items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary"><Activity className="h-4 w-4" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold">{event.action.replaceAll('_', ' ')} · {event.resourceType}</p><p className="text-xs text-muted">{event.actorName}{event.requestId ? ` · Solicitud ${event.requestId}` : ''}</p></div></div><time className="text-xs text-muted">{dateTime(event.occurredAt)}</time></div>) : <p className="p-6 text-sm text-muted">Aún no hay eventos de auditoría.</p>}</div></Card>
      </section>
      <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-950"><TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />El conteo de ejecuciones IA refleja bitácoras de decisión; no identifica por sí solo qué agente originó cada ejecución. Los workflows del catálogo están en desarrollo y no tienen evidencia de ejecución en este panel.</div>
    </>}
  </>;
};

const Metric = ({ icon: Icon, label, value, detail }: { icon: React.ElementType; label: string; value: number; detail: string }) => <Card className="min-w-0"><div className="flex items-start justify-between gap-3"><div><p className="text-sm font-medium text-muted">{label}</p><p className="mt-2 text-3xl font-extrabold tabular-nums text-ink">{value.toLocaleString('es-CR')}</p></div><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary"><Icon className="h-5 w-5" /></span></div><p className="mt-3 text-xs leading-5 text-muted">{detail}</p></Card>;
