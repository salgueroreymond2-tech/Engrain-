# Engrain RAG

## Color del vehículo y fotografía privada (migración 20261122170000)

La migración `20261122170000_vehicle_photo_color` agrega a `vehicles` el color exterior declarado y metadatos de una foto personal (`photoStorageKey`, MIME, SHA-256 y fecha de carga). La imagen permanece en el bucket privado de Supabase; la base sólo conserva la ruta interna y el hash. El DTO omite `photoStorageKey` y el hash del archivo, mientras que la URL firmada se genera tras comprobar acceso al vehículo. Añade los valores `PUBLIC` a `PassportVisibility` y dos eventos de auditoría.

Es una migración PostgreSQL aditiva, no aplicada remotamente en esta iteración. Generar clientes Prisma no modifica la base.

Catalog schema entities, relations and constraints are documented in [CATALOG_DATABASE.md](CATALOG_DATABASE.md); data coverage and source rights are in [CATALOG_COVERAGE.md](CATALOG_COVERAGE.md).

La migracion `20261122010000_engrain_rag` agrega `KnowledgeDocument`, `DocumentChunk`, `DocumentEmbedding`, `AIConversation`, `AIMessage`, `AIQueryLog` y `AIResponseSource`. El índice GIN `document_chunks_content_fts_idx` usa `to_tsvector('simple', content)` para la recuperación inicial en PostgreSQL/Supabase.

- `KnowledgeDocument` delimita scope (`PLATFORM`, `ORGANIZATION`, `VEHICLE`), autor, procedencia, hash de contenido, método de extracción y señales de inyección.
- `DocumentChunk` es la unidad de búsqueda y cita; conserva orden, hash y estimación de tokens.
- `DocumentEmbedding` permite vectores JSON futuros calculados localmente; el MVP lo mantiene vacío, sin motor vectorial separado.
- `AIConversation`/`AIMessage` separan conversación de usuario y respuesta del asistente. `AIResponseSource` enlaza cada respuesta con chunks/documentos/registros que la respaldan.
- `AIQueryLog` audita sin persistir la pregunta en claro: usa SHA-256, conteos, proveedor, latencia y estado.

# Datos externos de vehiculos

La migracion `20261121220000_external_vehicle_data` agrega `ExternalDataProvider`, `ExternalProviderCredential`, `VehicleExternalQuery`, `VehicleExternalRecord`, `VehicleTaxRecord`, `VehicleInsuranceRecord`, `VehicleInspectionRecord`, `VehicleTrafficRecord`, `VehicleRegistryRecord`, `VehicleLegalRecord` y `ExternalVerificationLog`.

- Cada consulta pertenece al solicitante, puede referir a un vehiculo y mantiene placa normalizada, proveedores, metodo, estado y tiempo.
- Cada resultado pertenece a consulta y proveedor, preserva tipo, referencia, payload, vigencia y `isSimulated`.
- Las filas especializadas normalizan impuesto, seguro, inspeccion, transito y registro/legal sin almacenar datos personales de titularidad.
- `ExternalProviderCredential.secretCiphertext` acepta solo secretos cifrados; el texto plano no forma parte del esquema ni de las respuestas HTTP.
- La procedencia puede ser `AUTHORIZED_API`, `MANUAL_PORTAL`, `MANUAL_DOCUMENT` o `MOCK`. Un documento, URL o hash no certifica un hecho externo.

# Base de datos PostgreSQL (Supabase) y Prisma

ENGRAIN usa **PostgreSQL administrado por Supabase** a través de Prisma ORM. El modelo está en `backend/prisma/schema.prisma`; las migraciones se generan y revisan en `backend/prisma/migrations/`.

```text
DATABASE_URL="postgresql://...?[sslmode=require]"
```

## Aplicación local

```bash
npm install
npm run db:validate
npm run db:generate
npm run db:migrate
```

Configura `DATABASE_URL` para una instancia PostgreSQL **local aislada** llamada `engrain_dev`, `engrain_test` o `engrain_demo`. Nunca apuntes el seed a Supabase. Para ejecutarlo en PowerShell, habilítalo explícitamente y proporciona una clave sintética local de al menos 16 caracteres:

