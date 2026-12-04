import React, { useEffect, useState } from 'react';
import { apiClient } from '../../lib/api-client';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';

type Organization = { id: string; name: string; type: string };
type Membership = { organization: Organization };
type WorkshopResult = {
  organization: string;
  count: number;
  openCount: number;
  overdueReviewCount: number;
  sampleCount: number;
  truncated: boolean;
  orders: Array<{ id: string; reference: string; title: string; status: string; openedAt: string; ageDays: number; overdueForReview: boolean }>;
};

export const WorkshopOperationsAgent: React.FC<{ demo: boolean }> = ({ demo }) => {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState('');
  const [result, setResult] = useState<WorkshopResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (demo) return;
    let active = true;
    apiClient<{ memberships: Membership[] }>('/organizations/me').then(({ memberships }) => {
      if (!active) return;
      const available = memberships.map((membership) => membership.organization).filter((organization) => organization.type === 'WORKSHOP');
      setOrganizations(available);
      if (available.length === 1) setOrganizationId(available[0].id);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los talleres autorizados.');
    });
    return () => { active = false; };
  }, [demo]);

  const run = async () => {
    if (!organizationId || loading) return;
    setError(''); setResult(null); setLoading(true);
    try {
      setResult(await apiClient<WorkshopResult>('/ai/agents/AG-07/execute', { method: 'POST', body: JSON.stringify({ organizationId }) }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo consultar el taller autorizado.');
    } finally { setLoading(false); }
  };

  return <section className="max-w-3xl space-y-4 rounded-2xl border border-line bg-white p-6 shadow-automotive">
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-primary-700">AG-07 · Operaciones del taller</p>
      <h2 className="mt-2 text-xl font-bold text-ink">Revisar órdenes abiertas</h2>
      <p className="mt-2 text-sm leading-6 text-muted">Resume órdenes y señala las que llevan más de siete días abiertas para revisión. No cambia estados ni asignaciones.</p>
    </div>
    {demo ? <p className="rounded-xl bg-primary-50 p-4 text-sm text-ink">Disponible con una sesión real y membresía activa del taller; no genera resultados simulados.</p> : <>
      {organizations.length > 1 && <Select label="Taller autorizado" value={organizationId} onChange={(event) => { setOrganizationId(event.target.value); setResult(null); }} placeholder="Seleccioná un taller" disabled={loading} required options={organizations.map((organization) => ({ value: organization.id, label: organization.name }))} />}
      {!organizations.length && !error && <p className="text-sm text-muted">No hay una membresía activa de taller disponible en esta cuenta.</p>}
      {organizations.length === 1 && <p className="text-sm text-muted">Taller autorizado: <strong>{organizations[0].name}</strong></p>}
      <Button type="button" onClick={() => void run()} disabled={!organizationId || loading} isLoading={loading}>Consultar órdenes del taller</Button>
    </>}
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {result && <div role="status" className="space-y-3 rounded-xl border border-line bg-carbon p-4 text-sm text-ink">
      <p className="font-semibold">{result.organization}</p>
      <dl className="grid gap-2 sm:grid-cols-3">{[['Órdenes totales', result.count], ['Abiertas', result.openCount], ['Abiertas más de 7 días', result.overdueReviewCount]].map(([label, count]) => <div key={String(label)} className="rounded-lg border border-line bg-white p-3"><dt className="text-xs text-muted">{label}</dt><dd className="font-bold">{count}</dd></div>)}</dl>
      {result.truncated && <p className="text-xs text-muted">La lista muestra las {result.sampleCount} órdenes más antiguas; los conteos incluyen todas las órdenes del taller.</p>}
      {!!result.orders.length && <ul className="space-y-2">{result.orders.map((order) => <li key={order.id} className="rounded-lg border border-line bg-white p-3"><span className="font-semibold">{order.reference} · {order.title}</span><span className="mt-1 block text-xs text-muted">{order.status} · abierta hace {order.ageDays} días{order.overdueForReview ? ' · requiere revisión' : ''}</span></li>)}</ul>}
      <p className="text-xs text-muted">Se muestran únicamente datos de la organización autorizada. El indicador de antigüedad recomienda revisar la orden; no significa que esté vencida.</p>
    </div>}
  </section>;
};
