import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { apiClient } from '../../lib/api-client';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import type { Vehicle } from '../../types/vehicle';

type RuntimeAgent = { id: string; catalogId: string; name: string; description: string; capabilities: string[] };
type Organization = { id: string; name: string; type: string };
type AgentResponse = {
  conversation: { id: string };
  message: { content: string; provider: string; model: string };
  agent: { id: string; name: string };
  citations: Array<{ key: string; title: string; excerpt: string; sourceType: string }>;
  execution: { provider: string; model: string; fallbackUsed: boolean; fallbackReason: string | null; providerErrorCode: string | null; usage: { totalTokens?: number }; latencyMs: number; governanceLogged: boolean };
  limitations: string[];
};

const availableCatalogIds = new Set(['AG-02', 'AG-03', 'AG-04', 'AG-05', 'AG-06', 'AG-07', 'AG-08', 'AG-09', 'AG-12']);

export function GenerativeAgentChat({ context, vehicles, demo }: { context: 'vehicle' | 'workshop'; vehicles: Vehicle[]; demo: boolean }) {
  const [agents, setAgents] = useState<RuntimeAgent[]>([]);
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [agentId, setAgentId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [question, setQuestion] = useState('');
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [result, setResult] = useState<AgentResponse | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (demo) return;
    let active = true;
    apiClient<{ agents: RuntimeAgent[] }>('/ai/agents').then(({ agents: available }) => {
      if (!active) return;
      const eligible = available.filter((agent) => availableCatalogIds.has(agent.catalogId));
      setAgents(eligible);
      if (eligible.length) setAgentId(eligible[0].id);
    }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudo cargar el catálogo de agentes.'); });
    if (context === 'workshop') {
      apiClient<{ memberships: Array<{ organization: Organization }> }>('/organizations/me').then(({ memberships }) => {
        if (!active) return;
        const workshops = memberships.map(({ organization }) => organization).filter((organization) => organization.type === 'WORKSHOP');
        setOrganizations(workshops);
        if (workshops.length === 1) setOrganizationId(workshops[0].id);
      }).catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los talleres autorizados.'); });
    }
    return () => { active = false; };
  }, [context, demo]);

  const selectedAgent = useMemo(() => agents.find((agent) => agent.id === agentId), [agents, agentId]);
  const vehicleOptions = vehicles.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (loading || !agentId || !question.trim()) return;
    setError(''); setResult(null); setLoading(true);
    try {
      const data = await apiClient<AgentResponse>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          agentId,
          question: question.trim(),
          ...(context === 'vehicle' ? { vehicleId } : { organizationId }),
          ...(conversationId ? { conversationId } : {}),
        }),
      });
      setResult(data);
      setConversationId(data.conversation.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo completar la consulta.');
    } finally { setLoading(false); }
  };

  const resetConversation = () => { setConversationId(undefined); setResult(null); };

  return <section className="max-w-3xl space-y-4 rounded-2xl border border-line bg-white p-6 shadow-automotive" aria-labelledby={`generative-agent-${context}`}>
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-primary-700">Agentes conversacionales · catálogo ENGRAIN</p>
      <h2 id={`generative-agent-${context}`} className="mt-2 text-xl font-bold text-ink">Consultar un agente con fuentes autorizadas</h2>
      <p className="mt-2 text-sm leading-6 text-muted">DeepSeek se usa sólo cuando la clave, la aprobación del modelo y la protección de datos están activas. Si no, la pantalla identifica la respuesta local; cada agente consulta herramientas de sólo lectura y muestra sus citas.</p>
    </div>
    {demo ? <p className="rounded-xl bg-primary-50 p-4 text-sm text-ink">El chat con proveedores externos no está disponible en modo demostración.</p> : <>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {!agents.length && !error && <p role="status" className="text-sm text-muted">Cargando agentes autorizados…</p>}
      {!!agents.length && <form className="space-y-4" onSubmit={(event) => void submit(event)}>
        <Select label="Agente de catálogo" value={agentId} onChange={(event) => { setAgentId(event.target.value); resetConversation(); }} options={agents.map((agent) => ({ value: agent.id, label: `${agent.catalogId} · ${agent.name}` }))} required />
        {selectedAgent && <p className="text-sm text-muted">{selectedAgent.description}</p>}
        {context === 'vehicle' ? <Select label="Vehículo autorizado" value={vehicleId} onChange={(event) => { setVehicleId(event.target.value); resetConversation(); }} placeholder="Seleccioná un vehículo" options={vehicleOptions} required /> : <>
          {organizations.length > 1 && <Select label="Taller autorizado" value={organizationId} onChange={(event) => { setOrganizationId(event.target.value); resetConversation(); }} placeholder="Seleccioná un taller" options={organizations.map((organization) => ({ value: organization.id, label: organization.name }))} required />}
          {organizations.length === 1 && <p className="text-sm text-muted">Taller autorizado: <strong>{organizations[0].name}</strong></p>}
          {!organizations.length && <p className="text-sm text-muted">No hay una membresía activa de taller disponible.</p>}
        </>}
        <label className="block space-y-1.5"><span className="text-sm font-semibold text-ink">Consulta técnica</span><textarea className="min-h-24 w-full rounded-xl border border-line bg-white p-3 text-sm text-ink focus:border-primary-600 focus:outline-none focus:ring-2 focus:ring-primary-200" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={3000} minLength={3} required placeholder="Describe qué dato técnico quieres comprender. No incluyas nombres, contactos, placas, VIN ni otros datos personales." /></label>
        <div className="flex flex-wrap gap-3"><Button type="submit" disabled={loading || !agentId || (context === 'vehicle' ? !vehicleId : !organizationId)} isLoading={loading}>Consultar agente</Button>{conversationId && <Button type="button" variant="outline" onClick={resetConversation}>Nueva consulta</Button>}</div>
      </form>}
      {result && <div className="space-y-4 rounded-xl border border-line bg-carbon p-4 text-sm text-ink" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-bold">{result.agent.id} · {result.agent.name}</p><span className={`rounded-full px-3 py-1 text-xs font-semibold ${result.execution.provider === 'DEEPSEEK' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-950'}`}>{result.execution.provider === 'DEEPSEEK' ? 'Respuesta generativa DeepSeek' : 'Respuesta local · no se invocó el LLM'}</span></div>
        <p className="whitespace-pre-wrap leading-6">{result.message.content}</p>
        {result.citations.length > 0 && <div><h3 className="font-semibold">Fuentes consultadas</h3><ul className="mt-2 space-y-2">{result.citations.map((citation) => <li key={citation.key} className="rounded-lg border border-line bg-white p-3"><p className="font-semibold">[{citation.key}] {citation.title}</p><p className="mt-1 text-xs text-muted">{citation.excerpt}</p></li>)}</ul></div>}
        {result.execution.fallbackReason && <p className="rounded-lg bg-amber-50 p-3 text-amber-950">Motivo de contingencia: {result.execution.fallbackReason}{result.execution.providerErrorCode ? ` · ${result.execution.providerErrorCode}` : ''}</p>}
        {result.limitations.map((limitation) => <p key={limitation} className="text-xs text-muted">{limitation}</p>)}
        <p className="text-xs text-muted">{result.execution.model} · {result.execution.latencyMs} ms{result.execution.usage.totalTokens ? ` · ${result.execution.usage.totalTokens} tokens` : ''} · Gobernanza: {result.execution.governanceLogged ? 'registrada' : 'no confirmada'}</p>
      </div>}
    </>}
  </section>;
}
