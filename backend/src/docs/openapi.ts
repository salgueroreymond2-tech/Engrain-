const bearer = [{ bearerAuth: [] }];

const standardErrors = {
  "401": { description: "Invalid token or revoked session" },
  "403": { description: "Permission denied" },
  "404": { description: "Not found or not visible" },
  "422": { description: "Validation error" },
  "503": { description: "Configured external provider is unavailable" }
};

export const openapiDocument = {
  openapi: "3.0.3",
  info: {
    title: "ENGRAIN API",
    version: "1.2.0-mvp",
    description: "Driving Trust API with organization isolation, vehicle access grants, sessions and shareable passports."
  },
  servers: [{ url: "/api/v1", description: "Current server" }],
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Error: {
        type: "object",
        properties: { success: { type: "boolean", example: false }, error: { type: "object" }, meta: { type: "object" } }
      },
      AuthInput: {
        type: "object",
        required: ["email", "password"],
        properties: { email: { type: "string", format: "email" }, password: { type: "string", format: "password" } }
      },
      RegisterInput: {
        type: "object",
        required: ["name", "email", "password"],
        properties: {
          name: { type: "string", minLength: 2, maxLength: 120 }, email: { type: "string", format: "email" }, password: { type: "string", format: "password", minLength: 8, maxLength: 128 },
          role: { type: "string", enum: ["VEHICLE_OWNER", "WORKSHOP_ADMIN"], default: "VEHICLE_OWNER" },
          workshopName: { type: "string", minLength: 2, maxLength: 160, description: "Required when role is WORKSHOP_ADMIN." },
          workshopInviteCode: { type: "string", minLength: 32, maxLength: 256, description: "Required for WORKSHOP_ADMIN; issued out of band and checked only by the backend." },
          phone: { type: "string", minLength: 7, maxLength: 40 }, address: { type: "string", minLength: 4, maxLength: 2000 }
        },
        description: "Public registration defaults to VEHICLE_OWNER. WORKSHOP_ADMIN requires a valid backend-configured invitation. SUPER_ADMIN and DEALERSHIP_ADMIN cannot be assigned through public registration."
      },
      VehicleInput: {
        type: "object",
        required: ["make", "model", "year"],
        anyOf: [{ required: ["vin"] }, { required: ["plate"] }],
        properties: {
          vin: { type: "string", example: "1HGCM82633A004352" }, plate: { type: "string", example: "DEMO-001" },
          make: { type: "string", example: "Honda" }, model: { type: "string", example: "Accord" }, year: { type: "integer", example: 2020 },
          mileageKm: { type: "integer", example: 72450 }, exteriorColor: { type: "string", maxLength: 80, example: "Gris plata" }, catalogModelYearId: { type: "string", description: "Optional catalog model-year CUID; the server validates make, model and year." }, catalogTrimId: { type: "string", description: "Optional trim belonging to catalogModelYearId." }, dataSource: { type: "string", enum: ["MANUAL", "OBD2", "WORKSHOP", "DEALERSHIP", "IMPORTED"] }
        }
      },
      VehicleAccessGrantInput: {
        type: "object",
        required: ["permission"],
        properties: {
          granteeUserId: { type: "string" }, organizationId: { type: "string" }, workshopId: { type: "string" },
          permission: { type: "string", enum: ["VIEW", "SERVICE", "MANAGE"] }, expiresAt: { type: "string", format: "date-time" }
        },
        description: "Exactly one target identifier is required."
      },
      DiagnosticSimulationInput: {
        type: "object",
        required: ["scenario"],
        properties: { scenario: { type: "string", enum: ["healthy", "misfire", "catalyst", "cooling"], example: "misfire" }, idempotencyKey: { type: "string", format: "uuid", description: "Optional key to safely retry the same simulation." } },
        description: "Only the current owner or a super administrator can save a simulated diagnostic to a vehicle marked isSimulated. The reading never changes vehicle mileage."
      },
      HistoryQuestionInput: {
        type: "object",
        required: ["question"],
        properties: { question: { type: "string", example: "¿Qué códigos requieren revisión?" }, scanId: { type: "string" } }
      },
      PassportInput: {
        type: "object",
        required: ["vehicleId"],
        properties: { vehicleId: { type: "string" }, visibility: { type: "string", enum: ["PRIVATE", "SHAREABLE", "PUBLIC"], default: "SHAREABLE" } },
        description: "Creates a random link with a server-assigned seven-day expiry. Private visibility cannot be opened through the public route. snapshot is never exposed by the public endpoint."
      },
      VehicleStudyInput: {
        type: "object", required: ["plate"],
        properties: {
          plate: { type: "object", required: ["number"], properties: { category: { type: "string" }, code: { type: "string" }, number: { type: "string", example: "DEMO-001" } } },
          mode: { type: "string", enum: ["MANUAL", "SIMULATED"], default: "MANUAL" }
        },
        description: "Plate lookup is limited to a vehicle visible to the caller with MANAGE access. SIMULATED is SUPER_ADMIN-only and visibly watermarked. Fictitious seed vehicles propagate isSimulated=true even in MANUAL mode."
      },
      VehicleStudyShareInput: {
        type: "object", required: ["sectionKeys"],
        properties: { sectionKeys: { type: "array", minItems: 1, maxItems: 12, items: { type: "string", enum: ["IDENTIFICATION", "REGISTRY", "TAX", "MARCHAMO", "INFRACTIONS", "INSPECTION", "MAINTENANCE", "REPAIRS", "DIAGNOSTICS", "MILEAGE", "INCONSISTENCIES", "ALERTS"] } }, expiresAt: { type: "string", format: "date-time" } },
        description: "Creates a random, revocable Passport link scoped to the selected sections; expiry defaults to seven days and cannot exceed 30 days."
      },
      VehicleStudyQuestion: {
        type: "object", required: ["question"], properties: { question: { type: "string", minLength: 3, maxLength: 2000 }, conversationId: { type: "string" } },
        description: "Authenticated questions use existing RAG after MANAGE authorization. Public questions use only shared study sections and local evidence, without sending data to an external LLM."
      },
      ExternalQueryInput: {
        type: "object",
        properties: {
          providers: { type: "array", items: { type: "string", enum: ["HACIENDA", "INS", "DEKRA", "COSEVI", "REGISTRO_NACIONAL", "MOCK"] } },
          mode: { type: "string", enum: ["MANUAL", "SIMULATED"], default: "MANUAL" }
        },
        description: "MANUAL creates documentation instructions only; no public form is automated. COSEVI open-data credentials do not authorize individual plate lookup. SIMULATED is super-admin-only and accepts MOCK only."
      },
      PlateExternalQueryInput: {
        allOf: [{ $ref: "#/components/schemas/ExternalQueryInput" }],
        type: "object",
        required: ["plate"],
        properties: {
          plate: { type: "object", required: ["number"], properties: { category: { type: "string", example: "AUTOMOVIL" }, code: { type: "string", example: "A" }, number: { type: "string", example: "123456" } } }
        }
      },
      ManualExternalDocumentInput: {
        type: "object",
        required: ["x-document-institution", "x-document-type", "x-document-filename", "x-document-mime-type"],
        properties: {
          "x-document-institution": { type: "string", enum: ["HACIENDA", "INS", "DEKRA", "COSEVI", "REGISTRO_NACIONAL"] },
          "x-document-type": { type: "string", enum: ["PDF", "IMAGE", "INVOICE", "CERTIFICATE", "REPORT"] },
          "x-document-filename": { type: "string", example: "inspection.pdf" },
          "x-document-mime-type": { type: "string", enum: ["application/pdf", "image/jpeg", "image/png", "image/webp"] },
          "x-document-source-reference": { type: "string" }, "x-document-observed-at": { type: "string", format: "date-time" }
        },
        description: "HTTP headers required with application/octet-stream body. The server validates content signatures and computes SHA-256 before storing the file in a private Supabase Storage bucket."
      },
      KnowledgeDocumentInput: {
        type: "object",
        required: ["scope", "sourceType", "title", "mimeType", "text", "rightsConfirmed"],
        properties: {
          scope: { type: "string", enum: ["PLATFORM", "ORGANIZATION", "VEHICLE"] },
          sourceType: { type: "string", enum: ["AUTOMOTIVE_MANUAL", "PDF", "DTC_CATALOG", "MAINTENANCE_RECORD", "WORK_ORDER", "DIAGNOSTIC_SCAN", "INVOICE", "EVIDENCE", "TEXTUAL_EVIDENCE", "DEMO"] },
          title: { type: "string", example: "Honda maintenance manual excerpt" }, originalFileName: { type: "string" },
          mimeType: { type: "string", enum: ["text/plain", "text/markdown", "text/html", "application/pdf"] },
          text: { type: "string", description: "Authorized extracted text, not a binary file." }, organizationId: { type: "string" }, vehicleId: { type: "string" },
          sourceEntityType: { type: "string" }, sourceEntityId: { type: "string" }, rightsConfirmed: { type: "boolean", enum: [true] }, metadata: { type: "object" }
        },
        description: "PLATFORM requires SUPER_ADMIN; ORGANIZATION requires an active organization admin; VEHICLE requires MANAGE vehicle access. Text is checked for prompt injection and stored as untrusted evidence."
      },
      RagQuestionInput: {
        type: "object", required: ["question"],
        properties: { question: { type: "string", example: "What maintenance evidence is available?" }, organizationId: { type: "string" }, conversationId: { type: "string" } }
      },
      AgentChatInput: {
        type: "object", required: ["question"], additionalProperties: false,
        properties: {
          question: { type: "string", minLength: 3, maxLength: 3000, example: "¿Qué mantenimientos aparecen en el historial?" },
          vehicleId: { type: "string", description: "Required for vehicle agents; the server checks current access." },
          organizationId: { type: "string", description: "Optional active organization context; required for a super-admin workshop query." },
          conversationId: { type: "string", description: "Caller-owned conversation with matching vehicle and organization scope." },
          stream: { type: "boolean", default: false, description: "When true, returns one SSE result after response and citation validation." }
        },
        description: "Intent selection is deterministic. Agents receive only their allowlisted read-only tools."
      },
      DecisionInput: {
        type: "object",
        required: ["description"],
        properties: {
          subjectType: { type: "string", enum: ["VEHICLE_INCIDENT", "DOCUMENT", "HISTORY"], default: "VEHICLE_INCIDENT" },
          subjectId: { type: "string", maxLength: 64 },
          description: { type: "string", minLength: 3, maxLength: 4000, example: "Battery warning light and intermittent starting." },
          documentText: { type: "string", minLength: 3, maxLength: 6000, description: "Optional bounded excerpt for document classification; sent as untrusted data only." }
        },
        description: "Creates an auditable, read-only decision recommendation. It never authorizes work, transfers, or certifications."
      },
      DecisionReviewInput: {
        type: "object", required: ["status", "reviewNote"],
        properties: {
          status: { type: "string", enum: ["ACCEPTED", "REJECTED"] },
          reviewNote: { type: "string", minLength: 3, maxLength: 2000 }
        }
      },
      VehicleTriageInput: {
        type: "object",
        required: ["descripcionProblema", "tipoVehiculo", "origenReporte"],
        properties: {
          vehicleId: { type: "string", description: "Optional internal CUID; the requester must have OWNER or SERVICE/MANAGE access." },
          workOrderId: { type: "string" },
          descripcionProblema: { type: "string", minLength: 3, maxLength: 4000 },
          kilometrajeActual: { type: "integer", minimum: 0, maximum: 10000000 },
          tipoVehiculo: { type: "string", example: "automóvil híbrido" },
          codigosOBD: { type: "array", maxItems: 40, items: { type: "string", pattern: "^[PBCU][0-9A-F]{4}$" } },
          sintomas: { type: "array", maxItems: 20, items: { type: "string", minLength: 2, maxLength: 240 } },
          observacionesMecanico: { type: "string", maxLength: 4000 },
          origenReporte: { type: "string", enum: ["PROPIETARIO", "TALLER", "OBD2", "SIMULADOR"] }
        },
        description: "OBD2 is a declared source, not proof of a physical device connection. SIMULADOR is marked as simulated and is rejected in production."
      },
      VehicleTriageOutput: {
        type: "object",
        required: ["execution", "evaluation", "policies", "audit"],
        properties: {
          execution: {
            type: "object", required: ["mode", "provider", "model", "modeReason", "fallbackSuppressed", "isSimulated", "status"],
            properties: {
              mode: { type: "string", enum: ["real", "demo", "unavailable"] },
              provider: { type: "string", nullable: true, enum: ["typesafe", "local-rules", null] },
              model: { type: "string", nullable: true, example: "jev-latest" },
              modeReason: { type: "string", example: "missing_credentials" },
              fallbackSuppressed: { type: "boolean", description: "True when auto mode did not run local demo rules because fallback is disabled." },
              isSimulated: { type: "boolean" },
              status: { type: "string", enum: ["COMPLETED", "SIMULATED", "NOT_EXECUTED"] }
            }
          },
          evaluation: {
            type: "object",
            properties: {
              tipoMantenimiento: { type: "string", enum: ["preventivo", "correctivo_menor", "correctivo_critico", "garantia_inspeccion", "informacion_insuficiente"] },
              maintenanceConfidence: { type: "number", nullable: true },
              maintenanceProbabilities: { type: "object", nullable: true, additionalProperties: { type: "number" } },
              nivelUrgencia: { type: "string", nullable: true, enum: ["baja_programable", "media_requiere_revision", "alta_revision_prioritaria", "critica_no_circular", null] },
              urgencyScore: { type: "number", nullable: true, description: "Fracción original de Jev; siempre null para reglas locales." },
              urgencyProbabilities: { type: "object", nullable: true, additionalProperties: { type: "number" } },
              riesgoSeguridadVial: { type: "number", nullable: true },
              requiereGrua: { type: "number", nullable: true },
              uncertaintyReason: { type: "string", nullable: true },
              demoRuleId: { type: "string", nullable: true }
            }
          },
          policies: { type: "object", properties: { requiereRevisionAsesor: { type: "boolean", example: true }, alertaSeguridadVial: { type: "boolean" }, fallbackManual: { type: "boolean" }, flags: { type: "array", items: { type: "string" } }, warnings: { type: "array", items: { type: "string" } } } },
          audit: { type: "object", properties: { evaluationId: { type: "string" }, timestamp: { type: "string", format: "date-time" }, requestHash: { type: "string" } } }
        },
        description: "Single contract for real, local-demo and unavailable provider states. Demo never fabricates confidence or probability values."
      },
      VehicleTriageApiResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          data: { type: "object", properties: { evaluation: { $ref: "#/components/schemas/VehicleTriageOutput" } } }
        }
      },
      VehicleTriageReviewInput: {
        type: "object",
        required: ["outcome", "rationale"],
        properties: {
          outcome: { type: "string", enum: ["CONFIRMED", "CORRECTED", "ESCALATED"] },
          confirmedMaintenanceType: { type: "string", enum: ["PREVENTIVE", "CORRECTIVE_MINOR", "CORRECTIVE_CRITICAL", "WARRANTY_INSPECTION", "INSUFFICIENT_INFORMATION"] },
          rationale: { type: "string", minLength: 5, maxLength: 2000 }
        },
        description: "CORRECTED requires confirmedMaintenanceType. Each review is appended; earlier assessments remain available."
      },
      AIHumanReviewInput: {
        type: "object", required: ["outcome", "rationale"],
        properties: {
          outcome: { type: "string", enum: ["ACCEPTED", "REJECTED", "ESCALATED"] },
          rationale: { type: "string", minLength: 3, maxLength: 2000 }
        },
        description: "Governance-only assessment of an AI execution log. It does not alter vehicle history, evidence, diagnosis, grants, or transfers."
      },
      CatalogImportSourceIds: {
        type: "array", minItems: 1, maxItems: 100, uniqueItems: true, items: { type: "string", example: "MOPT-VEHICLE-REGISTRY" },
        description: "Source codes already registered by a super administrator. The server uses stored licensing metadata; client-supplied rights are not trusted."
      },
      CatalogImportRequest: {
        oneOf: [
          { type: "object", required: ["format", "importVersion", "sourceIds", "content"], properties: { format: { type: "string", enum: ["CSV"] }, importVersion: { type: "string", example: "mopt-export-2026-11" }, sourceIds: { $ref: "#/components/schemas/CatalogImportSourceIds" }, content: { type: "string", maxLength: 5000000, description: "UTF-8 CSV text; maximum 5 MB and 5,000 rows. A single sourceId applies to rows without a source column." } } },
          { type: "object", required: ["format", "importVersion", "sourceIds", "rows"], properties: { format: { type: "string", enum: ["JSON"] }, importVersion: { type: "string" }, sourceIds: { $ref: "#/components/schemas/CatalogImportSourceIds" }, rows: { type: "array", minItems: 1, maxItems: 5000, items: { type: "object", required: ["brandName", "modelName", "modelYear", "sourceId"], properties: { brandName: { type: "string" }, modelName: { type: "string" }, registralStyle: { type: "string" }, modelYear: { type: "integer", minimum: 1886, maximum: 2100 }, yearKind: { type: "string", enum: ["MODEL_YEAR", "REGISTRAL_YEAR", "SOURCE_REPORTED", "UNKNOWN"] }, trimName: { type: "string" }, displacementCc: { type: "integer" }, fuelType: { type: "string", enum: ["GASOLINE", "DIESEL", "HYBRID", "PLUGIN_HYBRID", "ELECTRIC", "LPG", "CNG", "HYDROGEN", "OTHER"] }, transmission: { type: "string" }, drivetrain: { type: "string" }, sourceId: { type: "string" } } } } } }
        ],
        description: "PREVIEW and COMMIT reject unknown or non-authorized bulk sources. CSV headers accept brand/model/style/year plus optional displacement/body/fuel/drivetrain/transmission, aliases and image-rights metadata."
      },
      CatalogSourceInput: {
        type: "object", required: ["code", "type", "name", "publisher", "title", "url", "version", "reusePermission"],
        properties: { code: { type: "string", example: "OEM-CR-2026" }, type: { type: "string", enum: ["OFFICIAL_REGISTRY", "MANUFACTURER", "OFFICIAL_IMPORTER", "COMMERCIAL_REFERENCE", "MANUAL_SUBMISSION"] }, name: { type: "string" }, publisher: { type: "string" }, title: { type: "string" }, url: { type: "string", format: "uri" }, accessedAt: { type: "string", format: "date-time" }, version: { type: "string" }, reusePermission: { type: "string", enum: ["AUTHORIZED", "REFERENCE_ONLY", "UNKNOWN"] }, licenseName: { type: "string" }, licenseUrl: { type: "string", format: "uri" }, notes: { type: "string" } },
        description: "AUTHORIZED requires named licensing and a verifiable license URL. Registering a reference-only source does not authorize its bulk import."
      },
      CatalogVehicleLinkInput: {
        type: "object", required: ["modelYearId"], properties: { modelYearId: { type: "string" }, trimId: { type: "string" } },
        description: "Explicit MANAGE-authorized human selection. The selected catalog model year must be confirmed and equal the registered vehicle year; trim must belong to that year."
      },
      WorkOrderCreateInput: {
        type: "object", required: ["vehicleId", "title"],
        properties: {
          vehicleId: { type: "string", example: "cm..." }, workshopId: { type: "string", example: "cm..." },
          title: { type: "string", minLength: 1, maxLength: 160 }, description: { type: "string", maxLength: 10000 },
          status: { type: "string", enum: ["DRAFT", "SCHEDULED", "IN_PROGRESS"] }, idempotencyKey: { type: "string", format: "uuid", description: "Opcional, sólo DRAFT. La misma clave y datos devuelven el borrador anterior." }
        },
        description: "Requires active membership in the workshop organization and authorization for the vehicle. workshopId can be omitted when the authenticated member has exactly one applicable workshop context."
      },
      WorkOrderUpdateInput: {
        type: "object", properties: {
          status: { type: "string", enum: ["DRAFT", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] },
          title: { type: "string", minLength: 1, maxLength: 160 }, description: { type: "string", maxLength: 10000 },
          closedAt: { type: "string", format: "date-time", description: "Accepted for frontend compatibility; server assigns closure time and ignores this value." }
        }
      },
      MaintenanceCompatibilityInput: {
        type: "object", required: ["vehicleId", "title"],
        properties: {
          vehicleId: { type: "string" }, title: { type: "string", minLength: 1, maxLength: 160 }, description: { type: "string", maxLength: 10000 },
          status: { type: "string", enum: ["SCHEDULED", "IN_PROGRESS", "COMPLETED"] }, dueDate: { type: "string", format: "date-time" },
          completedAt: { type: "string", format: "date-time" }, mileageKm: { type: "integer", minimum: 0, maximum: 5000000 },
          intervalKm: { type: "integer", minimum: 100, maximum: 500000 }, intervalDays: { type: "integer", minimum: 1, maximum: 3650 },
          reminderEnabled: { type: "boolean", description: "Owner consent for in-app reminders; only the vehicle owner can enable this." },
          sourceName: { type: "string", maxLength: 160 }, sourceReference: { type: "string", format: "uri", maxLength: 500 },
          workshopId: { type: "string" }, workOrderId: { type: "string" }
        },
        description: "SCHEDULED creates a MaintenanceSchedule. Other statuses create a trust-service MaintenanceRecord. Source is assigned server-side from the authenticated identity and workshop authorization."
      },
      OwnerMaintenanceRecordInput: {
        type: "object", required: ["title"],
        properties: {
          title: { type: "string", minLength: 3, maxLength: 160 },
          category: { type: "string", enum: ["OIL_CHANGE", "FILTER_CHANGE", "BRAKES", "BATTERY", "TIRES", "TRANSMISSION", "SUSPENSION", "COOLING", "GENERAL_INSPECTION", "MECHANICAL_REPAIR", "ELECTRICAL_REPAIR", "OTHER"] },
          description: { type: "string", maxLength: 10000 }, performedAt: { type: "string", format: "date-time" },
          mileageKm: { type: "integer", minimum: 0, maximum: 5000000 }, responsibleType: { type: "string", enum: ["OWNER", "WORKSHOP_DECLARED", "MECHANIC_DECLARED", "UNSPECIFIED"] },
          responsibleLabel: { type: "string", maxLength: 160 }, laborCostCents: { type: "integer", minimum: 0, maximum: 100000000 }, currency: { type: "string", enum: ["CRC", "USD"] },
          evidenceIds: { type: "array", maxItems: 12, items: { type: "string" } }, parts: { type: "array", maxItems: 50, items: { type: "object", required: ["name"], properties: { name: { type: "string", minLength: 2, maxLength: 160 }, partNumber: { type: "string", maxLength: 120 }, quantity: { type: "integer", minimum: 1, maximum: 10000 }, unitCostCents: { type: "integer", minimum: 0, maximum: 100000000 } } } }
        },
        description: "The server assigns OWNER_DECLARED to owner records. Evidence must be uploaded privately for the same vehicle by the current user. A finalized record can only be corrected as a new version."
      },
      MaintenanceScheduleUpdateInput: {
        type: "object", properties: {
          title: { type: "string", minLength: 1, maxLength: 160 }, description: { type: "string", maxLength: 10000 }, dueDate: { type: "string", format: "date-time" },
          mileageKm: { type: "integer", minimum: 0, maximum: 5000000 }, intervalKm: { type: "integer", minimum: 100, maximum: 500000 },
          intervalDays: { type: "integer", minimum: 1, maximum: 3650 }, reminderEnabled: { type: "boolean" }, sourceName: { type: "string", maxLength: 160 },
          sourceReference: { type: "string", format: "uri", maxLength: 500 }, postponedUntil: { type: "string", format: "date-time", nullable: true },
          status: { type: "string", enum: ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] }
        },
        description: "Only a schedule author or SUPER_ADMIN may update a schedule. CANCELLED is rejected; use IN_PROGRESS to pause it. MaintenanceRecord entries remain immutable."
      }
    }
  },
  paths: {
    "/auth/password-reset/request": { post: { tags: ["Authentication"], summary: "Request a single-use password reset link without revealing whether an account exists", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["email"], properties: { email: { type: "string", format: "email", maxLength: 254 } }, additionalProperties: false } } } }, responses: { "200": { description: "Uniform response for existing and unknown accounts" }, "422": { description: "Invalid email" }, "429": { description: "Rate limited" }, "503": { description: "Email provider is not configured" } } } },
    "/auth/password-reset/complete": { post: { tags: ["Authentication"], summary: "Set a new password using an unexpired, single-use reset token", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["token", "password"], properties: { token: { type: "string", minLength: 40, maxLength: 256 }, password: { type: "string", minLength: 8, maxLength: 128 } }, additionalProperties: false } } } }, responses: { "200": { description: "Password updated; existing sessions are revoked" }, "400": { description: "Invalid, expired or already used link" }, "422": { description: "Invalid body" }, "429": { description: "Rate limited" } } } },
    "/privacy/documents": { get: { tags: ["Privacy"], summary: "List currently published privacy documents", responses: { "200": { description: "Published terms, privacy notice and notices" } } } },
    "/privacy/me/requests": { get: { tags: ["Privacy"], security: bearer, summary: "List the caller's privacy requests", responses: { "200": { description: "Caller-owned privacy requests" }, ...standardErrors } }, post: { tags: ["Privacy"], security: bearer, summary: "Create a privacy rights request for the authenticated account", responses: { "201": { description: "Created privacy request" }, ...standardErrors } } },
    "/privacy/admin/documents": { get: { tags: ["Privacy"], security: bearer, summary: "List privacy documents (SUPER_ADMIN only)", responses: { "200": { description: "Privacy documents" }, ...standardErrors } }, post: { tags: ["Privacy"], security: bearer, summary: "Create a privacy document draft (SUPER_ADMIN only)", responses: { "201": { description: "Draft created" }, ...standardErrors } } },
    "/admin/overview": { get: { tags: ["Administration"], security: bearer, summary: "Read the platform administration overview (SUPER_ADMIN only)", responses: { "200": { description: "Database-backed aggregate metrics and minimized recent audit activity" }, ...standardErrors } } },
    "/admin/users": { get: { tags: ["Administration"], security: bearer, summary: "List users with safe administrative fields (SUPER_ADMIN only)", parameters: [{ name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } }, { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } }, { name: "search", in: "query", schema: { type: "string", maxLength: 120 } }, { name: "role", in: "query", schema: { type: "string", enum: ["SUPER_ADMIN", "WORKSHOP_ADMIN", "MECHANIC", "VEHICLE_OWNER", "DEALERSHIP_ADMIN", "SALES_AGENT"] } }, { name: "status", in: "query", schema: { type: "string", enum: ["active", "inactive"] } }], responses: { "200": { description: "Paginated users and organization memberships; credentials and sessions are excluded" }, ...standardErrors } } },
    "/admin/organizations": { get: { tags: ["Administration"], security: bearer, summary: "List organizations and aggregate operational counts (SUPER_ADMIN only)", parameters: [{ name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } }, { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } }, { name: "search", in: "query", schema: { type: "string", maxLength: 120 } }, { name: "type", in: "query", schema: { type: "string", enum: ["WORKSHOP", "DEALERSHIP", "PLATFORM"] } }, { name: "status", in: "query", schema: { type: "string", enum: ["active", "inactive"] } }], responses: { "200": { description: "Paginated organizations with member, work order and maintenance aggregate counts" }, ...standardErrors } } },
    "/health": { get: { tags: ["System"], summary: "Health check", responses: { "200": { description: "Service available" } } } },
    "/health/ready": { get: { tags: ["System"], summary: "Database readiness probe", responses: { "200": { description: "Database answered" }, "503": { description: "Database unavailable" } } } },
    "/work-orders": {
      get: { tags: ["Work orders"], security: bearer, summary: "List work orders visible through vehicle grants and active workshop membership", parameters: [{ name: "vehicleId", in: "query", schema: { type: "string" } }, { name: "workshopId", in: "query", schema: { type: "string" } }, { name: "status", in: "query", schema: { type: "string", enum: ["DRAFT", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] } }], responses: { "200": { description: "At most 100 authorized work orders" }, ...standardErrors } },
      post: { tags: ["Work orders"], security: bearer, summary: "Create a work order for a vehicle authorized to the selected workshop", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/WorkOrderCreateInput" } } } }, responses: { "200": { description: "Existing draft for an idempotent retry" }, "201": { description: "Created and audited work order" }, "409": { description: "Idempotency key reused with different data" }, ...standardErrors } }
    },
    "/work-orders/{id}": {
      get: { tags: ["Work orders"], security: bearer, summary: "Read an authorized work order", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Work order in the caller's authorized vehicle/workshop scope" }, ...standardErrors } },
      patch: { tags: ["Work orders"], security: bearer, summary: "Update an open work order; terminal orders cannot be edited", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/WorkOrderUpdateInput" } } } }, responses: { "200": { description: "Updated and audited; terminal timestamps are server-assigned" }, "409": { description: "Order is closed or changed concurrently" }, ...standardErrors } }
    },
    "/maintenances": {
      get: { tags: ["Maintenance"], security: bearer, summary: "List authorized maintenance records and schedules", parameters: [{ name: "vehicleId", in: "query", schema: { type: "string" } }, { name: "status", in: "query", schema: { type: "string", enum: ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] } }], responses: { "200": { description: "Records include source/integrity metadata; schedules are identified with recordType=MAINTENANCE_SCHEDULE" }, ...standardErrors } },
      post: { tags: ["Maintenance"], security: bearer, summary: "Create a schedule or a trust-service maintenance declaration", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/MaintenanceCompatibilityInput" } } } }, responses: { "201": { description: "Schedule or maintenance record created and audited; COMPLETED records are finalized with hashes" }, ...standardErrors } }
    },
    "/maintenances/{id}": {
      get: { tags: ["Maintenance"], security: bearer, summary: "Read an authorized maintenance record or schedule", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Record or schedule DTO with its recordType" }, ...standardErrors } },
      patch: { tags: ["Maintenance"], security: bearer, summary: "Update an owned schedule; maintenance records are immutable", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/MaintenanceScheduleUpdateInput" } } } }, responses: { "200": { description: "Updated schedule" }, "409": { description: "Maintenance record is immutable; use finalize/corrections" }, ...standardErrors } },
      delete: { tags: ["Maintenance"], security: bearer, summary: "Reject ordinary deletion and audit the attempt", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "409": { description: "Audited history and schedules cannot be deleted" }, ...standardErrors } }
    },
    "/maintenances/{id}/reminder-notification": {
      post: { tags: ["Maintenance"], security: bearer, summary: "Create one idempotent in-app reminder after owner consent", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Notification created or existing deduplicated notification returned" }, "409": { description: "Consent missing or reminder is not currently due" }, ...standardErrors } }
    },
    "/notifications": {
      get: { tags: ["Notifications"], security: bearer, summary: "List only the authenticated user's notifications", parameters: [{ name: "unreadOnly", in: "query", schema: { type: "string", enum: ["true", "false"] } }], responses: { "200": { description: "At most 100 notifications" }, ...standardErrors } }
    },
    "/notifications/{id}/read": {
      patch: { tags: ["Notifications"], security: bearer, summary: "Mark one owned notification as read", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Notification marked read" }, ...standardErrors } }
    },
    "/auth/register": {
      post: { tags: ["Authentication"], summary: "Register as an owner or invited workshop", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/RegisterInput" } } } }, responses: { "201": { description: "Account and session created; invited workshop registrations also create an organization and profile" }, "403": { description: "Workshop invitation missing or invalid" }, "409": { description: "Email exists" }, "422": { description: "Invalid input, missing workshop details, or missing legal acceptance" }, "429": { description: "Rate limited" }, "503": { description: "Current terms or privacy document is unavailable" } } }
    },
    "/auth/login": { post: { tags: ["Authentication"], summary: "Login", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/AuthInput" } } } }, responses: { "200": { description: "Session created" }, "401": { description: "Invalid credentials" }, "429": { description: "Rate limited" } } } },
    "/auth/refresh": { post: { tags: ["Authentication"], summary: "Rotate refresh token", responses: { "200": { description: "Token pair rotated" }, "401": { description: "Invalid refresh token" } } } },
    "/auth/me": { get: { tags: ["Authentication"], security: bearer, summary: "Current profile", responses: { "200": { description: "Profile" }, ...standardErrors } } },
    "/auth/logout": { post: { tags: ["Authentication"], security: bearer, summary: "Revoke the current session", responses: { "204": { description: "Session revoked" }, ...standardErrors } } },
    "/auth/sessions": {
      get: { tags: ["Authentication"], security: bearer, summary: "List own sessions", responses: { "200": { description: "Sessions" }, ...standardErrors } },
      delete: { tags: ["Authentication"], security: bearer, summary: "Use /auth/sessions/{id} to revoke a session", responses: { "405": { description: "Path id required" } } }
    },
    "/auth/sessions/{id}": { delete: { tags: ["Authentication"], security: bearer, summary: "Revoke one owned session", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "204": { description: "Session revoked" }, ...standardErrors } } },
    "/organizations/me": { get: { tags: ["Organizations"], security: bearer, summary: "Active organization memberships", responses: { "200": { description: "Memberships" }, ...standardErrors } } },
    "/organizations": { post: { tags: ["Organizations"], security: bearer, summary: "Create workshop or dealership organization", responses: { "201": { description: "Organization created" }, ...standardErrors } } },
    "/workshops": { post: { tags: ["Workshops"], security: bearer, summary: "Create a workshop for an authorized organization", responses: { "201": { description: "Workshop created" }, ...standardErrors } } },
    "/workshops/{id}/vehicles": { get: { tags: ["Workshops"], security: bearer, summary: "Only vehicles explicitly granted to the workshop", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Authorized vehicle collection" }, ...standardErrors } } },
    "/vehicles": {
      get: { tags: ["Vehicles"], security: bearer, summary: "List only vehicles visible to the caller", responses: { "200": { description: "Vehicle collection" }, ...standardErrors } },
      post: { tags: ["Vehicles"], security: bearer, summary: "Register a vehicle with plate or VIN", description: "At least one identifier is required. A missing VIN is stored as null and is not automatically fetched from institutional sources.", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VehicleInput" } } } }, responses: { "201": { description: "Vehicle created" }, "409": { description: "VIN exists" }, ...standardErrors } }
    },
    "/vehicles/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      get: { tags: ["Vehicles"], security: bearer, summary: "Get an owned or granted vehicle", responses: { "200": { description: "Vehicle" }, ...standardErrors } },
      patch: { tags: ["Vehicles"], security: bearer, summary: "Update with MANAGE access", responses: { "200": { description: "Vehicle updated" }, ...standardErrors } },
      delete: { tags: ["Vehicles"], security: bearer, summary: "Archive with MANAGE access", responses: { "204": { description: "Archived" }, ...standardErrors } }
    },
    "/vehicles/{id}/photo": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      post: { tags: ["Vehicles"], security: bearer, summary: "Upload or replace a private owner photo; requires MANAGE access", parameters: [{ name: "x-vehicle-photo-filename", in: "header", required: true, schema: { type: "string", maxLength: 180 } }, { name: "x-vehicle-photo-mime-type", in: "header", required: true, schema: { type: "string", enum: ["image/jpeg", "image/png", "image/webp"] } }], requestBody: { required: true, content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } } }, responses: { ...standardErrors, "201": { description: "Photo stored privately; response contains a server hash and no storage key" }, "413": { description: "Photo exceeds 10 MB" } } },
      get: { tags: ["Vehicles"], security: bearer, summary: "Get a short-lived signed photo URL for an authorized vehicle", responses: { ...standardErrors, "200": { description: "Private temporary URL and expiry" } } },
      delete: { tags: ["Vehicles"], security: bearer, summary: "Remove the owner photo with MANAGE access; action is audited", responses: { "204": { description: "Photo removed" }, ...standardErrors } }
    },
    "/vehicles/{id}/access-grants": { post: { tags: ["Vehicle access"], security: bearer, summary: "Grant user, organization or workshop access", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VehicleAccessGrantInput" } } } }, responses: { "201": { description: "Grant created" }, ...standardErrors } } },
    "/vehicles/{id}/timeline": { get: { tags: ["Vehicles"], security: bearer, summary: "Technical history tied to the vehicle", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Maintenance, diagnostics and mileage" }, ...standardErrors } } },
    "/vehicles/{id}/external-queries": {
      get: { tags: ["External vehicle data"], security: bearer, summary: "List external queries for an owned or MANAGE-authorized vehicle", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "External queries and records" }, ...standardErrors } },
      post: { tags: ["External vehicle data"], security: bearer, summary: "Request responsible external vehicle information", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/ExternalQueryInput" } } } }, responses: { "201": { description: "Query, manual instructions or clearly simulated records" }, "429": { description: "20 external queries per authenticated user per hour" }, ...standardErrors } }
    },
    "/vehicles/{id}/rag/questions": { post: { tags: ["Engrain RAG"], security: bearer, summary: "Ask a read-only question over authorized vehicle history and knowledge", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/RagQuestionInput" } } } }, responses: { "200": { description: "Evidence-grounded answer with citations and limitations" }, ...standardErrors } } },
    "/vehicles/{id}/rag/conversations": { get: { tags: ["Engrain RAG"], security: bearer, summary: "List caller-owned RAG conversations for an authorized vehicle", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Conversation summaries" }, ...standardErrors } } },
    "/ai/agents": { get: { tags: ["Engrain AI Agents"], security: bearer, summary: "List agents available to the authenticated role", responses: { "200": { description: "Specialists, capabilities and role-filtered availability" }, ...standardErrors } } },
    "/ai/agents/{id}/execute": { post: { tags: ["Engrain AI Agents"], security: bearer, summary: "Ejecutar una consulta de agente de solo lectura", description: "AG-02 recupera conocimiento RAG local; AG-03 consulta diagnósticos; AG-04 consulta programaciones; AG-05 revisa cobertura; AG-06 agrega metadatos de evidencia sin abrir binarios; AG-07 resume órdenes de la organización de taller autorizada; AG-08 lee estudios guardados; AG-09 prepara una lista de comprobación previa a compra; AG-10 resume triage pendiente de revisión humana; AG-12 reúne un resumen interno del pasaporte. Cada herramienta verifica acceso y audita. No se ejecutan cambios vehiculares ni se afirman llamadas LLM externas. El campo question sólo aplica a AG-02.", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", pattern: "^AG-(02|03|04|05|06|07|08|09|10|12)$" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", oneOf: [{ required: ["vehicleId"] }, { required: ["organizationId"] }], additionalProperties: false, properties: { vehicleId: { type: "string", format: "cuid" }, organizationId: { type: "string", format: "cuid", description: "Used only by AG-07 for an authorized workshop." }, question: { type: "string", maxLength: 800, description: "Optional and used only for local AG-02 retrieval." } } } } } }, responses: { "200": { description: "Read-only result with source provenance, simulation state and limitations" }, "429": { description: "Rate limit exceeded" }, "501": { description: "Agent is in development" }, ...standardErrors } } },
    "/ai/workflows": { get: { tags: ["Engrain AI Agents"], security: bearer, summary: "Listar definiciones de workflows pendientes", description: "Sólo SUPER_ADMIN y WORKSHOP_ADMIN. Las definiciones no ejecutan ni comprueban una instancia n8n.", responses: { "200": { description: "Definiciones WF-01 a WF-11 y estado de desarrollo" }, ...standardErrors } } },
    "/work-orders/reception-preview": { post: { tags: ["Work orders"], security: bearer, summary: "Preparar recepción determinista sin crear una orden", description: "MECHANIC, WORKSHOP_ADMIN o SUPER_ADMIN; requiere acceso de servicio al vehículo y taller autorizado. La creación del borrador requiere una solicitud humana separada.", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["vehicleId", "reason"], additionalProperties: false, properties: { vehicleId: { type: "string" }, workshopId: { type: "string" }, reason: { type: "string", minLength: 5, maxLength: 2000 }, symptoms: { type: "string", maxLength: 3000 }, requestedService: { type: "string", maxLength: 160 }, observations: { type: "string", maxLength: 3000 } } } } } }, responses: { "200": { description: "Resumen, campos faltantes, advertencias y borrador para revisión humana" }, ...standardErrors } } },
    "/ai/jev/status": { get: { tags: ["Vehicle Triage"], security: bearer, summary: "Read non-sensitive Jev mode, configuration and last observed connection status; does not call the provider", responses: { "200": { description: "Configured mode/provider, credential-present boolean, Trust Center model status, and NOT_CHECKED until a real request succeeds or fails" }, ...standardErrors } } },
    "/ai/chat": { post: { tags: ["Engrain AI Agents"], security: bearer, summary: "Route an authorized question through a read-only specialized agent", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/AgentChatInput" } } } }, responses: { "200": { description: "Validated response, authorized citations, agent, tool audit, token usage and human-review status", content: { "application/json": { schema: { type: "object" } }, "text/event-stream": { schema: { type: "string", example: "event: result\\ndata: {\\\"success\\\":true,\\\"data\\\":{...}}\\n\\nevent: done\\ndata: [DONE]\\n\\n" } } } }, "429": { description: "Per-user and per-IP in-memory rate limit" }, ...standardErrors } } },
    "/ai/conversations": { get: { tags: ["Engrain AI Agents"], security: bearer, summary: "List only caller-owned conversations with currently authorized contexts", parameters: [{ name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 30 } }], responses: { "200": { description: "Accessible conversation summaries" }, ...standardErrors } } },
    "/ai/conversations/{id}": { get: { tags: ["Engrain AI Agents"], security: bearer, summary: "Read an owned conversation after rechecking vehicle and organization permissions", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Conversation metadata" }, ...standardErrors } } },
    "/ai/conversations/{id}/messages": { get: { tags: ["Engrain AI Agents"], security: bearer, summary: "Read conversation messages and persisted citations", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Messages with source references" }, ...standardErrors } } },
    "/rag/documents": { post: { tags: ["Engrain RAG"], security: bearer, summary: "Ingest authorized textual knowledge and create searchable chunks", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/KnowledgeDocumentInput" } } } }, responses: { "201": { description: "Document processed with chunk count and injection-risk metadata" }, ...standardErrors } } },
    "/rag/documents/{id}": { get: { tags: ["Engrain RAG"], security: bearer, summary: "Read authorized knowledge-document metadata without exposing hidden text", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Document metadata" }, ...standardErrors } } },
    "/rag/questions": { post: { tags: ["Engrain RAG"], security: bearer, summary: "Ask a read-only platform or authorized-organization knowledge question", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/RagQuestionInput" } } } }, responses: { "200": { description: "Evidence-grounded answer; insufficient evidence is stated explicitly" }, ...standardErrors } } },
    "/rag/conversations/{id}": { get: { tags: ["Engrain RAG"], security: bearer, summary: "Read caller-owned conversation and persisted response sources", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Conversation messages and citations" }, ...standardErrors } } },
    "/vehicles/{id}/decisions": {
      post: { tags: ["Decision Engine"], security: bearer, summary: "Create an auditable, human-review-required decision recommendation", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/DecisionInput" } } } }, responses: { "201": { description: "Decision with provider, model, latency, policy result and pending human review" }, ...standardErrors } },
      get: { tags: ["Decision Engine"], security: bearer, summary: "List authorized vehicle decision records", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Decision records" }, ...standardErrors } }
    },
    "/triage-vehicular": {
      post: { tags: ["Vehicle Triage"], security: bearer, summary: "Evaluate a vehicle report with Jev or the explicitly labeled local demo, then apply deterministic policy", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VehicleTriageInput" } } } }, responses: { "201": { description: "Persisted evaluation using the shared contract", content: { "application/json": { schema: { $ref: "#/components/schemas/VehicleTriageApiResponse" } } } }, "429": { description: "12 report requests per user per hour" }, ...standardErrors } },
    },
    "/triage-vehicular/{id}": { get: { tags: ["Vehicle Triage"], security: bearer, summary: "Read a triage after checking vehicle, workshop organization or reporter access", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Original report, Jev/fallback classification, exact probability distributions, deterministic warnings and append-only review history" }, ...standardErrors } } },
    "/triage-vehicular/{id}/review": { post: { tags: ["Vehicle Triage"], security: bearer, summary: "Append a review by a workshop administrator or authorized mechanic; never changes the original model result", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VehicleTriageReviewInput" } } } }, responses: { "200": { description: "Review recorded in AIHumanReview and audit history" }, ...standardErrors } } },
    "/decisions/{id}": { get: { tags: ["Decision Engine"], security: bearer, summary: "Read an authorized decision record", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Decision record" }, ...standardErrors } } },
    "/decisions/{id}/review": { post: { tags: ["Decision Engine"], security: bearer, summary: "Record the one-time review by an owner, MANAGE grant or super admin", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/DecisionReviewInput" } } } }, responses: { "200": { description: "Human-reviewed decision" }, "409": { description: "Decision already reviewed" }, ...standardErrors } } },
    "/governance/models": { get: { tags: ["Trust Center"], security: bearer, summary: "List registered AI models and declared limitations (SUPER_ADMIN only)", responses: { "200": { description: "Minimized model registry" }, ...standardErrors } } },
    "/governance/models/{id}/approval": { post: { tags: ["Trust Center"], security: bearer, summary: "Approve, suspend or retire an AI model with an audited human rationale (SUPER_ADMIN only)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["status", "rationale"], properties: { status: { type: "string", enum: ["ACTIVE", "SUSPENDED", "RETIRED"] }, rationale: { type: "string", minLength: 10, maxLength: 2000 }, externalReviewConfirmed: { type: "boolean", default: false } }, description: "Activating an externally processed model requires externalReviewConfirmed=true. This records human approval but does not assert legal compliance or provider certification." } } } }, responses: { "200": { description: "Model status and approver metadata updated and audited" }, ...standardErrors } } },
    "/governance/decision-logs": { get: { tags: ["Trust Center"], security: bearer, summary: "List minimized AI execution logs (SUPER_ADMIN only)", parameters: [{ name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 50 } }, { name: "vehicleId", in: "query", schema: { type: "string" } }, { name: "organizationId", in: "query", schema: { type: "string" } }, { name: "type", in: "query", schema: { type: "string", enum: ["VEHICLE_DECISION", "RAG_RESPONSE", "DIAGNOSTIC_ANALYSIS", "DOCUMENT_CLASSIFICATION", "SERVICE_CONSISTENCY_ANALYSIS", "VEHICLE_TRIAGE"] } }], responses: { "200": { description: "Hashes and metadata only; no raw prompts or full AI outputs" }, ...standardErrors } } },
    "/governance/decision-logs/{id}/human-reviews": { post: { tags: ["Trust Center"], security: bearer, summary: "Record an independent human review of an AI log (SUPER_ADMIN only)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/AIHumanReviewInput" } } } }, responses: { "201": { description: "Human review persisted and audited" }, ...standardErrors } } },
    "/governance/human-reviews": { get: { tags: ["Trust Center"], security: bearer, summary: "List human reviews (SUPER_ADMIN only)", responses: { "200": { description: "Review records" }, ...standardErrors } } },
    "/governance/risks": { get: { tags: ["Trust Center"], security: bearer, summary: "List AI and privacy risk register (SUPER_ADMIN only)", responses: { "200": { description: "Risk register" }, ...standardErrors } } },
    "/governance/data-inventory": { get: { tags: ["Trust Center"], security: bearer, summary: "List system data inventory and approved recipients (SUPER_ADMIN only)", responses: { "200": { description: "Data inventory" }, ...standardErrors } } },
    "/governance/policies": { get: { tags: ["Trust Center"], security: bearer, summary: "List active governance policies (SUPER_ADMIN only)", responses: { "200": { description: "Governance policies" }, ...standardErrors } } },
    "/governance/audit-logs": { get: { tags: ["Trust Center"], security: bearer, summary: "List minimized audit records (SUPER_ADMIN only)", responses: { "200": { description: "Audit records without IP addresses or arbitrary metadata" }, ...standardErrors } } },
    "/vehicles/{id}/vin-decode": { post: { tags: ["External vehicle data"], security: bearer, summary: "Decode the saved VIN through NHTSA vPIC", description: "Requires current vehicle OWNER/MANAGE access and the saved 17-character VIN. Sends the VIN and registered model year to NHTSA. Returns manufacturer-reported decode values only; not Costa Rican registry, ownership, accident, tax, inspection, fine, maintenance or mechanical status.", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", additionalProperties: false } } } }, responses: { "200": { description: "Normalized NHTSA vPIC data, including explicit NO_DATA result" }, "429": { description: "External query rate limit" }, "502": { description: "Provider timeout, failure or invalid response" }, ...standardErrors } } },
    "/vehicles/{id}/egobytes-report": { get: { tags: ["External vehicle data"], security: bearer, summary: "Read the last privately saved report without contacting Egobytes", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Saved report or null; current MANAGE access required" }, ...standardErrors } }, post: { tags: ["External vehicle data"], security: bearer, summary: "Consult a managed vehicle through Egobytes", description: "Explicit paid query; requires a managed vehicle, provider authorization and server-side configuration. A matching valid VIN is saved only if missing. The latest report is encrypted in private storage. Null means unknown.", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", additionalProperties: false, required: ["plateClass"], properties: { plateClass: { type: "string", enum: ["particular", "CL", "MOT"] } } } } } }, responses: { "200": { description: "Saved provider report and VIN save status; no certification" }, "409": { description: "Vehicle identity mismatch" }, "429": { description: "Rate limit" }, "502": { description: "Provider or storage failure" }, ...standardErrors } } },
    "/vehicles/{id}/egobytes-report/pdf": { post: { tags: ["External vehicle data"], security: bearer, summary: "Download the saved vehicle report as PDF", description: "Requires current MANAGE access and the current reportId. No new provider query.", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", additionalProperties: false, required: ["reportId"], properties: { reportId: { type: "string" } } } } } }, responses: { "200": { description: "PDF", content: { "application/pdf": { schema: { type: "string", format: "binary" } } } }, "429": { description: "Rate limit" }, ...standardErrors } } },
    "/external-providers": { get: { tags: ["External vehicle data"], security: bearer, summary: "List provider capability and authorization status", responses: { "200": { description: "Provider registry; not proof that a government integration is active" }, ...standardErrors } } },
    "/external-queries/plate": { post: { tags: ["External vehicle data"], security: bearer, summary: "Super-admin plate query without a vehicle context", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PlateExternalQueryInput" } } } }, responses: { "201": { description: "Query created" }, "429": { description: "Rate limited" }, ...standardErrors } } },
    "/external-queries/{id}": { get: { tags: ["External vehicle data"], security: bearer, summary: "Read an authorized external query", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Query with provider records and verification logs" }, ...standardErrors } } },
    "/external-queries/{id}/retry": { post: { tags: ["External vehicle data"], security: bearer, summary: "Retry an authorized external query", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "201": { description: "New immutable query attempt" }, "409": { description: "Query is not retryable" }, "429": { description: "Rate limited" }, ...standardErrors } } },
    "/external-queries/{id}/documents": { post: { tags: ["External vehicle data"], security: bearer, summary: "Upload an authorized provider document to private Supabase Storage", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, ...["x-document-institution", "x-document-type", "x-document-filename", "x-document-mime-type"].map((name) => ({ name, in: "header", required: true, schema: { type: "string" } }))], requestBody: { required: true, content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } } }, responses: { "201": { description: "Document stored privately with server-computed SHA-256" }, "413": { description: "Document exceeds 25 MB" }, ...standardErrors } } },
    "/external-queries/records/{id}/document-link": { get: { tags: ["External vehicle data"], security: bearer, summary: "Create a short-lived signed link to an authorized document", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Temporary URL and expiry timestamp" }, ...standardErrors } } },
    "/vehicles/{id}/events": { get: { tags: ["Trust"], security: bearer, summary: "Chronological immutable vehicle trust events", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Events with origin, author, integrity and evidence metadata" }, ...standardErrors } } },
    "/vehicles/{id}/ownerships": { get: { tags: ["Trust"], security: bearer, summary: "Vehicle ownership history", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Historical ownership records" }, ...standardErrors } } },
    "/vehicles/{id}/trust": { get: { tags: ["Trust Engine"], security: bearer, summary: "Read authorized provenance, evidence, alerts, disputes and audit-chain status; an empty technical history is NOT_AVAILABLE", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { ...standardErrors, "200": { description: "Chronological trust report, source limitations, no mechanical-health score and no claim that a documented procedure occurred" }, "404": { description: "Vehicle is unavailable to this actor" }, "429": { description: "40 requests per actor per 15 minutes" } } } },
    "/vehicles/{id}/trust/signals": { get: { tags: ["Trust Engine"], security: bearer, summary: "List neutral review signals for an authorized vehicle", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Indications that require review, not fraud conclusions" }, ...standardErrors } } },
    "/vehicles/{id}/disputes": {
      get: { tags: ["Trust Engine"], security: bearer, summary: "List vehicle history disputes", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Disputes with minimized author information" }, ...standardErrors } },
      post: { tags: ["Trust Engine"], security: bearer, summary: "Open a dispute without changing the disputed record", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["reason", "description"], properties: { reason: { type: "string", maxLength: 120 }, description: { type: "string", minLength: 10, maxLength: 4000 }, targetEntityType: { type: "string", enum: ["MaintenanceRecord", "VehicleEvent", "VehicleMileageLog", "DiagnosticScan", "ServiceEvidence"] }, targetEntityId: { type: "string" } } } } } }, responses: { ...standardErrors, "201": { description: "Dispute opened and audited" }, "422": { description: "Target record does not belong to vehicle" } } }
    },
    "/vehicles/{id}/evidences": { post: { tags: ["Trust Engine"], security: bearer, summary: "Upload private evidence; server validates file signature and computes SHA-256", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "x-evidence-filename", in: "header", required: true, schema: { type: "string", maxLength: 180 } }, { name: "x-evidence-mime-type", in: "header", required: true, schema: { type: "string", enum: ["application/pdf", "image/jpeg", "image/png", "image/webp"] } }, { name: "x-evidence-type", in: "header", required: true, schema: { type: "string", enum: ["IMAGE", "PDF", "INVOICE", "OBD_REPORT"] } }], requestBody: { required: true, content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } } }, responses: { ...standardErrors, "201": { description: "Private evidence metadata, server hash, and explicit integrity limitation; storage key is omitted" }, "413": { description: "File exceeds 10 MB" }, "422": { description: "Invalid metadata or file signature" }, "503": { description: "Supabase private storage is not configured" } } } },
    "/vehicles/{id}/mileage-logs": { post: { tags: ["Trust"], security: bearer, summary: "Record mileage and flag neutral inconsistencies", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "201": { description: "Mileage log and review signal" }, ...standardErrors } } },
    "/vehicles/{id}/maintenance-records": { post: { tags: ["Trust"], security: bearer, summary: "Create a versioned maintenance record", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/OwnerMaintenanceRecordInput" } } } }, responses: { "201": { description: "Draft maintenance record" }, ...standardErrors } } },
    "/vehicles/{id}/diagnostics": { get: { tags: ["Engrain Connect"], security: bearer, summary: "List authorized OBD2 diagnostic history with DTC alerts", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Diagnostics; simulated records expose isSimulated=true" }, ...standardErrors } } },
    "/vehicles/{id}/history-coverage": { get: { tags: ["History coverage"], security: bearer, summary: "Compute live, authorized history coverage without claiming completeness", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { ...standardErrors, "200": { description: "Metrics include intermediate calendar years with no Engrain events; this is not proof that no service occurred. Also returns known period, provenance, expected services, missing documentation, inconsistencies and limitations." }, "403": { description: "No vehicle access" }, "404": { description: "Vehicle not visible" } } } },
    "/vehicles/{id}/history-gaps": { get: { tags: ["History coverage"], security: bearer, summary: "List configured service intervals with no matching Engrain record", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Expected documentation gaps; no gap proves a service did not occur outside Engrain" }, ...standardErrors } } },
    "/vehicles/{id}/maintenance-expectations": {
      get: { tags: ["History coverage"], security: bearer, summary: "List source-labeled maintenance expectations for an authorized vehicle", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { ...standardErrors, "200": { description: "Intervals and source labels; owner custom intervals are not manufacturer recommendations" } } },
      post: { tags: ["History coverage"], security: bearer, summary: "Configure an explicit owner-defined service interval", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["serviceKey", "name"], properties: { serviceKey: { type: "string", maxLength: 80 }, name: { type: "string", maxLength: 160 }, matchTerms: { type: "array", maxItems: 12, items: { type: "string" } }, intervalKm: { type: "integer", minimum: 100 }, intervalDays: { type: "integer", minimum: 1 } }, additionalProperties: false } } } }, responses: { ...standardErrors, "201": { description: "Custom expectation; not a verified manufacturer interval" }, "403": { description: "Only the current owner can configure a custom interval" }, "409": { description: "Active expectation already exists for this service" } } }
    },
    "/vehicles/{id}/history-coverage/recalculate": { post: { tags: ["History coverage"], security: bearer, summary: "Recompute live coverage and append an immutable evaluation snapshot", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { ...standardErrors, "201": { description: "Evaluation with calculation method, source sets, result hash and audit entry" }, "403": { description: "Owner or MANAGE access required" } } } },
    "/vehicles/{id}/diagnostics/simulations": { post: { tags: ["Engrain Connect"], security: bearer, summary: "Create a clearly marked hackathon OBD2 simulation", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/DiagnosticSimulationInput" } } } }, responses: { "201": { description: "Finalized simulated scan with measurements" }, ...standardErrors } } },
    "/vehicles/{id}/diagnostics/measurements": { get: { tags: ["Engrain Connect"], security: bearer, summary: "Chartable time series for an OBD2 metric", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "metric", in: "query", required: true, schema: { type: "string", example: "coolant_temperature" } }, { name: "from", in: "query", schema: { type: "string", format: "date-time" } }, { name: "to", in: "query", schema: { type: "string", format: "date-time" } }, { name: "limit", in: "query", schema: { type: "integer", maximum: 1000, default: 250 } }], responses: { "200": { description: "Timestamped raw and normalized values with units and simulation flag" }, ...standardErrors } } },
    "/diagnostics/{id}": { get: { tags: ["Engrain Connect"], security: bearer, summary: "Read one authorized diagnostic including DTCs and measurements", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Diagnostic detail" }, ...standardErrors } } },
    "/diagnostics/{id}/measurements": { get: { tags: ["Engrain Connect"], security: bearer, summary: "Read all captured measurements for one diagnostic", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Measurements with raw values, units and timestamps" }, ...standardErrors } } },
    "/diagnostics/workshop-directory": { get: { tags: ["Engrain Connect"], security: bearer, summary: "List active workshops for report sharing", responses: { "200": { description: "Workshop identifiers and names only" }, ...standardErrors } } },
    "/diagnostics/shared-with-me": { get: { tags: ["Engrain Connect"], security: bearer, summary: "Read reports shared with the caller's active workshop memberships", responses: { "200": { description: "Minimized shared reports" }, ...standardErrors } } },
    "/diagnostics/{id}/shares": {
      get: { tags: ["Engrain Connect"], security: bearer, summary: "List report shares as current vehicle owner", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Active report shares" }, ...standardErrors } },
      post: { tags: ["Engrain Connect"], security: bearer, summary: "Share one report with a workshop", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["workshopId"], additionalProperties: false, properties: { workshopId: { type: "string" } } } } } }, responses: { "201": { description: "Report share created; the workshop may add observations" }, ...standardErrors } }
    },
    "/diagnostics/{id}/shares/{shareId}": { delete: { tags: ["Engrain Connect"], security: bearer, summary: "Revoke a report-specific share without deleting records", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "shareId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], responses: { "204": { description: "Share revoked or already absent" }, ...standardErrors } } },
    "/diagnostics/{id}/observations": { get: { tags: ["Engrain Connect"], security: bearer, summary: "Read workshop observations as current vehicle owner", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Preserved workshop observations" }, ...standardErrors } } },
    "/diagnostics/shares/{shareId}/observations": { post: { tags: ["Engrain Connect"], security: bearer, summary: "Append a workshop observation to an actively shared report", parameters: [{ name: "shareId", in: "path", required: true, schema: { type: "string", format: "uuid" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", additionalProperties: false, required: ["description", "idempotencyKey"], properties: { description: { type: "string", minLength: 3, maxLength: 2000 }, idempotencyKey: { type: "string", format: "uuid" }, workOrderId: { type: "string" } } } } } }, responses: { "201": { description: "Observation created or idempotent retry" }, ...standardErrors } } },
    "/assistant/vehicles/{id}/dtc-interpretation": { get: { tags: ["Engrain AI"], security: bearer, summary: "Interpret authorized DTCs with supporting record IDs", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "scanId", in: "query", schema: { type: "string" } }], responses: { "200": { description: "Structured interpretation, limitations and supportingRecords" }, ...standardErrors } } },
    "/assistant/vehicles/{id}/diagnostic-explanation": { get: { tags: ["Engrain AI"], security: bearer, summary: "Explain authorized diagnostics in plain language", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Structured explanation" }, ...standardErrors } } },
    "/assistant/vehicles/{id}/maintenance-analysis": { get: { tags: ["Engrain AI"], security: bearer, summary: "Analyze authorized maintenance history", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Structured maintenance analysis" }, ...standardErrors } } },
    "/assistant/vehicles/{id}/recommendations": { get: { tags: ["Engrain AI"], security: bearer, summary: "Suggest review of available service intervals", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Non-binding recommendations" }, ...standardErrors } } },
    "/assistant/vehicles/{id}/inconsistencies": { get: { tags: ["Engrain AI"], security: bearer, summary: "Surface neutral review signals in authorized history", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Neutral review signals; no fraud classification" }, ...standardErrors } } },
    "/assistant/vehicles/{id}/questions": { post: { tags: ["Engrain AI"], security: bearer, summary: "Answer a question about authorized vehicle history", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/HistoryQuestionInput" } } } }, responses: { "200": { description: "Structured answer with supporting record IDs" }, ...standardErrors } } },
    "/maintenance-records/{id}/finalize": { post: { tags: ["Trust"], security: bearer, summary: "Finalize and hash a maintenance record", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Finalized immutable record" }, "409": { description: "Already finalized" }, ...standardErrors } } },
    "/maintenance-records/{id}/service-verification": { get: { tags: ["Service Verification"], security: bearer, summary: "Read authorized service evidence dossier, append-only reviews and correction history", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Evidence state: DECLARED, DOCUMENTED, CORROBORATED, INDEPENDENTLY_INSPECTED or DISPUTED. State does not prove work occurred." }, ...standardErrors, "404": { description: "Maintenance is unavailable to this actor" }, "429": { description: "Trust query rate limit" } } } },
    "/maintenance-records/{id}/consistency": { get: { tags: ["Service Verification"], security: bearer, summary: "Run deterministic date, mileage, duplicate and evidence reuse checks", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Neutral review flags, not fraud accusations" }, ...standardErrors } } },
    "/maintenance-records/{id}/owner-receipt": { post: { tags: ["Service Verification"], security: bearer, summary: "Current recorded owner acknowledges receipt or lack of receipt", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["outcome"], properties: { outcome: { type: "string", enum: ["RECEIVED", "NOT_RECEIVED"] }, note: { type: "string", maxLength: 1000 } } } } } }, responses: { "201": { description: "Append-only acknowledgment; does not attest work occurred" }, ...standardErrors, "403": { description: "Only current recorded owner" } } } },
    "/maintenance-records/{id}/corroborations": { post: { tags: ["Service Verification"], security: bearer, summary: "Submit evidence-based corroboration by a different verified workshop", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["organizationId", "outcome", "note", "evidenceIds"], properties: { organizationId: { type: "string" }, outcome: { type: "string", enum: ["SUPPORTED", "DISCREPANCY", "INSUFFICIENT"] }, note: { type: "string", minLength: 10, maxLength: 2000 }, evidenceIds: { type: "array", minItems: 1, maxItems: 12, items: { type: "string" } } } } } } }, responses: { "201": { description: "Recorded comparison; does not establish that work physically occurred" }, "409": { description: "Originating workshop cannot verify itself" }, ...standardErrors } } },
    "/maintenance-records/{id}/independent-inspections": { post: { tags: ["Service Verification"], security: bearer, summary: "Record an inspection statement from a distinct, identity-verified workshop with an active service grant", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["organizationId", "outcome", "inspectedAt", "note", "evidenceIds"], properties: { organizationId: { type: "string" }, outcome: { type: "string", enum: ["SUPPORTED", "DISCREPANCY", "INSUFFICIENT"] }, inspectedAt: { type: "string", format: "date-time" }, note: { type: "string", minLength: 10, maxLength: 2000 }, evidenceIds: { type: "array", minItems: 1, maxItems: 12, items: { type: "string" } } } } } } }, responses: { "201": { description: "Append-only inspection record. Not a mechanical certification or guarantee" }, ...standardErrors, "403": { description: "Inspector lacks current verified workshop membership or vehicle grant" }, "409": { description: "Originator cannot independently inspect its own entry" } } } },
    "/maintenance-records/{id}/disputes": { post: { tags: ["Service Verification"], security: bearer, summary: "Open a maintenance dispute and attach owned vehicle evidence without changing the original", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["reason", "description"], properties: { reason: { type: "string", minLength: 3, maxLength: 120 }, description: { type: "string", minLength: 10, maxLength: 4000 }, evidenceIds: { type: "array", maxItems: 12, items: { type: "string" } } } } } } }, responses: { "201": { description: "Dispute and evidence links are append-only; state becomes DISPUTED" }, ...standardErrors } } },
    "/maintenance-records/{id}/consistency-analysis": { post: { tags: ["Service Verification"], security: bearer, summary: "Return deterministic checks and optionally AI-assisted inconsistency suggestions when governance permits", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "AI cannot certify mechanics or assert fraud; provider call is blocked unless model governance is ACTIVE" }, ...standardErrors } } },
    "/maintenance-records/{id}/corrections": { post: { tags: ["Trust"], security: bearer, summary: "Create a correction version without modifying a finalized record", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["correctionReason"], properties: { correctionReason: { type: "string", minLength: 10, maxLength: 2000 }, title: { type: "string", minLength: 3, maxLength: 160 }, category: { type: "string" }, description: { type: "string", maxLength: 10000 }, performedAt: { type: "string", format: "date-time" }, mileageKm: { type: "integer", minimum: 0 }, responsibleType: { type: "string" }, responsibleLabel: { type: "string", maxLength: 160 }, laborCostCents: { type: "integer", nullable: true }, currency: { type: "string", enum: ["CRC", "USD"], nullable: true }, evidenceIds: { type: "array", maxItems: 12, items: { type: "string" } } } } } } }, responses: { "201": { description: "Correction version created" }, "409": { description: "Original must be finalized" }, ...standardErrors } } },
    "/maintenance-records/{id}": {
      patch: { tags: ["Trust Engine"], security: bearer, summary: "Protected: direct maintenance update is refused; use a correction or dispute", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "409": { description: "AUDITED_RECORD_IMMUTABLE with correction guidance" }, ...standardErrors } },
      put: { tags: ["Trust Engine"], security: bearer, summary: "Protected: direct maintenance replacement is refused", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "409": { description: "AUDITED_RECORD_IMMUTABLE" }, ...standardErrors } },
      delete: { tags: ["Trust Engine"], security: bearer, summary: "Protected: ordinary deletion of maintenance is refused and audited", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "409": { description: "AUDITED_RECORD_IMMUTABLE" }, ...standardErrors } }
    },
    "/evidences/{id}/link": { get: { tags: ["Trust Engine"], security: bearer, summary: "Create a short-lived private evidence link after vehicle authorization", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { ...standardErrors, "200": { description: "No-store signed URL and expiry" }, "404": { description: "Evidence is unavailable to this actor" }, "503": { description: "Private storage unavailable" } } } },
    "/evidences/{id}/duplicate-check": { get: { tags: ["Service Verification"], security: bearer, summary: "Compare server-computed SHA-256 hashes across authorized evidence records", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Duplicate/reuse signal; matching bytes do not prove authenticity" }, ...standardErrors, "404": { description: "Evidence is unavailable to this actor" } } } },
    "/evidences/{id}/reviews": { post: { tags: ["Trust Engine"], security: bearer, summary: "SUPER_ADMIN appends an independent document review; does not attest work occurred", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["result", "note"], properties: { result: { type: "string", enum: ["SUPPORTED", "DISCREPANCY", "INSUFFICIENT"] }, note: { type: "string", minLength: 10, maxLength: 2000 } } } } } }, responses: { "201": { description: "Append-only human review" }, "409": { description: "Reviewer is the evidence uploader" }, ...standardErrors } } },
    "/organizations/{id}/workshop-verifications": { post: { tags: ["Trust Engine"], security: bearer, summary: "Workshop administrator requests manual identity review", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["method"], properties: { method: { type: "string", minLength: 3, maxLength: 80 }, referenceHash: { type: "string", pattern: "^[a-fA-F0-9]{64}$" } } } } } }, responses: { "201": { description: "PENDING_REVIEW; request does not grant verified status" }, ...standardErrors } } },
    "/workshop-verifications/{id}/review": { post: { tags: ["Trust Engine"], security: bearer, summary: "SUPER_ADMIN manually approves or rejects an identity request with expiry", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["status", "note"], properties: { status: { type: "string", enum: ["VERIFIED", "REJECTED"] }, note: { type: "string", minLength: 10, maxLength: 2000 }, validUntil: { type: "string", format: "date-time" } } } } } }, responses: { "200": { description: "Reviewed identity status" }, "409": { description: "Request closed or reviewer is requester" }, ...standardErrors } } },
    "/vehicle-disputes/{id}/review": { post: { tags: ["Trust Engine"], security: bearer, summary: "SUPER_ADMIN appends dispute review status; does not edit vehicle history", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["status", "reviewSummary"], properties: { status: { type: "string", enum: ["UNDER_REVIEW", "RESOLVED", "DISMISSED"] }, reviewSummary: { type: "string", minLength: 10, maxLength: 2000 } } } } } }, responses: { "200": { description: "Updated dispute state and audit event" }, "409": { description: "Reviewer is the dispute opener" }, ...standardErrors } } },
    "/vehicle-studies": { post: { tags: ["Vehicle intelligence"], security: bearer, summary: "Create a source-aware vehicle study by plate; MANAGE access required", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VehicleStudyInput" } } } }, responses: { "201": { description: "Partial or complete study with per-section provenance; unavailable institutional sources stay manual-required" }, "409": { description: "Ambiguous plate match" }, "429": { description: "Study rate limit" }, ...standardErrors } } },
    "/vehicle-studies/{id}": { get: { tags: ["Vehicle intelligence"], security: bearer, summary: "Read a private study and latest section versions (MANAGE required)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Study with per-section status, provenance, observations, evidence references and warnings" }, ...standardErrors } } },
    "/vehicle-studies/{id}/progress": { get: { tags: ["Vehicle intelligence"], security: bearer, summary: "Read section progress and coverage counts", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Latest section status and coverage indicators" }, ...standardErrors } } },
    "/vehicle-studies/{id}/sources": { get: { tags: ["Vehicle intelligence"], security: bearer, summary: "Read all source observations for each latest section", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Conflicting sources remain separately identifiable" }, ...standardErrors } } },
    "/vehicle-studies/{id}/sections/{sectionKey}/refresh": { post: { tags: ["Vehicle intelligence"], security: bearer, summary: "Re-query adapters or refresh one Engrain section as a new immutable version", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "sectionKey", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "New section version created; prior section version retained" }, "429": { description: "Rate limited" }, ...standardErrors } } },
    "/vehicle-studies/{id}/shares": { post: { tags: ["Vehicle intelligence", "Passports"], security: bearer, summary: "Create an expiring Passport link for explicitly selected sections", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VehicleStudyShareInput" } } } }, responses: { "201": { description: "Share token, Passport ID, expiry and allowed section keys" }, ...standardErrors } } },
    "/vehicle-studies/{id}/shares/{shareId}/revoke": { post: { tags: ["Vehicle intelligence", "Passports"], security: bearer, summary: "Revoke a scoped study share immediately", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "shareId", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Share and linked Passport revoked" }, ...standardErrors } } },
    "/vehicle-studies/{id}/questions": { post: { tags: ["Vehicle intelligence", "Engrain RAG"], security: bearer, summary: "Ask RAG about the authorized vehicle study", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VehicleStudyQuestion" } } } }, responses: { "200": { description: "Grounded RAG response and citations" }, ...standardErrors } } },
    "/vehicle-studies/{id}/report.pdf": { get: { tags: ["Vehicle intelligence"], security: bearer, summary: "Download a private PDF report (MANAGE required)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "PDF report with provenance and limitations; simulated data gets a demonstration watermark" }, ...standardErrors } } },
    "/vehicle-studies/public/{publicToken}": { get: { tags: ["Vehicle intelligence", "Passports"], summary: "Read only the explicitly shared study sections without login", parameters: [{ name: "publicToken", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Scoped passport view with owner data minimized" }, "404": { description: "Expired, revoked or unavailable" }, "429": { description: "Public-link rate limit exceeded" } } } },
    "/vehicle-studies/public/{publicToken}/questions": { post: { tags: ["Vehicle intelligence", "Engrain RAG"], summary: "Ask a local evidence-only question over shared sections", parameters: [{ name: "publicToken", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/VehicleStudyQuestion" } } } }, responses: { "200": { description: "Local answer with citations restricted to shared sections" }, "404": { description: "Expired, revoked or unavailable" }, "429": { description: "Public-link rate limit exceeded" } } } },
    "/vehicle-studies/public/{publicToken}/report.pdf": { get: { tags: ["Vehicle intelligence", "Passports"], summary: "Download the scoped public study PDF", parameters: [{ name: "publicToken", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Scoped PDF, visibly marked if simulated" }, "404": { description: "Expired, revoked or unavailable" }, "429": { description: "Public-link rate limit exceeded" } } } },
    "/passports": { post: { tags: ["Passports"], security: bearer, summary: "Create a random, expiring shareable passport", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/PassportInput" } } } }, responses: { "201": { description: "Passport with publicUrl and 256-bit public token" }, ...standardErrors } } },
    "/passports/{id}": {
      parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
      get: { tags: ["Passports"], security: bearer, summary: "Read a private passport with MANAGE access", responses: { "200": { description: "Private passport" }, ...standardErrors } },
      patch: {
        tags: ["Passports"], security: bearer, summary: "Change visibility or revoke a link; revoked links cannot be reactivated",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { visibility: { type: "string", enum: ["PRIVATE", "SHAREABLE", "PUBLIC"] }, status: { type: "string", enum: ["ACTIVE", "REVOKED"] } },
                additionalProperties: false
              }
            }
          }
        },
        responses: { "200": { description: "Updated passport" }, "409": { description: "Revoked link cannot be reactivated" }, ...standardErrors }
      },
      delete: { tags: ["Passports"], security: bearer, summary: "Revoke a passport link immediately", responses: { "200": { description: "Revoked passport" }, ...standardErrors } }
    },
    "/passports/{id}/qr": { get: { tags: ["Passports"], security: bearer, summary: "Generate an in-memory PNG QR code for an active passport link", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "publicUrl and qrCodeDataUrl" }, "409": { description: "Passport is revoked or expired" }, ...standardErrors } } },
    "/passports/public/{publicToken}": { get: { tags: ["Passports"], summary: "Public privacy-filtered vehicle passport; no login required", parameters: [{ name: "publicToken", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Technical history, evidence metadata, coverage, gaps and alerts without personal data" }, "404": { description: "Unavailable, revoked or expired" }, "429": { description: "Public-link rate limit exceeded" } } } }
    , "/vehicles/{id}/transfers": { post: { tags: ["Transfers"], security: bearer, summary: "Initiate a platform-only digital ownership transfer", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "201": { description: "Pending transfer and legal limitation notice" }, ...standardErrors } } }
    , "/transfers/{id}/accept": { post: { tags: ["Transfers"], security: bearer, summary: "Accept a pending transfer as the invited account", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Ownership updated; active grants and passport links revoked" }, "409": { description: "Transfer expired or no longer pending" }, ...standardErrors } } },
    "/catalog/brands": { get: { tags: ["Vehicle catalog"], summary: "List active catalog brands", parameters: [{ name: "q", in: "query", schema: { type: "string" } }, { name: "year", in: "query", schema: { type: "integer", minimum: 1886, maximum: 2100 } }, { name: "marketStatus", in: "query", schema: { type: "string", enum: ["CURRENT", "DISCONTINUED", "UNKNOWN"] } }, { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 50, default: 20 } }, { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } }], responses: { "200": { description: "Brands with aliases, sources and model counts" }, "422": { description: "Invalid query parameters" } } } },
    "/catalog/brands/{id}/models": { get: { tags: ["Vehicle catalog"], summary: "List models for a brand", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "q", in: "query", schema: { type: "string" } }, { name: "year", in: "query", schema: { type: "integer" } }, { name: "marketStatus", in: "query", schema: { type: "string", enum: ["CURRENT", "DISCONTINUED", "UNKNOWN"] } }, { name: "limit", in: "query", schema: { type: "integer", maximum: 50, default: 20 } }, { name: "offset", in: "query", schema: { type: "integer", default: 0 } }], responses: { "200": { description: "Models and eligible years" }, "404": { description: "Brand not found" }, "422": { description: "Invalid parameters" } } } },
    "/catalog/models/{id}": { get: { tags: ["Vehicle catalog"], summary: "Read model, aliases, generations, years and source metadata", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Catalog model" }, "404": { description: "Model not found" } } } },
    "/catalog/models/{id}/years": { get: { tags: ["Vehicle catalog"], summary: "List confirmed model years and source-reported years distinctly", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Years include yearKind and generation" }, "404": { description: "Model not found" } } } },
    "/catalog/models/{id}/trims": { get: { tags: ["Vehicle catalog"], summary: "List trims, engines and known specifications", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }, { name: "year", in: "query", schema: { type: "integer", minimum: 1886, maximum: 2100 } }], responses: { "200": { description: "Known trim options; unavailable characteristics are omitted" }, "404": { description: "Model not found" } } } },
    "/catalog/search": { get: { tags: ["Vehicle catalog"], summary: "Search brands, models, styles, aliases and year", parameters: [{ name: "q", in: "query", required: true, schema: { type: "string", minLength: 1, maxLength: 120 } }, { name: "year", in: "query", schema: { type: "integer" } }, { name: "brandId", in: "query", schema: { type: "string" } }, { name: "marketStatus", in: "query", schema: { type: "string", enum: ["CURRENT", "DISCONTINUED", "UNKNOWN"] } }, { name: "limit", in: "query", schema: { type: "integer", maximum: 50, default: 20 } }, { name: "offset", in: "query", schema: { type: "integer", default: 0 } }], responses: { "200": { description: "Ranked candidates with source references" }, "422": { description: "Missing or invalid q" } } } },
    "/catalog/vehicles/{id}/specifications": { get: { tags: ["Vehicle catalog"], summary: "Read sourced specifications for catalog model-year or trim ID", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", description: "Catalog model-year ID or trim ID" } }], responses: { "200": { description: "Specifications and provenance" }, "404": { description: "Catalog vehicle not found" } } } },
    "/catalog/vehicles/{id}/images": { get: { tags: ["Vehicle catalog"], summary: "Read catalog images with license and author attribution", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", description: "Catalog model-year ID or trim ID" } }], responses: { "200": { description: "Licensed images only; empty list when none are approved" }, "404": { description: "Catalog vehicle not found" } } } },
    "/catalog/admin/sources": {
      get: { tags: ["Vehicle catalog administration"], security: bearer, summary: "List registered sources (SUPER_ADMIN)", responses: { "200": { description: "Sources and reuse-permission status" }, ...standardErrors } },
      post: { tags: ["Vehicle catalog administration"], security: bearer, summary: "Register source and license review metadata (SUPER_ADMIN)", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CatalogSourceInput" } } } }, responses: { "201": { description: "Source registered" }, "409": { description: "Source code already exists" }, ...standardErrors } }
    },
    "/catalog/admin/imports/preview": { post: { tags: ["Vehicle catalog administration"], security: bearer, summary: "Validate CSV or JSON catalog import without applying rows (SUPER_ADMIN; 10/hour)", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CatalogImportRequest" } } } }, responses: { ...standardErrors, "201": { description: "Validation issues, counts and SHA-256 import audit ID" }, "422": { description: "Malformed or unauthorized source data" }, "429": { description: "Catalog import rate limit" } } } },
    "/catalog/admin/imports": {
      post: { tags: ["Vehicle catalog administration"], security: bearer, summary: "Validate and atomically import licensed catalog rows (SUPER_ADMIN; 10/hour)", requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CatalogImportRequest" } } } }, responses: { ...standardErrors, "201": { description: "Commit audit record and affected model IDs" }, "409": { description: "Normalized alias conflict" }, "422": { description: "Import rejected; see validation issues" }, "429": { description: "Catalog import rate limit" } } },
      get: { tags: ["Vehicle catalog administration"], security: bearer, summary: "List import audit records (SUPER_ADMIN)", parameters: [{ name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 50, default: 20 } }, { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } }], responses: { "200": { description: "Imports, source IDs, row counts, status and content hash" }, ...standardErrors } }
    },
    "/catalog/admin/imports/{id}": { get: { tags: ["Vehicle catalog administration"], security: bearer, summary: "Get one import validation/commit audit record (SUPER_ADMIN)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { ...standardErrors, "200": { description: "Import metadata and validation results; raw import file is not retained" }, "404": { description: "Import not found" } } } },
    "/catalog/admin/models": { post: { tags: ["Vehicle catalog administration"], security: bearer, summary: "Submit a missing model for separate human review (SUPER_ADMIN)", requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["brandId", "sourceId", "name"], properties: { brandId: { type: "string" }, sourceId: { type: "string" }, name: { type: "string" }, registralStyle: { type: "string" }, segment: { type: "string" }, bodyTypeCode: { type: "string" }, marketStatus: { type: "string", enum: ["CURRENT", "DISCONTINUED", "UNKNOWN"] }, aliases: { type: "array", items: { type: "string" } } } } } } }, responses: { "202": { description: "Pending catalog entry" }, "409": { description: "Normalized model already exists" }, ...standardErrors } } },
    "/catalog/admin/models/{id}/review": { post: { tags: ["Vehicle catalog administration"], security: bearer, summary: "Approve or reject a pending catalog model (SUPER_ADMIN; submitter cannot self-approve)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["decision", "reviewNote"], properties: { decision: { type: "string", enum: ["APPROVED", "REJECTED"] }, reviewNote: { type: "string", minLength: 3, maxLength: 2000 } } } } } }, responses: { ...standardErrors, "200": { description: "Reviewed catalog model" }, "403": { description: "Submitter cannot review own entry" }, "409": { description: "Entry is not pending" } } } },
    "/vehicles/{id}/catalog-matches": { get: { tags: ["Vehicle catalog"], security: bearer, summary: "Suggest catalog matches for an authorized vehicle; does not link automatically", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Ranked suggestions with autoAssigned=false and confirmation required" }, ...standardErrors } } },
    "/vehicles/{id}/catalog-link": { put: { tags: ["Vehicle catalog"], security: bearer, summary: "Explicitly link vehicle to selected matching catalog year/trim (MANAGE required)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CatalogVehicleLinkInput" } } } }, responses: { ...standardErrors, "200": { description: "Link and audit metadata" }, "403": { description: "MANAGE access required" }, "422": { description: "Year semantics/year mismatch or trim mismatch" } } } },
    "/vehicle-verifications/vehicles/{vehicleId}/workspace": { get: { tags: ["Vehicle verification"], security: bearer, summary: "Load authorized workshop history and evidence metadata for a vehicle review", parameters: [{ name: "vehicleId", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Vehicle history with provenance, maintenance, work orders and OBD2 data" }, ...standardErrors } } },
    "/vehicle-verifications/vehicles/{vehicleId}": {
      get: { tags: ["Vehicle verification"], security: bearer, summary: "List certificate versions for a vehicle with current workshop grant", parameters: [{ name: "vehicleId", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Certificate version list" }, ...standardErrors } },
      post: { tags: ["Vehicle verification"], security: bearer, summary: "Create a verification draft (MECHANIC or WORKSHOP_ADMIN with SERVICE/MANAGE grant)", parameters: [{ name: "vehicleId", in: "path", required: true, schema: { type: "string" } }], requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["checklist"], description: "Checklist item fields and allowed values are documented in docs/API_CONTRACT.md" } } } }, responses: { "201": { description: "Draft created; evidence references must belong to the vehicle" }, ...standardErrors } }
    },
    "/vehicle-verifications/{id}": { get: { tags: ["Vehicle verification"], security: bearer, summary: "Read a certificate draft or issued record within its workshop", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Certificate and authorized vehicle identification" }, ...standardErrors } }, patch: { tags: ["Vehicle verification"], security: bearer, summary: "Edit only a draft; issued versions are immutable", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Updated draft" }, "409": { description: "Issued snapshot cannot be edited" }, ...standardErrors } } },
    "/vehicle-verifications/{id}/submit": { post: { tags: ["Vehicle verification"], security: bearer, summary: "Submit a draft for workshop administrator review", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Pending review" }, ...standardErrors } } },
    "/vehicle-verifications/{id}/issue": { post: { tags: ["Vehicle verification"], security: bearer, summary: "Approve and issue an immutable, HMAC-signed snapshot (WORKSHOP_ADMIN only)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { ...standardErrors, "200": { description: "Issued certificate and public validation URL" }, "403": { description: "Workshop administrator role required" } } } },
    "/vehicle-verifications/{id}/revisions": { post: { tags: ["Vehicle verification"], security: bearer, summary: "Create a correction draft as the next version without changing the issued snapshot", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "201": { description: "New draft version" }, ...standardErrors } } },
    "/vehicle-verifications/{id}/revoke": { post: { tags: ["Vehicle verification"], security: bearer, summary: "Revoke an issued certificate with an immutable reason (WORKSHOP_ADMIN only)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Revoked; original snapshot retained" }, ...standardErrors } } },
    "/vehicle-verifications/{id}/report.pdf": { get: { tags: ["Vehicle verification"], security: bearer, summary: "Download signed certificate PDF with QR validation; workshop grant required", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Immutable PDF with official ENGRAIN logo and online QR validation", content: { "application/pdf": { schema: { type: "string", format: "binary" } } } }, ...standardErrors } } },
    "/vehicle-verifications/public/{publicToken}": { get: { tags: ["Vehicle verification"], summary: "Rate-limited public validation with minimized data; no owner, VIN or evidence files", parameters: [{ name: "publicToken", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Certificate status, signature integrity, masked vehicle and reviewed-item statuses" }, "404": { description: "Unavailable certificate or link revoked by owner" }, "429": { description: "Public request limit exceeded" } } } },
    "/vehicle-verifications/owner/vehicles/{vehicleId}": { get: { tags: ["Vehicle verification"], security: bearer, summary: "Show the current owner's issued certificate history", parameters: [{ name: "vehicleId", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Certificate history and owner-controlled public-link state" }, ...standardErrors } } },
    "/vehicle-verifications/owner/{id}/report.pdf": { get: { tags: ["Vehicle verification"], security: bearer, summary: "Download a historical certificate PDF as the current owner", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Original signed PDF, including its current revocation state" }, ...standardErrors } } },
    "/vehicle-verifications/owner/{id}/revoke-public-access": { post: { tags: ["Vehicle verification"], security: bearer, summary: "Disable public validation without deleting or revoking the certificate", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Public link disabled; owner history and original remain available" }, ...standardErrors } } }
  }
};
