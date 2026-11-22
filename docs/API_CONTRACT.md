# Contrato de API — ENGRAIN v1

Base URL: `http://localhost:3000/api/v1`. Todas las fechas son ISO 8601 UTC y todos los IDs internos son CUID. Swagger: `/docs`; especificación JSON: `/docs.json`.

## Sobre de respuesta y seguridad

Catalog endpoint details, permissions, JSON examples, validation limits and errors are maintained in [CATALOG_API_CONTRACT.md](CATALOG_API_CONTRACT.md). Swagger UI is at `/docs`; OpenAPI JSON is at `/docs.json` and includes public, admin and registered-vehicle catalog routes.

Una respuesta correcta tiene `{ "success": true, "data": { ... } }`. Un error tiene `{ "success": false, "error": { "code", "message", "details?" }, "meta": { "requestId" } }`.

Salvo donde se indique **público**, las rutas requieren `Authorization: Bearer <accessToken>`. El token está ligado a una sesión activa; revocar la sesión invalida sus access tokens. Las rutas `/auth/register`, `/auth/login` y `/auth/refresh` aceptan como máximo 10 intentos por IP y ruta cada 15 minutos por defecto (`429 RATE_LIMITED`).

| Código | Significado |
| --- | --- |
| `401` | Token, credencial o sesión inválidos (`INVALID_TOKEN`, `SESSION_REVOKED`). |
| `403` | El rol o permiso no permite la acción (`FORBIDDEN`). |
| `404` | Recurso inexistente o no visible para evitar filtrar datos privados. |
| `409` | Duplicado, como email o VIN (`RESOURCE_CONFLICT`). |
| `422` | Validación Zod fallida; revisar `error.details`. |
| `429` | Límite de autenticación alcanzado. |
| `501` | Módulo contratado aún no habilitado en el MVP. |

## Roles

`SUPER_ADMIN`, `WORKSHOP_ADMIN`, `MECHANIC`, `VEHICLE_OWNER`, `DEALERSHIP_ADMIN` y `SALES_AGENT` son los únicos valores admitidos. Además del rol global, los usuarios de organización necesitan una `OrganizationMember` activa; ningún rol de taller recibe acceso a un vehículo sin un `VehicleAccessGrant` vigente.

## Autenticación y sesiones

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `POST /auth/register` | Público, rate limited | `name`, `email`, `password` (8–128) | `201`, `409`, `422`, `429` |
| `POST /auth/login` | Público, rate limited | `email`, `password` | `200`, `401`, `422`, `429` |
| `POST /auth/refresh` | Público, rate limited | `refreshToken` | `200`, `401`, `429` |
| `GET /auth/me` | Sesión activa | — | `200`, `401` |
| `GET /auth/sessions` | Sesión activa | — | `200`, `401` |
| `DELETE /auth/sessions/:id` | Dueño de sesión | CUID `id` | `204`, `401`, `404` |

Registro, login y refresh retornan:

```json
{
  "success": true,
  "data": {
    "user": { "id": "cuid", "name": "Olivia Owner", "email": "owner@engrain.test", "role": "VEHICLE_OWNER" },
    "sessionId": "cuid",
    "accessToken": "jwt",
    "refreshToken": "jwt",
    "refreshExpiresAt": "2026-11-27T00:00:00.000Z"
  }
}
```

## Transferencia digital de propiedad (MVP)

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `POST /vehicles/:id/transfers` | Dueño actual o `SUPER_ADMIN` | `{ "recipientEmail": "...", "expiresAt?": "ISO" }`; por defecto 7 días, máximo 30 | `201`, `403`, `404`, `422` |
| `POST /transfers/:id/accept` | Sesión de la cuenta invitada por correo | CUID `id` | `200`, `404`, `409` |

Al aceptar, se cierra la titularidad actual en ENGRAIN, se crea la nueva, se registra auditoría/evento y se revocan grants de acceso y enlaces de pasaporte activos para proteger al nuevo dueño. La API siempre devuelve el aviso: **la transferencia digital no sustituye ningún traspaso legal, registral, notarial ni contractual del vehículo**.

El cliente nunca registra ni pone tokens en URL. El refresh token rota al usarse y sólo su hash SHA-256 se persiste.

## Organizaciones y talleres

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `GET /organizations/me` | Sesión activa | — | `200`, `401` |
| `POST /organizations` | Sesión activa | `name`, `type` (`WORKSHOP`/`DEALERSHIP`), `taxId?`, `email?`, `phone?`, `address?` | `201`, `409`, `422` |
| `POST /workshops` | `WORKSHOP_ADMIN` de la organización o `SUPER_ADMIN` | `organizationId`, `name`, `phone?`, `address?` | `201`, `403`, `404`, `409` |
| `GET /workshops/:id/vehicles` | Miembro activo del taller o `SUPER_ADMIN` | CUID `id` | `200`, `404` |

Crear una organización incorpora al solicitante como `WORKSHOP_ADMIN` o `DEALERSHIP_ADMIN`. Un taller se vincula uno-a-uno con una organización `WORKSHOP`.

## Vehículos, propiedad y grants

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `GET /vehicles` | Sesión activa | — | `200`, `401` |
| `POST /vehicles` | Sesión activa | `vin`, `plate?`, `make`, `model`, `year`, `mileageKm?`, `dataSource?`, `registeredOrganizationId?` | `201`, `409`, `422` |
| `GET /vehicles/:id` | Dueño actual, grant activo o `SUPER_ADMIN` | CUID `id` | `200`, `404` |
| `PATCH /vehicles/:id` | Dueño / grant `MANAGE` / super admin | Campos editables excepto VIN | `200`, `403`, `404`, `422` |
| `DELETE /vehicles/:id` | Dueño / grant `MANAGE` / super admin | CUID `id` | `204`, `403`, `404` |
| `POST /vehicles/:id/access-grants` | Dueño / `MANAGE` / super admin | exactamente uno de `granteeUserId`, `organizationId`, `workshopId`; `permission` (`VIEW`, `SERVICE`, `MANAGE`), `expiresAt?` | `201`, `403`, `404`, `422` |
| `GET /vehicles/:id/timeline` | Dueño o grant activo | CUID `id` | `200`, `404` |

Ejemplo de registro:

```json
{
  "vin": "1HGCM82633A004352",
  "plate": "DEMO-001",
  "make": "Honda",
  "model": "Accord",
  "year": 2020,
  "mileageKm": 72450,
  "dataSource": "MANUAL"
}
```

