import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileText, LockKeyhole, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useToast } from '../hooks/useToast';
import { PrivacyConsent, PrivacyDocument, PrivacyRequest, privacyService } from '../services/privacyService';

const statusLabels: Record<string, string> = {
  RECEIVED: 'Recibida', IDENTITY_PENDING: 'Verificación pendiente', UNDER_REVIEW: 'En revisión',
  APPROVED: 'Aprobada para tratamiento', PROCESSING: 'En tratamiento', COMPLETED: 'Completada',
  REJECTED: 'Rechazada', FAILED: 'Error de procesamiento', CANCELLED: 'Cancelada',
};
const docLabel: Record<PrivacyDocument['type'], string> = { PRIVACY_POLICY: 'Política de privacidad', TERMS: 'Términos y condiciones', NOTICE: 'Aviso de privacidad' };

export function PrivacyCenterPage() {
  const [params] = useSearchParams();
  const deletionIntent = params.get('request') === 'deletion';
  const requestHeading = useRef<HTMLHeadingElement>(null);
  const { success, error: toastError } = useToast();
  const [documents, setDocuments] = useState<PrivacyDocument[]>([]);
  const [consents, setConsents] = useState<PrivacyConsent[]>([]);
  const [requests, setRequests] = useState<PrivacyRequest[]>([]);
  const [busy, setBusy] = useState(false);
  const [pageError, setPageError] = useState('');
  const [type, setType] = useState<PrivacyRequest['type']>(deletionIntent ? 'DELETION' : 'ACCESS');
  const [scope, setScope] = useState(deletionIntent ? 'ACCOUNT' : 'PROFILE');
  const [description, setDescription] = useState(deletionIntent ? 'Solicito la eliminación de mi cuenta y la revisión de los datos asociados.' : '');
  const [requestedCorrection, setRequestedCorrection] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [formError, setFormError] = useState('');
  const [receipt, setReceipt] = useState<PrivacyRequest | null>(null);
  const pendingDeletion = requests.find((request) => request.type === 'DELETION' && request.scope === 'ACCOUNT' && ['UNDER_REVIEW', 'APPROVED', 'PROCESSING'].includes(request.status));
  const notice = useMemo(() => documents.find((document) => document.type === 'NOTICE'), [documents]);

  const load = useCallback(async () => {
    setPageError('');
    try {
      const [documentResult, consentResult, requestResult] = await Promise.all([
        privacyService.documents(), privacyService.consents(), privacyService.requests(),
      ]);
      setDocuments(documentResult.documents);
      setConsents(consentResult.consents);
      setRequests(requestResult.requests);
    } catch (error) {
      setPageError(error instanceof Error ? error.message : 'No se pudo cargar el centro de privacidad.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!deletionIntent) return;
    setType('DELETION'); setScope('ACCOUNT');
    setDescription((current) => current || 'Solicito la eliminación de mi cuenta y la revisión de los datos asociados.');
    requestHeading.current?.focus();
  }, [deletionIntent]);

  const latestConsent = (purpose: PrivacyConsent['purpose']) => consents.find((consent) => consent.purpose === purpose)?.status === 'GRANTED';
  const changeConsent = async (purpose: PrivacyConsent['purpose'], granted: boolean) => {
    if (!notice) return;
    setBusy(true);
    try {
      await privacyService.setConsent({ purpose, documentId: notice.id, granted });
      await load();
      success('Preferencia actualizada', granted ? 'La autorización opcional quedó registrada.' : 'La revocación quedó registrada.');
    } catch (error) { toastError('No se pudo actualizar', error instanceof Error ? error.message : 'Inténtalo de nuevo.'); }
    finally { setBusy(false); }
  };

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || (type === 'DELETION' && pendingDeletion)) return;
    setFormError(''); setReceipt(null);
    setBusy(true);
    try {
      const created = await privacyService.createRequest({ type, scope: type === 'DELETION' ? 'ACCOUNT' : scope, description, requestedCorrection: type === 'RECTIFICATION' ? requestedCorrection : undefined, password, confirmation: type === 'DELETION' ? confirmation : undefined });
      if (!created?.request?.id || !created.request.status) throw new Error('El servidor no confirmó la solicitud. Consultá su estado antes de reintentar.');
      setRequests((current) => [created.request, ...current.filter((request) => request.id !== created.request.id)]);
      setReceipt(created.request);
      setDescription(''); setRequestedCorrection(''); setPassword(''); setConfirmation('');
      success('Solicitud registrada', `Código ${created.request.id}. El sistema no ejecutó una eliminación.`);
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
      setFormError(code === 'REAUTHENTICATION_FAILED' ? 'La contraseña actual no es correcta. Verificala para enviar la solicitud.' : error instanceof Error ? error.message : 'No se pudo registrar la solicitud. Inténtalo de nuevo.');
    }
    finally { setPassword(''); setBusy(false); }
  };

  const downloadExport = async (request: PrivacyRequest) => {
    try {
      const blob = await privacyService.exportData(request.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = `engrain-datos-personales-${request.id}.json`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      await privacyService.acknowledgeExport(request.id);
      success('Exportación descargada', 'La entrega se confirmó y la solicitud quedó completada.');
      await load();
    } catch (error) { toastError('Exportación no disponible', error instanceof Error ? error.message : 'La solicitud debe estar aprobada.'); }
  };

  return <main className="mx-auto max-w-4xl space-y-6 px-1 pb-8">
    <header><p className="text-xs font-semibold uppercase tracking-[.18em] text-primary-700">Mi cuenta · Datos personales</p><h1 className="mt-2 text-3xl font-bold text-ink">Privacidad y datos personales</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-muted">Consulta los documentos publicados, tus preferencias opcionales y el estado de solicitudes. La plataforma no elimina datos automáticamente al recibir una solicitud.</p></header>
    {pageError && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">{pageError}</div>}

    <section className="space-y-3 rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><FileText size={19}/> Documentos vigentes</h2>
      <nav aria-label="Documentos legales" className="flex flex-wrap gap-4 text-sm font-semibold"><Link className="text-primary-800 underline" to="/legal/privacy">Ver política de privacidad</Link><Link className="text-primary-800 underline" to="/legal/terms">Ver términos y condiciones</Link></nav>
      {documents.length === 0 ? <p className="rounded-xl bg-primary-50 p-4 text-sm leading-6 text-ink">Todavía no hay documentos legales publicados. Por eso no mostramos una aceptación ni un consentimiento ficticios. La persona responsable debe revisar y publicar las versiones aprobadas.</p> : documents.map((document) => <details key={document.id} className="rounded-xl border border-line p-4"><summary className="cursor-pointer font-semibold text-ink">{docLabel[document.type]} · v{document.version}</summary><div className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted">{document.content}</div><p className="mt-3 text-xs text-muted">Hash SHA-256: {document.contentSha256}</p></details>)}
    </section>

    <section className="space-y-3 rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-semibold text-ink"><ShieldCheck size={19}/> Preferencias opcionales</h2>
      {!notice ? <p className="text-sm text-muted">No hay un aviso vigente que permita registrar preferencias opcionales.</p> : (['MARKETING_EMAILS', 'PRODUCT_ANALYTICS'] as const).map((purpose) => <label key={purpose} className="flex items-center justify-between gap-4 border-t border-line py-3 text-sm text-ink"><span>{purpose === 'MARKETING_EMAILS' ? 'Recibir comunicaciones promocionales' : 'Permitir analítica opcional del producto'}</span><input type="checkbox" checked={latestConsent(purpose)} disabled={busy} onChange={(event) => void changeConsent(purpose, event.target.checked)} aria-label={purpose === 'MARKETING_EMAILS' ? 'Comunicaciones promocionales' : 'Analítica opcional'}/></label>)}
      {consents.length > 0 && <p className="text-xs text-muted">Cada cambio queda como un evento nuevo; el historial anterior no se sobrescribe.</p>}
    </section>

    <section id="privacy-request-form" className="scroll-mt-24 rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h2 ref={requestHeading} tabIndex={-1} className="flex items-center gap-2 text-lg font-semibold text-ink"><LockKeyhole size={19}/> {type === 'DELETION' ? 'Solicitar eliminación de mi cuenta' : 'Solicitar acceso, rectificación o eliminación'}</h2>
      <p className="mt-2 text-sm leading-6 text-muted">La solicitud requiere confirmar tu contraseña. Un administrador revisará el alcance. Una solicitud de eliminación no borra vehículos, órdenes, documentos ni historiales de forma automática.</p>
      {receipt && <div role="status" className="mt-4 rounded-xl border border-primary-200 bg-primary-50 p-4 text-sm text-ink">Solicitud registrada · {statusLabels[receipt.status] ?? receipt.status}. Código: <strong className="break-all">{receipt.id}</strong>. Podés consultar su seguimiento en Mis solicitudes.</div>}
      {type === 'DELETION' && pendingDeletion && <p className="mt-4 text-sm text-ink">Ya tenés una solicitud de eliminación en curso. <a href="#my-privacy-requests" className="font-semibold text-primary-700 underline">Ver estado de mi solicitud</a>.</p>}
      <form className="mt-4 space-y-4" onSubmit={(event) => void submitRequest(event)}>
        <label className="block text-sm font-medium text-ink">Tipo de solicitud<select className="mt-1 w-full rounded-xl border border-line bg-white p-3" value={type} disabled={busy} onChange={(event) => { const next = event.target.value as PrivacyRequest['type']; setType(next); setScope(next === 'DELETION' ? 'ACCOUNT' : 'PROFILE'); setPassword(''); setConfirmation(''); setFormError(''); setReceipt(null); }}><option value="ACCESS">Acceder a mis datos</option><option value="RECTIFICATION">Rectificar información</option><option value="DELETION">Solicitar eliminación de cuenta</option></select></label>
        {type === 'DELETION' ? <p className="text-sm text-muted">Alcance: tu cuenta y los datos asociados, sujetos a revisión de conservación y relaciones con terceros.</p> : <label className="block text-sm font-medium text-ink">Categoría<select className="mt-1 w-full rounded-xl border border-line bg-white p-3" value={scope} onChange={(event) => setScope(event.target.value)}><option value="PROFILE">Perfil</option><option value="VEHICLES">Vehículos</option><option value="MAINTENANCE">Mantenimientos</option><option value="WORK_ORDERS">Órdenes de trabajo</option><option value="DOCUMENTS">Documentos</option><option value="CONSENTS">Consentimientos</option><option value="ACCOUNT">Cuenta</option><option value="OTHER">Otra categoría</option></select></label>}
        <label className="block text-sm font-medium text-ink">Describe qué solicitas<textarea required minLength={8} maxLength={2000} rows={3} className="mt-1 w-full rounded-xl border border-line bg-white p-3" value={description} onChange={(event) => setDescription(event.target.value)}/></label>
        {type === 'RECTIFICATION' && <label className="block text-sm font-medium text-ink">Corrección propuesta<textarea required minLength={3} maxLength={2000} rows={2} className="mt-1 w-full rounded-xl border border-line bg-white p-3" value={requestedCorrection} onChange={(event) => setRequestedCorrection(event.target.value)}/></label>}
        {type === 'DELETION' && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950"><p className="flex items-center gap-2 font-semibold"><Trash2 size={17}/> La solicitud no elimina información automáticamente.</p><p className="mt-1">Los historiales y documentos vinculados a talleres u otras personas requieren revisión de dependencias y reglas de conservación.</p><Input label="Escribe SOLICITAR ELIMINACIÓN" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} autoComplete="off"/></div>}
        <Input label="Contraseña actual para verificar identidad" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required/>
        {formError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{formError}</p>}
        <Button type="submit" isLoading={busy} disabled={type === 'DELETION' && (confirmation !== 'SOLICITAR ELIMINACIÓN' || !password || Boolean(pendingDeletion))}>Registrar solicitud</Button>
      </form>
    </section>

    <section id="my-privacy-requests" className="scroll-mt-24 rounded-2xl border border-line bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-ink">Mis solicitudes</h2>
      {requests.length === 0 ? <p className="mt-3 text-sm text-muted">No tienes solicitudes registradas.</p> : <ul className="mt-3 divide-y divide-line">{requests.map((request) => <li key={request.id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-ink">{request.type === 'ACCESS' ? 'Acceso' : request.type === 'RECTIFICATION' ? 'Rectificación' : 'Eliminación'} · {request.scope}</strong><span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-800">{statusLabels[request.status] ?? request.status}</span></div><p className="mt-1 text-xs text-muted">Código {request.id} · {new Date(request.createdAt).toLocaleString()}</p>{request.resolutionReason && <p className="mt-2 text-sm text-muted">Resolución: {request.resolutionReason}</p>}{request.type === 'ACCESS' && request.status === 'APPROVED' && <Button type="button" size="sm" variant="outline" className="mt-3" onClick={() => void downloadExport(request)}>Descargar mis datos</Button>}</li>)}</ul>}
    </section>
  </main>;
}
