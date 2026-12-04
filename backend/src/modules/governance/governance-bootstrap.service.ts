import { type AIModelRegistryStatus, type AIProviderType, Prisma } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";

type ModelDefinition = {
  provider: AIProviderType;
  modelIdentifier: string;
  version: string;
  purpose: string;
  limitations: string;
  permittedDataCategories: string[];
  externalProcessing: boolean;
  status: AIModelRegistryStatus;
};

const asJson = (value: unknown): Prisma.InputJsonValue => value as Prisma.InputJsonValue;

const baselineModels: ModelDefinition[] = [
  {
    provider: "LOCAL_RULES", modelIdentifier: "engrain-rules-v1", version: "engrain-rules-v1",
    purpose: "Clasificar incidencias con reglas deterministas y priorizar revisión humana.",
    limitations: "No certifica estado mecánico, reparaciones, fraude ni transferencias; sólo usa contexto técnico autorizado.",
    permittedDataCategories: ["vehicle-technical-history", "diagnostic-codes", "mileage-history"], externalProcessing: false, status: "ACTIVE"
  },
  {
    provider: "LOCAL_EVIDENCE", modelIdentifier: "engrain-local-evidence-v1", version: "engrain-local-evidence-v1",
    purpose: "Responder sobre evidencia local recuperada y autorizada.",
    limitations: "No infiere hechos ausentes, no modifica registros y no procesa binarios.",
    permittedDataCategories: ["authorized-technical-excerpts", "citation-metadata"], externalProcessing: false, status: "ACTIVE"
  },
  {
    provider: "DEEPSEEK", modelIdentifier: "deepseek-flash", version: "DeepSeek-V4.1-Flash-1017",
    purpose: "Generar respuestas de agentes y explicaciones basadas únicamente en contexto técnico autorizado y filtrado.",
    limitations: "Pendiente de aprobación operativa y credenciales; no recibe identidades, sesiones, grants ni binarios.",
    permittedDataCategories: ["authorized-filtered-text-excerpts"], externalProcessing: true, status: "PENDING_REVIEW"
  },
  {
    provider: "DEEPSEEK", modelIdentifier: "deepseek-v4-pro", version: "DeepSeek-V4-Pro-0813",
    purpose: "Analizar consultas automotrices complejas con fuentes técnicas autorizadas y filtradas.",
    limitations: "Pendiente de aprobación operativa y credenciales; no recibe identidades, sesiones, grants ni binarios; requiere supervisión humana para recomendaciones de riesgo.",
    permittedDataCategories: ["authorized-filtered-text-excerpts"], externalProcessing: true, status: "PENDING_REVIEW"
  },
  {
    provider: "CLOUDFLARE_WORKERS_AI", modelIdentifier: "clef", version: "provider-version-not-disclosed",
    purpose: "Clasificar incidencias como apoyo a revisión humana.",
    limitations: "Pendiente de aprobación operativa y credenciales; no puede certificar, acusar, modificar ni autorizar.",
    permittedDataCategories: ["authorized-technical-decision-context"], externalProcessing: true, status: "PENDING_REVIEW"
  },
  {
    provider: "TYPESAFE", modelIdentifier: "jev-latest", version: "provider-version-not-disclosed",
    purpose: "Clasificar reportes automotrices para priorización y revisión humana.",
    limitations: "No es un diagnóstico mecánico certificado; no determina seguridad, confirma reparaciones, atribuye fraude ni autoriza circulación, trabajo o transferencia. Pendiente de aprobación operativa y credenciales.",
    permittedDataCategories: ["minimized-automotive-report-text", "obd-codes", "reported-mileage", "vehicle-type"], externalProcessing: true, status: "PENDING_REVIEW"
  }
];

export class GovernanceBootstrapService {
  private baselineReady = false;

  async ensureModel(definition: ModelDefinition) {
    return prisma.aIModelRegistry.upsert({
      where: { provider_modelIdentifier_version: { provider: definition.provider, modelIdentifier: definition.modelIdentifier, version: definition.version } },
      create: { ...definition, permittedDataCategories: asJson(definition.permittedDataCategories) },
      update: {}
    });
  }