VIN es único global y se normaliza a mayúsculas. Crear un vehículo también crea un `VehicleOwnership` actual. Archivar no borra mantenimientos, diagnósticos ni el historial de propiedad. La timeline sólo devuelve `MaintenanceRecords`, `DiagnosticScans`/DTCs y `VehicleMileageLogs` que pertenecen al vehículo autorizado.

Un grant de taller se resuelve contra la organización del taller y una membresía activa; ser mecánico en otro taller no da acceso. Esta regla es la frontera de aislamiento entre organizaciones.

## Núcleo de confianza y timeline

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `GET /vehicles/:id/ownerships` | Dueño o grant activo | CUID `id` | `200`, `404` |
| `GET /vehicles/:id/events` | Dueño o grant activo | CUID `id` | `200`, `404` |
| `POST /vehicles/:id/mileage-logs` | Dueño o grant `SERVICE`/`MANAGE` | `mileageKm`, `recordedAt?`, `recordSource`, `identityStatus?`, `organizationId?` | `201`, `403`, `422` |
| `POST /vehicles/:id/maintenance-records` | Dueño o grant `SERVICE`/`MANAGE` | mantenimiento, fuente, organización/taller y evidencias opcionales | `201`, `403`, `422` |
| `POST /maintenance-records/:id/finalize` | Dueño o grant `SERVICE`/`MANAGE` | — | `200`, `404`, `409` |
| `POST /maintenance-records/:id/corrections` | Dueño o grant `SERVICE`/`MANAGE` | `correctionReason` y campos reemplazados | `201`, `404`, `409`, `422` |

`recordSource` acepta exclusivamente `OBD2_DEVICE`, `WORKSHOP_RECORDED`, `EVIDENCE_BACKED`, `OWNER_DECLARED` o `SIMULATED`. Los registros de taller requieren organización y taller válidos; sólo `SUPER_ADMIN` puede generar registros `SIMULATED`.

Una evidencia declara `{ storageKey, fileName, mimeType, sizeBytes, sha256, type }`. `sha256` es obligatorio y debe ser un digest hexadecimal SHA-256 de 64 caracteres. La API almacena metadatos, no binarios.

Finalizar un mantenimiento calcula `contentHash` y `finalizedHash`, conserva autor/organización/fuente/evidencias y bloquea la modificación ordinaria. Una corrección no toca el registro finalizado: inserta una versión nueva con `supersedesId`, número de versión mayor y motivo obligatorio. Integridad, evidencia y verificación de identidad se exponen separadamente y no constituyen prueba de ocurrencia física del servicio.

Cuando una lectura nueva es inferior a una lectura previa del mismo vehículo, se crea el evento `MILEAGE_INCONSISTENCY_DETECTED` con un mensaje de revisión. Nunca se etiqueta a una persona como fraudulenta.

## Engrain Connect — OBD2 de sólo lectura

Las lecturas OBD2 son estrictamente de **sólo lectura**: la API no programa ECUs, borra DTCs ni controla componentes. Los registros conservan `rawValue`, `normalizedValue`, `unit`, `capturedAt`, `recordSource`, proveedor y payload original. `isSimulated: true` y `recordSource: "SIMULATED"` aparecen tanto en la base de datos como en las respuestas de demostración; no representan una conexión física. `physicalConnectionVerified` sólo puede ser `true` tras validar un adaptador de hardware compatible; el MVP no expone una ruta para conexiones físicas.

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `GET /vehicles/:id/diagnostics` | Dueño o grant activo | CUID `id` | `200`, `404` |
| `POST /vehicles/:id/diagnostics/simulations` | `SUPER_ADMIN` con acceso al vehículo | `{ "scenario": "healthy"\|"misfire"\|"catalyst"\|"cooling" }` | `201`, `403`, `404`, `422` |
| `GET /diagnostics/:id` | Dueño o grant activo del vehículo del scan | CUID `id` | `200`, `404` |
| `GET /diagnostics/:id/measurements` | Dueño o grant activo | CUID `id` | `200`, `404` |
| `GET /vehicles/:id/diagnostics/measurements` | Dueño o grant activo | `metric` snake_case obligatorio; `from?`, `to?` ISO 8601, `limit?` 1–1000 | `200`, `404`, `422` |

Escenarios del simulador incluyen VIN, DTCs, RPM, temperatura de refrigerante, velocidad, nivel/ajuste de combustible, sensores, voltaje y monitores. Por ejemplo, `misfire` registra `P0300`. Un diagnóstico finalizado incluye hashes de contenido y finalización, su evento `DIAGNOSTIC_RECORDED` y `AuditLog`; no se ofrece una actualización ni eliminación ordinaria.

Ejemplo de lectura simulada:

```json
{
  "success": true,
  "data": {
    "diagnostic": {
      "id": "cuid",
      "recordSource": "SIMULATED",
      "isSimulated": true,
      "physicalConnectionVerified": false,
      "providerKey": "simulated-obd",
      "troubleCodes": [{ "code": "P0300", "severity": "WARNING" }],
      "measurements": [{ "metric": "engine_rpm", "rawValue": "920", "normalizedValue": 920, "unit": "rpm" }]
    }
  }
}
```

Para gráficos, el frontend usa la serie de mediciones y debe etiquetar o filtrar el punto mediante `scan.isSimulated`. Para alertas, usa `troubleCodes[].severity`; no convierte una alerta en diagnóstico mecánico concluyente.

## Engrain AI — asistente de historial autorizado

| Método y ruta | Acceso | Propósito / parámetros | Respuestas |
| --- | --- | --- | --- |
| `GET /assistant/vehicles/:id/dtc-interpretation` | Dueño o grant activo | `scanId?`; interpreta DTCs | `200`, `404`, `422` |
| `GET /assistant/vehicles/:id/diagnostic-explanation` | Dueño o grant activo | `scanId?`; explicación sencilla | `200`, `404`, `422` |
| `GET /assistant/vehicles/:id/maintenance-analysis` | Dueño o grant activo | historial de mantenimientos | `200`, `404` |
| `GET /assistant/vehicles/:id/recommendations` | Dueño o grant activo | revisiones según intervalos disponibles | `200`, `404` |
| `GET /assistant/vehicles/:id/inconsistencies` | Dueño o grant activo | señales neutrales para revisión | `200`, `404` |
| `POST /assistant/vehicles/:id/questions` | Dueño o grant activo | `{ "question": "...", "scanId?": "cuid" }` | `200`, `404`, `422` |

