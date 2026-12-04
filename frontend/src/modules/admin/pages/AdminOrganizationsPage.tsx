import React, { useEffect, useState } from 'react';
import { Building2, Search } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { AdminError, AdminLoading, AdminPageHeader } from '../components/AdminStates';
import type { AdminOrganization, PageResult } from '../types';

export const AdminOrganizationsPage: React.FC = () => {
  const [result, setResult] = useState<PageResult<AdminOrganization> | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('WORKSHOP');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; const timer = window.setTimeout(() => { setLoading(true); setError(''); apiClient<PageResult<AdminOrganization>>('/admin/organizations', { params: { page, limit: 25, search: search.trim() || undefined, type: type || undefined } }).then((data) => { if (active) setResult(data); }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron consultar las organizaciones.'); }).finally(() => { if (active) setLoading(false); }); }, 250); return () => { active = false; window.clearTimeout(timer); }; }, [page, search, type]);
  return <>
    <AdminPageHeader title="Talleres y organizaciones" description="Consulta de organizaciones y métricas agregadas de membresías, órdenes y mantenimientos. Los datos de distintas organizaciones se muestran por separado." />
    <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]"><Input aria-label="Buscar organizaciones" placeholder="Buscar por nombre o correo" leftIcon={<Search className="h-4 w-4" />} value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /><Select aria-label="Filtrar tipo" value={type} onChange={(event) => { setPage(1); setType(event.target.value); }} options={[{ value: 'WORKSHOP', label: 'Talleres' }, { value: 'DEALERSHIP', label: 'Distribuidoras' }, { value: 'PLATFORM', label: 'Plataforma' }, { value: '', label: 'Todos los tipos' }]} /></div>
    {error ? <AdminError message={error} /> : loading && !result ? <AdminLoading /> : <>
      <Card className="overflow-hidden p-0"><div className="hidden overflow-x-auto md:block"><table className="w-full text-left text-sm"><thead className="bg-primary-50 text-xs uppercase tracking-wide text-primary-900"><tr><th className="px-4 py-3">Organización</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Miembros</th><th className="px-4 py-3">Órdenes</th><th className="px-4 py-3">Mantenimientos</th></tr></thead><tbody className="divide-y divide-line">{result?.items.map((item) => <tr key={item.id}><td className="px-4 py-3"><p className="font-semibold">{item.workshop?.name || item.name}</p><p className="text-xs text-muted">ID {item.id}</p></td><td className="px-4 py-3">{item.type.replaceAll('_', ' ')}</td><td className="px-4 py-3"><Badge variant={item.isActive && (item.workshop?.isActive ?? true) ? 'success' : 'warning'}>{item.isActive && (item.workshop?.isActive ?? true) ? 'Habilitada' : 'Inactiva'}</Badge></td><td className="px-4 py-3 tabular-nums">{item._count.members}</td><td className="px-4 py-3 tabular-nums">{item._count.workOrders}</td><td className="px-4 py-3 tabular-nums">{item._count.maintenanceRecords}</td></tr>)}</tbody></table></div>
        <div className="divide-y divide-line md:hidden">{result?.items.map((item) => <article key={item.id} className="p-4"><div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{item.workshop?.name || item.name}</p><p className="text-xs text-muted">{item.type.replaceAll('_', ' ')}</p></div><Badge variant={item.isActive && (item.workshop?.isActive ?? true) ? 'success' : 'warning'}>{item.isActive && (item.workshop?.isActive ?? true) ? 'Habilitada' : 'Inactiva'}</Badge></div><p className="mt-3 text-xs text-muted">{item._count.members} miembros · {item._count.workOrders} órdenes · {item._count.maintenanceRecords} mantenimientos</p></article>)}</div>
        {!loading && !result?.items.length && <div className="p-8 text-center"><Building2 className="mx-auto h-7 w-7 text-muted" /><p className="mt-2 text-sm text-muted">No hay organizaciones con estos filtros.</p></div>}
      </Card>
      {result && <div className="mt-3 flex items-center justify-between text-xs text-muted"><span>{result.pagination.total} organizaciones · Página {page} de {Math.max(1, result.pagination.pages)}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Anterior</Button><Button size="sm" variant="outline" disabled={page >= result.pagination.pages || loading} onClick={() => setPage((value) => value + 1)}>Siguiente</Button></div></div>}
      <p className="mt-4 text-xs text-muted">Esta pantalla es de consulta. No modifica membresías ni permisos de acceso a vehículos.</p>
    </>}
  </>;
};
