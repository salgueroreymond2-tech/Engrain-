# Contrato de API — ENGRAIN v1

Base URL: `http://localhost:3000/api/v1`. Todas las fechas son ISO 8601 UTC y todos los IDs internos son CUID. Swagger: `/docs`; especificación JSON: `/docs.json`.

## Constancias de verificación vehicular del taller

Las rutas `POST /vehicle-verifications/vehicles/:vehicleId`, `GET /vehicle-verifications/vehicles/:vehicleId/workspace`, `GET /vehicle-verifications/vehicles/:vehicleId`, `GET /vehicle-verifications/:id`, `PATCH /vehicle-verifications/:id`, `POST /vehicle-verifications/:id/submit`, `POST /vehicle-verifications/:id/issue`, `POST /vehicle-verifications/:id/revisions`, `POST /vehicle-verifications/:id/revoke` y `GET /vehicle-verifications/:id/report.pdf` requieren sesión activa, membresía activa `MECHANIC` o `WORKSHOP_ADMIN`, y un grant vigente `SERVICE` o `MANAGE` para el vehículo y taller exactos. Sólo `WORKSHOP_ADMIN` puede emitir, revocar o iniciar una revisión de versión.

El body al crear requiere `checklist` (1–30 ítems). Cada ítem incluye `key`, `label`, `status`, `method`, `note?` y `evidenceIds?`. Los estados permitidos son `REVIEWED`, `WORKSHOP_RECORDED`, `OWNER_DECLARED`, `INSUFFICIENT_EVIDENCE`, `NOT_REVIEWED` e `INCONSISTENT`; los métodos son `DOCUMENT`, `VISUAL`, `SYSTEM_RECORD`, `OBD2_READ`, `OWNER_DECLARATION` y `NOT_APPLICABLE`. Hallazgos y limitaciones admiten hasta 5.000 caracteres. Las evidencias referidas deben pertenecer al mismo vehículo autorizado; la API no devuelve `storageKey`.

El flujo es `DRAFT` → `PENDING_REVIEW` → `ISSUED`. El revisor emite una copia inmutable de identificación, historial, órdenes, lecturas OBD2, checklist y metadatos de evidencia; la firma HMAC del servidor y SHA-256 detectan alteraciones. Corregir requiere una nueva versión. Revocar conserva la versión y su motivo. `/vehicle-verifications/public/:publicToken` y `/verify-certificate/:token` son de validación pública limitada: muestran taller, fecha, vehículo con placa parcialmente ocultada, checklist y estado, pero no propietario, VIN, notas privadas ni archivos. El propietario actual puede desactivar el enlace con `POST /vehicle-verifications/owner/:id/revoke-public-access`; esto no revoca la constancia, borra el PDF ni la elimina del historial. El acceso privado al PDF requiere ser miembro del taller con grant al vehículo o propietario actual.

La constancia se denomina “Constancia de verificación de información y evidencias vehiculares”. No representa certificación oficial, peritaje, garantía mecánica, ausencia de fallas, verificación legal ni confirmación de que ocurrió un servicio. Las lecturas OBD2 se presentan separadas de mantenimientos y mantienen su marca de simulación. La firma deriva una clave de dominio con `JWT_REFRESH_SECRET` en el servidor; su rotación requiere conservar el secreto histórico o migrar la validación de versiones antiguas a un llavero versionado. Ninguna clave se entrega al cliente.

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

El registro público de taller crea en una transacción la organización, la membresía activa de su administrador y el perfil `Workshop`. El backend exige un código de invitación de al menos 32 caracteres, configurado sólo en el servidor como `WORKSHOP_SIGNUP_INVITE_SECRET`; sin código o configuración válida, el alta falla cerrada. El alta no verifica la identidad legal ni concede acceso a vehículos; cada propietario debe otorgar un grant explícito.

## Autenticación y sesiones

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `POST /auth/register` | Público, rate limited | `name`, `email`, `password` (8–128 caracteres; máximo 72 bytes UTF-8); `role` opcional, predeterminado `VEHICLE_OWNER`. `WORKSHOP_ADMIN` requiere `workshopName` y `workshopInviteCode` válido. Los términos y la política vigentes deben estar publicados y sus IDs aceptados. | `201`, `403`, `409`, `422`, `429`, `503` |
| `POST /auth/login` | Público, rate limited | `email`, `password` | `200`, `401`, `422`, `429` |
| `POST /auth/refresh` | Público, rate limited | `refreshToken` | `200`, `401`, `429` |
| `POST /auth/password-reset/request` | Público, rate limited | `email` | `200` con mensaje uniforme; `422`, `429`; `503` si el proveedor de correo no está configurado |
| `POST /auth/password-reset/complete` | Público, rate limited | `token`, `password` (8–128 caracteres; máximo 72 bytes UTF-8) | `200`, `400` si el enlace es inválido/vencido, `422`, `429` |
| `GET /auth/me` | Sesión activa | — | `200`, `401` |
| `GET /auth/sessions` | Sesión activa | — | `200`, `401` |
| `DELETE /auth/sessions/:id` | Dueño de sesión | CUID `id` | `204`, `401`, `404` |

El enlace de restablecimiento expira en 30 minutos, se almacena como hash y se puede consumir una vez. Al cambiar la contraseña se revocan las sesiones activas. La entrega de correo requiere configurar `RESEND_API_KEY`, `AUTH_EMAIL_FROM` y `PASSWORD_RESET_URL` en el backend.

## Privacidad y gobernanza de datos

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `GET /privacy/documents` | Público | — | `200`; lista documentos publicados y vigentes |
| `GET /privacy/me/consents` | Sesión activa | — | `200`, `401` |
| `POST /privacy/me/consents` | Sesión activa | `purpose`, `documentId`, `granted` | `201`, `401`, `422` |
| `GET /privacy/me/requests` | Sesión activa | — | `200`, `401` |
| `POST /privacy/me/requests` | Sesión activa | `type`, `scope`, `description`, confirmación de contraseña | `201`, `401`, `422` |
| `GET /privacy/me/requests/:id/export` | Sujeto de la solicitud | CUID `id` | `200` descarga privada, `401`, `404` |
| `/privacy/admin/*` | `SUPER_ADMIN` | Véase los esquemas de privacidad | Requiere sesión y autorización administrativa; cada lectura/cambio sensible se audita |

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
| `POST /organizations` | Sólo `SUPER_ADMIN` | `name`, `type` (`WORKSHOP`/`DEALERSHIP`), `taxId?`, `email?`, `phone?`, `address?` | `201`, `401`, `403`, `409`, `422` |
| `POST /workshops` | `WORKSHOP_ADMIN` de la organización o `SUPER_ADMIN` | `organizationId`, `name`, `phone?`, `address?` | `201`, `403`, `404`, `409` |
| `GET /workshops` | Sesión activa; sólo talleres con membresía activa del usuario, salvo `SUPER_ADMIN` | — | `200`, `401` |
| `GET /workshops/:id` | Mecánico/administrador miembro activo o `SUPER_ADMIN` | CUID `id` | `200`, `404` |
| `PATCH /workshops/:id` | `WORKSHOP_ADMIN` de la organización o `SUPER_ADMIN` | `name?`, `taxId?`, `phone?`, `address?`; al menos un campo | `200`, `403`, `404`, `422`; perfil y auditoría en transacción |
| `GET /workshops/:id/members` | Mecánico/administrador miembro activo o `SUPER_ADMIN` | CUID `id` | `200`, `404`; miembros activos de ese taller |
| `POST /workshops/:id/members` | `WORKSHOP_ADMIN` de la organización o `SUPER_ADMIN` | correo de una cuenta activa cuyo rol global ya sea `MECHANIC` | `201`, `403`, `404`, `409`, `422`; no crea cuentas ni concede roles administrativos |
| `GET /workshops/:id/vehicles` | Miembro activo del taller o `SUPER_ADMIN` | CUID `id` | `200`, `404` |