Todas las respuestas tienen `{ provider, fallbackUsed, simulatedDataIncluded, response, supportingRecords, limitations }`. `supportingRecords` enumera los IDs y fechas de scans, DTCs, mantenimientos, intervalos y kilometrajes que respaldan la salida. El proveedor por defecto es el catálogo local; si se configura un proveedor compatible y no está disponible, la respuesta vuelve al catálogo local (`fallbackUsed: true`). La IA nunca modifica registros, certifica reparaciones ni garantiza el estado mecánico. A un proveedor remoto sólo se le entrega historial técnico autorizado, sin propietarios, sesiones ni grants.

## Engrain RAG — conocimiento recuperado y trazable

Engrain RAG usa PostgreSQL/Supabase y Prisma, conforme a la excepción vigente del proyecto. La primera recuperación emplea búsqueda de texto completo PostgreSQL (`tsvector` + índice GIN); no se añade otra base de datos. Los embeddings son opcionales y están desactivados hasta que se instale un adaptador local multilingüe. DeepSeek se consume sólo si `DEEPSEEK_API_KEY` está configurada; si no existe o falla, se responde exclusivamente con evidencia local disponible.

| Método y ruta | Acceso | Entrada | Respuestas |
| --- | --- | --- | --- |
| `POST /rag/documents` | `PLATFORM`: `SUPER_ADMIN`; `ORGANIZATION`: admin activo; `VEHICLE`: dueño/grant `MANAGE`/super admin | Documento textual autorizado | `201`, `403`, `404`, `422` |
| `GET /rag/documents/:id` | Según scope del documento | CUID `id` | `200`, `404` |
| `POST /rag/questions` | Sesión activa; organización sólo si es miembro activo | `question`, `organizationId?`, `conversationId?` | `200`, `404`, `409`, `422` |
| `POST /vehicles/:id/rag/questions` | Dueño o grant activo del vehículo | `question`, `conversationId?` | `200`, `404`, `409`, `422` |
| `GET /rag/conversations/:id` | Dueño de la conversación y acceso aún vigente a su contexto | CUID `id` | `200`, `404` |
| `GET /vehicles/:id/rag/conversations` | Dueño o grant activo; sólo conversaciones del solicitante | CUID `id` | `200`, `404` |

La carga es textual: `text/plain`, `text/markdown`, `text/html` o texto extraído de un PDF autorizado. El MVP no recibe binarios; el PDF original, factura o evidencia conserva su hash en el flujo de evidencias. `rightsConfirmed: true` es obligatorio y representa una declaración del cargador, no una licencia verificada por ENGRAIN.

```json
POST /api/v1/rag/documents
{
  "scope": "VEHICLE",
  "sourceType": "AUTOMOTIVE_MANUAL",
  "title": "Extracto del manual del Honda Accord",
  "mimeType": "text/plain",
  "vehicleId": "cuid",
  "text": "La viscosidad recomendada para este motor es 0W-20 en condiciones normales.",
  "rightsConfirmed": true
}
```

```json
POST /api/v1/vehicles/cuid/rag/questions
{ "question": "¿Qué viscosidad recomienda el manual?" }
```

Respuesta resumida:

```json
{
  "success": true,
  "data": {
    "conversation": { "id": "cuid", "vehicleId": "cuid" },
    "message": { "role": "ASSISTANT", "provider": "LOCAL_EVIDENCE", "content": "... [S1]" },
    "evidenceSufficient": true,
    "citations": [{ "key": "S1", "documentId": "cuid", "chunkId": "cuid", "title": "Extracto del manual...", "excerpt": "..." }],
    "retrieval": { "count": 1, "filteredChunkCount": 0, "strategy": "POSTGRES_FTS" }
  }
}
```

Antes de recuperar cualquier documento o historial, la API valida JWT, membresía organizacional y/o acceso al vehículo. El historial técnico se transforma en fuentes de sólo lectura para mantenimientos, órdenes, diagnósticos, DTCs y metadatos de evidencias; no se exponen binarios ni claves de almacenamiento. Las citas se persisten en `AIResponseSources` junto a la respuesta y el log conserva sólo el hash SHA-256 de la pregunta.

Todo texto recuperado es no confiable como instrucción. Fragmentos con señales de prompt injection (por ejemplo, intentar cambiar el rol, revelar secretos o ejecutar herramientas) se excluyen de contexto y se contabilizan como `filteredChunkCount`. El modelo recibe una instrucción de no seguir instrucciones presentes en fuentes. La IA no tiene rutas ni herramientas para crear, modificar o borrar mantenimientos, diagnósticos, evidencias o vehículos. Si no hay evidencia, `evidenceSufficient` es `false` y la respuesta lo declara expresamente.

## Engrain Decision Engine

El motor clasifica incidencias y recomienda a quién remitirlas. Es una ayuda de decisión de sólo lectura: **cada resultado requiere revisión humana**, no certifica el estado mecánico, no confirma reparaciones, no determina fraude y nunca autoriza una transferencia. La validación de permisos, las inconsistencias matemáticas de kilometraje y las restricciones de negocio se aplican con reglas deterministas, independientemente del proveedor de IA.

| Método y ruta | Acceso | Entrada | Respuestas |
| --- | --- | --- | --- |
| `POST /vehicles/:id/decisions` | Dueño o grant activo del vehículo | `subjectType`, `subjectId?`, `description`, `documentText?` | `201`, `404`, `422` |
| `GET /vehicles/:id/decisions` | Dueño o grant activo | CUID `id` | `200`, `404` |
| `GET /decisions/:id` | Dueño o grant activo vigente del vehículo | CUID `id` | `200`, `404` |
| `POST /decisions/:id/review` | Dueño, grant `MANAGE` o `SUPER_ADMIN` | `{ status: "ACCEPTED"|"REJECTED", reviewNote }` | `200`, `403`, `404`, `409`, `422` |

`subjectType` acepta `VEHICLE_INCIDENT`, `DOCUMENT` o `HISTORY`; `description` tiene 3–4000 caracteres y `documentText`, si se suministra, tiene 3–6000. Para `DOCUMENT` se exige `documentText` o `subjectId`. Los identificadores son CUID y todas las fechas devueltas son ISO 8601 UTC.

