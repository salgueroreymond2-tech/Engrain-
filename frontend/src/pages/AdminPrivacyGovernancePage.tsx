import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { useToast } from '../hooks/useToast';
import { privacyService, type PrivacyRequest } from '../services/privacyService';
import type { PrivacyDocument, PrivacyDocumentAdmin } from '../services/privacyService';

type AdminRequest = PrivacyRequest & { subject: { id: string; name: string; email: string } | null };

export function AdminPrivacyGovernancePage() {
  const { user } = useAuth();
  const { success, error: toastError } = useToast();
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [rationales, setRationales] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState('');
  const [loadError, setLoadError] = useState('');
  const [documents, setDocuments] = useState<PrivacyDocumentAdmin[]>([]);
  const [documentType, setDocumentType] = useState<PrivacyDocument['type']>('PRIVACY_POLICY');
  const [documentVersion, setDocumentVersion] = useState('');
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentContent, setDocumentContent] = useState('');
  const [effectiveAt, setEffectiveAt] = useState(new Date().toISOString().slice(0, 10));
  const [publishRationale, setPublishRationale] = useState<Record<string, string>>({});
  const [legalReviewConfirmed, setLegalReviewConfirmed] = useState<Record<string, boolean>>({});
  const [discardingDocumentId, setDiscardingDocumentId] = useState('');
  const [impacts, setImpacts] = useState<Record<string, { generatedAt: string; counts: Record<string, number>; unresolvedCategories: string[] }>>({});

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const [data, legalDocs] = await Promise.all([privacyService.adminRequests(), privacyService.adminDocuments()]);
      setRequests(data.requests); setCounts(data.counts); setDocuments(legalDocs.documents);
    } catch (error) { setLoadError(error instanceof Error ? error.message : 'No se pudo cargar la cola.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (user?.role !== 'SUPER_ADMIN') return <Navigate to="/" replace/>;

  const review = async (request: AdminRequest, status: 'APPROVED' | 'REJECTED') => {
    const rationale = rationales[request.id]?.trim() ?? '';
    if (rationale.length < 10) { toastError('Falta fundamento', 'Escribe un motivo de al menos 10 caracteres.'); return; }
    setBusyId(request.id);
    try {
      await privacyService.reviewRequest(request.id, { status, rationale });
      success(status === 'APPROVED' ? 'Revisión registrada' : 'Solicitud rechazada', status === 'APPROVED' ? 'La aprobación no ejecuta ni elimina datos.' : 'El motivo quedó asociado a la solicitud.');
      await load();
    } catch (error) { toastError('No se pudo revisar', error instanceof Error ? error.message : 'Inténtalo de nuevo.'); }
    finally { setBusyId(''); }
  };

  const createDocumentDraft = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusyId('document');
    try {
      await privacyService.createDraft({ type: documentType, version: documentVersion.trim(), title: documentTitle.trim(), content: documentContent, effectiveAt: new Date(`${effectiveAt}T00:00:00`).toISOString() });
      setDocumentVersion(''); setDocumentTitle(''); setDocumentContent('');
      success('Borrador guardado', 'No se publicó ni se presentó como texto legal aprobado.');
      await load();
    } catch (error) { toastError('No se pudo guardar', error instanceof Error ? error.message : 'Verifica los datos del borrador.'); }
    finally { setBusyId(''); }
  };

  const publishDocument = async (document: PrivacyDocumentAdmin) => {
    if (!legalReviewConfirmed[document.id]) { toastError('Falta confirmar revisión', 'Confirma que el texto final fue revisado por la persona responsable.'); return; }
    const rationale = publishRationale[document.id]?.trim() ?? '';
    if (rationale.length < 10) { toastError('Falta fundamento', 'Registra quién revisó y qué aprobación se recibió.'); return; }
    setBusyId(document.id);
    try {
      await privacyService.publishDocument(document.id, { legalReviewConfirmed: true, rationale });
      success('Documento publicado', `Se publicó ${document.title}, versión ${document.version}.`);
      await load();
    } catch (error) { toastError('No se pudo publicar', error instanceof Error ? error.message : 'Inténtalo de nuevo.'); }
    finally { setBusyId(''); }
  };

  const discardDocument = async (document: PrivacyDocumentAdmin) => {
    setBusyId(document.id);
    try {
      await privacyService.discardDraft(document.id);
      setDiscardingDocumentId('');
      success('Borrador descartado', 'El documento no fue publicado y ya no aparece en la lista.');
      await load();
    } catch (error) { toastError('No se pudo descartar', error instanceof Error ? error.message : 'Inténtalo de nuevo.'); }
    finally { setBusyId(''); }
  };

  const analyzeDeletionImpact = async (request: AdminRequest) => {
    setBusyId(request.id);
    try {
      const result = await privacyService.deletionImpact(request.id);
      setImpacts((current) => ({ ...current, [request.id]: result.impact }));
      success('Análisis dry-run completado', 'Es de solo lectura; no modificó datos.');
    } catch (error) { toastError('No se pudo analizar', error instanceof Error ? error.message : 'No hay una cuenta disponible para analizar.'); }
    finally { setBusyId(''); }
  };

  return <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
    <header><p className="text-xs font-bold uppercase tracking-[.18em] text-primary-700">Administración · Gobernanza</p><h1 className="mt-2 text-3xl font-bold text-ink">Solicitudes de privacidad</h1><p className="mt-2 text-sm text-muted">Las decisiones quedan auditadas. Aprobar una solicitud no ejecuta por sí sola una supresión ni permite marcarla como completada.</p></header>
    <div className="grid gap-3 sm:grid-cols-3">{['RECEIVED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING', 'COMPLETED', 'REJECTED', 'FAILED'].map((status) => <div key={status} className="rounded-xl border border-line bg-white p-4"><p className="text-xs text-muted">{status.replaceAll('_', ' ')}</p><p className="mt-1 text-2xl font-bold text-ink">{counts[status] ?? 0}</p></div>)}</div>
    <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm">
      <div><h2 className="text-xl font-bold text-ink">Documentos legales versionados</h2><p className="mt-1 text-sm leading-6 text-muted">Usa texto aprobado por la persona responsable. Crear un borrador no lo activa; la publicación requiere confirmación y deja un hash inmutable de contenido.</p></div>
      <form onSubmit={(event) => void createDocumentDraft(event)} className="grid gap-3 md:grid-cols-2">
        <select aria-label="Tipo de documento" className="rounded-xl border border-line p-3" value={documentType} onChange={(event) => setDocumentType(event.target.value as PrivacyDocument['type'])}><option value="PRIVACY_POLICY">Política de privacidad</option><option value="TERMS">Términos y condiciones</option><option value="NOTICE">Aviso de finalidad opcional</option></select>
        <input aria-label="Versión" required minLength={1} maxLength={80} placeholder="Versión, por ejemplo 1.0" className="rounded-xl border border-line p-3" value={documentVersion} onChange={(event) => setDocumentVersion(event.target.value)}/>
        <input aria-label="Título" required minLength={3} maxLength={180} placeholder="Título del documento" className="rounded-xl border border-line p-3 md:col-span-2" value={documentTitle} onChange={(event) => setDocumentTitle(event.target.value)}/>
        <input aria-label="Fecha de vigencia" required type="date" className="rounded-xl border border-line p-3" value={effectiveAt} onChange={(event) => setEffectiveAt(event.target.value)}/>
        <textarea aria-label="Contenido legal" required minLength={100} maxLength={100000} rows={6} placeholder="Pega aquí el texto aprobado. No publiques un borrador jurídico." className="rounded-xl border border-line p-3 md:col-span-2" value={documentContent} onChange={(event) => setDocumentContent(event.target.value)}/>
        <Button type="submit" isLoading={busyId === 'document'}>Guardar borrador</Button>
      </form>
      <div className="space-y-3">{documents.map((document) => <article key={document.id} className="rounded-xl border border-line p-4"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm text-ink">{document.title} · v{document.version}</strong><span className="text-xs font-semibold text-primary-800">{document.status}</span></div><p className="mt-1 break-all text-xs text-muted">SHA-256: {document.contentSha256}</p><details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-primary-800">Revisar contenido</summary><div className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-primary-50 p-3 text-xs leading-5">{document.content}</div></details>{document.status === 'DRAFT' && <div className="mt-3 space-y-3"><label className="flex gap-2 text-xs leading-5 text-ink"><input type="checkbox" checked={Boolean(legalReviewConfirmed[document.id])} onChange={(event) => setLegalReviewConfirmed((current) => ({ ...current, [document.id]: event.target.checked }))}/>Confirmo que este texto definitivo fue revisado y aprobado por la persona responsable. Esta confirmación no constituye una certificación automática de cumplimiento legal.</label><textarea aria-label={`Fundamento de publicación ${document.version}`} minLength={10} maxLength={2000} rows={2} placeholder="Responsable y referencia de aprobación" className="w-full rounded-xl border border-line p-3 text-sm" value={publishRationale[document.id] ?? ''} onChange={(event) => setPublishRationale((current) => ({ ...current, [document.id]: event.target.value }))}/><div className="flex flex-wrap gap-2"><Button size="sm" isLoading={busyId === document.id} onClick={() => void publishDocument(document)}>Publicar versión</Button>{discardingDocumentId === document.id ? <div className="flex flex-wrap items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2"><span className="text-xs text-red-900">¿Descartar este borrador? No se podrá recuperar.</span><Button size="sm" variant="danger" isLoading={busyId === document.id} onClick={() => void discardDocument(document)}>Confirmar descarte</Button><Button size="sm" variant="outline" disabled={busyId === document.id} onClick={() => setDiscardingDocumentId('')}>Cancelar</Button></div> : <Button size="sm" variant="danger" disabled={Boolean(busyId)} onClick={() => setDiscardingDocumentId(document.id)}>Descartar borrador</Button>}</div></div>}</article>)}</div>
    </section>
    {loadError && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">{loadError}</div>}
    {loading ? <p role="status" className="text-sm text-muted">Cargando solicitudes…</p> : requests.length === 0 ? <div className="rounded-2xl border border-line bg-white p-8 text-center text-sm text-muted">No hay solicitudes registradas.</div> : <section className="space-y-4">{requests.map((request) => <article key={request.id} className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-sm"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold text-ink">{request.type} · {request.scope}</h2><p className="mt-1 text-xs text-muted">{request.subject?.name ?? 'Cuenta desvinculada'} · {request.subject?.email ?? 'correo no disponible'}</p><p className="mt-1 text-xs text-muted">{request.id} · {new Date(request.createdAt).toLocaleString()}</p></div><span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-800">{request.status}</span></div>
        <div className="rounded-xl bg-primary-50 p-4 text-sm leading-6 text-ink"><p><strong>Solicitud:</strong> {request.description}</p>{request.requestedCorrection && <p className="mt-2"><strong>Corrección solicitada:</strong> {request.requestedCorrection}</p>}<p className="mt-2 text-xs">Reautenticación: {request.identityVerifiedAt ? `verificada ${new Date(request.identityVerifiedAt).toLocaleString()}` : 'pendiente'}</p></div>
        {request.status === 'UNDER_REVIEW' ? <><label className="block text-xs font-semibold text-ink">Fundamento de la decisión<textarea minLength={10} maxLength={2000} required className="mt-1 w-full rounded-xl border border-line p-3 text-sm" value={rationales[request.id] ?? ''} onChange={(event) => setRationales((current) => ({ ...current, [request.id]: event.target.value }))}/></label><div className="flex flex-wrap gap-2"><Button isLoading={busyId === request.id} onClick={() => void review(request, 'APPROVED')}>Aprobar para tratamiento</Button><Button variant="danger" disabled={Boolean(busyId)} onClick={() => void review(request, 'REJECTED')}>Rechazar con fundamento</Button>{request.type === 'DELETION' && <Button variant="outline" disabled={Boolean(busyId)} onClick={() => void analyzeDeletionImpact(request)}>Calcular impacto · dry-run</Button>}</div></> : <p className="text-sm text-muted">{request.resolutionReason ?? 'No hay una acción disponible en este estado.'}</p>}
        {impacts[request.id] && <div className="rounded-xl border border-blue-300 bg-blue-50 p-4 text-sm text-slate-800"><p className="font-semibold">Análisis de impacto (solo lectura)</p><ul className="mt-2 grid gap-1 sm:grid-cols-2">{Object.entries(impacts[request.id].counts).map(([label, count]) => <li key={label}>{label.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}: {count}</li>)}</ul><p className="mt-3 text-xs">Pendiente de revisión: {impacts[request.id].unresolvedCategories.join(' · ')}</p></div>}
        {request.type === 'DELETION' && <p className="rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">La aprobación inicia tratamiento administrativo, no una eliminación. No existe ejecución automática; no se pueden borrar evidencias, órdenes o historial vinculados.</p>}
      </article>)}</section>}
  </main>;
}
