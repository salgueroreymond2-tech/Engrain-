# Arquitectura

## Engrain RAG

El módulo `rag` añade ingesta textual, extracción/fragmentación, búsqueda FTS PostgreSQL, recuperación de historial de sólo lectura, citas, conversaciones y una frontera opcional hacia DeepSeek. Todos sus datos permanecen en Prisma/PostgreSQL/Supabase; no existe una base vectorial ni microservicio adicional.

ENGRAIN usa un monolito modular. Express resuelve HTTP, cada módulo concentra su enrutador, esquemas, controlador y reglas de dominio, y Prisma aísla el acceso a PostgreSQL administrado por Supabase.

```text
Cliente React / Integración OBD2
          │ REST + Socket.IO
          ▼
Express (app.ts)
 ├─ middlewares: CORS, request-id, JWT, Zod, errores
 ├─ modules: auth, vehicles, workshops, work-orders, ...
 ├─ shared: contratos transversales y AppError
 ├─ PrismaClient
 └─ Socket.IO: canal de notificaciones por usuario
          │
   PostgreSQL / Supabase
```

## Engrain AI Agents

`agents` es un módulo del monolito que reutiliza `DeepSeekProvider`, `RetrievalService`, `CitationService`, `AIConversation`, `AIMessage`, `AIQueryLog`, `AIResponseSource` y `AIDecisionLog`. `AgentOrchestratorService` selecciona especialistas con reglas deterministas, limita sus herramientas y valida los argumentos/JSON con Zod. Las herramientas hacen lecturas Prisma después de repetir autorización; no hay acceso genérico a Prisma ni herramientas de escritura.

La información del catálogo DTC se almacena como `KnowledgeDocument`/`DocumentChunk` (`DTC_CATALOG`) y se recupera con Prisma. El archivo JSON de seed sólo carga filas de demostración iniciales; el runtime no usa un diccionario local como fuente de hechos. Si no existe una ficha persistida, la consulta lo comunica sin inventar una explicación.

```text
JWT + pregunta + contexto autorizado
  -> selector de intención / política de rol
  -> agente con allowlist
  -> DeepSeek Tool Calls (opcional) -> revalidar permiso -> consultas de lectura
  -> RetrievalService + fuentes citables
  -> validar JSON, claves de cita y política de respuesta
  -> AIConversation / AIQueryLog / AIResponseSource / AuditLog / Trust Center
```

El stream del API entrega el resultado final una vez validados contenido y referencias, sin emitir fragmentos no comprobados. Sin proveedor activo, el módulo ejecuta las mismas lecturas por un fallback local determinista y declara la contingencia.

## Decisiones

`decisions` es un módulo backend aislado: el controlador valida Zod, `DecisionService` comprueba acceso vigente al vehículo, `DecisionPolicyService` aplica las reglas no delegables y `DecisionAuditService` persiste tanto el registro como el `AuditLog`. `ClefProvider` adapta Workers AI de Cloudflare cuando hay credenciales; `RuleBasedDecisionProvider` es la alternativa local y determinista. Ningún proveedor tiene acceso de escritura a recursos técnicos ni se usa para conceder permisos.

```text
Solicitud autorizada
  -> DecisionService (contexto técnico limitado)
  -> reglas deterministas + Clef opcional / RuleBased
  -> DecisionPolicyService (límites, inconsistencia, revisión obligatoria)
  -> DecisionRecord + AuditLog
  -> revisión humana MANAGE / dueño / SUPER_ADMIN
```

## Trust Center

`governance` centraliza metadatos de IA sin convertirse en una ruta de modificación del dominio. `AIModelRegistry` declara proveedor, modelo, versión, finalidad y limitaciones; `AIDecisionLog` conserva sólo hashes y metadatos de ejecución; `AIHumanReview` añade supervisión independiente. `RiskRegistry`, `DataInventory` y `GovernancePolicy` se inicializan como registros base idempotentes en Supabase.

```text
RAG / Decision Engine autorizados
  -> contexto mínimo de sólo lectura
  -> proveedor local o externo opcional
  -> AIDecisionLog (hashes, latencia, flags)
  -> Trust Center SUPER_ADMIN
       -> consulta minimizada / AIHumanReview / AuditLog
```

Trust Center no obtiene acceso transitivo a vehículos: las rutas administrativas sólo consultan sus metadatos. Sus únicas mutaciones HTTP son revisiones humanas de logs de IA; no existen herramientas de IA ni endpoints para eliminar evidencia, alterar historial, grants o transferencias.

- **Identificadores:** CUID para todos los recursos persistidos.
- **Fechas:** ISO 8601 en UTC, serializadas por JSON como cadenas.
- **Versionado:** prefijo obligatorio `/api/v1`; una versión mayor nueva no rompe la anterior sin periodo de transición.
- **Autorización:** JWT Bearer con rol; el recurso debe verificar además la relación con su propietario o taller.
- **Manejo de fallos:** errores públicos homogéneos y no exposición de trazas ni detalles internos.
- **Tiempo real:** Socket.IO se reserva para notificaciones; la fuente de verdad sigue siendo la API REST/PostgreSQL.

## Vehicle Triage y Jev

`VehicleTriageService` verifica identidad y autorización, bloquea señales de prompt injection, minimiza el texto y comprueba la aprobación `TYPESAFE/jev-latest` en gobernanza. `TypeSafeJevProvider` ejecuta las cuatro preguntas tipadas del SDK oficial en una llamada. Sin credenciales/aprobación o ante fallo, usa `RULE_BASED` con motivo explícito. `VehicleTriagePolicyService` aplica umbrales, suficiencia y señales críticas después del modelo; sus alertas no se pueden rebajar por una urgencia baja de Jev.

`VehicleTriageEvaluation` enlaza el `AIDecisionLog` existente; correcciones/revisiones usan `AIHumanReview` existente y `AuditLog`. El reporte y las distribuciones se almacenan en Supabase/PostgreSQL. Los agentes de diagnóstico, mantenimiento, historial y taller leen proyecciones mediante `getVehicleTriageEvaluations`, que vuelve a comprobar permisos y no escribe datos.

## Estado del MVP

Autenticación, vehículos, grants, trazabilidad, Connect OBD2 simulado, AI, pasaporte compartible, QR y transferencia digital de demostración están implementados en el monolito. Órdenes de trabajo, carga/descarga de binarios de evidencia y notificaciones completas conservan rutas de reserva (`501`) hasta su siguiente iteración. El contrato versionado permite que el frontend integre los módulos activos sin acoplarse a Prisma.