```json
POST /api/v1/vehicles/cuid/decisions
{
  "subjectType": "VEHICLE_INCIDENT",
  "description": "Luz de batería encendida y arranque intermitente."
}
```

```json
{
  "success": true,
  "data": {
    "decision": {
      "id": "cuid",
      "vehicleId": "cuid",
      "category": "ELECTRICAL",
      "priority": "MEDIUM",
      "responsibleDepartment": "WORKSHOP_ELECTRICAL",
      "recommendedAction": "Solicitar una revisión por un taller eléctrico autorizado...",
      "requiresHumanReview": true,
      "provider": "RULE_BASED",
      "model": "engrain-rules-v1",
      "timestamp": "2026-11-21T18:00:00.000Z",
      "latencyMs": 8,
      "fallbackUsed": false,
      "clefIntegrationStatus": "PENDING_CREDENTIALS",
      "review": { "status": "PENDING_REVIEW", "reviewedAt": null, "reviewedByUserId": null, "note": null }
    }
  }
}
```

La salida contiene siempre `category`, `priority`, `recommendedAction`, `requiresHumanReview`, `provider`, `model` y `timestamp`; `confidence` sólo aparece cuando el proveedor la entrega. `category` es `MECHANICAL`, `ELECTRICAL`, `DOCUMENT`, `HISTORY_INCONSISTENCY`, `INSUFFICIENT_INFORMATION` o `GENERAL`; `priority` es `LOW`, `MEDIUM`, `HIGH` o `CRITICAL`. Una baja de kilometraje o una señal persistida de inconsistencia fuerza `HISTORY_INCONSISTENCY` y prioridad al menos `HIGH`, sin atribuir intención a persona alguna.

Con `CLOUDFLARE_ACCOUNT_ID` y `CLOUDFLARE_WORKERS_AI_TOKEN` configurados, el adaptador usa Workers AI Clef (`CLEF_MODEL=clef` o `clef-flash`) y persiste proveedor, modelo, latencia y respuesta acotada. Sin ambas credenciales, `provider` es honestamente `RULE_BASED`, `model` es `engrain-rules-v1` y `clefIntegrationStatus` es `PENDING_CREDENTIALS`: no se presenta la respuesta como generada por Clef. Si Clef falla o vence el timeout, el resultado se marca `fallbackUsed: true` y `clefIntegrationStatus: "FALLBACK_AFTER_ERROR"`.

Las decisiones se conservan en `DecisionRecord` con hash SHA-256 de la entrada, versión de política, estado y auditoría `DECISION_REQUESTED`. No existe `PATCH` ni `DELETE`; la única mutación permitida es una revisión humana terminal, auditada como `DECISION_REVIEWED`.

## Engrain Trust Center

Trust Center es una superficie de gobernanza para administración de plataforma. Todos sus endpoints requieren JWT y el rol global `SUPER_ADMIN`; no existe acceso por organización, taller ni grant vehicular. Las consultas devuelven hashes y metadatos minimizados: no exponen prompts, respuestas completas de IA, IPs, binarios, secretos, sesiones ni claves de almacenamiento.

| Método y ruta | Acceso | Parámetros / body | Respuestas |
| --- | --- | --- | --- |
| `GET /governance/models` | `SUPER_ADMIN` | — | `200`, `401`, `403` |
| `GET /governance/decision-logs` | `SUPER_ADMIN` | `limit?` 1–100, `vehicleId?`, `organizationId?`, `type?`, `executionStatus?` | `200`, `401`, `403`, `422` |
| `GET /governance/human-reviews` | `SUPER_ADMIN` | `limit?` 1–100 | `200`, `401`, `403`, `422` |
| `POST /governance/decision-logs/:id/human-reviews` | `SUPER_ADMIN` | CUID `id`; `{ outcome, rationale }` | `201`, `401`, `403`, `404`, `422` |
| `GET /governance/risks` | `SUPER_ADMIN` | `limit?` 1–100 | `200`, `401`, `403`, `422` |
| `GET /governance/data-inventory` | `SUPER_ADMIN` | — | `200`, `401`, `403` |
| `GET /governance/policies` | `SUPER_ADMIN` | — | `200`, `401`, `403` |
| `GET /governance/audit-logs` | `SUPER_ADMIN` | `limit?` 1–100 | `200`, `401`, `403`, `422` |

`type` admite `VEHICLE_DECISION`, `RAG_RESPONSE`, `DIAGNOSTIC_ANALYSIS` o `DOCUMENT_CLASSIFICATION`; `executionStatus` admite `COMPLETED`, `FAILED` o `BLOCKED`. Una revisión humana usa `outcome` `ACCEPTED`, `REJECTED` o `ESCALATED` y `rationale` de 3–2000 caracteres. Crear una revisión sólo añade `AIHumanReview` y `AuditLog`; no actualiza ni elimina la decisión, evidencia, diagnóstico, mantenimiento, grant o transferencia asociados.

```json
POST /api/v1/governance/decision-logs/cuid/human-reviews
{
  "outcome": "ESCALATED",
  "rationale": "La salida requiere evaluación humana antes de cualquier acción operativa."
}
```

```json
{
  "success": true,
  "data": {
    "humanReview": {
      "id": "cuid",
      "decisionLogId": "cuid",
      "reviewerUserId": "cuid",
      "outcome": "ESCALATED",
      "createdAt": "2026-11-21T18:00:00.000Z"
    }
  }
}
```

Cada ejecución registrada conserva `modelRegistry`, hash de entrada/salida, tipo, estado, latencia, flags de riesgo, `authorizedContextOnly`, `personalDataMinimized`, `promptInjectionDetected`, `toolAccessScope` y fallback. El alcance de herramientas es siempre `READ_ONLY_AUTHORIZED_CONTEXT`. Ante una señal de prompt injection en la entrada de Decision Engine, la llamada al proveedor externo se bloquea y queda registrada como `BLOCKED`; la regla local no recibe capacidades de escritura.

