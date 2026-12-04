import React, { useEffect, useState } from 'react';
import { Download, FileBarChart2 } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Card } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { AdminError, AdminLoading, AdminPageHeader } from '../components/AdminStates';
import type { AdminOverview } from '../types';

export const AdminReportsPage: React.FC = () => {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { apiClient<AdminOverview>('/admin/overview').then(setData).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'No se pudieron calcular los agregados.')); }, []);
  const download = () => {
    if (!data) return;
    const rows = [['Indicador', 'Valor'], ['Usuarios', data.metrics.users.total], ['Usuarios activos', data.metrics.users.active], ['Talleres', data.metrics.organizations.workshops.total], ['Talleres activos', data.metrics.organizations.workshops.active], ['Vehículos reales', data.metrics.vehicles.real], ['Vehículos simulados', data.metrics.vehicles.simulated], ['Órdenes', data.metrics.workOrders.total], ['Órdenes completadas', data.metrics.workOrders.completed], ['Mantenimientos', data.metrics.maintenanceRecords], ['Ejecuciones IA registradas', data.metrics.ai.loggedExecutions], ['Ejecuciones IA fallidas', data.metrics.ai.failedExecutions], ['Generado', data.generatedAt]];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = `engrain-admin-resumen-${new Date().toISOString().slice(0, 10)}.csv`; link.click(); URL.revokeObjectURL(url);
  };
  return <><AdminPageHeader title="Reportes agregados" description="Exportación CSV de indicadores agregados del resumen. No incluye correos, identificadores personales, VIN, placas ni información de talleres individualizada." />{error ? <AdminError message={error} /> : !data ? <AdminLoading /> : <Card><div className="flex flex-wrap items-center justify-between gap-4"><div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-50 text-primary"><FileBarChart2 className="h-5 w-5" /></span><div><h2 className="font-bold">Resumen actual</h2><p className="mt-1 text-sm text-muted">Conteos agregados consultados {new Date(data.generatedAt).toLocaleString('es-CR')}.</p></div></div><Button size="sm" variant="primary" leftIcon={<Download className="h-4 w-4" />} onClick={download}>Descargar CSV</Button></div><dl className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{Object.entries({ 'Usuarios': data.metrics.users.total, 'Usuarios activos': data.metrics.users.active, 'Talleres': data.metrics.organizations.workshops.total, 'Talleres habilitados': data.metrics.organizations.workshops.active, 'Vehículos reales': data.metrics.vehicles.real, 'Vehículos simulados': data.metrics.vehicles.simulated, 'Órdenes': data.metrics.workOrders.total, 'Mantenimientos': data.metrics.maintenanceRecords, 'Ejecuciones IA registradas': data.metrics.ai.loggedExecutions, 'Ejecuciones fallidas': data.metrics.ai.failedExecutions }).map(([label, value]) => <div key={label} className="rounded-xl border border-line bg-carbon-800 p-3"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 text-xl font-bold tabular-nums">{value.toLocaleString('es-CR')}</dd></div>)}</dl></Card>}</>;
};