```powershell
$env:ENGRAIN_ALLOW_DEMO_SEED = "true"
$env:ENGRAIN_DEMO_SEED_PASSWORD = "<contraseña sintética local de 16 caracteres o más>"
npm run db:seed
Remove-Item Env:ENGRAIN_ALLOW_DEMO_SEED
Remove-Item Env:ENGRAIN_DEMO_SEED_PASSWORD
```

El seed falla antes de conectarse si la autorización no está habilitada, el host no es loopback, el nombre de base no es uno de los tres nombres permitidos o falta una contraseña sintética. Usa el cliente generado en `backend/src/generated/prisma` con `PrismaPg`. El fixture idempotente contiene solo cuentas `@engrain.test`, taller, propietario, vehículo, mantenimiento, orden y lecturas simuladas.

Para desplegar migraciones aprobadas se usa `npm --prefix backend run prisma:deploy`; nunca `migrate dev` ni el seed en producción. No usar `prisma migrate reset` en Supabase. La comprobación estática ejecutable es `npm run db:validate`; la validación del chain sobre una base vacía requiere PostgreSQL local aislado.

## Diseño y aislamiento

```text
User ──< OrganizationMember >── Organization ──1 Workshop
  │                 │                           │
  │                 └──── acceso por organización│
  ├──< VehicleOwnership >── Vehicle ──< VehicleAccessGrant >── User / Organization / Workshop
  │                              │
  │                              ├──< DiagnosticScan ──< DiagnosticTroubleCode
  │                              ├──< WorkOrder ──< MaintenanceRecord ──< Procedures / Parts / Evidence
  │                              ├──< MaintenanceSchedule / VehicleMileageLog / VehicleTransfer
  │                              └──< VehiclePassport
  └──< AuthSession / AuditLog / Notification
```

- Un historial técnico pertenece a `Vehicle`, nunca a un propietario. Un cambio de `VehicleOwnership` no borra ni traslada diagnósticos, mantenimientos, evidencias u órdenes.
- Sólo los `VehicleOwnership` con `isCurrent=true` representan el dueño vigente. La aplicación cambia la titularidad dentro de una transacción antes de insertar la nueva fila.
- `VehicleAccessGrant` usa `targetKey` único por vehículo para hacer idempotente la concesión a un usuario, organización o taller. La aplicación exige exactamente un destinatario.
- Un empleado de taller debe ser `OrganizationMember` activo de la organización del taller **y** existir un grant activo/no expirado. El mero rol `MECHANIC` no concede visibilidad.
- `VehiclePassport` compartible requiere token único, estado activo y no expirado; sólo contiene un snapshot explícitamente autorizado.

## Entidades

El diagrama lógico ASCII de esta sección es el entregable conceptual previo y se conserva. El ER físico exhaustivo, generado desde Prisma, está en [ER_PRISMA.md](database/ER_PRISMA.md); el diccionario completo de columnas y restricciones está en [DATA_DICTIONARY.md](database/DATA_DICTIONARY.md), y la comparación estática de migraciones en [MIGRATION_AUDIT.md](database/MIGRATION_AUDIT.md). Regenerarlos con `npm run db:docs`.