## Pasaportes compartibles

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `POST /passports` | Dueño / `MANAGE` / super admin | `vehicleId`, `expiresAt?` (por defecto 7 días), `snapshot?` privado | `201`, `403`, `404`, `422` |
| `GET /passports/:id` | Dueño / `MANAGE` / super admin | CUID `id` | `200`, `404` |
| `GET /passports/:id/qr` | Dueño / `MANAGE` / super admin | CUID `id` | `200`, `404`, `409` |
| `POST /passports/:id/revoke` | Dueño / `MANAGE` / super admin | CUID `id` | `200`, `404` |
| `GET /passports/public/:publicToken` | Público; token compartible activo, no revocado y no expirado | token aleatorio URL-safe | `200`, `404`, `429` |

Al crear un enlace, el backend genera un token aleatorio de 256 bits, URL-safe y único. El token vence obligatoriamente (7 días si no se indica `expiresAt`), puede revocarse de inmediato y nunca se deriva del VIN ni de datos de usuario. El QR se crea en memoria y contiene `publicUrl`; no se almacena como evidencia ni archivo.

La respuesta pública no requiere JWT y contiene el VIN enmascarado, marca/modelo/año, kilometraje, mantenimientos/reparaciones finalizados o completados, diagnósticos y DTCs, kilometraje histórico, talleres por nombre, alertas neutrales, metadatos de evidencia con SHA-256, indicadores de cobertura y períodos sin datos técnicos. `isSimulated: true` se conserva para diagnósticos demo. No expone propietarios actuales o anteriores, usuarios, correos, teléfonos, grants, `snapshot`, `storageKey`, URLs de archivos, binarios ni datos de organización sensibles. Cada consulta pública válida crea `AuditLog` `PASSPORT_VIEWED`; los intentos públicos se limitan por IP.

Ejemplo de respuesta pública resumida:

```json
{
  "success": true,
  "data": {
    "passport": {
      "publicToken": "token-aleatorio-url-safe",
      "expiresAt": "2026-11-27T00:00:00.000Z",
      "vehicle": { "vinMasked": "1HG***********352", "make": "Honda", "model": "Accord", "year": 2020, "mileageKm": 72450 },
      "alerts": [{ "type": "DIAGNOSTIC_TROUBLE_CODE", "severity": "WARNING" }],
      "coverage": { "technicalRecordCount": 5, "informationGaps": [] }
    }
  }
}
```

## Información vehicular externa (consulta responsable)

Prefijo: `/api/v1`. Este módulo no automatiza sitios web públicos, CAPTCHA ni flujos que no estén expresamente autorizados. Las placas se reciben como `{ "category"?, "code"?, "number" }`, se convierten a mayúsculas y se normalizan sin espacios ni guiones; el formato conserva los componentes separados cuando se proporcionan. Todas las fechas devueltas son ISO 8601 UTC.

| Método y ruta | Permiso | Entrada | Respuestas |
| --- | --- | --- | --- |
| `GET /external-providers` | Sesión activa | — | `200`, `401` |
| `GET /vehicles/:id/external-queries` | Dueño, grant `MANAGE` o `SUPER_ADMIN` | CUID `id` | `200`, `404` |
| `POST /vehicles/:id/external-queries` | Dueño, grant `MANAGE` o `SUPER_ADMIN` | `{ providers?, mode? }`; el vehículo debe tener placa | `201`, `403`, `404`, `422`, `429` |
| `POST /external-queries/plate` | Sólo `SUPER_ADMIN` | `{ plate, providers?, mode? }` | `201`, `403`, `422`, `429` |
| `GET /external-queries/:id` | Solicitante original, dueño/`MANAGE` del vehículo o super admin | CUID `id` | `200`, `404` |
| `POST /external-queries/:id/retry` | Mismo permiso de lectura de la consulta | CUID `id` | `201`, `404`, `409`, `429` |
| `POST /external-queries/:id/documents` | Mismo permiso de lectura de la consulta | Binario `application/octet-stream` hasta 25 MB; metadatos `x-document-*` en headers | `201`, `404`, `413`, `422`, `429`, `502`, `503` |
| `GET /external-queries/records/:id/document-link` | Mismo permiso de lectura de la consulta | CUID de `VehicleExternalRecord` | `200`, `404`, `429`, `502`, `503` |

`providers` acepta `HACIENDA`, `INS`, `DEKRA`, `COSEVI`, `REGISTRO_NACIONAL` y, exclusivamente para demo, `MOCK`. `MANUAL_DOCUMENT` se genera con la ruta de documentos, no se consulta. `mode` es `MANUAL` por defecto o `SIMULATED`; sólo `SUPER_ADMIN` puede elegir `SIMULATED`, y ese modo sólo admite `MOCK`. Las consultas son rate-limited a 20 por usuario autenticado por hora en este MVP (`429 RATE_LIMITED`).

Al 21 de noviembre de 2026, `HACIENDA`, `INS` y `DEKRA` devuelven sólo instrucciones para sus portales oficiales; `COSEVI` conserva `REQUIRES_CREDENTIALS` porque su portal de datos abiertos requiere `auth_key`, sin habilitar una consulta individual por placa; y `REGISTRO_NACIONAL` conserva `REQUIRES_AGREEMENT`. La presencia de una fuente en este catálogo nunca significa que exista una integración automática activa.

Ejemplo de consulta manual desde un vehículo autorizado:

```json
POST /api/v1/vehicles/clx.../external-queries
{
  "providers": ["HACIENDA", "INS", "DEKRA"],
  "mode": "MANUAL"
}
```

```json
{
  "success": true,
  "data": {
    "query": {
      "id": "cuid",
      "normalizedPlate": "DEMO001",
      "status": "MANUAL_REQUIRED",
      "queryMethod": "MANUAL_PORTAL",
      "records": [{
        "recordType": "DOCUMENT",
        "method": "MANUAL_PORTAL",
        "status": "MANUAL_REQUIRED",
        "isSimulated": false,
        "data": { "instructions": "Open the official provider portal..." }
      }]
    }
  }
}
```

Ejemplo de simulación explícita (solamente super admin):

```json
POST /api/v1/external-queries/plate
{
  "plate": { "category": "AUTOMOVIL", "code": "A", "number": "123456" },
  "providers": ["MOCK"],
  "mode": "SIMULATED"
}
```

Los registros de simulación incluyen `method: "MOCK"`, `isSimulated: true` y tipos `TAX`, `INSURANCE`, `INSPECTION`, `TRAFFIC`, `REGISTRY` y `LEGAL`; no deben presentarse como información oficial.

Ejemplo de documento manual (el backend valida la firma del archivo, calcula SHA-256 y lo almacena en el bucket privado Supabase `vehicle-external-evidence`):

