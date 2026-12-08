import React, { useEffect, useState } from 'react';
import { FileCheck2, ShieldCheck } from 'lucide-react';
import { apiClient } from '../../../lib/api-client';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { AdminError, AdminLoading, AdminPageHeader } from '../components/AdminStates';

type GovernanceData = { models: Array<Record<string, unknown>>; risks: Array<Record<string, unknown>>; inventory: Array<Record<string, unknown>>; policies: Array<Record<string, unknown>>; reviews: Array<Record<string, unknown>> };
const str = (value: unknown) => typeof value === 'string' ? value : '—';

export const AdminGovernancePage: React.FC = () => {
  const [data, setData] = useState<GovernanceData | null>(null);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [pendingModel, setPendingModel] = useState<{ model: Record<string, unknown>; status: 'ACTIVE' | 'SUSPENDED' } | null>(null);
  const [rationale, setRationale] = useState('');
  const [externalReviewConfirmed, setExternalReviewConfirmed] = useState(false);
  const [savingModel, setSavingModel] = useState(false);
  const [modelActionError, setModelActionError] = useState('');
  useEffect(() => { Promise.all([
    apiClient<{ models: GovernanceData['models'] }>('/governance/models').then((x) => x.models),
    apiClient<{ risks: GovernanceData['risks'] }>('/governance/risks', { params: { limit: 100 } }).then((x) => x.risks),
    apiClient<{ inventory: GovernanceData['inventory'] }>('/governance/data-inventory').then((x) => x.inventory),
    apiClient<{ policies: GovernanceData['policies'] }>('/governance/policies').then((x) => x.policies),
    apiClient<{ humanReviews: GovernanceData['reviews'] }>('/governance/human-reviews', { params: { limit: 25 } }).then((x) => x.humanReviews)
  ]).then(([models, risks, inventory, policies, reviews]) => setData({ models, risks, inventory, policies, reviews })).catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'No se pudo consultar el centro de gobernanza.')); }, [refreshKey]);

  const saveModelApproval = async () => {
    if (!pendingModel || rationale.trim().length < 10 || (pendingModel.status === 'ACTIVE' && !externalReviewConfirmed)) return;
    setSavingModel(true);
    setModelActionError('');
    try {
      await apiClient(`/governance/models/${encodeURIComponent(str(pendingModel.model.id))}/approval`, {
        method: 'POST',
        body: JSON.stringify({ status: pendingModel.status, rationale: rationale.trim(), externalReviewConfirmed: pendingModel.status === 'ACTIVE' && externalReviewConfirmed })
      });
      setPendingModel(null);
      setRationale('');
      setExternalReviewConfirmed(false);
      setRefreshKey((value) => value + 1);
    } catch (cause) {
      setModelActionError(cause instanceof Error ? cause.message : 'No se pudo actualizar la aprobación del modelo.');
    } finally {
      setSavingModel(false);
    }
  };

  return <>
    <AdminPageHeader title="Gobernanza y privacidad" description="Consulta las políticas, modelos aprobados, inventario de datos, riesgos y revisiones humanas registrados en el backend." />
    {error ? <AdminError message={error} /> : !data ? <AdminLoading /> : <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Count label="Políticas" value={data.policies.length} /><Count label="Modelos registrados" value={data.models.length} /><Count label="Riesgos documentados" value={data.risks.length} /><Count label="Revisiones humanas" value={data.reviews.length} /></div>
      <section><h2 className="mb-3 text-lg font-bold">Políticas y versiones</h2><div className="grid gap-3 lg:grid-cols-2">{data.policies.map((policy, index) => <Card key={str(policy.id) || index}><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{str(policy.title)}</h3><p className="mt-1 text-xs font-mono text-muted">{str(policy.policyKey)} · v{str(policy.version)}</p></div><Badge variant={policy.status === 'ACTIVE' ? 'success' : 'outline'}>{str(policy.status)}</Badge></div><p className="mt-3 line-clamp-4 whitespace-pre-wrap text-sm text-muted">{str(policy.content)}</p><p className="mt-3 text-xs text-muted">Vigente desde: {policy.effectiveAt ? new Date(String(policy.effectiveAt)).toLocaleDateString('es-CR') : 'No indicada'}</p></Card>)}</div></section>
      <section><h2 className="mb-3 text-lg font-bold">Registro de modelos IA</h2><p className="mb-3 text-sm text-muted">Activar un modelo externo habilita llamadas a ese proveedor cuando también estén configuradas las variables del servidor. La aprobación se registra con responsable y justificación.</p><Card className="overflow-hidden p-0"><div className="divide-y divide-line">{data.models.map((model, index) => <div key={str(model.id) || index} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="min-w-0"><p className="font-semibold">{str(model.provider)} · {str(model.modelIdentifier)}</p><p className="text-xs text-muted">Versión {str(model.version)} · {str(model.purpose)}</p><p className="mt-1 text-xs text-muted">Procesamiento externo: {model.externalProcessing ? 'Sí' : 'No declarado como externo'}</p></div><div className="flex flex-wrap items-center gap-2"><Badge variant={model.status === 'ACTIVE' ? 'success' : model.status === 'PENDING_REVIEW' ? 'warning' : 'outline'}>{str(model.status)}</Badge>{model.externalProcessing === true && <Button size="sm" variant={model.status === 'ACTIVE' ? 'outline' : 'primary'} onClick={() => { setModelActionError(''); setRationale(''); setExternalReviewConfirmed(false); setPendingModel({ model, status: model.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }); }}>{model.status === 'ACTIVE' ? 'Suspender' : 'Revisar y activar'}</Button>}</div></div>)}{!data.models.length && <p className="p-5 text-sm text-muted">Sin modelos registrados.</p>}</div></Card></section>
      <div className="grid gap-5 xl:grid-cols-2"><section><h2 className="mb-3 text-lg font-bold">Inventario de datos</h2><div className="space-y-2">{data.inventory.map((asset, index) => <Card key={str(asset.id) || index}><div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{str(asset.name)}</p><p className="text-xs text-muted">{str(asset.assetKey)} · {str(asset.classification)}</p></div><Badge variant="outline">{str(asset.storageLocation)}</Badge></div><p className="mt-2 text-xs leading-5 text-muted">{str(asset.purpose)}</p><p className="mt-2 text-xs text-muted">Retención: {str(asset.retentionNote)}</p></Card>)}</div></section><section><h2 className="mb-3 text-lg font-bold">Registro de riesgos</h2><div className="space-y-2">{data.risks.map((risk, index) => <Card key={str(risk.id) || index}><div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{str(risk.code)} · {str(risk.title)}</p><p className="mt-1 text-xs text-muted">{str(risk.category)} · Revisión {risk.reviewDueAt ? new Date(String(risk.reviewDueAt)).toLocaleDateString('es-CR') : 'sin fecha'}</p></div><Badge variant={risk.severity === 'CRITICAL' || risk.severity === 'HIGH' ? 'warning' : 'outline'}>{str(risk.severity)} · {str(risk.status)}</Badge></div><p className="mt-2 text-sm text-muted">{str(risk.description)}</p></Card>)}</div></section></div>
      <div className="flex items-start gap-2 rounded-xl border border-primary-100 bg-primary-50 p-4 text-xs leading-5 text-primary-950"><FileCheck2 className="mt-0.5 h-4 w-4 shrink-0" />No hay flujo de solicitudes de eliminación ni de gestión de consentimientos expuesto por estos endpoints. Esta vista no inicia borrados ni modifica políticas históricas.</div>
    </div>}
    {pendingModel && <div className="fixed inset-0 z-50 grid place-items-center bg-carbon/70 p-4"><section role="dialog" aria-modal="true" aria-labelledby="model-approval-title" className="w-full max-w-lg space-y-4 rounded-2xl border border-line bg-white p-5 shadow-2xl"><div><h2 id="model-approval-title" className="text-lg font-bold">{pendingModel.status === 'ACTIVE' ? 'Revisar y activar modelo' : 'Suspender modelo'}</h2><p className="mt-1 text-sm text-muted">{str(pendingModel.model.provider)} · {str(pendingModel.model.modelIdentifier)} · {str(pendingModel.model.version)}</p></div><p className="text-sm leading-6 text-muted">La activación permite que el agente envíe únicamente el contexto técnico minimizado permitido al proveedor. No envía VIN, placas, nombres, correos, credenciales, evidencias ni documentos completos.</p><label className="block space-y-1.5"><span className="text-sm font-semibold">Justificación de la revisión</span><textarea className="min-h-24 w-full rounded-xl border border-line bg-white p-3 text-sm text-ink focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-200" value={rationale} onChange={(event) => setRationale(event.target.value)} minLength={10} maxLength={2000} required placeholder="Describe qué revisaste y por qué activas o suspendes el modelo." /></label>{pendingModel.status === 'ACTIVE' && <label className="flex items-start gap-2 text-sm leading-5"><input type="checkbox" className="mt-1" checked={externalReviewConfirmed} onChange={(event) => setExternalReviewConfirmed(event.target.checked)} /><span>Confirmo que revisé el proveedor externo, los datos minimizados enviados y las limitaciones del modelo.</span></label>}{modelActionError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{modelActionError}</p>}<div className="flex justify-end gap-2"><Button variant="outline" disabled={savingModel} onClick={() => setPendingModel(null)}>Cancelar</Button><Button variant={pendingModel.status === 'ACTIVE' ? 'primary' : 'danger'} isLoading={savingModel} disabled={rationale.trim().length < 10 || (pendingModel.status === 'ACTIVE' && !externalReviewConfirmed)} onClick={() => void saveModelApproval()}>{pendingModel.status === 'ACTIVE' ? 'Confirmar activación' : 'Confirmar suspensión'}</Button></div></section></div>}
  </>;
};

const Count = ({ label, value }: { label: string; value: number }) => <Card><div className="flex items-center justify-between gap-3"><div><p className="text-sm text-muted">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p></div><ShieldCheck className="h-5 w-5 text-primary" /></div></Card>;
