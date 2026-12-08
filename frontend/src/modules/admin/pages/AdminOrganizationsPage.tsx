import React, { useEffect, useState } from 'react';
import { Building2, Search, UsersRound } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Input } from '../../../components/ui/Input';
import { Select } from '../../../components/ui/Select';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { AdminError, AdminLoading, AdminPageHeader } from '../components/AdminStates';
import { AdminConfirmDialog } from '../components/AdminConfirmDialog';
import type { AdminOrganization, AdminOrganizationMember, PageResult } from '../types';

type MemberResult = { organizationType: string; items: AdminOrganizationMember[]; pagination: PageResult<AdminOrganizationMember>['pagination'] };
type MemberDraft = { role: string; status: string };
type PendingAction =
  | { kind: 'organization'; organization: AdminOrganization }
  | { kind: 'workshop'; organization: AdminOrganization }
  | { kind: 'member-role'; organization: AdminOrganization; member: AdminOrganizationMember; value: string }
  | { kind: 'member-status'; organization: AdminOrganization; member: AdminOrganizationMember; value: string };

export const AdminOrganizationsPage: React.FC = () => {
  const [result, setResult] = useState<PageResult<AdminOrganization> | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('WORKSHOP');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [expandedId, setExpandedId] = useState('');
  const [memberResults, setMemberResults] = useState<Record<string, MemberResult>>({});
  const [memberDrafts, setMemberDrafts] = useState<Record<string, MemberDraft>>({});
  const [memberLoading, setMemberLoading] = useState('');
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true); setError('');
      apiClient<PageResult<AdminOrganization>>('/admin/organizations', { params: { page, limit: 25, search: search.trim() || undefined, type: type || undefined } })
        .then((data) => { if (active) setResult(data); })
        .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron consultar las organizaciones.'); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [page, search, type, refreshKey]);

  const loadMembers = async (organization: AdminOrganization) => {
    setMemberLoading(organization.id); setError('');
    try {
      const data = await apiClient<MemberResult>(`/admin/organizations/${encodeURIComponent(organization.id)}/members`, { params: { page: 1, limit: 100 } });
      setMemberResults((current) => ({ ...current, [organization.id]: data }));
      setMemberDrafts((current) => ({ ...current, ...Object.fromEntries(data.items.map((member) => [member.id, { role: member.role, status: member.status }])) }));
      setExpandedId(organization.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudieron consultar los miembros.'); }
    finally { setMemberLoading(''); }
  };

  const confirmAction = async () => {
    if (!pending) return;
    setBusy(true); setError('');
    try {
      if (pending.kind === 'organization' || pending.kind === 'workshop') {
        const body = pending.kind === 'organization'
          ? { isActive: !pending.organization.isActive }
          : { workshopIsActive: !pending.organization.workshop?.isActive };
        await apiClient(`/admin/organizations/${encodeURIComponent(pending.organization.id)}`, { method: 'PATCH', body: JSON.stringify(body) });
      } else {
        const body = pending.kind === 'member-role' ? { role: pending.value } : { status: pending.value };
        await apiClient(`/admin/organizations/${encodeURIComponent(pending.organization.id)}/members/${encodeURIComponent(pending.member.id)}`, { method: 'PATCH', body: JSON.stringify(body) });
      }
      setPending(null);
      setRefreshKey((value) => value + 1);
      if (pending.kind === 'member-role' || pending.kind === 'member-status') await loadMembers(pending.organization);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo aplicar el cambio administrativo.');
      setPending(null);
    } finally { setBusy(false); }
  };

  const membershipRoles = (organizationType: string) => organizationType === 'WORKSHOP' ? ['WORKSHOP_ADMIN', 'MECHANIC'] : organizationType === 'DEALERSHIP' ? ['DEALERSHIP_ADMIN', 'SALES_AGENT'] : [];

  const renderMembers = (organization: AdminOrganization) => {
    const data = memberResults[organization.id];
    if (memberLoading === organization.id) return <p role="status" className="p-4 text-sm text-muted">Cargando miembros…</p>;
    if (!data) return null;
    const roles = membershipRoles(data.organizationType);
    return <div className="border-t border-line bg-primary-50/50 p-4">
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><UsersRound className="h-4 w-4" />Miembros ({data.pagination.total})</div>
      <div className="space-y-2">{data.items.map((member) => {
        const draft = memberDrafts[member.id] ?? { role: member.role, status: member.status };
        const roleChoices = roles.filter((value) => value === member.role || value === member.user.role);
        return <div key={member.id} className="grid gap-3 rounded-xl border border-line bg-white p-3 md:grid-cols-[minmax(180px,1fr)_190px_160px_auto] md:items-center">
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{member.user.name}</p><p className="break-all text-xs text-muted">{member.user.email}{!member.user.isActive ? ' · Cuenta suspendida' : ''}</p></div>
          {member.user.role === 'SUPER_ADMIN' ? <span className="text-xs text-muted">Administrador de plataforma</span> : roleChoices.length > 0 ? <select aria-label={`Rol de ${member.user.name}`} className="min-h-9 rounded-lg border border-line bg-white px-2 text-xs text-ink" value={draft.role} onChange={(event) => setMemberDrafts((current) => ({ ...current, [member.id]: { ...draft, role: event.target.value } }))}>{roleChoices.map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select> : <span className="text-xs text-muted">Cambia primero el rol global</span>}
          <select aria-label={`Estado de ${member.user.name}`} className="min-h-9 rounded-lg border border-line bg-white px-2 text-xs text-ink" value={draft.status} onChange={(event) => setMemberDrafts((current) => ({ ...current, [member.id]: { ...draft, status: event.target.value } }))}>{['ACTIVE', 'INVITED', 'SUSPENDED'].map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}</select>
          <div className="flex flex-wrap gap-2">{draft.role !== member.role && <Button size="sm" onClick={() => setPending({ kind: 'member-role', organization, member, value: draft.role })}>Guardar rol</Button>}{draft.status !== member.status && <Button size="sm" variant={draft.status === 'SUSPENDED' ? 'danger' : 'outline'} onClick={() => setPending({ kind: 'member-status', organization, member, value: draft.status })}>Guardar estado</Button>}</div>
        </div>;
      })}</div>
      {data.pagination.total > data.items.length && <p className="mt-3 text-xs text-muted">Se muestran los primeros {data.items.length} miembros. Usa los filtros de organizaciones para acotar el listado.</p>}
      {roles.length === 0 && <p className="mt-2 text-xs text-muted">Las organizaciones de plataforma no admiten membresías administrativas.</p>}
    </div>;
  };

  return <>
    <AdminPageHeader title="Talleres y organizaciones" description="Gestiona el estado de organizaciones, perfiles de taller y membresías. Cada cambio queda registrado en la bitácora administrativa." />
    <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]"><Input aria-label="Buscar organizaciones" placeholder="Buscar por nombre o correo" leftIcon={<Search className="h-4 w-4" />} value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} /><Select aria-label="Filtrar tipo" value={type} onChange={(event) => { setPage(1); setType(event.target.value); }} options={[{ value: 'WORKSHOP', label: 'Talleres' }, { value: 'DEALERSHIP', label: 'Distribuidoras' }, { value: 'PLATFORM', label: 'Plataforma' }, { value: '', label: 'Todos los tipos' }]} /></div>
    {error && <div className="mb-4"><AdminError message={error} /></div>}
    {loading && !result ? <AdminLoading /> : <>
      <Card className="overflow-hidden p-0"><div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm"><thead className="bg-primary-50 text-xs uppercase tracking-wide text-primary-900"><tr><th className="px-4 py-3">Organización</th><th className="px-4 py-3">Tipo</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3">Miembros</th><th className="px-4 py-3">Órdenes</th><th className="px-4 py-3">Mantenimientos</th><th className="px-4 py-3">Acciones</th></tr></thead><tbody className="divide-y divide-line">{result?.items.map((item) => <React.Fragment key={item.id}><tr><td className="px-4 py-3"><p className="font-semibold">{item.workshop?.name || item.name}</p><p className="text-xs text-muted">{item.type.replaceAll('_', ' ')} · ID {item.id}</p></td><td className="px-4 py-3">{item.type.replaceAll('_', ' ')}</td><td className="px-4 py-3"><div className="flex flex-col items-start gap-1"><Badge variant={item.isActive ? 'success' : 'warning'}>{item.isActive ? 'Organización activa' : 'Organización inactiva'}</Badge>{item.workshop && <Badge variant={item.workshop.isActive ? 'success' : 'warning'}>{item.workshop.isActive ? 'Taller habilitado' : 'Taller inactivo'}</Badge>}</div></td><td className="px-4 py-3 tabular-nums">{item._count.members}</td><td className="px-4 py-3 tabular-nums">{item._count.workOrders}</td><td className="px-4 py-3 tabular-nums">{item._count.maintenanceRecords}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={memberLoading === item.id} onClick={() => expandedId === item.id ? setExpandedId('') : void loadMembers(item)}>Miembros</Button><Button size="sm" variant={item.isActive ? 'danger' : 'success'} onClick={() => setPending({ kind: 'organization', organization: item })}>{item.isActive ? 'Desactivar' : 'Activar'}</Button>{item.workshop && <Button size="sm" variant="outline" onClick={() => setPending({ kind: 'workshop', organization: item })}>{item.workshop.isActive ? 'Deshabilitar taller' : 'Habilitar taller'}</Button>}</div></td></tr>{expandedId === item.id && <tr><td colSpan={7} className="p-0">{renderMembers(item)}</td></tr>}</React.Fragment>)}</tbody></table></div>
        {!loading && !result?.items.length && <div className="p-8 text-center"><Building2 className="mx-auto h-7 w-7 text-muted" /><p className="mt-2 text-sm text-muted">No hay organizaciones con estos filtros.</p></div>}
      </Card>
      {result && <div className="mt-3 flex items-center justify-between text-xs text-muted"><span>{result.pagination.total} organizaciones · Página {page} de {Math.max(1, result.pagination.pages)}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Anterior</Button><Button size="sm" variant="outline" disabled={page >= result.pagination.pages || loading} onClick={() => setPage((value) => value + 1)}>Siguiente</Button></div></div>}
    </>}
    {pending && <AdminConfirmDialog title={pending.kind === 'organization' ? (pending.organization.isActive ? 'Desactivar organización' : 'Activar organización') : pending.kind === 'workshop' ? (pending.organization.workshop?.isActive ? 'Deshabilitar perfil de taller' : 'Habilitar perfil de taller') : pending.kind === 'member-role' ? 'Cambiar rol de membresía' : 'Cambiar estado de membresía'} description={pending.kind === 'organization' ? `${pending.organization.isActive ? 'Se bloqueará el acceso operativo' : 'Se restablecerá el acceso operativo'} para ${pending.organization.name}.` : pending.kind === 'workshop' ? `${pending.organization.workshop?.isActive ? 'Se deshabilitará' : 'Se habilitará'} el perfil de taller de ${pending.organization.name}.` : pending.kind === 'member-role' ? `El miembro ${pending.member.user.name} pasará a tener el rol ${pending.value.replaceAll('_', ' ')} en ${pending.organization.name}.` : `La membresía de ${pending.member.user.name} cambiará a ${pending.value.toLowerCase()} en ${pending.organization.name}.` } confirmLabel="Confirmar cambio" busy={busy} onConfirm={() => void confirmAction()} onCancel={() => setPending(null)} />}
  </>;
};
