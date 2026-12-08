import React, { useEffect, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { AdminError, AdminLoading, AdminPageHeader } from '../components/AdminStates';
import { AdminConfirmDialog } from '../components/AdminConfirmDialog';
import type { AdminUser, PageResult } from '../types';
import { useAuth } from '../../../context/AuthContext';

const roleValues = ['SUPER_ADMIN', 'WORKSHOP_ADMIN', 'MECHANIC', 'VEHICLE_OWNER', 'DEALERSHIP_ADMIN', 'SALES_AGENT'];
const roles = [{ value: '', label: 'Todos los roles' }, ...roleValues.map((value) => ({ value, label: value.replaceAll('_', ' ') }))];
type PendingAction = { user: AdminUser; kind: 'role'; role: string } | { user: AdminUser; kind: 'active' };

export const AdminUsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [result, setResult] = useState<PageResult<AdminUser> | null>(null);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>({});
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true); setError('');
      apiClient<PageResult<AdminUser>>('/admin/users', { params: { page, limit: 25, search: search.trim() || undefined, role: role || undefined, status: status || undefined } })
        .then((data) => { if (active) setResult(data); })
        .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los usuarios.'); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [page, role, search, status, refreshKey]);

  const confirmAction = async () => {
    if (!pending) return;
    setBusy(true); setError('');
    try {
      const body = pending.kind === 'role'
        ? { role: pending.role }
        : { isActive: !pending.user.isActive };
      await apiClient(`/admin/users/${encodeURIComponent(pending.user.id)}`, { method: 'PATCH', body: JSON.stringify(body) });
      setPending(null);
      setSelectedRoles((current) => { const next = { ...current }; delete next[pending.user.id]; return next; });
      setRefreshKey((current) => current + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar la cuenta.');
      setPending(null);
    } finally { setBusy(false); }
  };

  const userActions = (user: AdminUser) => {
    if (user.id === currentUser?.id) return <span className="text-xs text-muted">Cuenta actual</span>;
    const chosenRole = selectedRoles[user.id] ?? user.role;
    return <div className="flex flex-wrap items-center gap-2">
      <select aria-label={`Rol de ${user.name}`} className="min-h-9 rounded-lg border border-line bg-white px-2 text-xs text-ink" value={chosenRole} onChange={(event) => setSelectedRoles((current) => ({ ...current, [user.id]: event.target.value }))}>
        {roleValues.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
      </select>
      {chosenRole !== user.role && <Button size="sm" onClick={() => setPending({ user, kind: 'role', role: chosenRole })}>Guardar rol</Button>}
      <Button size="sm" variant={user.isActive ? 'danger' : 'success'} onClick={() => setPending({ user, kind: 'active' })}>{user.isActive ? 'Suspender' : 'Reactivar'}</Button>
    </div>;
  };

  return <>
    <AdminPageHeader title="Usuarios" description="Gestiona roles y acceso. Los cambios quedan auditados; al cambiar el rol o suspender una cuenta se revocan sus sesiones activas." />
    <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_180px]"><Input aria-label="Buscar usuarios" placeholder="Buscar nombre o correo" leftIcon={<Search className="h-4 w-4" />} value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /><Select aria-label="Filtrar por rol" value={role} onChange={(event) => { setPage(1); setRole(event.target.value); }} options={roles} /><Select aria-label="Filtrar por estado" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }} options={[{ value: '', label: 'Todos los estados' }, { value: 'active', label: 'Activos' }, { value: 'inactive', label: 'Inactivos' }]} /></div>
    {error && <div className="mb-4"><AdminError message={error} /></div>}
    {loading && !result ? <AdminLoading /> : <>
      {loading && <p role="status" className="mb-2 text-xs text-muted">Actualizando lista…</p>}
      <Card className="overflow-hidden p-0"><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-primary-50 text-xs uppercase tracking-wide text-primary-900"><tr><th className="px-4 py-3">Usuario</th><th className="px-4 py-3">Organizaciones</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Registro</th><th className="px-4 py-3">Acciones</th></tr></thead><tbody className="divide-y divide-line">{result?.items.map((user) => <tr key={user.id} className="align-top"><td className="px-4 py-3"><p className="font-semibold">{user.name}</p><p className="text-xs text-muted">{user.email}</p><Badge variant="outline" className="mt-1">{user.role.replaceAll('_', ' ')}</Badge></td><td className="max-w-xs px-4 py-3 text-xs text-muted">{user.organizationMemberships.length ? user.organizationMemberships.map(({ organization, status: membershipStatus }) => `${organization.name} (${membershipStatus.toLowerCase()})`).join(', ') : 'Sin organización'}</td><td className="px-4 py-3"><Badge variant={user.isActive ? 'success' : 'warning'}>{user.isActive ? 'Activo' : 'Inactivo'}</Badge></td><td className="px-4 py-3 text-xs text-muted">{new Date(user.createdAt).toLocaleDateString('es-CR')}</td><td className="px-4 py-3">{userActions(user)}</td></tr>)}</tbody></table></div>
        {!loading && !result?.items.length && <div className="p-8 text-center"><Users className="mx-auto h-7 w-7 text-muted" /><p className="mt-2 text-sm text-muted">No se encontraron usuarios con estos filtros.</p></div>}
      </Card>
      {result && <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted"><span>{result.pagination.total.toLocaleString('es-CR')} usuarios · Página {result.pagination.page} de {Math.max(1, result.pagination.pages)}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Anterior</Button><Button size="sm" variant="outline" disabled={page >= result.pagination.pages || loading} onClick={() => setPage((value) => value + 1)}>Siguiente</Button></div></div>}
      <p className="mt-4 text-xs text-muted">No puedes cambiar tu propia cuenta. Siempre debe quedar al menos un administrador de plataforma activo.</p>
    </>}
    {pending && <AdminConfirmDialog title={pending.kind === 'role' ? 'Confirmar cambio de rol' : pending.user.isActive ? 'Suspender usuario' : 'Reactivar usuario'} description={pending.kind === 'role' ? `Se asignará ${pending.role.replaceAll('_', ' ')} a ${pending.user.name}. Sus sesiones actuales se cerrarán.` : pending.user.isActive ? `Se suspenderá ${pending.user.name} y se revocarán todas sus sesiones activas.` : `Se reactivará la cuenta de ${pending.user.name}.`} confirmLabel={pending.kind === 'role' ? 'Cambiar rol' : pending.user.isActive ? 'Suspender cuenta' : 'Reactivar cuenta'} busy={busy} onConfirm={() => void confirmAction()} onCancel={() => setPending(null)} />}
  </>;
};