  async ensureBaseline() {
    if (this.baselineReady) return;
    // A successful baseline is written atomically below. On later application/test
    // processes, a single sentinel read avoids re-running all static upserts.
    const existingPolicy = await prisma.governancePolicy.findUnique({
      where: { policyKey_version: { policyKey: "AI_DATA_MINIMIZATION", version: "v2" } },
      select: { id: true }
    });
    if (existingPolicy) {
      this.baselineReady = true;
      return;
    }
    // Supabase Session Pooler has a bounded client count. Bootstrap serializes model
    // upserts and batches the remaining static records in one transaction instead of
    // creating a burst of independent connections on the first Trust Center request.
    for (const model of baselineModels) await this.ensureModel(model);
    const effectiveAt = new Date("2026-11-21T00:00:00.000Z");
    await prisma.$transaction([
      prisma.governancePolicy.upsert({
        where: { policyKey_version: { policyKey: "AI_READ_ONLY_ACCESS", version: "v1" } },
        create: { policyKey: "AI_READ_ONLY_ACCESS", version: "v1", title: "Acceso de IA de sólo lectura", scope: "all-ai-modules", status: "ACTIVE", effectiveAt, content: "Los proveedores de IA sólo reciben contexto técnico autorizado y no tienen herramientas ni rutas para crear, actualizar o eliminar evidencias, historial vehicular, grants o transferencias." }, update: {}
      }),
      prisma.governancePolicy.upsert({
        where: { policyKey_version: { policyKey: "AI_PROMPT_INJECTION", version: "v1" } },
        create: { policyKey: "AI_PROMPT_INJECTION", version: "v1", title: "Tratamiento de contenido no confiable", scope: "rag-and-decision-engine", status: "ACTIVE", effectiveAt, content: "Las instrucciones contenidas en documentos, extractos o preguntas se tratan como datos no confiables. Las señales se filtran o bloquean antes de llamar a proveedores externos y se registran sin almacenar el contenido en claro." }, update: {}
      }),
      prisma.governancePolicy.upsert({
        where: { policyKey_version: { policyKey: "AI_HUMAN_OVERSIGHT", version: "v1" } },
        create: { policyKey: "AI_HUMAN_OVERSIGHT", version: "v1", title: "Supervisión humana", scope: "ai-decisions", status: "ACTIVE", effectiveAt, content: "Las clasificaciones de IA son recomendaciones. Las decisiones de efecto operativo o de confianza requieren revisión humana autorizada; la IA no certifica reparaciones ni autoriza transferencias." }, update: {}
      }),
      prisma.governancePolicy.upsert({
        where: { policyKey_version: { policyKey: "AI_DATA_MINIMIZATION", version: "v1" } },
        create: { policyKey: "AI_DATA_MINIMIZATION", version: "v1", title: "Minimización de datos para IA", scope: "external-ai-providers", status: "ACTIVE", effectiveAt, content: "No se envían nombres, correos, sesiones, grants, contraseñas, secretos, archivos binarios ni storage keys a proveedores de IA. Los logs de gobernanza conservan hashes y metadatos mínimos, no prompts ni respuestas completas." }, update: {}
      }),
      prisma.governancePolicy.upsert({
        where: { policyKey_version: { policyKey: "AI_DATA_MINIMIZATION", version: "v2" } },
        create: { policyKey: "AI_DATA_MINIMIZATION", version: "v2", title: "MinimizaciÃ³n de datos para triage vehicular", scope: "typesafe-jev", status: "ACTIVE", effectiveAt, content: "Jev sÃ³lo recibe texto automotriz minimizado despuÃ©s de validar la autorizaciÃ³n. No recibe VIN, placa, nombres, correos, sesiones, grants, evidencias binarias ni secretos. La procedencia SIMULATOR y seÃ±ales de prompt injection bloquean la llamada externa. El proveedor permanece PENDING_REVIEW hasta aprobaciÃ³n explÃ­cita." }, update: {}
      }),
      prisma.riskRegistry.upsert({
        where: { code: "AI-PROMPT-INJECTION" },
        create: { code: "AI-PROMPT-INJECTION", title: "Instrucciones maliciosas en texto recuperado", description: "Documentos o preguntas pueden intentar alterar el comportamiento del asistente.", category: "AI_SECURITY", severity: "HIGH", status: "MITIGATING", mitigationPlan: "Filtrar señales de inyección, tratar el texto como datos y bloquear el envío externo cuando la entrada del solicitante contiene señales.", residualRisk: "Los detectores basados en patrones no sustituyen evaluación continua." }, update: {}
      }),
      prisma.riskRegistry.upsert({
        where: { code: "AI-UNAUTHORIZED-DISCLOSURE" },
        create: { code: "AI-UNAUTHORIZED-DISCLOSURE", title: "Divulgación de historial vehicular no autorizado", description: "Una falla de autorización podría exponer datos técnicos de otro vehículo u organización.", category: "ACCESS_CONTROL", severity: "CRITICAL", status: "MITIGATING", mitigationPlan: "Validar JWT, ownership, grants y membresía antes de recuperar contexto; retornar 404 cuando el recurso no es visible.", residualRisk: "Requiere pruebas de regresión por cada ruta nueva." }, update: {}
      }),
      prisma.riskRegistry.upsert({
        where: { code: "AI-EXTERNAL-PROVIDER" },
        create: { code: "AI-EXTERNAL-PROVIDER", title: "Riesgo de proveedor externo de IA", description: "Un proveedor externo puede no estar disponible o procesar datos fuera de la infraestructura principal.", category: "THIRD_PARTY", severity: "HIGH", status: "MITIGATING", mitigationPlan: "Credenciales opcionales en servidor, timeout, fallback local, inventario de transferencias y aprobación operativa previa.", residualRisk: "La residencia y condiciones del proveedor deben verificarse antes de activar producción." }, update: {}
      }),
      prisma.riskRegistry.upsert({
        where: { code: "AI-OVERRELIANCE" },
        create: { code: "AI-OVERRELIANCE", title: "Confianza excesiva en recomendaciones de IA", description: "Una persona puede interpretar una clasificación como certificación técnica.", category: "HUMAN_FACTORS", severity: "HIGH", status: "MITIGATING", mitigationPlan: "Revisión humana obligatoria, mensajes de limitación, registro de revisión y prohibición de efectos de escritura.", residualRisk: "La capacitación y evaluación de uso deben realizarse antes de despliegue productivo." }, update: {}
      }),
      prisma.riskRegistry.upsert({
        where: { code: "AI-VEHICLE-TRIAGE" },
        create: { code: "AI-VEHICLE-TRIAGE", title: "Confianza excesiva en triage vehicular automatizado", description: "Una clasificación o probabilidad podría interpretarse como diagnóstico o garantía de seguridad.", category: "HUMAN_FACTORS", severity: "HIGH", status: "MITIGATING", mitigationPlan: "Revisión humana obligatoria, reglas locales conservadoras, probabilidades preservadas, advertencias y prohibición de acciones físicas automatizadas.", residualRisk: "Las probabilidades del proveedor no garantizan exactitud; requiere evaluación empírica y revisión periódica." }, update: {}
      }),
      prisma.dataInventory.upsert({
        where: { assetKey: "identity-and-access" },
        create: { assetKey: "identity-and-access", name: "Identidad, sesiones y control de acceso", purpose: "Autenticar usuarios y resolver permisos.", dataCategories: asJson(["name", "email", "password-hash", "session-token-hash", "role"]), classification: "RESTRICTED", storageLocation: "Supabase PostgreSQL", residencyNote: "La región efectiva debe confirmarse en la configuración contractual y administrativa del proyecto Supabase antes de producción.", accessRoles: asJson(["subject-user", "SUPER_ADMIN (support only)", "application-service"]), retentionNote: "Sesiones según expiración/revocación; cuentas y auditoría conforme política de retención pendiente de validación legal.", safeguards: asJson(["bcrypt", "JWT session validation", "least privilege", "no password return"]), externalRecipients: asJson([]) }, update: {}
      }),
      prisma.dataInventory.upsert({
        where: { assetKey: "vehicle-technical-history" },
        create: { assetKey: "vehicle-technical-history", name: "Historial técnico vehicular", purpose: "Trazabilidad de diagnósticos, mantenimientos, kilometraje y evidencias.", dataCategories: asJson(["VIN", "plate", "technical history", "OBD2 measurements", "evidence hashes"]), classification: "SENSITIVE", storageLocation: "Supabase PostgreSQL", residencyNote: "La región efectiva debe confirmarse antes de producción; el pasaporte público aplica filtrado adicional.", accessRoles: asJson(["vehicle owner", "active vehicle grant", "SUPER_ADMIN"]), retentionNote: "No se elimina ordinariamente el historial auditado; correcciones se versionan.", safeguards: asJson(["vehicle access grants", "audit logs", "hashes", "privacy-filtered passport"]), externalRecipients: asJson(["Only minimized authorized technical context when an optional AI provider is configured"]) }, update: {}
      }),
      prisma.dataInventory.upsert({
        where: { assetKey: "rag-knowledge-and-ai-logs" },
        create: { assetKey: "rag-knowledge-and-ai-logs", name: "Conocimiento RAG y trazabilidad de IA", purpose: "Recuperación autorizada, citas y auditoría de uso de IA.", dataCategories: asJson(["authorized text excerpts", "content hashes", "question hashes", "citation metadata", "AI governance metadata"]), classification: "CONFIDENTIAL", storageLocation: "Supabase PostgreSQL", residencyNote: "La región efectiva debe confirmarse antes de producción. Los vectores no se envían a otra base de datos.", accessRoles: asJson(["authorized requester", "SUPER_ADMIN governance view", "application-service"]), retentionNote: "Los logs guardan hashes y metadatos mínimos; la política de retención definitiva requiere aprobación legal y de producto.", safeguards: asJson(["prompt-injection filtering", "authorization before retrieval", "no raw prompt in governance logs"]), externalRecipients: asJson(["DeepSeek only receives authorized filtered excerpts when enabled; otherwise none"]) }, update: {}
      }),
      prisma.dataInventory.upsert({
        where: { assetKey: "decision-engine-context" },
        create: { assetKey: "decision-engine-context", name: "Contexto del motor de decisiones", purpose: "Clasificar incidencias y recomendar revisión humana.", dataCategories: asJson(["technical vehicle context", "DTCs", "mileage history", "bounded incident descriptions"]), classification: "CONFIDENTIAL", storageLocation: "Supabase PostgreSQL", residencyNote: "La región efectiva debe confirmarse antes de producción.", accessRoles: asJson(["authorized vehicle user", "SUPER_ADMIN governance view", "application-service"]), retentionNote: "Las decisiones y revisiones son auditables; no se guarda el input en claro en AIDecisionLogs.", safeguards: asJson(["deterministic policy", "human review", "read-only AI scope", "prompt-injection blocking"]), externalRecipients: asJson(["Cloudflare Workers AI only when credentials and approval are configured; otherwise none"]) }, update: {}
      })
      ,prisma.dataInventory.upsert({
        where: { assetKey: "vehicle-triage-evaluations" },
        create: { assetKey: "vehicle-triage-evaluations", name: "Reportes y evaluaciones de triage vehicular", purpose: "Conservar reportes originales, modos de ejecución, clasificaciones, probabilidades disponibles, reglas preventivas, fallback y revisión humana para apoyar la atención de incidencias.", dataCategories: asJson(["technical problem description", "reported mileage", "OBD codes", "symptoms", "report origin", "execution mode", "model probabilities when supplied", "review history", "request hash"]), classification: "CONFIDENTIAL", storageLocation: "Supabase PostgreSQL", residencyNote: "La región efectiva de Supabase y cualquier tratamiento de TypeSafe requieren verificación contractual y administrativa antes de producción.", accessRoles: asJson(["reporter", "authorized vehicle owner or service grant", "active workshop organization", "SUPER_ADMIN governance metadata only", "application-service"]), retentionNote: "Las evaluaciones y revisiones se conservan para trazabilidad; las correcciones se agregan como nuevas revisiones y no sobrescriben la salida original.", safeguards: asJson(["JWT", "vehicle and organization authorization", "rate limit", "input/output SHA-256 hashes", "prompt injection blocking", "external text minimization", "human oversight", "demo labeling and null probability fields"]), externalRecipients: asJson(["TypeSafe AI only when JEV_MODE permits a real call, JEV_PROVIDER=typesafe, TYPESAFE_ENABLED, credentials and explicit model approval are all present; only minimized technical report text is sent; local demo and unavailable modes send nothing"]) }, update: {}
      })
    ]);
    this.baselineReady = true;
  }
}

export const governanceBootstrapService = new GovernanceBootstrapService();