| Tabla PostgreSQL | Modelo Prisma | Finalidad |
| --- | --- | --- |
| `users` | `User` | Identidad, rol global, hash bcrypt y estado. |
| `auth_sessions` | `AuthSession` | Hash de refresh token, revocación y metadatos de sesión. |
| `organizations` | `Organization` | Tenant de taller, agencia o plataforma. |
| `organization_members` | `OrganizationMember` | Rol y estado por tenant. |
| `vehicles` | `Vehicle` | VIN único, ficha estable e identidad del historial. |
| `vehicle_ownerships` | `VehicleOwnership` | Titularidad temporal e histórica. |
| `vehicle_access_grants` | `VehicleAccessGrant` | Permiso granular `VIEW`, `SERVICE` o `MANAGE`. |
| `workshops` | `Workshop` | Perfil operativo 1:1 de una organización taller. |
| `devices` | `Device` | Adaptador OBD2 vinculado a vehículo/organización. |
| `diagnostic_scans` | `DiagnosticScan` | Lectura OBD2/manual y payload normalizado. |
| `diagnostic_trouble_codes` | `DiagnosticTroubleCode` | DTCs únicos por scan. |
| `work_orders` | `WorkOrder` | Orden trazable de taller con referencia única. |
| `maintenance_records` | `MaintenanceRecord` | Intervención técnica del vehículo. |
| `maintenance_service_verifications` | `MaintenanceServiceVerification` | Recibos, corroboraciones, inspecciones, análisis de consistencia y disputas vinculados a un mantenimiento; append-only. |
| `maintenance_verification_evidence` | `MaintenanceVerificationEvidence` | Vínculos append-only entre verificación y evidencia vehicular. |
| `vehicle_dispute_evidence` | `VehicleDisputeEvidence` | Evidencia append-only adjunta a una reclamación vehicular. |
| `service_procedures` | `ServiceProcedure` | Mano de obra/procedimientos del mantenimiento. |
| `service_parts` | `ServicePart` | Repuestos utilizados. |
| `service_evidence` | `ServiceEvidence` | Metadatos y hash de evidencia; no binarios. |
| `maintenance_schedules` | `MaintenanceSchedule` | Próximos servicios por tiempo/kilometraje. |
| `vehicle_mileage_logs` | `VehicleMileageLog` | Lecturas históricas de kilometraje. |
| `vehicle_transfers` | `VehicleTransfer` | Transferencia de titularidad pendiente/aceptada. |
| `vehicle_passports` | `VehiclePassport` | Snapshot y token de compartición externa. |
| `audit_logs` | `AuditLog` | Registro de acciones sensibles y contexto. |
| `notifications` | `Notification` | Eventos visibles por usuario. |
| `decision_records` | `DecisionRecord` | Recomendación de decisión auditable, hash de entrada, proveedor/modelo/latencia y revisión humana. |
| `ai_model_registry` | `AIModelRegistry` | Proveedor, identificador/versión declarada, finalidad, limitaciones, estado y categorías permitidas. |
| `ai_decision_logs` | `AIDecisionLog` | Hashes y metadatos minimizados de ejecuciones RAG/Decision Engine; no prompts ni respuestas completas. |
| `ai_human_reviews` | `AIHumanReview` | Revisión de gobernanza independiente sobre un log de IA. |
| `risk_registry` | `RiskRegistry` | Riesgos de IA, datos, acceso y terceros con mitigación y riesgo residual. |
| `data_inventory` | `DataInventory` | Inventario de activos, clasificación, almacenamiento, acceso, receptores y salvaguardas. |
| `governance_policies` | `GovernancePolicy` | Políticas internas versionadas de acceso, inyección, supervisión y minimización. |

## Integridad y operación

- CUIDs para claves primarias; VIN, email, número de serie, token público, storage key y referencia de orden tienen índices únicos.
- Las tablas relacionales y rutas de timeline tienen índices por vehículo, organización, estado y fecha.
- Prisma/PostgreSQL no puede expresar por sí solo todas las reglas de dominio, como un solo `VehicleOwnership.isCurrent` o la regla XOR del grant. Ambas se validan en servicios transaccionales y deben mantenerse cubiertas por pruebas.
- `ServiceEvidence.storageKey` referencia almacenamiento privado futuro; no almacenar archivos ni secretos dentro de PostgreSQL.
- Antes de cambiar el esquema: editar `schema.prisma`, generar/revisar una nueva migración, ejecutar `prisma validate`, regenerar el cliente, actualizar este documento y el contrato.
- `DecisionRecord` no representa una certificación. Conserva una salida de apoyo, la versión de política, el estado de revisión humana y sólo permite la transición terminal `PENDING_REVIEW` a `ACCEPTED` o `REJECTED` mediante servicio autorizado; no hay borrado ordinario.
- Trust Center usa `AIDecisionLog` como metadato de auditoría, no como copia de historial: guarda hashes de entrada/salida, flags y latencia. La FK a `AIQueryLog` o `DecisionRecord` no permite a IA cambiar esas filas. Las revisiones son aditivas y las rutas administrativas se restringen a `SUPER_ADMIN`.