Crear una organización desde la API administrativa incorpora la membresía de tipo correspondiente; las cuentas regulares no pueden asignarse membresías administrativas por esta ruta. Un taller se vincula uno-a-uno con una organización `WORKSHOP`.

## Vehículos, propiedad y grants

### Color, catálogo y fotografía privada

`POST /api/v1/vehicles` acepta `exteriorColor`, `catalogModelYearId` y `catalogTrimId` opcionales. El servidor valida que el año de catálogo corresponda a un año modelo activo y que la versión pertenezca a ese año. Si no hay coincidencia confirmada, se conserva la ficha manual sin asignación automática.

| Método y ruta | Acceso | Body / parámetros | Respuestas |
| --- | --- | --- | --- |
| `POST /vehicles/:id/photo` | Dueño actual o grant `MANAGE` | `application/octet-stream`; headers `X-Vehicle-Photo-Filename`, `X-Vehicle-Photo-Mime-Type` (`image/jpeg`, `image/png`, `image/webp`); máximo 10 MB | `201`, `401`, `403`, `404`, `413`, `422`, `503` |
| `GET /vehicles/:id/photo` | Dueño actual o grant activo | CUID `id` | `200` con URL firmada temporal, `404`, `503` |
| `DELETE /vehicles/:id/photo` | Dueño actual o grant `MANAGE` | CUID `id` | `204`, `403`, `404` |

La clave de almacenamiento no se devuelve. El servidor valida firma, calcula SHA-256, almacena en el bucket privado de Supabase y audita cargas, lecturas de enlaces firmados y eliminaciones. El hash acredita coincidencia de bytes con la versión registrada, no autenticidad de la fotografía. `GET /vehicles/:id` devuelve `hasPhoto`, `photoMimeType` y `photoUploadedAt`, nunca la clave privada.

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

## Engrain Trust Engine

Esta API añade procedencia, evidencia, señales neutrales, disputas e historial append-only sobre Supabase/PostgreSQL, según la excepción vigente de `AGENTS.md`. Fechas son ISO-8601 UTC, IDs son CUID y SHA-256 es hexadecimal minúscula de 64 caracteres. Los registros técnicos pertenecen al vehículo, aunque cambie el propietario.

| Método/ruta | Permisos | Body/headers | Respuestas / reglas |
| --- | --- | --- | --- |
| `GET /vehicles/:id/trust` | JWT + propietario, grant VIEW/SERVICE/MANAGE o SUPER_ADMIN | `id` CUID | `200`; `404` invisible; `429` 40/15 min por actor. Sin historia técnica: `NOT_AVAILABLE`, nunca historial limpio. |
| `GET /vehicles/:id/trust/signals` | Igual que trust | `id` | `200` señales abiertas; son indicios, no conclusiones de fraude. |
| `POST /vehicles/:id/mileage-logs` | Propietario o grant SERVICE/MANAGE | `{ mileageKm, recordedAt?, recordSource?, organizationId? }` | `201`; detecta regresiones anteriores y posteriores. No permite `identityStatus` del cliente. Una lectura contradictoria no reemplaza kilometraje actual. |
| `POST /vehicles/:id/maintenance-records` | Propietario o grant SERVICE/MANAGE; WORKSHOP_RECORDED requiere rol/membresía de taller y grant | `{ title, description?, performedAt?, mileageKm?, workOrderId?, workshopId?, organizationId?, recordSource?, evidenceIds[]? }` | `201` borrador; `422` fuente/evidencia/taller inválido. No acepta storageKey ni hash proporcionados por cliente. |
| `POST /vehicles/:id/evidences` | Propietario o grant SERVICE/MANAGE | `application/octet-stream`; `X-Evidence-Filename`, `X-Evidence-Mime-Type`, `X-Evidence-Type`; máx. 10 MB | `201` hash server-side, sin storageKey; `413`, `422`, `503`. Private Supabase Storage. |
| `GET /evidences/:id/link` | JWT y autorización vigente del vehículo | `id` CUID | `200 { url, expiresAt }`, respuesta no-cache; link firmado temporal y acceso auditado. `404` no revela archivo ajeno. |
| `POST /evidences/:id/reviews` | SUPER_ADMIN distinto de uploader | `{ result: SUPPORTED\|DISCREPANCY\|INSUFFICIENT, note }` | `201` append-only; `409` autor no independiente. SUPPORTED evalúa consistencia documental, no que el procedimiento ocurrió. |
| `POST /vehicles/:id/disputes` | JWT y autorización vigente del vehículo | `{ reason, description, targetEntityType?, targetEntityId? }` | `201`; target limitado a MaintenanceRecord, VehicleEvent, VehicleMileageLog, DiagnosticScan o ServiceEvidence del vehículo; `422` target inválido. No modifica el registro original. |
| `GET /vehicles/:id/disputes` | JWT y acceso al vehículo | `id` | `200` disputas. |
| `POST /vehicle-disputes/:id/review` | SUPER_ADMIN distinto del autor | `{ status: UNDER_REVIEW\|RESOLVED\|DISMISSED, reviewSummary }` | `200`; `409` revisor no independiente/caso cerrado. |
| `POST /organizations/:id/workshop-verifications` | WORKSHOP_ADMIN activo del taller; SUPER_ADMIN | `{ method, referenceHash? }` | `201 PENDING_REVIEW`; solicitar no equivale a verificar. |
| `POST /workshop-verifications/:id/review` | SUPER_ADMIN distinto del solicitante | `{ status: VERIFIED\|REJECTED, note, validUntil? }` | `200`; VERIFIED caduca en un año por defecto y exige revisión manual fuera de banda. |
| `POST /maintenance-records/:id/finalize` | JWT y permiso SERVICE/MANAGE | sin body | `200`; hash final. Carrera o doble finalización `409`. |
| `POST /maintenance-records/:id/corrections` | JWT y permiso SERVICE/MANAGE; taller también requiere membresía/grant | `{ correctionReason, title?, description?, performedAt?, mileageKm?, recordSource?, evidenceIds[]? }` | `201` nueva versión; conserva el original. |
| `PATCH/PUT/DELETE /maintenance-records/:id` | JWT | Las mutaciones directas no se aceptan | `409 AUDITED_RECORD_IMMUTABLE`, auditoría y señal. Usar corrección versionada o disputa. |

### Engrain Service Verification