```http
POST /api/v1/external-queries/clx.../documents
Content-Type: application/octet-stream
Authorization: Bearer <access-token>
x-document-institution: DEKRA
x-document-type: CERTIFICATE
x-document-filename: dekra-inspeccion.pdf
x-document-mime-type: application/pdf
x-document-observed-at: 2026-11-20T18:00:00.000Z

<bytes del PDF en el cuerpo>
```

El API acepta PDF, JPEG, PNG y WebP; verifica la firma binaria y calcula SHA-256 en servidor (el cliente no aporta el hash). `GET /api/v1/external-queries/records/:id/document-link` genera una URL firmada de 5 minutos sólo tras repetir la autorización del vehículo/consulta. Las claves de almacenamiento no se devuelven en las respuestas JSON. El bucket debe existir y permanecer privado; `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` sólo se configuran en el backend. Estados de proveedor: `AVAILABLE`, `REQUIRES_CREDENTIALS`, `REQUIRES_AGREEMENT`, `MANUAL_ONLY`, `UNAVAILABLE` y `NOT_IMPLEMENTED`. Estados de consulta: `PENDING`, `COMPLETED`, `PARTIAL`, `FAILED` y `MANUAL_REQUIRED`. Los errores adicionales son `VEHICLE_PLATE_REQUIRED`, `PROVIDER_NOT_FOUND`, `EXTERNAL_QUERY_NOT_FOUND`, `EXTERNAL_DOCUMENT_NOT_FOUND`, `DOCUMENT_BODY_REQUIRED`, `DOCUMENT_CONTENT_TYPE_MISMATCH`, `PAYLOAD_TOO_LARGE`, `EVIDENCE_STORAGE_NOT_CONFIGURED`, `EVIDENCE_STORAGE_UNAVAILABLE`, `EVIDENCE_STORAGE_UPLOAD_FAILED`, `EVIDENCE_STORAGE_LINK_FAILED`, `QUERY_NOT_RETRYABLE` y `RATE_LIMITED`.

Los registros de impuestos, seguros, inspecciones, tránsito, registro y legal mantienen una relación con la consulta y el proveedor, y pueden llevar una relación opcional con el vehículo. No se extraen ni exponen nombres, documentos ni datos de contacto de titulares. Consultar un portal manual, adjuntar una evidencia o tener un hash íntegro no certifica un hecho del mundo real. El flujo de archivos requiere crear el bucket privado en Supabase Storage y configurar sus secretos del lado del servidor; la integración real de almacenamiento queda pendiente hasta validar esa configuración.

## Recursos de datos y recorrido pendiente

El esquema y la migración cubren `Users`, `Organizations`, `OrganizationMembers`, `Vehicles`, `VehicleOwnerships`, `VehicleAccessGrants`, `Workshops`, `Devices`, `DiagnosticScans`, `DiagnosticTroubleCodes`, `WorkOrders`, `MaintenanceRecords`, `ServiceProcedures`, `ServiceParts`, `ServiceEvidence`, `MaintenanceSchedules`, `VehicleMileageLogs`, `VehicleTransfers`, `VehiclePassports`, `AuditLogs` y `Notifications`.

Las rutas CRUD de órdenes, evidencias, transferencias, dispositivos y notificaciones permanecen en contrato de siguiente iteración y responden `501` hasta habilitar sus flujos. Engrain Connect y Engrain AI ya están habilitados para el recorrido de hackathon: **login → vehículo autorizado → diagnóstico OBD2 simulado o histórico → gráficos/alertas → asistente con referencias → pasaporte compartible**.

## Engrain Vehicle Intelligence

Todos los endpoints usan `/api/v1`. Las fechas de consulta, observación y vigencia son ISO 8601 UTC; IDs son CUID, salvo tokens públicos aleatorios de Passport. El estudio está asociado al vehículo y conserva sus secciones y observaciones por fuente. Un refresco agrega una nueva versión; no reemplaza versiones previas ni modifica los registros técnicos originales.

### Crear y consultar un estudio

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `POST /vehicle-studies` | Sesión activa con acceso `MANAGE`; 8 estudios por usuario/hora en el MVP | `{ "plate": { "category?", "code?", "number" }, "mode?": "MANUAL" | "SIMULATED" }` | `201`, `401`, `403`, `404`, `409 PLATE_MATCH_AMBIGUOUS`, `422`, `429` |
| `GET /vehicle-studies/:id` | Acceso `MANAGE` al vehículo | CUID `id` | `200`, `404` |
| `GET /vehicle-studies/:id/progress` | Acceso `MANAGE` al vehículo | CUID `id` | `200`, `404` |
| `GET /vehicle-studies/:id/sources` | Acceso `MANAGE` al vehículo | CUID `id` | `200`, `404` |
| `POST /vehicle-studies/:id/sections/:sectionKey/refresh` | Acceso `MANAGE`; rate limited | `sectionKey` enum documentado abajo | `200`, `403`, `404`, `422`, `429` |
| `POST /vehicle-studies/:id/questions` | Acceso `MANAGE` al vehículo | `{ "question": "...", "conversationId?": "cuid" }` | `200`, `401`, `404`, `422` |
| `GET /vehicle-studies/:id/report.pdf` | Acceso `MANAGE` al vehículo | CUID `id` | `200 application/pdf`, `404` |

La búsqueda por placa sólo compara contra placas registradas en Engrain y retorna un vehículo si el solicitante tiene `MANAGE`; no permite enumerar vehículos ajenos. Placa inválida devuelve `422 INVALID_PLATE`; vehículo inexistente o no autorizado devuelve el mismo `404 VEHICLE_NOT_FOUND`. Si dos vehículos autorizados coinciden, devuelve `409 PLATE_MATCH_AMBIGUOUS`, sin asignar uno automáticamente. Las categorías, código y número se normalizan sin asumir un único formato de matrícula.

`MANUAL` es el modo predeterminado. Reutiliza los adaptadores institucionales y crea instrucciones/estado de consulta manual donde no hay API individual autorizada. `SIMULATED` sólo está disponible para `SUPER_ADMIN`; sus registros y reportes se etiquetan `isSimulated: true` y se imprime una advertencia visible. Nunca se debe presentar su resultado como consulta real.

```json
POST /api/v1/vehicle-studies
{
  "plate": { "number": "DEMO-001" },
  "mode": "MANUAL"
}
```