## Engrain Vehicle Intelligence

La migración `20261122070000_vehicle_intelligence` agrega `VehicleStudy`, `VehicleStudySection`, `VehicleStudySource` y `VehicleStudyShare` sobre PostgreSQL de Supabase. Un estudio identifica el `Vehicle` y el solicitante que lo creó, conserva un hash de la placa consultada y agrega secciones versionadas. La placa no se duplica en `VehicleStudy`; la placa registrada continúa en `Vehicle` y en la consulta externa original.

| Tabla | Responsabilidad |
| --- | --- |
| `vehicle_studies` | Estudio por vehículo, estado general, solicitante, hash de placa y marca de simulación. |
| `vehicle_study_sections` | Instantánea versionada de cada ficha/sección, fecha, fuente, vigencia, estado, procedencia, resultado, advertencias y simulación. La clave única `(studyId, key, version)` mantiene historial por versión. |
| `vehicle_study_sources` | Observación individual con tipo/ID de entidad original, fuente, método/procedencia, estado, fecha, vigencia, payload, referencias de evidencia y simulación. Conserva discrepancias sin elegir una fuente automáticamente. |
| `vehicle_study_shares` | Lista de secciones autorizadas asociada uno-a-uno al `VehiclePassport`, con creador y fecha. Estado, revocación y vencimiento se gobiernan desde el pasaporte vinculado. |

Las filas fuente apuntan por `(sourceEntityType, sourceEntityId)` a `VehicleExternalRecord`, `MaintenanceRecord`, `WorkOrder`, `DiagnosticScan`, `VehicleMileageLog` o `Vehicle`; la referencia polimórfica se conserva como metadato y no permite modificar la entidad original. La relación del share con `VehiclePassport` hace que los enlaces públicos actuales de Passport entreguen la vista de Vehicle Intelligence por secciones y respeten la revocación/vigencia existente. Las versiones anteriores se conservan al refrescar una sección; no se sobrescriben datos institucionales ni el historial Engrain.

El modo `MANUAL` filtra entradas simuladas. `SIMULATED` sólo está disponible para `SUPER_ADMIN`, persiste la marca en estudio, sección y fuente y pone una advertencia visible en la vista y el PDF. No se introducen nuevas bases de datos ni extensión vectorial.

La migración `20261122080000_simulated_vehicle_provenance` agrega `Vehicle.isSimulated` y `VehicleStudy.mode` (`MANUAL` o `SIMULATED`). El registro seed `DEMO-001` queda marcado explícitamente como ficticio. `mode` describe qué adaptadores se ejecutaron; `isSimulated` describe si el contenido del estudio contiene datos seed/sintéticos. Un estudio sobre un vehículo ficticio queda marcado y su informe lleva watermark aunque haya usado el flujo `MANUAL`; el modo real filtra observaciones `SIMULATED`.

## History Coverage & Gap Detector

La migración `20261122160000_history_coverage_gap_detector` agrega:

| Tabla / enum | Responsabilidad |
| --- | --- |
| `maintenance_expectations` / `MaintenanceExpectationSource` | Intervalos por vehículo, términos, fuente, referencia y fecha de revisión. `OWNER_CUSTOM` no equivale a un manual o catálogo verificado. |
| `history_coverage_evaluations` | Snapshots con fecha/rango, fuentes, expectativas, registros, brechas, inconsistencias, método, simulación y hash SHA-256. Cada recálculo agrega fila y AuditLog. |

El cálculo vivo lee `MaintenanceRecord`, `VehicleMileageLog`, `DiagnosticScan`, `WorkOrder`, inspecciones fechadas y secciones de estudio. No duplica eventos ni infiere servicios antes del primer ancla. `performedAt` y `createdAt` distinguen ocurrencia y carga. Las relaciones al vehículo conservan historia en transferencias. Migración pendiente en Supabase.
