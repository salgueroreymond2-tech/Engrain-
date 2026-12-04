import React, { useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { AdminError, AdminLoading, AdminPageHeader } from '../components/AdminStates';
import type { AdminUser, PageResult } from '../types';

const roles = [{ value: '', label: 'Todos los roles' }, ...['SUPER_ADMIN', 'WORKSHOP_ADMIN', 'MECHANIC', 'VEHICLE_OWNER', 'DEALERSHIP_ADMIN', 'SALES_AGENT'].map((value) => ({ value, label: value.replaceAll('_', ' ') }))];

export const AdminUsersPage: React.FC = () => {
  const [result, setResult] = useState<PageResult<AdminUser> | null>(null);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; const timer = window.setTimeout(() => { setLoading(true); setError(''); apiClient<PageResult<AdminUser>>('/admin/users', { params: { page, limit: 25, search: search.trim() || undefined, role: role || undefined, status: status || undefined } }).then((data) => { if (active) setResult(data); }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los usuarios.'); }).finally(() => { if (active) setLoading(false); }); }, 250); return () => { active = false; window.clearTimeout(timer); }; }, [page, role, search, status]);
  return <>
    <AdminPageHeader title="Usuarios" description="Consulta administrativa paginada por nombre, correo, rol y estado. No se exponen hashes, credenciales, sesiones ni tokens." />
    <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_180px]"><Input aria-label="Buscar usuarios" placeholder="Buscar nombre o correo" leftIcon={<Search className="h-4 w-4" />} value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /><Select aria-label="Filtrar por rol" value={role} onChange={(event) => { setPage(1); setRole(event.target.value); }} options={roles} /><Select aria-label="Filtrar por estado" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }} options={[{ value: '', label: 'Todos los estados' }, { value: 'active', label: 'Activos' }, { value: 'inactive', label: 'Inactivos' }]} /></div>
    {error ? <AdminError message={error} /> : loading && !result ? <AdminLoading /> : <>
      {loading && <p role="status" className="mb-2 text-xs text-muted">Actualizando lista…</p>}
      <Card className="overflow-hidden p-0"><div className="hidden overflow-x-auto md:block"><table className="w-full text-left text-sm"><thead className="bg-primary-50 text-xs uppercase tracking-wide text-primary-900"><tr><th className="px-4 py-3">Usuario</th><th className="px-4 py-3">Rol</th><th className="px-4 py-3">Organizaciones</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Registro</th></tr></thead><tbody className="divide-y divide-line">{result?.items.map((user) => <tr key={user.id} className="align-top"><td className="px-4 py-3"><p className="font-semibold">{user.name}</p><p className="text-xs text-muted">{user.email}</p></td><td className="px-4 py-3"><Badge variant="outline">{user.role.replaceAll('_', ' ')}</Badge></td><td className="max-w-xs px-4 py-3 text-xs text-muted">{user.organizationMemberships.length ? user.organizationMemberships.map(({ organization, status: membershipStatus }) => `${organization.name} (${membershipStatus.toLowerCase()})`).join(', ') : 'Sin organización'}</td><td className="px-4 py-3"><Badge variant={user.isActive ? 'success' : 'warning'}>{user.isActive ? 'Activo' : 'Inactivo'}</Badge></td><td className="px-4 py-3 text-xs text-muted">{new Date(user.createdAt).toLocaleDateString('es-CR')}</td></tr>)}</tbody></table></div>
        <div className="divide-y divide-line md:hidden">{result?.items.map((user) => <article key={user.id} className="space-y-2 p-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-semibold">{user.name}</p><p className="break-all text-xs text-muted">{user.email}</p></div><Badge variant={user.isActive ? 'success' : 'warning'}>{user.isActive ? 'Activo' : 'Inactivo'}</Badge></div><div className="flex flex-wrap gap-2"><Badge variant="outline">{user.role.replaceAll('_', ' ')}</Badge>{user.organizationMemberships.map(({ organization, status: membershipStatus }) => <Badge key={organization.id} variant="outline">{organization.name} · {membershipStatus.toLowerCase()}</Badge>)}</div></article>)}</div>
        {!loading && !result?.items.length && <div className="p-8 text-center"><Users className="mx-auto h-7 w-7 text-muted" /><p className="mt-2 text-sm text-muted">No se encontraron usuarios con estos filtros.</p></div>}
      </Card>
      {result && <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted"><span>{result.pagination.total.toLocaleString('es-CR')} usuarios · Página {result.pagination.page} de {Math.max(1, result.pagination.pages)}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Anterior</Button><Button size="sm" variant="outline" disabled={page >= result.pagination.pages || loading} onClick={() => setPage((value) => value + 1)}>Siguiente</Button></div></div>}
      <p className="mt-4 text-xs text-muted">Las acciones de cambio de rol o desactivación no se habilitan desde esta vista hasta contar con sus controles transaccionales y pruebas de protección del último administrador.</p>
    </>}
  </>;
};