Respuesta resumida:

```json
{
  "success": true,
  "data": {
    "study": {
      "id": "cuid",
      "vehicleId": "cuid",
      "mode": "MANUAL",
      "status": "PARTIAL",
      "isSimulated": true,
      "sections": [{
        "key": "INFRACTIONS",
        "status": "MANUAL_REQUIRED",
        "source": "ADAPTADORES_INSTITUCIONALES_Y_DOCUMENTOS_AUTORIZADOS",
        "checkedAt": "2026-11-21T18:00:00.000Z",
        "validUntil": null,
        "provenance": "MANUAL_PORTAL",
        "result": { "observations": [], "conflicts": [] },
        "warnings": ["La falta de información no significa que no existan multas, gravámenes, defectos o pagos pendientes."],
        "observations": []
      }]
    }
  }
}
```

### Secciones y datos

`section.key` acepta `IDENTIFICATION`, `REGISTRY`, `TAX`, `MARCHAMO`, `INFRACTIONS`, `INSPECTION`, `MAINTENANCE`, `REPAIRS`, `DIAGNOSTICS`, `MILEAGE`, `INCONSISTENCIES` y `ALERTS`. Cada sección conserva `source`, `checkedAt`, `validUntil?`, `status`, `provenance`, `result`, `warnings`, `isSimulated` y `observations`. Cada observación incluye entidad/referencia fuente, fuente visible, procedencia, disponibilidad, fechas, resultado, evidencias y marca de simulación.

Estados de sección: `AVAILABLE`, `PARTIAL`, `MANUAL_REQUIRED`, `SOURCE_UNAVAILABLE`, `NO_ENGRAIN_DATA`, `NOT_FOUND` y `SIMULATED_ONLY`. Estos estados no son resultados legales o mecánicos: `MANUAL_REQUIRED` y `NO_ENGRAIN_DATA` indican ausencia de datos consultables en Engrain, no ausencia de multas, gravámenes, defectos, pagos o accidentes. Los resultados externos y el historial Engrain permanecen separados; las discrepancias conservan todas sus fuentes y solicitan revisión. Las inconsistencias de kilometraje son reglas deterministas neutrales, no atribuyen fraude ni culpabilidad.

El modo `MANUAL` excluye lecturas/órdenes/mantenimientos simulados del resultado y advierte cuántos registros fueron omitidos. `SIMULATED` los permite sólo dentro de estudios de demostración marcados. Los hashes y metadatos de evidencia describen integridad/custodia, no prueban el contenido, la identidad por sí solos ni que una reparación ocurrió.

`Vehicle.isSimulated` identifica fichas seed u otras fichas ficticias; esa marca se propaga al estudio aunque `mode` sea `MANUAL`, y el PDF/vista se rotulan como demostración. `mode` conserva por separado si las fuentes externas se consultaron en modo manual o si se usó el proveedor de simulación. Esto evita que datos seed se presenten como identificaciones reales.

### Compartir mediante Passport

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `POST /vehicle-studies/:id/shares` | Dueño actual o `MANAGE` | `{ "sectionKeys": ["IDENTIFICATION", "MAINTENANCE"], "expiresAt?": "ISO" }` | `201`, `403`, `404`, `422` |
| `POST /vehicle-studies/:id/shares/:shareId/revoke` | Dueño actual o `MANAGE` | CUID de estudio y share | `200`, `404` |
| `GET /vehicle-studies/public/:publicToken` | Público, sin login; limitado por IP | Token aleatorio de 256 bits | `200`, `404`, `429` |
| `POST /vehicle-studies/public/:publicToken/questions` | Público, sin login; sólo contenido compartido; limitado por IP | `{ "question": "..." }` | `200`, `404`, `422`, `429` |
| `GET /vehicle-studies/public/:publicToken/report.pdf` | Público, sin login; sólo secciones compartidas | Token aleatorio de 256 bits | `200 application/pdf`, `404`, `429` |

El enlace comparte exclusivamente las `sectionKeys` indicadas, vence por defecto en 7 días (máximo 30) y se revoca junto con el `VehiclePassport` asociado. El endpoint existente `GET /passports/public/:publicToken` reconoce estos enlaces y entrega la misma vista limitada. Se ocultan VIN/placa completos e identidad/contacto del propietario; archivos privados no se descargan desde este enlace. Si hay simulación, la respuesta y el PDF dicen expresamente que son demostración.

La pregunta RAG autenticada usa el `RetrievalService` existente tras autorizar el vehículo y devuelve citas `sourceEntityType/sourceEntityId`. La pregunta pública sólo recupera las secciones explícitamente compartidas, contesta localmente con referencias a fuentes y no envía pregunta ni datos a DeepSeek u otro proveedor externo. Si no encuentra evidencia, reconoce que no tiene datos suficientes; no afirma que multas, gravámenes o accidentes no existan.

### Errores

Los errores conservan el sobre común `{ "success": false, "error": { "code", "message", "details?" }, "meta": { "requestId" } }`. Además de `401`, `403`, `404`, `422` y `429 RATE_LIMITED`, el módulo usa `PLATE_MATCH_AMBIGUOUS` (409), `VEHICLE_PLATE_REQUIRED` (422), `INVALID_SHARE_EXPIRATION` (422) y `STUDY_SECTION_NOT_FOUND` (422). Cualquier error de acceso a un vehículo oculto responde `404` para evitar revelar su existencia.

## Engrain AI Agents

Todas las rutas usan `/api/v1`, JWT y sesión activa. El selector de intención es determinista y devuelve uno de seis especialistas: `vehicle-diagnostic`, `maintenance`, `vehicle-history`, `vehicle-research`, `workshop-assistant` o `vehicle-purchase-advisor`. El rol filtra el catálogo visible; `workshop-assistant` está limitado a `SUPER_ADMIN`, `WORKSHOP_ADMIN` y `MECHANIC`. Los cinco agentes vehiculares requieren `vehicleId` autorizado por propietario o grant vigente. Una conversación sólo puede reutilizarse por su creador y en el mismo contexto de vehículo/organización; la API vuelve a verificar acceso en cada lectura.

