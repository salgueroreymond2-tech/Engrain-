import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { privacyService, type PrivacyDocument } from '../services/privacyService';

const routeTypes = { privacy: 'PRIVACY_POLICY', terms: 'TERMS' } as const;
const labels = { PRIVACY_POLICY: 'Política de privacidad', TERMS: 'Términos y condiciones' } as const;

export function LegalDocumentsPage() {
  const { type } = useParams();
  const documentType = type && type in routeTypes ? routeTypes[type as keyof typeof routeTypes] : undefined;
  const [documents, setDocuments] = useState<PrivacyDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    privacyService.documents().then(({ documents: result }) => {
      if (active) setDocuments(result);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : 'No se pudieron cargar los documentos publicados.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const document = documents.find((item) => item.type === documentType);
  const title = documentType ? labels[documentType] : 'Documento legal no encontrado';

  return <main className="mx-auto min-h-[60vh] max-w-4xl space-y-6 px-4 py-12 text-ink sm:px-6">
    <Link to="/" className="text-sm font-semibold text-primary-800 underline">Volver a ENGRAIN</Link>
    <header className="space-y-2"><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-primary-800"><FileText size={16}/> Información legal</p><h1 className="text-3xl font-bold">{title}</h1></header>
    {loading && <p role="status" className="text-sm text-muted">Cargando documento…</p>}
    {error && <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800">{error}</div>}
    {!loading && !error && !document && <section className="rounded-2xl border border-line bg-white p-6 shadow-sm"><p className="font-semibold">No hay una versión vigente publicada.</p><p className="mt-2 text-sm leading-6 text-muted">ENGRAIN no muestra borradores como documentos vigentes. La persona responsable debe publicar una versión revisada antes de que pueda consultarse o aceptarse durante el registro.</p></section>}
    {document && <article className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8"><div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4 text-sm text-muted"><span>Versión {document.version}</span><span>Vigente desde {new Date(document.effectiveAt).toLocaleDateString()}</span></div><div className="whitespace-pre-wrap py-6 text-sm leading-7">{document.content}</div><p className="break-all border-t border-line pt-4 text-xs text-muted">Huella de integridad SHA-256: {document.contentSha256}</p></article>}
  </main>;
}
