# Progreso del backend

## Engrain Trust Center (actualización 21 de noviembre de 2026)

Implementado sobre Supabase con la migración `20261122030000_engrain_trust_center`: `AIModelRegistry`, `AIDecisionLog`, `AIHumanReview`, `RiskRegistry`, `DataInventory` y `GovernancePolicy`. Trust Center es exclusivo de `SUPER_ADMIN`, audita sus consultas y devuelve datos minimizados. Decision Engine y RAG registran hashes, proveedor/modelo, latencia, fallback y flags de inyección; no persisten prompts ni respuestas completas en los logs de gobernanza. DeepSeek y Clef permanecen `PENDING_REVIEW` hasta contar con aprobación operativa, evaluación y credenciales. La prueba Supabase verificó autorización, bloqueo de inyección, preservación de historial y supervisión humana.

## Engrain Decision Engine (actualización 21 de noviembre de 2026)

Implementado sobre PostgreSQL/Supabase con la migración `20261122020000_engrain_decision_engine`: `DecisionProvider`, `ClefProvider`, `RuleBasedDecisionProvider`, `DecisionService`, `DecisionPolicyService` y `DecisionAuditService`. El contrato interno conserva categoría, prioridad, acción recomendada, confianza opcional, revisión humana obligatoria, proveedor, modelo y timestamp. La política determinista prevalece para permisos, restricciones de negocio e inconsistencias de kilometraje. `ClefProvider` queda pendiente de prueba real hasta configurar credenciales de Cloudflare; sin ellas el resultado se identifica como `RULE_BASED` y `PENDING_CREDENTIALS`, sin afirmarlo como salida de Clef.

## Engrain RAG (actualizacion 21 de noviembre de 2026)

Listo para MVP con PostgreSQL/Supabase: entidades de documentos, chunks, embeddings opcionales, conversaciones, mensajes, logs y citas; ingesta textual autorizada; extracción/fragmentación; FTS `tsvector` con índice GIN; recuperación del historial vehicular de sólo lectura; aislamiento por vehículo/organización; citas persistidas; y filtrado de prompt injection. DeepSeek usa `POST /chat/completions` sólo con `DEEPSEEK_API_KEY`; si no está configurado o falla, la respuesta se limita a evidencia local y reconoce la ausencia de información.

## Informacion externa de vehiculos (actualizacion 20 de noviembre de 2026)

La migracion `20261121220000_external_vehicle_data` se aplico a Supabase y el seeder registra proveedores. El modulo tiene adaptadores desacoplados, consultas auditables por vehiculo o placa, normalizacion segura, adjuntos manuales con SHA-256, cifrado de secretos preparado y rate limit. Ningun portal de Hacienda, INS, DEKRA, COSEVI o Registro se automatiza: se requiere API/convenio verificable. El unico resultado automatico es `MOCK`, restringido a `SUPER_ADMIN`, y todos sus registros dicen `isSimulated: true`.

Fecha de actualización: 20 de noviembre de 2026.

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
| Pruebas | Aprobadas | 30 unitarias y 8 escenarios Supabase ejecutados individualmente: incluye RAG, Decision Engine y Trust Center con mínimo privilegio, bloqueo de inyección, auditoría y supervisión humana. Ver `docs/TEST_REPORT.md`. |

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