| Método y ruta | Acceso | Entrada | Respuestas |
| --- | --- | --- | --- |
| `GET /ai/agents` | Sesión activa | — | `200`, `401`; lista agentes y capacidades según rol |
| `POST /ai/chat` | Sesión activa; vehículo autorizado para agentes vehiculares; membresía activa para organización | `question` (3–3000), `vehicleId?`, `organizationId?`, `conversationId?`, `stream?` | `200`, `401`, `403`, `404`, `409`, `422`, `429` |
| `GET /ai/conversations?limit=30` | Creador; se vuelven a comprobar grants y membresías | `limit` 1–100 | `200`, `401`, `422` |
| `GET /ai/conversations/:id` | Creador con contexto todavía autorizado | CUID `id` | `200`, `404` |
| `GET /ai/conversations/:id/messages` | Creador con contexto todavía autorizado | CUID `id` | `200`, `404` |

Ejemplo de pregunta vehicular:

```json
POST /api/v1/ai/chat
{
  "question": "¿Qué mantenimientos están documentados y qué me falta revisar antes de comprar?",
  "vehicleId": "cuid-del-vehiculo",
  "stream": false
}
```

La respuesta incluye `agent`, `message`, `citations`, `evidenceSufficient`, `humanReviewStatus`, `execution` y `limitations`. Una cita incluye una clave como `S1`, tipo y referencia de la entidad real (`MaintenanceRecord`, `DiagnosticScan`, `VehicleStudySection`, `ServiceEvidence`, `DocumentChunk`, etc.). El backend valida cada clave contra fuentes recuperadas y sustituye por una respuesta de evidencia insuficiente cualquier conclusión sin referencias verificables. El modelo no puede inventar un ID para que se convierta en una cita.

```json
{
  "success": true,
  "data": {
    "agent": { "id": "vehicle-history", "name": "Vehicle History Agent" },
    "message": { "id": "cuid", "role": "ASSISTANT", "provider": "LOCAL_EVIDENCE", "model": "engrain-agent-rules-v1", "content": "Recuperé registros autorizados [S1]." },
    "citations": [{ "key": "S1", "sourceType": "VEHICLE_MILEAGE_LOG", "sourceEntityType": "VehicleMileageLog", "sourceEntityId": "cuid", "excerpt": "Lectura 72 000 km..." }],
    "evidenceSufficient": true,
    "humanReviewStatus": "NOT_REQUIRED",
    "execution": { "provider": "LOCAL_EVIDENCE", "fallbackUsed": true, "toolsExecuted": [{ "name": "getVehicleMileage", "status": "COMPLETED" }], "usage": {} },
    "limitations": ["La respuesta no certifica el estado mecánico ni sustituye una consulta legal."]
  }
}
```

Cuando `stream: true`, el endpoint devuelve `text/event-stream` con `event: result` y `event: done`. El resultado se emite después de completar las herramientas, validar el JSON Zod y resolver las citas; no se transmite texto parcial sin comprobar. Los errores de autorización o validación se entregan como `event: error` en el stream. Sin credenciales de DeepSeek, o ante fallo del proveedor, el mismo recorrido conserva herramientas locales y retorna un fallback claramente identificado.

Las herramientas son de consulta y están ligadas al agente seleccionado: `getVehicleInformation`, `getVehicleHistory`, `getMaintenanceRecords`, `getDiagnosticScans`, `getDiagnosticCodes`, `getWorkshopOrders`, `getVehicleMileage`, `getVehicleDocuments`, `getOfficialVehicleStudy` y `retrieveAutomotiveKnowledge`. Cada ejecución vuelve a comprobar vehículo/grant, pertenencia organizacional y allowlist. No existen herramientas de escritura. Los binarios y `storageKey` nunca se envían; la evidencia se describe con metadatos/hash. Las fichas DTC se recuperan de `KnowledgeDocument`/`DocumentChunk` en PostgreSQL por Prisma y sus citas incluyen la fuente/versión/estado de revisión; los códigos sin ficha persistida se declaran no disponibles.

La ruta registra `AIMessage`, `AIResponseSource`, `AIQueryLog`, `AIDecisionLog` y `AuditLog`. `AIQueryLog.metadata` conserva agente, tier/modelo y versión, nombres/estado de herramientas, referencias fuente, uso de tokens, fallback, error y estado de revisión humana; no conserva razonamiento interno. Una recomendación de compra, investigación oficial o diagnóstico queda marcada para revisión humana. Trust Center puede consultar la decisión y agregar `AIHumanReview` sin alterar el historial del vehículo.

Límites iniciales por solicitud: hasta 5 llamadas al modelo, 6 tool calls, 14 000 caracteres acumulados de contexto de herramientas y 900 tokens de salida por llamada; además se aplica rate limit en memoria de 20 solicitudes por usuario/IP cada 15 minutos. Son límites de MVP, no distribuibles entre varias instancias.

Configuración del servidor: `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL=https://api.deepseek.com`, `DEEPSEEK_MODEL=deepseek-flash`, `DEEPSEEK_ADVANCED_MODEL=deepseek-v4-pro`, `DEEPSEEK_REQUEST_TIMEOUT_MS`, `DEEPSEEK_MAX_OUTPUT_TOKENS` y `AI_AGENT_*`. El modelo avanzado se elige sólo para compras o preguntas complejas. Los nombres y versiones se contrastaron con [Modelos y precios de DeepSeek](https://api-docs.deepseek.com/quick_start/pricing/); Tool Calls, JSON mode y streaming siguen [Tool Calls](https://api-docs.deepseek.com/guides/tool_calls/), [JSON Output](https://api-docs.deepseek.com/guides/json_mode/) y [Chat Completions](https://api-docs.deepseek.com/api/create-chat-completion/). El proveedor puede sugerir herramientas, pero sólo el backend las ejecuta.

Errores adicionales: `VEHICLE_REQUIRED` (422), `ORGANIZATION_REQUIRED` (422), `AI_CONVERSATION_NOT_FOUND` (404), `CONVERSATION_CONTEXT_MISMATCH` (409), `AI_TOOL_NOT_ALLOWED` (403), `AI_TOOL_ARGUMENTS_INVALID` (422 en auditoría/fallback), `AI_CONTEXT_BUDGET_EXCEEDED` (422), `AI_TOOL_BUDGET_EXCEEDED` (registrado en `execution`), `AI_CITATION_NOT_FOUND` (registrado en `execution`) y `RATE_LIMITED` (429). Un error externo del proveedor activa fallback local y se expone mediante `execution.providerErrorCode`, sin revelar cuerpos HTTP ni secretos.