Cada expediente de mantenimiento muestra el estado de evidencia y revisión que existe en Engrain; ningún estado certifica que el trabajo se ejecutó correctamente. IDs CUID, fechas ISO-8601 UTC y SHA-256 hexadecimal minúsculo calculado por servidor. Verificaciones y vínculos de evidencia append-only. Todos los endpoints privados requieren JWT vigente, sesión activa y autorización sobre el vehículo, comprobada otra vez en el servicio. Se aplica el límite Trust Engine de 40 consultas por actor cada 15 minutos.

| Método/ruta | Permisos | Parámetros/body | Respuestas |
| --- | --- | --- | --- |
| `GET /maintenance-records/:id/service-verification` | Propietario, grant vigente o SUPER_ADMIN con acceso | `id` CUID | `200 { success, data: { dossier } }`; `404` recurso no visible; `429` límite. Autor/organización, fechas, procedencia, estado, evidencias, hashes, disputas, verificaciones y versiones. |
| `GET /maintenance-records/:id/consistency` | Igual | `id` CUID | `200 { assessment: { issues, duplicateEvidence, limitations } }`; fechas y kilometrajes contradictorios, evidencia repetida, datos simulados y coincidencias aproximadas son señales neutrales. |
| `GET /evidences/:id/duplicate-check` | Acceso vigente al vehículo | `id` CUID | `200 { assessment: { duplicate, reusedAcrossVehicles, occurrenceCount, sha256, note } }`; bytes iguales no demuestran autenticidad. `404` evidencia/vehículo no visible. |
| `POST /maintenance-records/:id/owner-receipt` | Propietario actual registrado | `{ outcome: "RECEIVED"|"NOT_RECEIVED", note? }` | `201 { verification, verificationState, note }`; `403` no es propietario; `409` registro simulado. Confirma recepción, no el trabajo. |
| `POST /maintenance-records/:id/corroborations` | WORKSHOP_ADMIN/MECHANIC de organización distinta, identidad del taller vigente y grant SERVICE/MANAGE | `{ organizationId, outcome: "SUPPORTED"|"DISCREPANCY"|"INSUFFICIENT", note, evidenceIds[] }` | `201`; `403` membresía/identidad/grant/evidencia inválidos; `409 INSPECTOR_NOT_INDEPENDENT`. Evidencia del vehículo cargada por verificador. |
| `POST /maintenance-records/:id/independent-inspections` | Mismas reglas de tercero autorizado | `{ organizationId, outcome, inspectedAt, note, evidenceIds[] }` | `201`; `422` fecha/evidencia inconsistente; `409` autoverificación. Registro de declaración de inspección, no certificación mecánica. |
| `POST /maintenance-records/:id/disputes` | Participante con acceso activo al vehículo | `{ reason, description, evidenceIds[]? }` | `201`; `422` evidencia ajena; no altera el mantenimiento original, enlaza reclamación/evidencias y deriva `DISPUTED`. |
| `POST /maintenance-records/:id/consistency-analysis` | Igual a lectura | Sin body | `200 { analysis }`; IA opcional sólo si el modelo está `ACTIVE` en Trust Center, hay credencial y no se detecta prompt injection. No certifica mecánica ni fraude. |

