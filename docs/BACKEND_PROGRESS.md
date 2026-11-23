# Progreso del backend

## Engrain Trust Engine (21 de noviembre de 2026)

Implementado sobre la base existente Supabase/PostgreSQL, según la excepción vigente de `AGENTS.md`; no se añadió MySQL ni otro almacén. Se agregaron estados por registro (`NOT_AVAILABLE`, `OWNER_DECLARED`, `WORKSHOP_RECORDED`, `EVIDENCE_BACKED`, `INDEPENDENTLY_VERIFIED`, `DISPUTED`, `SIMULATED`), procedencia, fechas del procedimiento/servidor, autor, organización, evidencias, revisiones, disputas y señales neutrales. El estado documental no es un puntaje mecánico.

Los servicios `VehicleTrustService`, `EvidenceVerificationService`, `MileageConsistencyService`, `WorkshopIdentityService`, `VehicleHistoryAuditService`, `FraudSignalService` y `VehicleDisputeService` alimentan `/api/v1/vehicles/:vehicleId/trust`, revisión de evidencias, identidad de taller, disputas, señales y enlaces firmados privados. Los hashes se calculan en el servidor; la cadena de auditoría por vehículo es secuencial y el trigger PostgreSQL bloquea UPDATE/DELETE ordinarios. Kilometrajes se serializan por vehículo y las contradicciones generan señales, sin asignar culpabilidad. Correcciones de mantenimientos finalizados crean versiones nuevas.

La identidad del taller se verifica por revisión administrativa manual y caduca; esa revisión sólo cubre coherencia documental. El reporte mantiene fuentes externas separadas, expone períodos sin datos y minimiza datos personales. Historial vacío resulta `NOT_AVAILABLE`; no equivale a historial limpio. Las consultas RAG/IA siguen siendo de sólo lectura. El límite del motor es 40 solicitudes por actor cada 15 minutos en memoria por proceso y la carga de evidencia está limitada a 10 MB; no hay antivirus ni verificación criptográfica institucional de archivos.

La migración `20261122100000_engrain_trust_engine` fue aplicada a Supabase. La carpeta vacía previa `20261122090000_diagnostic_code_catalog` recibió una migración `SELECT 1` documentada porque el catálogo DTC ya usa las tablas de conocimiento existentes y Prisma requiere un `migration.sql` por carpeta. `npm run build`, `npx prisma validate` y `npm test` pasaron; la suite unitaria reportó 74 aprobadas y omitió por defecto 13 escenarios Supabase. La suite completa de integración volvió a pasar 13/13 tras aislar la organización del taller en la prueba de identidad; el escenario focalizado pasó 1/1. Prisma Client no pudo regenerar su DLL por `EPERM` con los servidores Node activos; no se detuvieron. En un entorno sin procesos Node, volver a ejecutar `npm run db:generate`. Resultados y límites: [SECURITY_TESTS.md](security/SECURITY_TESTS.md), [THREAT_MODEL.md](security/THREAT_MODEL.md), [FRAUD_RISKS.md](security/FRAUD_RISKS.md) y [TRUST_CONTROLS.md](security/TRUST_CONTROLS.md).

## Engrain AI Agents (21 de noviembre de 2026)

Implementados seis especialistas dentro del monolito (`vehicle-diagnostic`, `maintenance`, `vehicle-history`, `vehicle-research`, `workshop-assistant`, `vehicle-purchase-advisor`), selección de intención determinista, lista filtrada por rol y herramientas de consulta con allowlist y reautorización por llamada. Reutiliza DeepSeekProvider, RAG/FTS PostgreSQL, citas, conversaciones, logs y Trust Center existentes. Se agregaron `POST /api/v1/ai/chat`, `GET /api/v1/ai/agents`, conversaciones/mensajes y SSE que transmite sólo la respuesta final validada. Los fallos de proveedor y ausencia de credenciales recurren a lecturas locales identificadas; el servicio no presume conectividad física ni portales institucionales automatizados. Compra, investigación oficial y diagnóstico siempre recomiendan revisión humana. Ninguna herramienta puede escribir historial ni descargar evidencia binaria.

