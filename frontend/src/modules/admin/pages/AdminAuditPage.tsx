import React, { useEffect, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { AdminError, AdminLoading, AdminPageHeader } from '../components/AdminStates';

type AuditRecord = { id: string; actorUserId?: string | null; organizationId?: string | null; vehicleId?: string | null; action: string; entityType: string; entityId: string; requestId?: string | null; createdAt: string };
export const AdminAuditPage: React.FC = () => {
  const [items, setItems] = useState<AuditRecord[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { apiClient<{ auditLogs: AuditRecord[] }>('/governance/audit-logs', { params: { limit: 100 } }).then(({ auditLogs }) => setItems(auditLogs)).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'No se pudieron consultar las bitácoras.')); }, []);
  return <><AdminPageHeader title="Bitácora de auditoría" description="Eventos recientes de sólo lectura con actor y recurso minimizados. No se muestran IP, metadatos arbitrarios, secretos ni datos de evidencia." />{error ? <AdminError message={error} /> : !items ? <AdminLoading /> : <Card className="overflow-hidden p-0"><div className="divide-y divide-line">{items.map((item) => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="flex min-w-0 items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary"><ClipboardList className="h-4 w-4" /></span><div className="min-w-0"><p className="truncate font-semibold">{item.action.replaceAll('_', ' ')} · {item.entityType}</p><p className="break-all text-xs text-muted">Recurso {item.entityId}{item.actorUserId ? ` · Actor ${item.actorUserId}` : ''}{item.organizationId ? ` · Organización ${item.organizationId}` : ''}</p></div></div><div className="flex items-center gap-3"><Badge variant="outline">{item.requestId ? `Req. ${item.requestId}` : 'Sin correlación'}</Badge><time className="text-xs text-muted">{new Date(item.createdAt).toLocaleString('es-CR')}</time></div></article>)}{!items.length && <div className="p-8 text-center text-sm text-muted">No hay eventos registrados.</div>}</div></Card>}</>;
};