Estados específicos, con `isSimulated` independiente: `DECLARED` (sin evidencia), `DOCUMENTED` (evidencia adjunta), `CORROBORATED` (evidencia, recibo del propietario y corroboración de tercero), `INDEPENDENTLY_INSPECTED` (declaración de inspección independiente autorizada) y `DISPUTED` (reclamación abierta, prevalece). Dueño y mecánico coincidiendo sin evidencia de tercero permanecen `DECLARED`. `SIMULATED` es procedencia, no estado de verificación. Hash, firma, foto, factura, recibo, integridad de bytes e identidad verificada no prueban que el procedimiento ocurriera. Correcciones crean nueva versión y preservan original. Errores frecuentes: `CURRENT_VEHICLE_OWNER_REQUIRED` (`403`), `INDEPENDENT_INSPECTOR_REQUIRED`/`INDEPENDENT_SERVICE_GRANT_REQUIRED`/`VERIFIED_INDEPENDENT_WORKSHOP_REQUIRED` (`403`), `INSPECTOR_NOT_INDEPENDENT` (`409`), `SIMULATED_RECORD_REVIEW_BLOCKED` (`409`), `INSPECTION_DATE_INCONSISTENT`/`VERIFICATION_EVIDENCE_UNAUTHORIZED`/`DUPLICATE_EVIDENCE_ID` (`422`); todos usan el sobre de error estándar `{ success: false, error: { code, message, details? } }.

Ejemplo de respuesta:

```json
{
  "success": true,
  "data": {
    "dossier": {
      "maintenance": { "id": "clmaintenance123456789012", "performedAt": "2026-11-20T15:00:00.000Z", "serverRecordedAt": "2026-11-21T12:00:00.000Z", "source": "WORKSHOP_RECORDED", "isSimulated": false },
      "verificationState": "DECLARED",
      "evidence": [],
      "consistency": [],
      "limitations": ["A registered, signed, photographed, corroborated or inspected entry alone does not prove work occurred or was performed correctly."]
    }
  }
}
```
Fuentes: `OBD2_DEVICE`, `WORKSHOP_RECORDED`, `EVIDENCE_BACKED`, `OWNER_DECLARED`, `SIMULATED`. Estados por registro: `NOT_AVAILABLE`, `OWNER_DECLARED`, `WORKSHOP_RECORDED`, `EVIDENCE_BACKED`, `INDEPENDENTLY_VERIFIED`, `DISPUTED`, `SIMULATED`. No son una calificación mecánica. Un revisor separado puede aprobar consistencia documental; esto no autentica el archivo ni certifica el trabajo.

Señales: `MILEAGE_INCONSISTENCY`, `DUPLICATE_RECORD`, `REUSED_EVIDENCE`, `SOURCE_CONFLICT`, `STALE_SOURCE`, `DOCUMENTATION_GAP`, `UNVERIFIED_WORKSHOP`, `PROTECTED_MUTATION_ATTEMPT`, `UNAUTHORIZED_ACCESS`, `TAMPERED_HISTORY`. Son indicios para revisión. La ventana inicial de documentación/frescura es 180 días; no implica que el vehículo requiriera mantenimiento.

Ejemplo de historia vacía:

```json
{
  "success": true,
  "data": {
    "report": {
      "status": "NOT_AVAILABLE",
      "timeline": [],
      "limitations": ["No Engrain technical history is available. This does not mean the vehicle has a clean history."]
    }
  }
}
```

Errores comunes: `AUTHENTICATION_REQUIRED` (401), `FORBIDDEN` (403), `VEHICLE_NOT_FOUND`/`EVIDENCE_NOT_FOUND` (404), `VALIDATION_ERROR` (422), `AUDITED_RECORD_IMMUTABLE`/`EVIDENCE_ALREADY_ATTACHED` (409), `EVIDENCE_STORAGE_NOT_CONFIGURED` (503), `TRUST_QUERY_RATE_LIMITED` (429). Sobre común: `{ "success": false, "error": { "code": "...", "message": "..." }, "meta": { "requestId": "..." } }`.

La carga valida firma mágica básica, no antivirus ni emisor. El hash compara bytes con una versión guardada, no prueba autenticidad. La cadena de Postgres no resiste un administrador privilegiado que cambie tabla y trigger; no hay ancla externa. Más: [Threat Model](security/THREAT_MODEL.md), [Trust Controls](security/TRUST_CONTROLS.md), [Security Tests](security/SECURITY_TESTS.md).

## Engrain Trust Center

La activación externa de proveedores se controla con `POST /governance/models/:id/approval` (sólo `SUPER_ADMIN`). Body: `status` (`ACTIVE`, `SUSPENDED`, `RETIRED`), `rationale` (10–2000) y `externalReviewConfirmed?` (booleano). Para activar un modelo con `externalProcessing=true`, `externalReviewConfirmed=true` es obligatorio. El backend registra aprobador, fecha y hash de motivo en auditoría; no guarda el motivo en claro. Esta confirmación operativa no implica aprobación legal, contractual o certificación del proveedor.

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
| `POST /passports` | Dueño / `MANAGE` / super admin | `vehicleId`, `visibility?` (`PRIVATE`, `SHAREABLE`, `PUBLIC`; por defecto `SHAREABLE`) | `201`, `403`, `404`, `422` |
| `GET /passports/:id` | Dueño / `MANAGE` / super admin | CUID `id` | `200`, `404` |
| `PATCH /passports/:id` | Dueño / `MANAGE` / super admin | `visibility?`, `status?` (`ACTIVE`/`REVOKED`); los enlaces revocados no se reactivan | `200`, `403`, `404`, `409`, `422` |
| `GET /passports/:id/qr` | Dueño / `MANAGE` / super admin | CUID `id` | `200`, `404`, `409` |
| `DELETE /passports/:id` | Dueño / `MANAGE` / super admin | CUID `id` | `200`, `403`, `404` |
| `GET /passports/public/:publicToken` | Público; token compartible activo, no revocado y no expirado | token aleatorio URL-safe | `200`, `404`, `429` |

Al crear un enlace, el backend genera un token aleatorio de 256 bits, URL-safe y único. El enlace vence a los siete días, puede revocarse de inmediato y nunca se deriva del VIN ni de datos de usuario. `PUBLIC` y `SHAREABLE` permiten el acceso mediante el token; `PRIVATE` bloquea la consulta pública. El QR se crea en memoria y contiene `publicUrl`; no se almacena como evidencia ni archivo.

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

## Engrain Vehicle Triage

Prefijo `/api/v1`. JWT y sesión vigente en todas las rutas. IDs CUID y fechas ISO 8601 UTC. La evaluación conserva snapshot original para usuarios autorizados; el log de gobernanza contiene hashes/metadatos, no el texto completo.

| Método y ruta | Permisos | Entrada | Respuestas |
| --- | --- | --- | --- |
| `POST /triage-vehicular` | `VEHICLE_OWNER` titular, o `WORKSHOP_ADMIN`/`MECHANIC` con membresía y grant `SERVICE`/`MANAGE`; `SUPER_ADMIN` | `descripcionProblema` (3–4000), `tipoVehiculo` (2–80), `origenReporte` requeridos; `vehicleId?`, `workOrderId?`, `kilometrajeActual?` (entero 0–10M), `codigosOBD?` (DTC `^[PBCU][0-9A-F]{4}$`, hasta 40), `sintomas?` (hasta 20, 2–240), `observacionesMecanico?` (hasta 4000) | `201`, `401`, `403`, `404`, `422`, `429` |
| `GET /triage-vehicular/:id` | Reportante, acceso actual al vehículo, membresía de organización asociada o `SUPER_ADMIN` | CUID `id` | `200`, `401`, `404` |
| `POST /triage-vehicular/:id/review` | `WORKSHOP_ADMIN`/`MECHANIC` con acceso/membresía, o `SUPER_ADMIN` | `outcome`, `rationale`; `confirmedMaintenanceType` requerido para `CORRECTED` | `200`, `401`, `403`, `404`, `422`, `429` |
| `GET /ai/jev/status` | Cualquier usuario autenticado con sesión vigente | — | `200`, `401` |

`origenReporte`: `PROPIETARIO`, `TALLER`, `OBD2`, `SIMULADOR`; se normaliza a `OWNER`, `WORKSHOP`, `OBD2`, `SIMULATOR`. `SIMULADOR` siempre queda marcado y responde `403 SIMULATOR_DISABLED` en producción. `workOrderId` sólo admite origen taller y debe coincidir con vehículo/organización. OBD2 declara procedencia; no demuestra que se conectó hardware.

La respuesta conserva el sobre `{ "success": true, "data": { "evaluation": ... } }` y expone el contrato normalizado `execution`, `evaluation`, `policies` y `audit`, además de proyecciones legadas para clientes existentes. `execution.mode` es `real`, `demo` o `unavailable`; `provider` es `typesafe`, `local-rules` o `null`; `status` permite distinguir `COMPLETED`, `SIMULATED` y `NOT_EXECUTED`. Para `real`, se preservan el resultado de Jev, sus scores fraccionarios y distribuciones exactas. Para `demo`, `model`, confianza, distribuciones, score y métricas probabilísticas son `null`; `demoRuleId` explica qué regla local se aplicó. Para `unavailable`, no se afirma que Jev ni el motor demo respondieron. Las reglas deterministas pueden elevar una advertencia y prevalecen ante señales críticas; `requiereRevisionAsesor` permanece `true` por gobernanza en los tres modos.

Ejemplo de contrato (los valores probabilísticos reales varían por solicitud):

```json
{
  "success": true,
  "data": {
    "evaluation": {
      "execution": { "mode": "demo", "provider": "local-rules", "model": null, "modeReason": "missing_credentials", "fallbackSuppressed": false, "isSimulated": true, "status": "SIMULATED" },
      "evaluation": { "tipoMantenimiento": "preventivo", "maintenanceConfidence": null, "maintenanceProbabilities": null, "nivelUrgencia": "baja_programable", "urgencyScore": null, "urgencyProbabilities": null, "riesgoSeguridadVial": null, "requiereGrua": null, "uncertaintyReason": null, "demoRuleId": "scheduled-maintenance-v1" },
      "policies": { "requiereRevisionAsesor": true, "alertaSeguridadVial": false, "fallbackManual": true },
      "audit": { "evaluationId": "cl...", "timestamp": "2026-11-22T18:00:00.000Z", "requestHash": "<sha256>" }
    }
  }
}
```

`execution.fallbackSuppressed` es `true` cuando `auto` no ejecutó reglas locales porque `JEV_ALLOW_DEMO_FALLBACK=false`; en ese caso `mode` es `unavailable`, `fallback.used` es `false` y `modeReason` conserva la causa (por ejemplo, `missing_credentials` o `timeout`). Una respuesta `unavailable` no afirma que un proveedor haya clasificado el reporte.

`GET /ai/jev/status` no llama al proveedor. Devuelve modo configurado, proveedor seleccionado, booleano de credencial presente, estado de aprobación del modelo y última conexión observada por este proceso. `availability` inicia como `NOT_CHECKED`; no se infiere disponibilidad sólo por encontrar una API key.

La revisión admite `CONFIRMED`, `CORRECTED`, `ESCALATED`; valores y motivo se anexan a `AIHumanReview` y `AuditLog`, conservando la salida original. El límite en memoria es 12 POST por usuario/ruta/hora. Errores del proveedor se guardan como códigos seguros (`JEV_TIMEOUT`, `JEV_RATE_LIMITED`, `JEV_INVALID_CREDENTIALS`, `JEV_PROVIDER_ERROR`, `JEV_INVALID_RESPONSE`, `JEV_NETWORK_ERROR`). En `auto`, el fallback se ejecuta sólo si `JEV_ALLOW_DEMO_FALLBACK=true`; en modo `real`, una falla queda como `unavailable` y pendiente de revisión, sin sustituir silenciosamente a Jev.

`JEV_MODE` acepta `auto`, `real` y `demo`; `JEV_PROVIDER=typesafe` es el único adaptador activo. `auto` intenta TypeSafe sólo con `TYPESAFE_ENABLED=true`, credencial de servidor y modelo `TYPESAFE/jev-latest` `ACTIVE` en Trust Center; sin disponibilidad usa demo si está habilitado. `real` nunca ejecuta demo; `demo` no hace llamadas externas. En producción el modo predeterminado es `real` y `JEV_ALLOW_DEMO_FALLBACK` predeterminado es `false`; el modo demo explícito requiere habilitación clara.

Variables: `TYPESAFE_API_KEY`, `TYPESAFE_MODEL=jev-latest`, `JEV_TIMEOUT_MS=5000`, `JEV_MIN_CONFIDENCE=0.75`, `JEV_ROAD_RISK_THRESHOLD=0.80`, `JEV_CRITICAL_URGENCY_THRESHOLD=0.65` y `JEV_ALLOW_DEMO_FALLBACK`. `OPENROUTER_API_KEY` y `AI_GATEWAY_API_KEY` son espacios reservados: sus adaptadores no están implementados y las credenciales no son intercambiables. Se bloquea el envío ante prompt injection o fuente `SIMULADOR`. No se envían VIN, placa, IDs, identidad, organización, grants, historial o binarios. DeepSeek y los agentes existentes permanecen independientes.

## Órdenes de trabajo y mantenimiento

Las rutas de órdenes requieren JWT. Los roles admitidos son `VEHICLE_OWNER`, `MECHANIC`, `WORKSHOP_ADMIN` y `SUPER_ADMIN`; cada consulta vuelve a comprobar el acceso al vehículo y, para talleres, la membresía activa en la organización exacta. Crear o actualizar una orden requiere además un grant `SERVICE` o `MANAGE`. Las órdenes no certifican por sí solas que el procedimiento se ejecutó.

| Método y ruta | Acceso | Entrada | Respuestas |
| --- | --- | --- | --- |
| `GET /work-orders?vehicleId?&workshopId?&status?` | Dueño/grant con acceso al vehículo; miembro activo del taller de la orden; `SUPER_ADMIN` | Filtros opcionales; máximo 100 resultados | `200`, `401`, `403`, `422` |
| `POST /work-orders` | `MECHANIC`/`WORKSHOP_ADMIN` miembro activo del taller; `SUPER_ADMIN`; grant `SERVICE`/`MANAGE` al vehículo | `vehicleId`, `title`, `workshopId?`, `description?`, `receptionMileageKm?`, `status?` (`DRAFT`, `SCHEDULED`, `IN_PROGRESS`) | `201`, `403`, `404`, `422` |
| `GET /work-orders/:id` | Acceso al vehículo y, para taller, membresía activa de su organización | CUID `id` | `200`, `404` |
| `PATCH /work-orders/:id` | Miembro activo de ese taller con grant `SERVICE`/`MANAGE`; `SUPER_ADMIN` | `status?`, `title?`, `description?`, `receptionMileageKm?`, `completionMileageKm?`, `items?` | `200`, `403`, `404`, `409`, `422` |
| `POST /work-orders/:id/evidences` | Miembro activo de la organización del taller y grant `SERVICE`/`MANAGE`; `SUPER_ADMIN` | `application/octet-stream`; `X-File-Name` (base64url), `X-File-Mime-Type`, `X-Evidence-Category` (`BEFORE`, `DURING`, `AFTER`, `COMPONENT`, `PART`, `FINDING`, `OTHER`), `X-Work-Order-Item-Id?`, `X-Evidence-Description?`; máximo 10 MB | `201`, `403`, `404`, `409`, `413`, `415`, `422`, `503`; bucket privado |

El servidor genera `reference`, `closedAt` y `closedByUserId`; las fechas de cierre no se aceptan del cliente. `items` guarda procedimientos/diagnósticos, piezas solicitadas y piezas usadas con su estado. Al completar, se requiere al menos una actividad completada o una pieza usada; bajo bloqueo de fila, el servidor guarda la orden y su `MaintenanceRecord` finalizado (incluidas actividades, piezas usadas, evidencias, eventos y auditoría) en una sola transacción. El reintento de una orden completada es idempotente sólo si existe exactamente un mantenimiento completado/finalizado vinculado; una orden histórica sin enlace requiere conciliación manual. La cancelación no crea mantenimiento y una orden terminal no puede editarse. `workshopId` se puede omitir si la sesión activa tiene un único taller pertinente; si hay varios, la API exige indicarlo. El kilometraje de recepción y cierre es opcional y nunca se infiere.

`/maintenances` es una interfaz de compatibilidad para el frontend que persiste los datos en `MaintenanceRecord` y `MaintenanceSchedule` de Prisma. Nunca se usa un modelo separado `Maintenance`.

| Método y ruta | Acceso | Entrada | Respuestas |
| --- | --- | --- | --- |
| `GET /maintenances?vehicleId?&status?` | Dueño/grant vigente o `SUPER_ADMIN`; talleres requieren grant vigente | Filtros opcionales; incluye procedencia, taller, orden, actividades, partes usadas y metadatos de evidencia sin URL privada | `200`, `401`, `403`, `404`, `422` |
| `POST /maintenances` | Dueño o actor autorizado con grant `SERVICE`/`MANAGE` | `vehicleId`, `title`, `description?`, `status?`, `dueDate?`, `completedAt?`, `mileageKm?`, `intervalKm?`, `intervalDays?`, `reminderEnabled?` (consentimiento del dueño), `sourceName?`, `sourceReference?`, `workshopId?`, `workOrderId?` | `201`, `403`, `404`, `409`, `422` |
| `GET /maintenances/:id` | Acceso al vehículo asociado | CUID `id` | `200`, `404` |
| `PATCH /maintenances/:id` | Autor de un horario activo o `SUPER_ADMIN`; requiere acceso `SERVICE`/`MANAGE` | Campos `title?`, `dueDate?`, `mileageKm?`, `intervalKm?`, `intervalDays?`, `postponedUntil?`, `reminderEnabled?` (sólo dueño), `sourceName?`, `sourceReference?`, `status?` (`SCHEDULED`, `IN_PROGRESS` pausa, `CANCELLED`) | `200`, `403`, `404`, `409`, `422` |
| `POST /maintenances/:id/reminder-notification` | Dueño que creó el horario y dio consentimiento | Sin cuerpo; genera notificación interna idempotente sólo si está próximo/vencido | `200`, `401`, `403`, `404`, `409` |
| `GET /notifications` | Sesión activa; sólo notificaciones del usuario | `unreadOnly?=true|false`; máximo 100 | `200`, `401`, `422` |
| `PATCH /notifications/:id/read` | Sesión activa; sólo su notificación | CUID `id` | `200`, `401`, `404` |
| `DELETE /maintenances/:id` | Requiere sesión; el intento autorizado se audita | CUID `id` | `409 AUDITED_RECORD_IMMUTABLE` o `409 SCHEDULE_NOT_DELETABLE` |

`status: SCHEDULED` crea un `MaintenanceSchedule`; `IN_PROGRESS` crea un `MaintenanceRecord` en borrador; `COMPLETED` crea y finaliza un `MaintenanceRecord` por medio del servicio de confianza. `dueDate` sólo aplica a horarios. La procedencia la asigna el servidor: propietarios generan `OWNER_DECLARED`; miembros de taller sólo generan `WORKSHOP_RECORDED` con membresía y grant del taller comprobados. Si hay varios talleres autorizados, se exige `workshopId` o `workOrderId`. `recordType` distingue `MAINTENANCE_SCHEDULE` de `MAINTENANCE_RECORD`; las respuestas de registros incluyen procedencia, integridad, evidencia e identidad por separado.

Los mantenimientos nunca se borran ni se actualizan directamente por estas rutas. La modificación de un registro histórico responde `409 AUDITED_RECORD_IMMUTABLE`; para finalizar un borrador se usa `POST /maintenance-records/:id/finalize`, y para corregir uno finalizado se crea una versión mediante `POST /maintenance-records/:id/corrections`. Un horario puede posponerse, pausarse o cancelarse; no puede marcarse completado hasta registrar el servicio realizado en el historial. Su eliminación ordinaria responde `409` y se audita.

Los intervalos de esta primera versión se consideran personalizados y se guardan en `MaintenanceSchedule`; no se presentan como reglas del fabricante. El cálculo determinista usa sólo fecha configurada y lecturas de kilometraje no simuladas ni marcadas inconsistentes. La franja de proximidad es 30 días o 500 km. Una finalización con fecha/kilometraje verificable recalcula el siguiente vencimiento en horarios activos del mismo vehículo y título, sólo para las unidades con intervalo configurado. Las notificaciones se guardan en el centro interno, requieren consentimiento explícito por horario y usan una clave única asociada al vencimiento para evitar duplicados. No hay SMTP, push, job periódico ni workflow n8n conectado en el repositorio revisado; la generación de la notificación está disponible como acción explícita. No existe catálogo de partes integrado en esta versión: la interfaz no devuelve compatibilidades, OEM, precio ni disponibilidad ficticios y debe indicar que el número de parte está pendiente de confirmar en fuente/taller.

## Engrain AI Agents

Todas las rutas usan `/api/v1`, JWT y sesión activa. El selector de intención es determinista y devuelve uno de seis especialistas: `vehicle-diagnostic`, `maintenance`, `vehicle-history`, `vehicle-research`, `workshop-assistant` o `vehicle-purchase-advisor`. El rol filtra el catálogo visible; `workshop-assistant` está limitado a `SUPER_ADMIN`, `WORKSHOP_ADMIN` y `MECHANIC`. Los cinco agentes vehiculares requieren `vehicleId` autorizado por propietario o grant vigente. Una conversación sólo puede reutilizarse por su creador y en el mismo contexto de vehículo/organización; la API vuelve a verificar acceso en cada lectura.

| Método y ruta | Acceso | Entrada | Respuestas |
| --- | --- | --- | --- |
| `GET /ai/agents` | Sesión activa | — | `200`, `401`; lista agentes y capacidades según rol |
| `POST /ai/chat` | Sesión activa; vehículo autorizado para agentes vehiculares; membresía activa para organización | `question` (3–3000), `vehicleId?`, `organizationId?`, `conversationId?`, `stream?` | `200`, `401`, `403`, `404`, `409`, `422`, `429` |
| `POST /ai/chat` (selección explícita) | Igual que arriba; agente incluido en catálogo del rol | `agentId?` runtime (`vehicle-knowledge-assistant`, `vehicle-diagnostic`, `maintenance`, `vehicle-history`, `evidence-reviewer`, `workshop-assistant`, `vehicle-research`, `vehicle-purchase-advisor`, `digital-passport-assistant`) | `agentId` se mapea uno-a-uno al catálogo aprobado AG-02/03/04/05/06/07/08/09/12; no habilita capacidades ajenas al rol |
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



## Engrain History Coverage & Gap Detector

Prefijo `/api/v1`, CUID, ISO-8601 UTC, sobre `{ success, data }`. JWT y permiso de vehículo obligatorios; recursos ajenos responden 404. Rate limit: 40 solicitudes por usuario cada 15 minutos (`429 TRUST_QUERY_RATE_LIMITED`).

| Endpoint | Permiso/entrada | Respuesta |
| --- | --- | --- |
| `GET /vehicles/:id/history-coverage` | Owner o grant VIEW/SERVICE/MANAGE; `id` CUID | 200: métricas, primer/último evento, fuentes, intervalos, registros, brechas e inconsistencias; 401/404/429. |
| `GET /vehicles/:id/history-gaps` | Igual | 200: gaps, historial desconocido y limitaciones; 401/404/429. |
| `GET /vehicles/:id/maintenance-expectations` | Igual | 200: intervalos, fuente y fecha de revisión; 401/404/429. |
| `POST /vehicles/:id/maintenance-expectations` | Sólo propietario actual | `{ serviceKey, name, matchTerms?, intervalKm?, intervalDays? }`, con al menos un intervalo; 201/403/409/422/429. |
| `POST /vehicles/:id/history-coverage/recalculate` | Owner o MANAGE | Sin cuerpo; 201 añade evaluación y AuditLog/hash; 401/403/404/429. |

Ejemplo: `{ "serviceKey":"cambio-aceite", "name":"Cambio de aceite", "intervalKm":10000 }`. Las brechas sólo indican que no se encontró registro coincidente entre un mantenimiento ancla y el siguiente dato disponible; no demuestran que el servicio no ocurrió. No hay porcentaje de confiabilidad ni períodos completos inferidos por contener eventos. Sin intervalo confiable no hay expectativa. Estados: `DOCUMENTED`, `EXPECTED_WITHOUT_RECORD`, `UNKNOWN_HISTORY`, `OWNER_DECLARED`, `UNDER_REVIEW`; simulación separada en `isSimulated`.

La declaración de mantenimiento previo reutiliza `POST /vehicles/:id/evidences`, `POST /vehicles/:id/maintenance-records` con `recordSource: OWNER_DECLARED`, `POST /maintenance-records/:id/finalize`; discrepancias usan `POST /maintenance-records/:id/disputes`. Archivo/hash/finalización no son inspección independiente. Vehicle Intelligence comparte cobertura sólo si se seleccionó `HISTORY_COVERAGE`.

La migración `20261122160000_history_coverage_gap_detector` está creada pero no aplicada a Supabase; requiere `prisma migrate deploy`.

## Informes privados de consulta vehicular Egobytes

`GET /vehicles/:id/egobytes-report` requiere sesión y acceso OWNER/MANAGE. Devuelve el último informe guardado para la placa actual o `saved: null`; no genera una consulta al proveedor.

`POST /vehicles/:id/egobytes-report` consulta la placa guardada en el vehículo y recibe `{ "plateClass": "particular" | "CL" | "MOT" }`. Guarda de forma privada la respuesta exitosa. Puede completar un VIN ausente sólo cuando la respuesta del proveedor coincide con la placa y el VIN supera la validación; no reemplaza un VIN ya registrado. La consulta requiere credenciales del proveedor, bucket privado y una clave de cifrado de informes. Puede generar un cargo del proveedor aunque no encuentre información.

`POST /vehicles/:id/egobytes-report/pdf` recibe `{ "reportId": "..." }` y descarga el informe previamente guardado, sin una nueva consulta. Los informes son información registral/proporcionada por Egobytes y estimaciones referenciales; no certifican titularidad, cobertura de fuentes ni estado mecánico. No afirmar consulta directa a Hacienda o COSEVI cuando el dato proviene del proveedor.

## Decodificación VIN NHTSA vPIC

`POST /vehicles/:id/vin-decode` recibe `{}` y requiere sesión, acceso OWNER/MANAGE al vehículo y un VIN guardado de 17 caracteres válidos. Sólo después de una acción explícita consulta desde Express `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/{VIN}?format=json&modelyear={year}` con timeout de 10 segundos. La respuesta queda normalizada a una lista de campos de fabricante; el servidor audita proveedor, resultado y hash del VIN, sin guardar el VIN completo ni el payload de proveedor. Respuestas sin datos son `200` con estado `NO_DATA`; errores de timeout, HTTP o formato devuelven error controlado. La pantalla del propietario es `VpicVinDecodePanel` en el expediente del vehículo. NHTSA vPIC no confirma titularidad, registro costarricense, accidentes, impuestos, marchamo, revisión técnica, multas, mantenimiento ni condición mecánica. Cobertura de vehículos fuera del alcance de los reportes manufactureros puede ser incompleta.


Los resultados incluyen `metrics.calendarYearsWithoutEngrainEvents`, que identifica años calendario intermedios sin eventos registrados en Engrain. Es un indicador de disponibilidad de datos y no prueba que el vehículo no recibiera servicios en esos años.

## Registro manual de mantenimiento del propietario

La pantalla reutiliza `MaintenanceRecord`, `ServiceEvidence`, `MaintenanceSchedule` y el flujo de confianza existente; no crea tablas paralelas. Los campos opcionales `category`, `responsibleType`, `responsibleLabel`, `laborCostCents` y `currency` amplían los registros; `maintenance_schedules.notes` guarda notas del recordatorio. La migración aditiva `20261203170000_owner_manual_maintenance_fields` sólo agrega columnas nullable.

`POST /vehicles/:id/maintenance-records` acepta categoría, responsable declarado, costos en centavos, moneda, repuestos y hasta 12 IDs de evidencias previamente subidas. El servidor comprueba acceso al vehículo y que las evidencias privadas hayan sido cargadas por el usuario autenticado para ese vehículo. El propietario siempre se registra como `OWNER_DECLARED`. Los enlaces de evidencia se emiten como URLs firmadas temporales mediante `GET /evidences/:id/link`.

Las correcciones usan `POST /maintenance-records/:id/corrections` y `POST /maintenance-records/:id/finalize`. Sólo el autor propietario puede corregir sus propios registros manuales; cada corrección agrega una versión y conserva la anterior y su procedencia. No se permite editar registros de taller ni lecturas OBD2 desde esta pantalla. El historial no tiene eliminación ordinaria.

El costo, responsable y trabajo son declaraciones del usuario. Adjuntar una factura, calcular hashes o finalizar un registro no certifica que el trabajo ocurrió ni el estado mecánico del vehículo. Los siguientes kilometrajes y fechas son recordatorios ingresados por la persona, no intervalos universales de fabricante.

## Centro de control administrativo

Todos los endpoints `/api/v1/admin/*` requieren JWT y el rol global `SUPER_ADMIN`, validado en el backend. Las listas son paginadas (por defecto 25, máximo 100); `search` admite hasta 120 caracteres y los filtros de rol/estado/tipo se validan con Zod.

| Endpoint | Consulta | Respuesta |
| --- | --- | --- |
| `GET /admin/overview` | Métricas agregadas reales, desglose de vehículos reales/demostración y actividad de auditoría reciente minimizada | 200 `{ success, data }`; 401/403 |
| `GET /admin/users?page=&limit=&search=&role=&status=` | Datos administrativos permitidos y membresías organizacionales; nunca contraseñas, hashes, sesiones ni tokens | 200 con elementos y paginación; 401/403/422 |
| `PATCH /admin/users/:id` | Cambia `role` y/o `isActive`; revoca sesiones al cambiar rol o suspender cuenta, protege el último `SUPER_ADMIN` y sincroniza roles de membresías activas compatibles | 200; 401/403/404/409/422 |
| `GET /admin/organizations?page=&limit=&search=&role=&status=&type=` | Organizaciones, taller vinculado y conteos agregados de miembros, órdenes y mantenimientos | 200 con elementos y paginación; 401/403/422 |
| `PATCH /admin/organizations/:id` | Cambia estado de organización y, opcionalmente, estado de perfil de taller | 200; 401/403/404/409/422 |
| `GET /admin/organizations/:id/members` | Lista paginada de membresías con filtros y perfil administrativo seguro | 200; 401/403/404/422 |
| `PATCH /admin/organizations/:id/members/:memberId` | Cambia rol/estado de una membresía; valida tipo de organización y protege a su último administrador activo | 200; 401/403/404/409/422 |

El panel web está en `/admin`; la autorización efectiva se valida en el backend como `SUPER_ADMIN`. Incluye cambios auditados de usuarios, organizaciones, perfiles de taller y membresías, con revocación de sesiones y protección del último administrador. La gestión de privacidad está en `/admin/privacy`; la aprobación de una solicitud no ejecuta eliminación de datos. Las ejecuciones reales de n8n siguen sin estar verificadas.

## Integración persistente n8n

Las tres rutas siguientes requieren el secreto de servicio `N8N_WORKFLOW_API_KEY` mediante el header `X-Engrain-Workflow-Key`. No aceptan JWT de usuario. Si el secreto del backend no está configurado devuelven `503 WORKFLOW_INTEGRATION_DISABLED`; si falta o no coincide el header devuelven `401 WORKFLOW_AUTHENTICATION_REQUIRED`. El cuerpo debe ser un objeto vacío `{}`; otros campos se rechazan con `422`.

| Método y endpoint | Acción | Resultado agregado |
| --- | --- | --- |
| `POST /internal/n8n/wf-01/maintenance-reminders/run` | Evalúa planes activos con consentimiento explícito; crea avisos idempotentes según vencimiento y kilometraje registrado no simulado. | Conteos de planes revisados, candidatos, avisos y errores. |
| `POST /internal/n8n/wf-02/work-order-status/run` | Procesa eventos durables generados en la misma transacción que un cambio real de estado de orden; notifica a propietarios actuales. | Conteos de eventos, avisos, saltos y errores. No cambia el estado de la orden. |
| `POST /internal/n8n/wf-03/deletion-requests/run` | Notifica eventos de solicitudes de eliminación y recuerda al equipo solicitudes pendientes de revisión. | Conteos agregados y `destructiveActions: 0`. No elimina cuentas. |

El esquema de outbox se incorpora en la migración `20261207120000_n8n_workflow_outbox`; debe aplicarse mediante el proceso de migración revisado antes de habilitar los workflows. Los JSON exportados están en `n8n/workflows/` y se importan inactivos. La guía operativa y el estado de la validación en instancia se documentan en `n8n/README.md`.

### Agentes vehiculares ejecutables — ampliación

`POST /ai/agents/AG-02/execute`, `AG-03`, `AG-04`, `AG-05`, `AG-06`, `AG-07`, `AG-08`, `AG-09`, `AG-10` y `AG-12` requieren JWT. El cuerpo acepta exactamente un contexto: `{ "vehicleId": "<CUID>" }` para agentes vehiculares o `{ "organizationId": "<CUID>" }` para AG-07. AG-07 limita la consulta a una organización de taller activa autorizada; para los otros agentes se vuelve a comprobar el acceso al vehículo. `question` sólo la consume AG-02, con máximo de 800 caracteres.

AG-02 recupera referencias RAG autorizadas localmente y bloquea señales de prompt injection. AG-06 resume conteos de metadatos de evidencia, sin abrir binarios ni certificar autenticidad. AG-07 resume órdenes del taller autorizado y señala antigüedad para revisión, sin cambiar estados ni asignaciones. AG-09 organiza registros autorizados y fuentes pendientes como lista de comprobación informativa; no aconseja comprar ni certifica estado legal/mecánico. AG-10 agrega evaluaciones de triage sin alterar su revisión humana. AG-12 consulta de sólo lectura la ficha, eventos, mantenimientos, diagnósticos y cobertura para preparar un resumen interno; no crea ni publica un pasaporte. Los resultados incluyen `provider`, `isSimulated`, fuentes, advertencias y auditoría.

Estos endpoints usan recuperación local y reglas deterministas; no significan que se haya ejecutado DeepSeek, Jev u otro proveedor externo. La respuesta generativa externa continúa deshabilitada hasta completar minimización y aprobación operativa del proveedor en Trust Center.

### AI Agents 2.0 — análisis contextuales persistentes

Todas las rutas siguientes se montan bajo `/api/v1`, requieren JWT y consultan roles/permisos vigentes en Express. No se aceptan preguntas, roles, prompts, agentes arbitrarios ni destinatarios en estos cuerpos.

| Método / ruta | Entrada | Respuesta y autorización |
| --- | --- | --- |
| `POST /ai/contextual/inspect` | `{ module, vehicleId }` o `{ module: "workshop", organizationId }`, estrictamente uno de los dos contextos. IDs CUID. Módulos: `garage`, `maintenance`, `history`, `diagnostics`, `evidence`, `research`, `purchase`, `passport`, `knowledge`, `workshop`. | `{ enabled, task, preventive? }`. Autoriza recurso, calcula referencias preventivas, reutiliza un resultado de la misma revisión o crea una tarea con clave determinista. Límite de frecuencia de agentes. No llama al proveedor dentro de la petición. |
| `GET /ai/contextual/tasks/:id` | `ctx_` seguido de 64 caracteres hexadecimales. | Tarea del solicitante y recurso aún autorizado. Devuelve 404 al consultar una tarea ajena; la revocación de acceso también bloquea resultados almacenados. |
| `GET /ai/contextual/activity` | Sin parámetros. | Últimas 60 tareas autorizadas del solicitante. SUPER_ADMIN consulta metadatos de tareas del sistema y la consulta se audita. No devuelve prompts, respuestas, documentos ni datos de otros usuarios. |

Una tarea incluye `id`, `catalogId`, `agentId`, `module`, `trigger`, `status`, `attempts`, `createdAt`, `errorCode`, `nextAttemptAt` y `result`. Estados: `PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`. El resultado validado contiene `answer`, `provider`, `model`, `evidenceSufficient`, `humanReviewStatus`, `limitations`, `sources`, `totalTokens`, `fallbackReason`, `isSimulated`, `reused` y `generatedAt`. `model=null` identifica un cálculo sin modelo. `COMPLETED` con `LOCAL_EVIDENCE` no acredita una llamada generativa; `reused=true` identifica una respuesta guardada, sin una nueva invocación.

`preventive` identifica la última lectura real conocida y su fecha, intervalos con fuente o personalizados, último servicio registrado, vencimiento y kilómetros restantes. Un dato ausente permanece desconocido. Las notificaciones internas se deduplican por plan/vencimiento y requieren el consentimiento del propietario actual. Los servicios simulados no generan alertas reales. El proveedor no cambia mantenimientos, kilometraje ni órdenes.

Las tareas se guardan en `AIQueryLog` con `metadata.kind=CONTEXTUAL_AGENT_TASK` y sin modelo asignado; no representan por sí solas una ejecución generativa. Usan leases con token, reserva de presupuesto por usuario y un máximo de tres intentos. Las respuestas del orquestador mantienen sus mensajes, citas y bitácoras existentes. No hay migración ni segunda base para esta cola. `AI_CONTEXTUAL_ENABLED=false` detiene el procesamiento automático. Ver `docs/AI_AGENTS_2_0.md` para límites y evidencia pendiente.


## VIN desde el informe Egobytes guardado

- `GET /api/v1/vehicles/:id/egobytes-report` sigue siendo de solo lectura y no llama al proveedor. En `data.saved` informa `vinSaveStatus`: `PENDING_SAVE` si hay un VIN válido disponible para completar la ficha, `ALREADY_SET` si ya coincide, `INVALID`, `NOT_AVAILABLE` o `CONFLICT`. Solo devuelve `savedVin` cuando corresponde al VIN ya registrado.
- `POST /api/v1/vehicles/:id/egobytes-report/sync-vin` recibe exclusivamente `{}`, con JWT, validación CUID, autorización para gestionar el vehículo y rate limiting. Lee el informe privado cifrado existente, verifica la placa actual contra ambas placas del informe, valida el VIN y lo guarda mediante actualización condicional y auditoría de procedencia. No consulta Egobytes ni requiere nueva cuota del proveedor.
- Respuesta: sobre habitual `{ success: true, data: { vinSaveStatus, savedVin? } }`. Puede indicar `SAVED`, `ALREADY_SET`, `NOT_AVAILABLE`, `INVALID`, `CONFLICT` o `SAVE_FAILED`. Nunca reemplaza un VIN existente diferente ni acepta un VIN enviado por el navegador.
- Errores: 401 sin autenticación; 404 sin autorización/recurso; 409 `REPORT_IDENTITY_MISMATCH` si el informe no corresponde a la placa actual; 422 para campos extra; errores de almacenamiento se conservan como errores reales. Reintentar no realiza consultas pagadas. La autorización se vuelve a comprobar al guardar.
- El frontend restaura el informe y, solo ante `PENDING_SAVE`, solicita esta sincronización. Actualiza el VIN visible tras confirmación del servidor, conserva el informe ante un fallo y permite reintentar la sincronización sin escribir manualmente el VIN.