DeepSeekProvider comparte `/chat/completions`, maneja llamadas a funciones, JSON mode, SSE, timeout y errores sanitizados, devuelve uso de tokens y limita por solicitud modelos, contexto, salida y herramientas. Modelo estándar `deepseek-flash`; el avanzado `deepseek-v4-pro` se usa para compras/consultas complejas. La prueba de proveedor es simulada; la conexión real sigue pendiente de una ejecución con credenciales autorizadas. Integración técnica contrastada con los [modelos y precios](https://api-docs.deepseek.com/quick_start/pricing/) y las guías oficiales de [Tool Calls](https://api-docs.deepseek.com/guides/tool_calls/), [JSON Output](https://api-docs.deepseek.com/guides/json_mode/) y [Chat Completions](https://api-docs.deepseek.com/api/create-chat-completion/).

Validación de esta iteración: `npm run build` pasó; las pruebas focalizadas de agentes e IA pasaron 24/24 y la suite local completa pasó 68 pruebas, con 12 pruebas Supabase omitidas al no habilitar la suite de integración por defecto. La prueba de integración focalizada `routes authorized multi-agent chat` pasó 1/1 contra Supabase: verifica SSE, referencias, persistencia de conversación y gobernanza, y denegación por rol. La llamada real a DeepSeek sigue pendiente; el proveedor se probó con dobles de prueba.

Los datos vehiculares consultados por los agentes se leen con Prisma. Las fichas DTC de demostración se conservan como documento/chunks `DTC_CATALOG` en PostgreSQL/Supabase y se recuperan desde `DocumentChunk`; cada cita incluye procedencia y estado de revisión. La app ya no interpreta DTC usando un diccionario de TypeScript; si la ficha no está en la base, reporta que no hay información disponible. El JSON de `prisma/seed-data/` sólo aporta las filas ficticias iniciales al seeder y queda marcado `isDemo`/`PENDING_REVIEW`. `npm run prisma:seed -- --dtc-catalog-only` cargó ese documento dedicado mediante Prisma.

## Engrain Vehicle Intelligence (21 de noviembre de 2026)

Implementado en backend sobre Supabase/PostgreSQL: estudios por placa con control `MANAGE`, secciones versionadas, observaciones por fuente, disponibilidad/fecha/vigencia/procedencia, evidencias y advertencias. Consolida la ficha Engrain, adaptadores externos, mantenimientos, órdenes, diagnósticos y kilometraje. Conserva fuentes discrepantes, detecta reducciones de odómetro con mensajes neutrales, excluye registros simulados del modo real y los marca con watermark en modo demo. `Vehicle.isSimulated` etiqueta la ficha ficticia seed y propaga esa marca al estudio incluso con `mode=MANUAL`. Los portales institucionales permanecen `MANUAL_REQUIRED` donde no hay API autorizada.

El share crea un enlace Passport aleatorio, revocable, con expiración y lista explícita de secciones; la vista pública oculta VIN/placa completos, identidad de propietario y archivos binarios. El endpoint público de preguntas consulta localmente únicamente esas secciones y retorna referencias; no envía contenido a DeepSeek. El RAG autenticado amplía sus citas con fuentes de Vehicle Study tras la autorización del vehículo. Se agregó exportación PDF propia sin servicio externo.

Migraciones `20261122070000_vehicle_intelligence` y `20261122080000_simulated_vehicle_provenance` aplicadas a Supabase. `prisma validate`, `npm run build` y las 46 pruebas unitarias pasan. La suite completa de integración contra Supabase pasó 11/11 escenarios después de hacer única la referencia de prueba RAG para que documentos persistentes de ejecuciones anteriores no cambien la cita esperada. Incluye autorización por placa, fuentes `MANUAL_REQUIRED`, vistas públicas con VIN/placa ocultos, RAG por secciones, versionado de refrescos, expiración/revocación y PDF simulado. `prisma generate` generó los tipos Prisma actualizados, pero la ejecución reportó `EPERM` al reemplazar el DLL del query engine porque un proceso Node activo lo mantiene cargado; no se detuvo ese proceso. La generación completa debe repetirse cuando deje de estar en uso. Caso demo: vehículo seed Honda Accord `DEMO-001`, su estudio queda `isSimulated=true` por la ficha ficticia y puede usar `mode: "SIMULATED"` como `SUPER_ADMIN`; toda sección y PDF del caso se marca como ficticio. No hay consultas institucionales automatizadas ni se declara un informe institucional completo: los adaptadores oficiales continúan requiriendo portal/documentación manual.

Catalog implementation and verified sample coverage: [CATALOG_COVERAGE.md](CATALOG_COVERAGE.md). API and schema details: [CATALOG_API_CONTRACT.md](CATALOG_API_CONTRACT.md) and [CATALOG_DATABASE.md](CATALOG_DATABASE.md).

Catalog validation completed: `prisma migrate deploy` applied `20261122060000_vehicle_catalog` on Supabase and a repeat deploy reported no pending migrations. The expanded seed covers 8 local makes with reference-only model names and leaves unknown years/specifications unset. The final unit suite passed 42 tests (9 Supabase scenarios skipped by default); after the expanded seed, the explicitly enabled Supabase integration file passed 9/9 tests in 128.77 seconds. Verified aggregate counts: 9 sources, 8 brands, 90 models, 24 model-years, 6 trims, 16 specifications, 6 body types, 9 fuel types, 0 images. These counts describe only the demo sample. A final `prisma generate` retry returned Windows `EPERM` because another Node process held the query-engine DLL; the current generated client compiled and passed the integration suite.

## Engrain Trust Center (actualización 21 de noviembre de 2026)

Implementado sobre Supabase con la migración `20261122030000_engrain_trust_center`: `AIModelRegistry`, `AIDecisionLog`, `AIHumanReview`, `RiskRegistry`, `DataInventory` y `GovernancePolicy`. Trust Center es exclusivo de `SUPER_ADMIN`, audita sus consultas y devuelve datos minimizados. Decision Engine y RAG registran hashes, proveedor/modelo, latencia, fallback y flags de inyección; no persisten prompts ni respuestas completas en los logs de gobernanza. DeepSeek y Clef permanecen `PENDING_REVIEW` hasta contar con aprobación operativa, evaluación y credenciales. La prueba Supabase verificó autorización, bloqueo de inyección, preservación de historial y supervisión humana.

## Engrain Decision Engine (actualización 21 de noviembre de 2026)

Implementado sobre PostgreSQL/Supabase con la migración `20261122020000_engrain_decision_engine`: `DecisionProvider`, `ClefProvider`, `RuleBasedDecisionProvider`, `DecisionService`, `DecisionPolicyService` y `DecisionAuditService`. El contrato interno conserva categoría, prioridad, acción recomendada, confianza opcional, revisión humana obligatoria, proveedor, modelo y timestamp. La política determinista prevalece para permisos, restricciones de negocio e inconsistencias de kilometraje. `ClefProvider` queda pendiente de prueba real hasta configurar credenciales de Cloudflare; sin ellas el resultado se identifica como `RULE_BASED` y `PENDING_CREDENTIALS`, sin afirmarlo como salida de Clef.

## Engrain RAG (actualizacion 21 de noviembre de 2026)

Listo para MVP con PostgreSQL/Supabase: entidades de documentos, chunks, embeddings opcionales, conversaciones, mensajes, logs y citas; ingesta textual autorizada; extracción/fragmentación; FTS `tsvector` con índice GIN; recuperación del historial vehicular de sólo lectura; aislamiento por vehículo/organización; citas persistidas; y filtrado de prompt injection. DeepSeek usa `POST /chat/completions` sólo con `DEEPSEEK_API_KEY`; si no está configurado o falla, la respuesta se limita a evidencia local y reconoce la ausencia de información.

## Informacion externa de vehiculos (actualizacion 21 de noviembre de 2026)

Las migraciones `20261121220000_external_vehicle_data`, `20261122040000_external_document_storage` y `20261122050000_external_document_access_audit` se aplicaron a Supabase. El módulo tiene adaptadores desacoplados, consultas auditables por vehículo o placa, normalización segura, carga privada opcional de archivos con validación básica, hash SHA-256 calculado en backend, enlaces firmados temporales con reautorización, cifrado de secretos preparado y rate limit. Se revalidaron los portales oficiales: Hacienda, INS y COSEVI ofrecen formularios web, pero no se automatizan; la API de datos abiertos de COSEVI requiere `auth_key` y no se habilita como consulta individual de placa. Ningún portal de Hacienda, INS, DEKRA, COSEVI o Registro se automatiza: se requiere API/convenio verificable. El único resultado automático de datos vehiculares es `MOCK`, restringido a `SUPER_ADMIN`, y todos sus registros dicen `isSimulated: true`. Storage requiere configurar un bucket privado y credenciales de backend; no hay antivirus y la carga genérica de `ServiceEvidence` sigue pendiente.

Fecha de actualización: 21 de noviembre de 2026.

| Área | Estado | Nota |
| --- | --- | --- |
| Base TypeScript/Express | Listo | Configuración estricta y comandos de desarrollo/compilación. |
| Entorno y Prisma/PostgreSQL | Listo | Migración PostgreSQL aplicada y datos ficticios cargados en Supabase mediante Session pooler. |
| Errores, CORS y Swagger | Listo | Health check verificable sin base de datos. |
| Autenticación JWT | Listo para MVP | Hash bcrypt, access/refresh JWT, sesiones revocables, rotación y rate limiting. |
| Aislamiento de vehículos | Listo para MVP | Titularidad histórica, grants a usuario/organización/taller y política de no revelación. |
| Talleres y operaciones | Parcial | Organización, taller autorizado y timeline disponibles; CRUD operativo de órdenes/mantenimientos queda siguiente iteración. |
| Socket.IO | Preparado | Canal privado de notificaciones autenticado. |
| Dependencias | Riesgo registrado | Zod actualizado a 4.6.7; quedan 4 hallazgos altos del CLI Prisma 6, a resolver con migración mayor. |
| Núcleo de confianza | Listo para MVP | Timeline, fuentes, hashes, finalización inmutable, correcciones versionadas e inconsistencias de kilometraje neutrales. |
| Engrain Connect (OBD2) | Listo para MVP | Arquitectura `ObdProvider` desacoplada, simulador de cuatro escenarios, mediciones originales/unidades/fechas, DTCs, hashes y eventos. Sólo lectura; ningún adaptador físico se declara operativo. |
| Engrain AI | Listo para MVP | `AIProvider` configurable, catálogo local de DTCs como fallback, respuestas estructuradas con registros de respaldo y límites explícitos. Nunca modifica ni certifica registros. |
| Engrain RAG | Listo para MVP | Ingesta textual autorizada, extracción/fragmentación, FTS PostgreSQL/GIN, historial vehicular de sólo lectura, citas persistidas, conversaciones, aislamiento y protección contra prompt injection. DeepSeek es opcional y falla de forma segura a evidencia local. |
| Trust Center | Listo para MVP | Registro de modelos/limitaciones, logs minimizados, revisiones humanas, riesgos, inventario de datos, políticas y endpoints administrativos exclusivos de `SUPER_ADMIN`. No declara cumplimiento legal ni activa proveedores externos pendientes. |
| Engrain Passport | Listo para MVP | Historial público filtrado, evidencia sólo como metadatos/hash, cobertura, gaps, alertas, token aleatorio de 256 bits, QR, expiración, revocación y rate limiting. |
| Transferencia digital | Listo para demo | Cambio de titularidad dentro de ENGRAIN con aceptación por correo, auditoría y revocación de grants/pasaportes; no reemplaza el trámite legal. |
| Pruebas | Aprobadas | En la última ejecución: 34 unitarias, además del escenario de integración de datos externos en Supabase; 11 pruebas externas focalizadas. Incluye fuentes externas, RAG, Decision Engine y Trust Center. Ver `docs/TEST_REPORT.md`. |

## Resultado inicial esperado

Se ejecutaron el 20 de noviembre de 2026:

```text
Prisma schema / Supabase migration  up to date
Test Files                         13 passed (13)
Tests                              25 passed (25)
```

También se ejecutaron correctamente `prisma generate`, `npm run build`, el chequeo TypeScript del seeder, `prisma migrate deploy` y `npm run prisma:seed` contra Supabase. La prueba de integración autentica cuentas ficticias, confirma que sólo el taller con grant ve el vehículo, persiste diagnósticos simulados y valida la serie de mediciones y las referencias del asistente.

## Engrain Connect y Engrain AI

Se aplicó la migración `20261121190000_engrain_connect_ai` a Supabase. Añade `DiagnosticMeasurement`, metadatos del proveedor, señalización `isSimulated`, verificación explícita de hardware físico y auditoría `AI_ANALYSIS_REQUESTED`. El seeder idempotente carga mediciones ficticias para el vehículo demo. El proveedor activo se controla con `AI_PROVIDER=local` (predeterminado) u `openai-compatible`; las credenciales de IA son exclusivas del servidor y no se exponen al frontend.

## Engrain Vehicle Triage con Jev (22 de noviembre de 2026)

Estado del código: integrado y compilado; conexión externa real pendiente de credenciales y aprobación del modelo.

- Instalado `@typesafe-ai/sdk@0.7.0`; backend requiere Node.js 22+. `TypeSafeJevProvider` realiza una llamada `systemOne` con choice, score ordinal y dos noul, valida respuesta con Zod y conserva fracciones/distribuciones y tokens reportados. Reintentos desactivados y timeout configurable.
- `VehicleTriagePolicyService` aplica umbrales, detecta señales de riesgo e información insuficiente. Alertas deterministas prevalecen y toda evaluación requiere revisión humana.
- Persistencia Supabase/PostgreSQL: `VehicleTriageEvaluation` enlaza `AIDecisionLog`; revisiones/correcciones append-only usan `AIHumanReview`. Hash SHA-256; logs de gobernanza sin texto completo.
- API JWT: `POST /api/v1/triage-vehicular`, `GET /api/v1/triage-vehicular/:id`, `POST /api/v1/triage-vehicular/:id/review`; Zod, permisos por vehículo/organización, límite 12/hora y Swagger.
- Agentes de diagnóstico, mantenimiento, historial y taller consultan evaluaciones con herramienta read-only y autorización del servidor. DeepSeek se mantiene separado y no recibe llamadas automáticas.
- Fallback etiquetado para simulación, inyección, falta de aprobación/credencial y errores externos.

Configuración: `TYPESAFE_API_KEY` sólo servidor; `TYPESAFE_MODEL=jev-latest`; `TYPESAFE_ENABLED=true`; `TYPESAFE_TIMEOUT_MS=5000`; `TYPESAFE_MIN_CONFIDENCE=0.75`; `TYPESAFE_ROAD_RISK_THRESHOLD=0.80`; `TYPESAFE_CRITICAL_URGENCY_THRESHOLD=0.65`. La aprobación `ACTIVE` en Trust Center también es obligatoria. Versión: `provider-version-not-disclosed`. Se conserva Supabase/PostgreSQL por `AGENTS.md`, sin añadir MySQL u otra base.

### Modos explícitos y proveedor demo (22 de noviembre de 2026)

Se amplió la evaluación para `JEV_MODE=auto|real|demo`, con `JEV_PROVIDER=typesafe` y proveedor local determinista sólo para demostraciones/fallback autorizado. Las tres salidas conservan un contrato común: `REAL` incluye sólo métricas suministradas por Jev; `DEMO` identifica `local-rules`, la regla y watermark, y deja probabilidades/confianza nulas; `UNAVAILABLE` no inventa clasificación ni ejecuta reglas. En modo `auto`, el fallback requiere `JEV_ALLOW_DEMO_FALLBACK=true`; `real` nunca sustituye al proveedor. La respuesta registra `fallbackSuppressed` cuando una causa impide Jev y el fallback está apagado.

Se añadió `GET /api/v1/ai/jev/status`, autenticado, sin llamada de salud externa; indica configuración no secreta y mantiene `NOT_CHECKED` hasta observar una solicitud real. OpenAPI, contrato, arquitectura, gobernanza e inventario de datos fueron actualizados. OpenRouter/AI Gateway quedan documentados como opciones futuras, no adaptadores activos.

Verificación final: `npm run build`, `npx prisma validate` y `npm test` pasaron (110 pruebas unitarias; 15 de integración omitidas por defecto). La prueba de integración Jev ejecutada de forma focalizada contra Supabase pasó 1/1 y verificó modo demo, probabilidades `NULL`, acceso por vehículo, endpoint de estado sin secretos, persistencia y revisión humana; los otros 14 escenarios no se ejecutaron en esa corrida. `20261122143000_jev_demo_modes` fue aplicada y `prisma migrate status` confirmó que el esquema está actualizado (19 migraciones). No se realizó llamada real a Jev: la inspección de configuración devolvió credencial ausente, proveedor deshabilitado y modelo `PENDING_REVIEW`; por tanto el proveedor sigue pendiente de prueba real. No se modificó el frontend.

El Trust Center expone `POST /api/v1/governance/models/:id/approval` para `SUPER_ADMIN`, con confirmación de revisión externa, motivo minimizado por hash y auditoría de activación/suspensión/retiro.

Verificación ejecutada: `prisma validate`, `npm run build` y `npm run test` correctos (93 pruebas unitarias; 15 de integración omitidas por defecto). Se aplicó `20261122130000_vehicle_triage_jev` a Supabase. La prueba focalizada `RUN_INTEGRATION_TESTS=true npx vitest run --configLoader runner src/integration.supabase.test.ts -t 'persists Jev triage fallback'` pasó en Supabase: persistencia, fallback, aislamiento de usuario, permisos de taller, revisión append-only y hash auditado. La suite completa de integración tardó más de cinco minutos sin mostrar resultados y se interrumpió; sus otros 14 escenarios no se cuentan como aprobados en esta ejecución. No se probó conexión real a Jev. npm reportó 7 vulnerabilidades (1 moderada, 4 altas, 2 críticas); no se ejecutó `npm audit fix` porque podría modificar dependencias existentes.

## Engrain Service Verification (21 de noviembre de 2026)

La migración `20261122110000_service_verification` añade el expediente append-only de recibos, corroboraciones, inspecciones, análisis de consistencia y evidencia de disputas; `20261122120000_service_verification_column_mapping` ajusta los nombres de columnas al mapeo camelCase del proyecto. Ambas migraciones se aplicaron a Supabase/PostgreSQL, conforme a la excepción explícita de `AGENTS.md` y a la decisión del proyecto de conservar Supabase. Se reutilizan historial Trust Engine, evidencias privadas, hashes, ownership/grants, membresías, identidad de talleres, partes, auditoría y versiones existentes.

El módulo distingue `DECLARED`, `DOCUMENTED`, `CORROBORATED`, `INDEPENDENTLY_INSPECTED` y `DISPUTED`; `isSimulated` es indicador independiente. La inspección requiere identidad de taller revisada y vigente, organización/actor diferentes del origen, grant de servicio activo y evidencia presentada por quien verifica. Dueño y mecánico que coinciden sin prueba independiente permanecen `DECLARED`. Se detectan fechas, kilometrajes, facturas/fotos repetidas y coincidencias probables como señales neutrales. DeepSeek sólo se invoca si está configurado y el modelo correspondiente está `ACTIVE` en Trust Center, sin simulación ni señal de prompt injection; sus resultados no certifican la mecánica ni confirman fraude. Pasaporte, timeline, RAG y agentes distinguen estados y limitaciones.

Verificación ejecutada: `prisma validate` correcto; `prisma migrate deploy` aplicó las dos migraciones; `npm run build` correcto; `npm run test` aprobó 83 pruebas unitarias/sin base (14 integraciones omitidas por defecto). `RUN_INTEGRATION_TESTS=true npx vitest run --configLoader runner src/integration.supabase.test.ts` aprobó los 14 escenarios contra Supabase, incluido el nuevo recorrido de declaración sin evidencia, recibo del propietario, acceso ajeno, auto-verificación, kilometraje contradictorio, factura/foto repetida entre vehículos, disputa e inspección independiente. La integración OBD física y los estados mecánicos reales siguen sin certificar; no forman parte de esta verificación.

## Corrección de integración de órdenes y mantenimientos (22 de noviembre de 2026)

Se alinearon los controladores de `work-orders` y `maintenances` con el esquema Prisma actual: roles `VEHICLE_OWNER`/`MECHANIC`, membresías `OrganizationMember`, propiedad `VehicleOwnership`, historial `MaintenanceRecord` y claves reales de `WorkOrder`. Las consultas y escrituras vuelven a comprobar acceso al vehículo, grant de servicio y membresía activa de la organización específica. El contexto de taller se infiere sólo cuando existe una única opción autorizada; si hay varias, se solicita `workshopId`.

Los mantenimientos se escriben mediante `trustService`; los finalizados conservan hashes y no se actualizan ni eliminan directamente. `DELETE` queda rechazado y auditado. Los horarios usan `MaintenanceSchedule`; se distinguen de procedimientos documentados. Las órdenes generan referencia y auditoría, asignan `closedAt` en el servidor, detectan escrituras concurrentes y bloquean cambios después de un estado terminal. Swagger y `API_CONTRACT.md` describen el contrato de compatibilidad del frontend.

Verificación local: `npm run build` correcto; `npm test` aprobó 118 pruebas, incluidas siete pruebas nuevas de controladores/aislamiento. Las 15 pruebas Supabase permanecieron omitidas; no se ejecutaron llamadas a la base de datos real.
## Engrain History Coverage & Gap Detector (22 de noviembre de 2026)

Implementado análisis cronológico determinista; historia vacía es desconocida, las fechas de ocurrencia y servidor se conservan, y las señales de kilometraje/duplicados son neutrales. Se distinguen declaraciones, talleres identificados, evidencias, disputas e inspecciones independientes. Intervalos sólo desde fuente revisada o configuración custom, sin planes OEM inventados. Datos simulados se filtran de métricas reales y se etiquetan.

Rutas JWT/autorizadas por vehículo: `GET /vehicles/:id/history-coverage`, `GET /vehicles/:id/history-gaps`, `GET /vehicles/:id/maintenance-expectations`, `POST /vehicles/:id/maintenance-expectations` (dueño) y `POST /vehicles/:id/history-coverage/recalculate` (snapshot + auditoría). Límite 40 consultas por actor/15 min. Integrado con RAG/Passport y con paneles del dashboard, vehículo y pasaporte; el propietario puede declarar servicio previo con archivos, configurar intervalo y abrir disputa.

`prisma validate` y `prisma generate` pasaron (cliente principal y cliente de verificación). `npm run build` del backend pasó; `npm test` pasó con 135 pruebas en 33 suites y 15 pruebas de integración Supabase omitidas. En frontend, `npm run build` pasó (TypeScript + Vite) y `npm test` pasó: 8 pruebas en 5 archivos. Los scripts Vite/Vitest usan el loader runner para evitar el fallo de acceso de esbuild en la ruta OneDrive; la configuración ESM también elimina la dependencia de `__dirname`. Vite informa un chunk principal mayor de 500 kB, sin bloquear la compilación.

La migración `20261122160000_history_coverage_gap_detector` está creada y validada por esquema, pero no se aplicó a Supabase. Por eso no se han probado estas consultas HTTP contra la base remota y el despliegue aún requiere ejecutar la migración. No se solicitaron ni ejecutaron pruebas con datos reales.
# Iteración 2026-11-22 — color, fotos privadas y enlace de pasaporte

- `Vehicle` agrega `exteriorColor`, `photoStorageKey`, `photoMimeType`, `photoSha256` y `photoUploadedAt` mediante migración aditiva PostgreSQL `20261122170000_vehicle_photo_color`.
- Registro permite enlazar año modelo/versión sólo cuando marca/modelo/año y relación de versión coinciden en el catálogo.
- `POST/GET/DELETE /api/v1/vehicles/:id/photo` usan almacenamiento privado Supabase, acceso MANAGE/vehículo autorizado, firma de archivo, límite de 10 MB, SHA-256, URL firmada temporal y auditoría. El storage key no sale en DTO.
- `PassportVisibility.PUBLIC` se agrega como enum compatible con la UI anterior; la consulta pública acepta `PUBLIC` y `SHAREABLE`, pero no `PRIVATE`.
- `PATCH /api/v1/passports/:id` actualiza visibilidad de verdad o revoca; ya no apunta al handler DELETE. Un pasaporte revocado no se reactiva.
- `GET /passports` y `/vehicles` frontend corregidos para desempaquetar las respuestas reales `{passport}` y `{vehicles}`.
- La migración no se aplicó a Supabase. Requiere revisión/ejecución de la persona operadora antes de probar la persistencia en un entorno compartido.

## Verificación de cierre Engrain 5.0 — 22 de noviembre de 2026

El cliente frontend de diagnósticos usa las rutas autorizadas por vehículo y mantiene explícita la procedencia simulada. El backend volvió a compilar y sus pruebas registradas para esta entrega aprobaron 137 casos; los 15 escenarios Supabase permanecen omitidos en la suite normal. No se aplicó ninguna migración remota.
