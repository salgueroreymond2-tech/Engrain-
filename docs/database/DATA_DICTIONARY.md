# ENGRAIN — diccionario de datos generado desde Prisma

> Generado automáticamente desde `backend/prisma/schema.prisma`. No editar este archivo a mano; ejecutar `node scripts/generate-database-reference.mjs` después de cambios de esquema.

Fecha de generación: 2026-12-07 · Modelos: 87 · Enums: 97 · Migraciones encontradas: 31.

El tipo enum se indica por su nombre Prisma y `?` significa que la columna admite NULL. Los campos de relación no son columnas físicas; sus FKs aparecen en el campo escalar correspondiente. Los índices compuestos y restricciones de tabla se listan al final de cada entidad.

## Modelos y columnas

### `users` — `User`

Account credentials, global role, and active status.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `name` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `email` | `String`; @db.VarChar(254) | Sí | `—` | UNIQUE |
| `passwordHash` | `String`; @db.VarChar(255) | Sí | `—` | — |
| `role` | `UserRole` | Sí | `VEHICLE_OWNER` | — |
| `isActive` | `Boolean` | Sí | `true` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `email` UNIQUE.

### `auth_sessions` — `AuthSession`

Hashed refresh-token sessions and revocation state.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `userId` | `String` | Sí | `—` | FK → User(id) |
| `refreshTokenHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `userAgent` | `String?`; @db.VarChar(512) | No | `—` | — |
| `ipAddress` | `String?`; @db.VarChar(64) | No | `—` | — |
| `expiresAt` | `DateTime` | Sí | `—` | — |
| `lastUsedAt` | `DateTime` | Sí | `now()` | — |
| `revokedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `user` → `User` mediante `userId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([userId, revokedAt, expiresAt])`

### `password_reset_tokens` — `PasswordResetToken`

Hashed, expiring, single-use password reset tokens.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `userId` | `String` | Sí | `—` | FK → User(id) |
| `tokenHash` | `String`; @db.VarChar(64) | Sí | `—` | UNIQUE |
| `expiresAt` | `DateTime` | Sí | `—` | — |
| `usedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `user` → `User` mediante `userId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `tokenHash` UNIQUE.
- `@@index([userId, usedAt, expiresAt])`
- `@@index([expiresAt])`

### `privacy_documents` — `PrivacyDocument`

Versioned privacy policies, terms, and optional notices.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `type` | `PrivacyDocumentType` | Sí | `—` | UNIQUE |
| `version` | `String`; @db.VarChar(80) | Sí | `—` | UNIQUE |
| `title` | `String`; @db.VarChar(180) | Sí | `—` | — |
| `content` | `String`; @db.Text | Sí | `—` | — |
| `contentSha256` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `status` | `PrivacyDocumentStatus` | Sí | `DRAFT` | — |
| `effectiveAt` | `DateTime?` | No | `—` | — |
| `publishedAt` | `DateTime?` | No | `—` | — |
| `publishedByUserId` | `String?` | No | `—` | FK → User(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `publishedBy` → `User` mediante `publishedByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([type, version])`
- `@@index([type, status, effectiveAt])`

### `privacy_consents` — `PrivacyConsent`

Append-only required acceptances and optional consent changes.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `userId` | `String` | Sí | `—` | FK → User(id) |
| `documentId` | `String?` | No | `—` | FK → PrivacyDocument(id) |
| `purpose` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `status` | `PrivacyConsentStatus` | Sí | `—` | — |
| `method` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `requestId` | `String?`; @db.VarChar(64) | No | `—` | — |
| `grantedAt` | `DateTime?` | No | `—` | — |
| `revokedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `user` → `User` mediante `userId` → `id` (obligatoria).
- `document` → `PrivacyDocument` mediante `documentId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([userId, purpose, createdAt])`
- `@@index([documentId, createdAt])`

### `privacy_requests` — `PrivacyRequest`

Authenticated access, rectification, and deletion requests.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `subjectUserId` | `String?` | No | `—` | FK → User(id) |
| `type` | `PrivacyRequestType` | Sí | `—` | — |
| `status` | `PrivacyRequestStatus` | Sí | `RECEIVED` | — |
| `scope` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `description` | `String`; @db.Text | Sí | `—` | — |
| `requestedCorrection` | `String?`; @db.Text | No | `—` | — |
| `identityVerifiedAt` | `DateTime?` | No | `—` | — |
| `assignedToUserId` | `String?` | No | `—` | FK → User(id) |
| `dueAt` | `DateTime?` | No | `—` | — |
| `resolutionReason` | `String?`; @db.Text | No | `—` | — |
| `completedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `subject` → `User` mediante `subjectUserId` → `id` (opcional).
- `assignedTo` → `User` mediante `assignedToUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([subjectUserId, createdAt])`
- `@@index([status, createdAt])`
- `@@index([assignedToUserId, status])`

### `privacy_request_actions` — `PrivacyRequestAction`

Audit evidence for each privacy-request review or action.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `requestId` | `String` | Sí | `—` | FK → PrivacyRequest(id) |
| `actorUserId` | `String?` | No | `—` | FK → User(id) |
| `action` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `category` | `String?`; @db.VarChar(120) | No | `—` | — |
| `outcome` | `String`; @db.Text | Sí | `—` | — |
| `idempotencyKey` | `String?`; @db.VarChar(120) | No | `—` | UNIQUE |
| `metadata` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `request` → `PrivacyRequest` mediante `requestId` → `id` (obligatoria).
- `actor` → `User` mediante `actorUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `idempotencyKey` UNIQUE.
- `@@index([requestId, createdAt])`

### `n8n_workflow_events` — `N8nWorkflowEvent`

Minimized transactional outbox events for user-managed n8n.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `eventKey` | `String`; @db.VarChar(180) | Sí | `—` | UNIQUE |
| `eventType` | `N8nWorkflowEventType` | Sí | `—` | — |
| `entityId` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `status` | `String`; @db.VarChar(40) | Sí | `—` | — |
| `deliveryStatus` | `N8nWorkflowEventStatus` | Sí | `PENDING` | — |
| `attemptCount` | `Int` | Sí | `0` | — |
| `nextAttemptAt` | `DateTime` | Sí | `now()` | — |
| `processedAt` | `DateTime?` | No | `—` | — |
| `lastErrorCode` | `String?`; @db.VarChar(80) | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `eventKey` UNIQUE.
- `@@index([eventType, deliveryStatus, nextAttemptAt])`
- `@@index([entityId, eventType, createdAt])`

### `organizations` — `Organization`

Workshop, dealership, and platform tenant records.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `name` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `type` | `OrganizationType` | Sí | `—` | — |
| `taxId` | `String?`; @db.VarChar(64) | No | `—` | UNIQUE |
| `email` | `String?`; @db.VarChar(254) | No | `—` | — |
| `phone` | `String?`; @db.VarChar(40) | No | `—` | — |
| `address` | `String?`; @db.Text | No | `—` | — |
| `isActive` | `Boolean` | Sí | `true` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `taxId` UNIQUE.
- `@@index([type, isActive])`

### `organization_members` — `OrganizationMember`

User roles and status within an organization.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `organizationId` | `String` | Sí | `—` | UNIQUE, FK → Organization(id) |
| `userId` | `String` | Sí | `—` | UNIQUE, FK → User(id) |
| `role` | `UserRole` | Sí | `—` | — |
| `status` | `OrganizationMemberStatus` | Sí | `ACTIVE` | — |
| `joinedAt` | `DateTime` | Sí | `now()` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `organization` → `Organization` mediante `organizationId` → `id` (obligatoria).
- `user` → `User` mediante `userId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([organizationId, userId])`
- `@@index([userId, status])`

### `vehicles` — `Vehicle`

Vehicle identity and current technical attributes.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vin` | `String?`; @db.VarChar(17) | No | `—` | UNIQUE |
| `plate` | `String?`; @db.VarChar(20) | No | `—` | — |
| `make` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `model` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `year` | `Int` | Sí | `—` | — |
| `mileageKm` | `Int` | Sí | `0` | — |
| `exteriorColor` | `String?`; @db.VarChar(80) | No | `—` | — |
| `photoStorageKey` | `String?`; @db.VarChar(300) | No | `—` | — |
| `photoMimeType` | `String?`; @db.VarChar(50) | No | `—` | — |
| `photoSha256` | `String?`; @db.VarChar(64) | No | `—` | — |
| `photoUploadedAt` | `DateTime?` | No | `—` | — |
| `status` | `VehicleStatus` | Sí | `ACTIVE` | — |
| `dataSource` | `VehicleDataSource` | Sí | `MANUAL` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `registeredOrganizationId` | `String?` | No | `—` | FK → Organization(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |
| `catalogModelYearId` | `String?` | No | `—` | FK → VehicleModelYear(id) |
| `catalogTrimId` | `String?` | No | `—` | FK → VehicleTrim(id) |
| `catalogMatchStatus` | `CatalogMatchStatus` | Sí | `UNLINKED` | — |
| `catalogLinkedAt` | `DateTime?` | No | `—` | — |
| `catalogLinkedById` | `String?` | No | `—` | FK → User(id) |

**Relaciones e índices:**
- `registeredOrganization` → `Organization` mediante `registeredOrganizationId` → `id` (opcional).
- `catalogModelYear` → `VehicleModelYear` mediante `catalogModelYearId` → `id` (opcional).
- `catalogTrim` → `VehicleTrim` mediante `catalogTrimId` → `id` (opcional).
- `catalogLinkedBy` → `User` mediante `catalogLinkedById` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `vin` UNIQUE.
- `@@index([plate])`
- `@@index([catalogModelYearId, catalogTrimId])`
- `@@index([registeredOrganizationId, status])`

### `vehicle_ownerships` — `VehicleOwnership`

Current and historical vehicle ownership relationships.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `userId` | `String?` | No | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `ownerKind` | `OwnershipKind` | Sí | `—` | — |
| `acquiredAt` | `DateTime` | Sí | `now()` | — |
| `releasedAt` | `DateTime?` | No | `—` | — |
| `isCurrent` | `Boolean` | Sí | `true` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `user` → `User` mediante `userId` → `id` (opcional).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, isCurrent])`
- `@@index([userId, isCurrent])`
- `@@index([organizationId, isCurrent])`

### `vehicle_access_grants` — `VehicleAccessGrant`

Vehicle-scoped permissions granted to a user, organization, or workshop.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | UNIQUE, FK → Vehicle(id) |
| `targetKey` | `String`; @db.VarChar(220) | Sí | `—` | UNIQUE |
| `granteeUserId` | `String?` | No | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `workshopId` | `String?` | No | `—` | FK → Workshop(id) |
| `grantedById` | `String` | Sí | `—` | FK → User(id) |
| `permission` | `VehicleAccessPermission` | Sí | `—` | — |
| `status` | `VehicleAccessGrantStatus` | Sí | `ACTIVE` | — |
| `expiresAt` | `DateTime?` | No | `—` | — |
| `revokedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `granteeUser` → `User` mediante `granteeUserId` → `id` (opcional).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `workshop` → `Workshop` mediante `workshopId` → `id` (opcional).
- `grantedBy` → `User` mediante `grantedById` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([vehicleId, targetKey])`
- `@@index([granteeUserId, status, expiresAt])`
- `@@index([organizationId, status, expiresAt])`
- `@@index([workshopId, status, expiresAt])`

### `workshops` — `Workshop`

Workshop profile linked to its organization.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `organizationId` | `String` | Sí | `—` | UNIQUE, FK → Organization(id) |
| `name` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `phone` | `String?`; @db.VarChar(40) | No | `—` | — |
| `address` | `String?`; @db.Text | No | `—` | — |
| `isActive` | `Boolean` | Sí | `true` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `organization` → `Organization` mediante `organizationId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `organizationId` UNIQUE.

### `devices` — `Device`

Registered diagnostic adapters and vehicle/workshop association.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `serialNumber` | `String`; @db.VarChar(128) | Sí | `—` | UNIQUE |
| `type` | `DeviceType` | Sí | `—` | — |
| `status` | `DeviceStatus` | Sí | `ACTIVE` | — |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `registeredByUserId` | `String` | Sí | `—` | FK → User(id) |
| `lastSeenAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `registeredBy` → `User` mediante `registeredByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `serialNumber` UNIQUE.
- `@@index([vehicleId, status])`
- `@@index([organizationId, status])`

### `diagnostic_scans` — `DiagnosticScan`

OBD/manual diagnostic scan, provenance, and integrity metadata.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `deviceId` | `String?` | No | `—` | FK → Device(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `performedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `source` | `DiagnosticSource` | Sí | `—` | — |
| `providerKey` | `String`; @db.VarChar(80) | Sí | `"unknown"` | — |
| `providerMetadata` | `Json?` | No | `—` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `physicalConnectionVerified` | `Boolean` | Sí | `false` | — |
| `recordSource` | `RecordSource` | Sí | `OBD2_DEVICE` | — |
| `identityStatus` | `IdentityVerificationStatus` | Sí | `UNKNOWN` | — |
| `evidenceStatus` | `EvidenceVerificationStatus` | Sí | `NONE` | — |
| `integrityStatus` | `RecordIntegrityStatus` | Sí | `DRAFT` | — |
| `version` | `Int` | Sí | `1` | — |
| `contentHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `finalizedHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `finalizedAt` | `DateTime?` | No | `—` | — |
| `status` | `DiagnosticScanStatus` | Sí | `PENDING` | — |
| `mileageKm` | `Int?` | No | `—` | — |
| `rawPayload` | `Json?` | No | `—` | — |
| `scannedAt` | `DateTime` | Sí | `now()` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `device` → `Device` mediante `deviceId` → `id` (opcional).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `performedBy` → `User` mediante `performedByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, scannedAt])`
- `@@index([organizationId, scannedAt])`

### `diagnostic_shares` — `DiagnosticShare`

Authorized sharing grants for diagnostic reports.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `uuid()` | PK |
| `diagnosticId` | `String` | Sí | `—` | UNIQUE, FK → DiagnosticScan(id) |
| `workshopId` | `String` | Sí | `—` | UNIQUE, FK → Workshop(id) |
| `grantedById` | `String` | Sí | `—` | FK → User(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `grantedAt` | `DateTime` | Sí | `now()` | — |
| `revokedAt` | `DateTime?` | No | `—` | — |

**Relaciones e índices:**
- `diagnostic` → `DiagnosticScan` mediante `diagnosticId` → `id` (obligatoria).
- `workshop` → `Workshop` mediante `workshopId` → `id` (obligatoria).
- `grantedBy` → `User` mediante `grantedById` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([diagnosticId, workshopId])`
- `@@index([workshopId, revokedAt])`

### `diagnostic_observations` — `DiagnosticObservation`

Normalized observations captured during a scan.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `uuid()` | PK |
| `shareId` | `String` | Sí | `—` | UNIQUE, FK → DiagnosticShare(id) |
| `createdById` | `String` | Sí | `—` | UNIQUE, FK → User(id) |
| `workOrderId` | `String?` | No | `—` | FK → WorkOrder(id) |
| `idempotencyKey` | `String` | Sí | `—` | UNIQUE |
| `description` | `String`; @db.Text | Sí | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `share` → `DiagnosticShare` mediante `shareId` → `id` (obligatoria).
- `createdBy` → `User` mediante `createdById` → `id` (obligatoria).
- `workOrder` → `WorkOrder` mediante `workOrderId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([shareId, createdById, idempotencyKey])`
- `@@index([shareId, createdAt])`

### `diagnostic_trouble_codes` — `DiagnosticTroubleCode`

DTC codes, severity, and status per scan.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `scanId` | `String` | Sí | `—` | UNIQUE, FK → DiagnosticScan(id) |
| `code` | `String`; @db.VarChar(16) | Sí | `—` | UNIQUE |
| `status` | `DiagnosticTroubleCodeStatus` | Sí | `ACTIVE` | — |
| `severity` | `DiagnosticTroubleCodeSeverity` | Sí | `INFO` | — |
| `description` | `String?`; @db.Text | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `scan` → `DiagnosticScan` mediante `scanId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([scanId, code])`
- `@@index([code, status])`

### `diagnostic_measurements` — `DiagnosticMeasurement`

Sensor readings linked to a diagnostic scan.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `scanId` | `String` | Sí | `—` | FK → DiagnosticScan(id) |
| `metric` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `label` | `String?`; @db.VarChar(120) | No | `—` | — |
| `rawValue` | `String?`; @db.Text | No | `—` | — |
| `normalizedValue` | `Decimal?`; @db.Decimal(14, 4) | No | `—` | — |
| `unit` | `String?`; @db.VarChar(32) | No | `—` | — |
| `recordSource` | `RecordSource` | Sí | `OBD2_DEVICE` | — |
| `capturedAt` | `DateTime` | Sí | `now()` | — |
| `metadata` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `scan` → `DiagnosticScan` mediante `scanId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([scanId, metric, capturedAt])`
- `@@index([metric, capturedAt])`

### `work_orders` — `WorkOrder`

Workshop work-order lifecycle for a vehicle.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `reference` | `String`; @db.VarChar(48) | Sí | `—` | UNIQUE |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `workshopId` | `String` | Sí | `—` | FK → Workshop(id) |
| `organizationId` | `String` | Sí | `—` | FK → Organization(id) |
| `createdByUserId` | `String` | Sí | `—` | FK → User(id) |
| `assignedMechanicId` | `String?` | No | `—` | FK → User(id) |
| `closedByUserId` | `String?` | No | `—` | FK → User(id) |
| `receptionMileageKm` | `Int?` | No | `—` | — |
| `completionMileageKm` | `Int?` | No | `—` | — |
| `status` | `WorkOrderStatus` | Sí | `DRAFT` | — |
| `title` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `description` | `String?`; @db.Text | No | `—` | — |
| `openedAt` | `DateTime` | Sí | `now()` | — |
| `closedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `workshop` → `Workshop` mediante `workshopId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (obligatoria).
- `createdBy` → `User` mediante `createdByUserId` → `id` (obligatoria).
- `assignedMechanic` → `User` mediante `assignedMechanicId` → `id` (opcional).
- `closedBy` → `User` mediante `closedByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `reference` UNIQUE.
- `@@index([vehicleId, status])`
- `@@index([workshopId, status])`
- `@@index([organizationId, status])`

### `work_order_line_items` — `WorkOrderLineItem`

Procedures, diagnostic tasks, parts, and supplies in a work order.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `workOrderId` | `String` | Sí | `—` | FK → WorkOrder(id) |
| `type` | `WorkOrderItemType` | Sí | `—` | — |
| `status` | `WorkOrderItemStatus` | Sí | `PENDING` | — |
| `description` | `String`; @db.VarChar(240) | Sí | `—` | — |
| `partNumber` | `String?`; @db.VarChar(120) | No | `—` | — |
| `quantity` | `Int` | Sí | `1` | — |
| `unitPriceCents` | `Int?` | No | `—` | — |
| `completedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `workOrder` → `WorkOrder` mediante `workOrderId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([workOrderId, status])`

### `maintenance_records` — `MaintenanceRecord`

Vehicle maintenance event and source/provenance.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `workOrderId` | `String?` | No | `—` | FK → WorkOrder(id) |
| `workshopId` | `String?` | No | `—` | FK → Workshop(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `createdByUserId` | `String` | Sí | `—` | FK → User(id) |
| `status` | `MaintenanceStatus` | Sí | `SCHEDULED` | — |
| `recordSource` | `RecordSource` | Sí | `OWNER_DECLARED` | — |
| `identityStatus` | `IdentityVerificationStatus` | Sí | `DECLARED` | — |
| `evidenceStatus` | `EvidenceVerificationStatus` | Sí | `NONE` | — |
| `integrityStatus` | `RecordIntegrityStatus` | Sí | `DRAFT` | — |
| `version` | `Int` | Sí | `1` | — |
| `supersedesId` | `String?` | No | `—` | FK → MaintenanceRecord(id) |
| `correctionReason` | `String?`; @db.Text | No | `—` | — |
| `contentHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `finalizedHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `finalizedAt` | `DateTime?` | No | `—` | — |
| `contentHashVersion` | `Int` | Sí | `1` | — |
| `title` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `category` | `String?`; @db.VarChar(40) | No | `—` | — |
| `description` | `String?`; @db.Text | No | `—` | — |
| `performedAt` | `DateTime?` | No | `—` | — |
| `mileageKm` | `Int?` | No | `—` | — |
| `responsibleType` | `String?`; @db.VarChar(30) | No | `—` | — |
| `responsibleLabel` | `String?`; @db.VarChar(160) | No | `—` | — |
| `laborCostCents` | `Int?` | No | `—` | — |
| `currency` | `String?`; @db.VarChar(3) | No | `—` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `workOrder` → `WorkOrder` mediante `workOrderId` → `id` (opcional).
- `workshop` → `Workshop` mediante `workshopId` → `id` (opcional).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `createdBy` → `User` mediante `createdByUserId` → `id` (obligatoria).
- `supersedes` → `MaintenanceRecord` mediante `supersedesId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, performedAt])`
- `@@index([workOrderId])`
- `@@index([organizationId, status])`
- `@@index([supersedesId])`

### `service_procedures` — `ServiceProcedure`

Labor and procedures attached to maintenance.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `maintenanceRecordId` | `String` | Sí | `—` | FK → MaintenanceRecord(id) |
| `name` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `description` | `String?`; @db.Text | No | `—` | — |
| `laborMinutes` | `Int?` | No | `—` | — |
| `completedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `maintenanceRecord` → `MaintenanceRecord` mediante `maintenanceRecordId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([maintenanceRecordId])`

### `service_parts` — `ServicePart`

Parts and costs used in maintenance.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `maintenanceRecordId` | `String` | Sí | `—` | FK → MaintenanceRecord(id) |
| `partNumber` | `String?`; @db.VarChar(120) | No | `—` | — |
| `name` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `quantity` | `Int` | Sí | `1` | — |
| `unitCostCents` | `Int?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `maintenanceRecord` → `MaintenanceRecord` mediante `maintenanceRecordId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([maintenanceRecordId])`

### `service_evidence` — `ServiceEvidence`

Private-storage metadata and hashes for maintenance evidence.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `maintenanceRecordId` | `String?` | No | `—` | FK → MaintenanceRecord(id) |
| `workOrderId` | `String?` | No | `—` | FK → WorkOrder(id) |
| `workOrderLineItemId` | `String?` | No | `—` | FK → WorkOrderLineItem(id) |
| `diagnosticScanId` | `String?` | No | `—` | FK → DiagnosticScan(id) |
| `vehicleEventId` | `String?` | No | `—` | FK → VehicleEvent(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `uploadedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `type` | `EvidenceType` | Sí | `—` | — |
| `category` | `String`; @db.VarChar(32) | Sí | `"OTHER"` | — |
| `description` | `String?`; @db.VarChar(1000) | No | `—` | — |
| `storageKey` | `String`; @db.VarChar(255) | Sí | `—` | UNIQUE |
| `fileName` | `String`; @db.VarChar(255) | Sí | `—` | — |
| `mimeType` | `String`; @db.VarChar(127) | Sí | `—` | — |
| `sizeBytes` | `Int` | Sí | `—` | — |
| `sha256` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `maintenanceRecord` → `MaintenanceRecord` mediante `maintenanceRecordId` → `id` (opcional).
- `workOrder` → `WorkOrder` mediante `workOrderId` → `id` (opcional).
- `workOrderLineItem` → `WorkOrderLineItem` mediante `workOrderLineItemId` → `id` (opcional).
- `diagnosticScan` → `DiagnosticScan` mediante `diagnosticScanId` → `id` (opcional).
- `vehicleEvent` → `VehicleEvent` mediante `vehicleEventId` → `id` (opcional).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- `uploadedBy` → `User` mediante `uploadedByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `storageKey` UNIQUE.
- `@@index([maintenanceRecordId])`
- `@@index([workOrderId])`
- `@@index([workOrderLineItemId])`
- `@@index([diagnosticScanId])`
- `@@index([vehicleEventId])`
- `@@index([vehicleId, createdAt])`
- `@@index([sha256])`

### `evidence_verifications` — `EvidenceVerification`

Human or system review of maintenance evidence.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `evidenceId` | `String` | Sí | `—` | FK → ServiceEvidence(id) |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `type` | `EvidenceVerificationType` | Sí | `—` | — |
| `result` | `EvidenceVerificationResult` | Sí | `—` | — |
| `observedSha256` | `String?`; @db.VarChar(64) | No | `—` | — |
| `reviewerUserId` | `String?` | No | `—` | FK → User(id) |
| `note` | `String?`; @db.Text | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `evidence` → `ServiceEvidence` mediante `evidenceId` → `id` (obligatoria).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `reviewer` → `User` mediante `reviewerUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([evidenceId, createdAt])`
- `@@index([vehicleId, createdAt])`

### `workshop_identity_verifications` — `WorkshopIdentityVerification`

Review history for workshop identity claims.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `organizationId` | `String` | Sí | `—` | FK → Organization(id) |
| `requestedById` | `String` | Sí | `—` | FK → User(id) |
| `reviewedById` | `String?` | No | `—` | FK → User(id) |
| `status` | `WorkshopIdentityStatus` | Sí | `PENDING_REVIEW` | — |
| `method` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `referenceHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `note` | `String?`; @db.Text | No | `—` | — |
| `requestedAt` | `DateTime` | Sí | `now()` | — |
| `reviewedAt` | `DateTime?` | No | `—` | — |
| `validUntil` | `DateTime?` | No | `—` | — |

**Relaciones e índices:**
- `organization` → `Organization` mediante `organizationId` → `id` (obligatoria).
- `requestedBy` → `User` mediante `requestedById` → `id` (obligatoria).
- `reviewedBy` → `User` mediante `reviewedById` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([organizationId, status, validUntil])`
- `@@index([requestedAt])`

### `vehicle_trust_signals` — `VehicleTrustSignal`

Integrity, provenance, and consistency signals for a vehicle.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | UNIQUE, FK → Vehicle(id) |
| `type` | `VehicleTrustSignalType` | Sí | `—` | — |
| `status` | `VehicleTrustSignalStatus` | Sí | `OPEN` | — |
| `fingerprint` | `String`; @db.VarChar(64) | Sí | `—` | UNIQUE |
| `sourceEntityType` | `String?`; @db.VarChar(80) | No | `—` | — |
| `sourceEntityId` | `String?`; @db.VarChar(64) | No | `—` | — |
| `details` | `Json?` | No | `—` | — |
| `firstSeenAt` | `DateTime` | Sí | `now()` | — |
| `lastSeenAt` | `DateTime` | Sí | `now()` | — |
| `occurrenceCount` | `Int` | Sí | `1` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([vehicleId, fingerprint])`
- `@@index([vehicleId, status, firstSeenAt])`
- `@@index([type, firstSeenAt])`

### `vehicle_disputes` — `VehicleDispute`

Disputes about vehicle history or records.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `openedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | — |
| `targetEntityType` | `String?`; @db.VarChar(80) | No | `—` | — |
| `targetEntityId` | `String?`; @db.VarChar(64) | No | `—` | — |
| `reason` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `description` | `String`; @db.Text | Sí | `—` | — |
| `status` | `VehicleDisputeStatus` | Sí | `OPEN` | — |
| `reviewedByUserId` | `String?` | No | `—` | FK → User(id) |
| `reviewSummary` | `String?`; @db.Text | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |
| `reviewedAt` | `DateTime?` | No | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `openedBy` → `User` mediante `openedByUserId` → `id` (obligatoria).
- `reviewedBy` → `User` mediante `reviewedByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, status, createdAt])`
- `@@index([targetEntityType, targetEntityId])`

### `maintenance_service_verifications` — `MaintenanceServiceVerification`

Append-only verification assessments for maintenance events.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `maintenanceRecordId` | `String` | Sí | `—` | FK → MaintenanceRecord(id) |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `actorUserId` | `String` | Sí | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `vehicleDisputeId` | `String?` | No | `—` | FK → VehicleDispute(id) |
| `kind` | `MaintenanceVerificationKind` | Sí | `—` | — |
| `outcome` | `MaintenanceVerificationOutcome` | Sí | `—` | — |
| `note` | `String?`; @db.Text | No | `—` | — |
| `provider` | `String?`; @db.VarChar(80) | No | `—` | — |
| `modelIdentifier` | `String?`; @db.VarChar(160) | No | `—` | — |
| `modelVersion` | `String?`; @db.VarChar(160) | No | `—` | — |
| `inputHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `outputHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `latencyMs` | `Int?` | No | `—` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `maintenanceRecord` → `MaintenanceRecord` mediante `maintenanceRecordId` → `id` (obligatoria).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `actor` → `User` mediante `actorUserId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `vehicleDispute` → `VehicleDispute` mediante `vehicleDisputeId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([maintenanceRecordId, createdAt])`
- `@@index([vehicleId, createdAt])`
- `@@index([actorUserId, createdAt])`
- `@@index([organizationId, createdAt])`
- `@@index([kind, outcome, createdAt])`

### `maintenance_verification_evidence` — `MaintenanceVerificationEvidence`

Evidence links supporting a maintenance verification.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `verificationId` | `String` | Sí | `—` | UNIQUE, FK → MaintenanceServiceVerification(id) |
| `evidenceId` | `String` | Sí | `—` | UNIQUE, FK → ServiceEvidence(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `verification` → `MaintenanceServiceVerification` mediante `verificationId` → `id` (obligatoria).
- `evidence` → `ServiceEvidence` mediante `evidenceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([verificationId, evidenceId])`
- `@@index([evidenceId])`

### `vehicle_dispute_evidence` — `VehicleDisputeEvidence`

Evidence references attached to a vehicle dispute.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `disputeId` | `String` | Sí | `—` | UNIQUE, FK → VehicleDispute(id) |
| `evidenceId` | `String` | Sí | `—` | UNIQUE, FK → ServiceEvidence(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `dispute` → `VehicleDispute` mediante `disputeId` → `id` (obligatoria).
- `evidence` → `ServiceEvidence` mediante `evidenceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([disputeId, evidenceId])`
- `@@index([evidenceId])`

### `vehicle_history_audits` — `VehicleHistoryAudit`

Append-only audit of history-affecting vehicle activity.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | UNIQUE, FK → Vehicle(id) |
| `sequence` | `Int` | Sí | `—` | UNIQUE |
| `actorUserId` | `String?` | No | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `action` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `entityType` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `entityId` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `snapshotHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `previousHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `entryHash` | `String`; @db.VarChar(64) | Sí | `—` | UNIQUE |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `actor` → `User` mediante `actorUserId` → `id` (opcional).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `entryHash` UNIQUE.
- `@@unique([vehicleId, sequence])`
- `@@index([vehicleId, createdAt])`
- `@@index([entityType, entityId])`

### `maintenance_schedules` — `MaintenanceSchedule`

Owner/workshop-configured upcoming maintenance reminders.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `createdByUserId` | `String` | Sí | `—` | FK → User(id) |
| `title` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `notes` | `String?`; @db.Text | No | `—` | — |
| `intervalKm` | `Int?` | No | `—` | — |
| `intervalDays` | `Int?` | No | `—` | — |
| `nextDueMileageKm` | `Int?` | No | `—` | — |
| `nextDueAt` | `DateTime?` | No | `—` | — |
| `sourceType` | `MaintenanceExpectationSource` | Sí | `OWNER_CUSTOM` | — |
| `sourceName` | `String`; @db.VarChar(160) | Sí | `"Configurado por el propietario"` | — |
| `sourceReference` | `String?`; @db.VarChar(500) | No | `—` | — |
| `reminderEnabled` | `Boolean` | Sí | `false` | — |
| `reminderConsentAt` | `DateTime?` | No | `—` | — |
| `postponedUntil` | `DateTime?` | No | `—` | — |
| `status` | `MaintenanceScheduleStatus` | Sí | `ACTIVE` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `createdBy` → `User` mediante `createdByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, status, nextDueAt])`

### `maintenance_expectations` — `MaintenanceExpectation`

Versioned expected-service intervals and their provenance.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `createdByUserId` | `String` | Sí | `—` | FK → User(id) |
| `serviceKey` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `name` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `matchTerms` | `Json` | Sí | `—` | — |
| `intervalKm` | `Int?` | No | `—` | — |
| `intervalDays` | `Int?` | No | `—` | — |
| `sourceType` | `MaintenanceExpectationSource` | Sí | `OWNER_CUSTOM` | — |
| `sourceName` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `sourceReference` | `String?`; @db.VarChar(500) | No | `—` | — |
| `sourceVerifiedAt` | `DateTime?` | No | `—` | — |
| `isActive` | `Boolean` | Sí | `true` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `createdBy` → `User` mediante `createdByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, isActive, serviceKey])`

### `history_coverage_evaluations` — `HistoryCoverageEvaluation`

Immutable snapshots of available records, gaps, and inconsistencies.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `requestedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `analysisDate` | `DateTime` | Sí | `now()` | — |
| `analysisPeriodStart` | `DateTime?` | No | `—` | — |
| `analysisPeriodEnd` | `DateTime` | Sí | `—` | — |
| `dataSources` | `Json` | Sí | `—` | — |
| `expectedServices` | `Json` | Sí | `—` | — |
| `documentedServices` | `Json` | Sí | `—` | — |
| `missingDocumentation` | `Json` | Sí | `—` | — |
| `inconsistencies` | `Json` | Sí | `—` | — |
| `calculationMethod` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `resultHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `requestedBy` → `User` mediante `requestedByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, analysisDate])`
- `@@index([requestedByUserId, createdAt])`

### `vehicle_mileage_logs` — `VehicleMileageLog`

Historical mileage readings with source and actor.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `recordedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `mileageKm` | `Int` | Sí | `—` | — |
| `recordSource` | `RecordSource` | Sí | `OWNER_DECLARED` | — |
| `identityStatus` | `IdentityVerificationStatus` | Sí | `DECLARED` | — |
| `evidenceStatus` | `EvidenceVerificationStatus` | Sí | `NONE` | — |
| `inconsistencyDetected` | `Boolean` | Sí | `false` | — |
| `inconsistencyReason` | `String?`; @db.Text | No | `—` | — |
| `recordedAt` | `DateTime` | Sí | `now()` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `recordedBy` → `User` mediante `recordedByUserId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, recordedAt])`
- `@@index([organizationId, recordedAt])`

### `vehicle_events` — `VehicleEvent`

Vehicle timeline events and event metadata.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `type` | `VehicleEventType` | Sí | `—` | — |
| `source` | `RecordSource` | Sí | `—` | — |
| `authorUserId` | `String` | Sí | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `occurredAt` | `DateTime` | Sí | `now()` | — |
| `summary` | `String`; @db.VarChar(240) | Sí | `—` | — |
| `identityStatus` | `IdentityVerificationStatus` | Sí | `DECLARED` | — |
| `evidenceStatus` | `EvidenceVerificationStatus` | Sí | `NONE` | — |
| `integrityStatus` | `RecordIntegrityStatus` | Sí | `DRAFT` | — |
| `version` | `Int` | Sí | `1` | — |
| `supersedesId` | `String?` | No | `—` | FK → VehicleEvent(id) |
| `correctionReason` | `String?`; @db.Text | No | `—` | — |
| `contentHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `finalizedHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `finalizedAt` | `DateTime?` | No | `—` | — |
| `maintenanceRecordId` | `String?` | No | `—` | FK → MaintenanceRecord(id) |
| `diagnosticScanId` | `String?` | No | `—` | FK → DiagnosticScan(id) |
| `mileageLogId` | `String?` | No | `—` | FK → VehicleMileageLog(id) |
| `metadata` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `author` → `User` mediante `authorUserId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `maintenanceRecord` → `MaintenanceRecord` mediante `maintenanceRecordId` → `id` (opcional).
- `diagnosticScan` → `DiagnosticScan` mediante `diagnosticScanId` → `id` (opcional).
- `mileageLog` → `VehicleMileageLog` mediante `mileageLogId` → `id` (opcional).
- `supersedes` → `VehicleEvent` mediante `supersedesId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, occurredAt])`
- `@@index([organizationId, occurredAt])`
- `@@index([supersedesId])`

### `vehicle_transfers` — `VehicleTransfer`

Ownership-transfer requests and their lifecycle.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `initiatedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `fromUserId` | `String?` | No | `—` | FK → User(id) |
| `toUserId` | `String?` | No | `—` | FK → User(id) |
| `recipientEmail` | `String?`; @db.VarChar(254) | No | `—` | — |
| `status` | `VehicleTransferStatus` | Sí | `PENDING` | — |
| `expiresAt` | `DateTime` | Sí | `—` | — |
| `acceptedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `initiatedBy` → `User` mediante `initiatedByUserId` → `id` (obligatoria).
- `fromUser` → `User` mediante `fromUserId` → `id` (opcional).
- `toUser` → `User` mediante `toUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, status])`
- `@@index([recipientEmail, status])`

### `external_data_providers` — `ExternalDataProvider`

Registry of external information providers and capabilities.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `code` | `ExternalProviderCode` | Sí | `—` | UNIQUE |
| `name` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `status` | `ExternalProviderStatus` | Sí | `—` | — |
| `supportsPlateLookup` | `Boolean` | Sí | `false` | — |
| `allowsAutomation` | `Boolean` | Sí | `false` | — |
| `requiresCredentials` | `Boolean` | Sí | `false` | — |
| `requiresAgreement` | `Boolean` | Sí | `false` | — |
| `documentationUrl` | `String?`; @db.VarChar(512) | No | `—` | — |
| `manualPortalUrl` | `String?`; @db.VarChar(512) | No | `—` | — |
| `dataClassification` | `String?`; @db.VarChar(80) | No | `—` | — |
| `termsSummary` | `String?`; @db.Text | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `code` UNIQUE.

### `external_provider_credentials` — `ExternalProviderCredential`

Encrypted provider credential metadata; never plaintext secrets.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `providerId` | `String` | Sí | `—` | FK → ExternalDataProvider(id) |
| `label` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `secretCiphertext` | `String`; @db.Text | Sí | `—` | — |
| `keyVersion` | `String`; @db.VarChar(32) | Sí | `—` | — |
| `scopes` | `Json?` | No | `—` | — |
| `expiresAt` | `DateTime?` | No | `—` | — |
| `lastValidatedAt` | `DateTime?` | No | `—` | — |
| `isActive` | `Boolean` | Sí | `true` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `provider` → `ExternalDataProvider` mediante `providerId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([providerId, isActive])`

### `vehicle_external_queries` — `VehicleExternalQuery`

Auditable, rate-limited vehicle information queries.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `requestedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `plateCategory` | `String?`; @db.VarChar(24) | No | `—` | — |
| `plateCode` | `String?`; @db.VarChar(24) | No | `—` | — |
| `plateNumber` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `normalizedPlate` | `String`; @db.VarChar(128) | Sí | `—` | — |
| `requestedProviders` | `Json` | Sí | `—` | — |
| `status` | `ExternalQueryStatus` | Sí | `PENDING` | — |
| `queryMethod` | `ExternalDataMethod` | Sí | `—` | — |
| `source` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `requestedAt` | `DateTime` | Sí | `now()` | — |
| `completedAt` | `DateTime?` | No | `—` | — |
| `errorCode` | `String?`; @db.VarChar(80) | No | `—` | — |
| `errorMessage` | `String?`; @db.Text | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- `requestedBy` → `User` mediante `requestedByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, requestedAt])`
- `@@index([normalizedPlate, requestedAt])`
- `@@index([requestedByUserId, requestedAt])`

### `vehicle_external_records` — `VehicleExternalRecord`

Normalized records returned or documented by a provider.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `queryId` | `String` | Sí | `—` | FK → VehicleExternalQuery(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `providerId` | `String` | Sí | `—` | FK → ExternalDataProvider(id) |
| `recordType` | `ExternalRecordType` | Sí | `—` | — |
| `method` | `ExternalDataMethod` | Sí | `—` | — |
| `status` | `ExternalQueryStatus` | Sí | `—` | — |
| `sourceUrl` | `String?`; @db.VarChar(512) | No | `—` | — |
| `sourceReference` | `String?`; @db.VarChar(160) | No | `—` | — |
| `storageKey` | `String?`; @db.VarChar(512) | No | `—` | UNIQUE |
| `evidenceType` | `String?`; @db.VarChar(80) | No | `—` | — |
| `data` | `Json?` | No | `—` | — |
| `retrievedAt` | `DateTime` | Sí | `now()` | — |
| `validUntil` | `DateTime?` | No | `—` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `errorCode` | `String?`; @db.VarChar(80) | No | `—` | — |
| `errorMessage` | `String?`; @db.Text | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `query` → `VehicleExternalQuery` mediante `queryId` → `id` (obligatoria).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- `provider` → `ExternalDataProvider` mediante `providerId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `storageKey` UNIQUE.
- `@@index([queryId, providerId])`
- `@@index([vehicleId, retrievedAt])`

### `vehicle_legal_records` — `VehicleLegalRecord`

Vehicle legal-status and encumbrance observations.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `externalRecordId` | `String` | Sí | `—` | UNIQUE, FK → VehicleExternalRecord(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `legalStatus` | `String?`; @db.VarChar(120) | No | `—` | — |
| `encumbrances` | `Json?` | No | `—` | — |
| `annotations` | `Json?` | No | `—` | — |
| `data` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `externalRecord` → `VehicleExternalRecord` mediante `externalRecordId` → `id` (obligatoria).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `externalRecordId` UNIQUE.
- `@@index([vehicleId, createdAt])`

### `vehicle_tax_records` — `VehicleTaxRecord`

Vehicle fiscal or tax observations.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `externalRecordId` | `String` | Sí | `—` | UNIQUE, FK → VehicleExternalRecord(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `fiscalValue` | `Decimal?`; @db.Decimal(16, 2) | No | `—` | — |
| `propertyTax` | `Decimal?`; @db.Decimal(16, 2) | No | `—` | — |
| `currency` | `String?`; @db.VarChar(8) | No | `—` | — |
| `taxPeriod` | `String?`; @db.VarChar(16) | No | `—` | — |
| `data` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `externalRecord` → `VehicleExternalRecord` mediante `externalRecordId` → `id` (obligatoria).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `externalRecordId` UNIQUE.
- `@@index([vehicleId, taxPeriod])`

### `vehicle_insurance_records` — `VehicleInsuranceRecord`

Vehicle insurance/marchamo observations.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `externalRecordId` | `String` | Sí | `—` | UNIQUE, FK → VehicleExternalRecord(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `marchamoStatus` | `String?`; @db.VarChar(80) | No | `—` | — |
| `paymentStatus` | `String?`; @db.VarChar(80) | No | `—` | — |
| `period` | `String?`; @db.VarChar(16) | No | `—` | — |
| `quotedAmount` | `Decimal?`; @db.Decimal(16, 2) | No | `—` | — |
| `currency` | `String?`; @db.VarChar(8) | No | `—` | — |
| `data` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `externalRecord` → `VehicleExternalRecord` mediante `externalRecordId` → `id` (obligatoria).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `externalRecordId` UNIQUE.
- `@@index([vehicleId, period])`

### `vehicle_inspection_records` — `VehicleInspectionRecord`

Vehicle technical-inspection observations.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `externalRecordId` | `String` | Sí | `—` | UNIQUE, FK → VehicleExternalRecord(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `inspectedAt` | `DateTime?` | No | `—` | — |
| `result` | `String?`; @db.VarChar(80) | No | `—` | — |
| `expiresAt` | `DateTime?` | No | `—` | — |
| `defects` | `Json?` | No | `—` | — |
| `data` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `externalRecord` → `VehicleExternalRecord` mediante `externalRecordId` → `id` (obligatoria).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `externalRecordId` UNIQUE.
- `@@index([vehicleId, inspectedAt])`

### `vehicle_traffic_records` — `VehicleTrafficRecord`

Traffic/infraction observations.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `externalRecordId` | `String` | Sí | `—` | UNIQUE, FK → VehicleExternalRecord(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `infractionCount` | `Int?` | No | `—` | — |
| `outstandingAmount` | `Decimal?`; @db.Decimal(16, 2) | No | `—` | — |
| `currency` | `String?`; @db.VarChar(8) | No | `—` | — |
| `data` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `externalRecord` → `VehicleExternalRecord` mediante `externalRecordId` → `id` (obligatoria).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `externalRecordId` UNIQUE.
- `@@index([vehicleId, createdAt])`

### `vehicle_registry_records` — `VehicleRegistryRecord`

Vehicle registration observations.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `externalRecordId` | `String` | Sí | `—` | UNIQUE, FK → VehicleExternalRecord(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `vin` | `String?`; @db.VarChar(32) | No | `—` | — |
| `registryStatus` | `String?`; @db.VarChar(120) | No | `—` | — |
| `characteristics` | `Json?` | No | `—` | — |
| `encumbrances` | `Json?` | No | `—` | — |
| `ownershipDisclosed` | `Boolean` | Sí | `false` | — |
| `data` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `externalRecord` → `VehicleExternalRecord` mediante `externalRecordId` → `id` (obligatoria).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `externalRecordId` UNIQUE.
- `@@index([vehicleId, createdAt])`

### `external_verification_logs` — `ExternalVerificationLog`

Minimized actor and outcome audit for external checks.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `queryId` | `String?` | No | `—` | FK → VehicleExternalQuery(id) |
| `providerId` | `String?` | No | `—` | FK → ExternalDataProvider(id) |
| `actorUserId` | `String?` | No | `—` | FK → User(id) |
| `event` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `status` | `ExternalQueryStatus?` | No | `—` | — |
| `errorCode` | `String?`; @db.VarChar(80) | No | `—` | — |
| `metadata` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `query` → `VehicleExternalQuery` mediante `queryId` → `id` (opcional).
- `provider` → `ExternalDataProvider` mediante `providerId` → `id` (opcional).
- `actor` → `User` mediante `actorUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([queryId, createdAt])`
- `@@index([providerId, createdAt])`

### `vehicle_passports` — `VehiclePassport`

Revocable, expiring, explicitly scoped public vehicle snapshots.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `createdByUserId` | `String` | Sí | `—` | FK → User(id) |
| `publicToken` | `String`; @db.VarChar(64) | Sí | `—` | UNIQUE |
| `visibility` | `PassportVisibility` | Sí | `PRIVATE` | — |
| `status` | `PassportStatus` | Sí | `ACTIVE` | — |
| `expiresAt` | `DateTime` | Sí | `—` | — |
| `revokedAt` | `DateTime?` | No | `—` | — |
| `revokedByUserId` | `String?` | No | `—` | FK → User(id) |
| `snapshot` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `createdBy` → `User` mediante `createdByUserId` → `id` (obligatoria).
- `revokedBy` → `User` mediante `revokedByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `publicToken` UNIQUE.
- `@@index([vehicleId, status, visibility])`
- `@@index([expiresAt, status])`

### `vehicle_studies` — `VehicleStudy`

Vehicle information study, provider mode, and provenance.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `requestedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `plateHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `mode` | `VehicleStudyMode` | Sí | `MANUAL` | — |
| `status` | `VehicleStudyStatus` | Sí | `IN_PROGRESS` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `completedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `requestedBy` → `User` mediante `requestedByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, createdAt])`
- `@@index([requestedByUserId, createdAt])`

### `vehicle_study_sections` — `VehicleStudySection`

Versioned study sections and normalized result snapshots.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `studyId` | `String` | Sí | `—` | UNIQUE, FK → VehicleStudy(id) |
| `key` | `VehicleStudySectionKey` | Sí | `—` | UNIQUE |
| `version` | `Int` | Sí | `1` | UNIQUE |
| `status` | `VehicleStudySectionStatus` | Sí | `—` | — |
| `source` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `checkedAt` | `DateTime` | Sí | `now()` | — |
| `validUntil` | `DateTime?` | No | `—` | — |
| `provenance` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `result` | `Json?` | No | `—` | — |
| `warnings` | `Json?` | No | `—` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `study` → `VehicleStudy` mediante `studyId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([studyId, key, version])`
- `@@index([studyId, key, version])`
- `@@index([key, checkedAt])`

### `vehicle_study_sources` — `VehicleStudySource`

Source references and observations attached to a study.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `sectionId` | `String` | Sí | `—` | FK → VehicleStudySection(id) |
| `sourceEntityType` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `sourceEntityId` | `String?`; @db.VarChar(64) | No | `—` | — |
| `sourceName` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `provenance` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `availability` | `String`; @db.VarChar(40) | Sí | `—` | — |
| `observedAt` | `DateTime?` | No | `—` | — |
| `validUntil` | `DateTime?` | No | `—` | — |
| `result` | `Json?` | No | `—` | — |
| `evidenceRefs` | `Json?` | No | `—` | — |
| `warnings` | `Json?` | No | `—` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `section` → `VehicleStudySection` mediante `sectionId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([sectionId, observedAt])`
- `@@index([sourceEntityType, sourceEntityId])`

### `vehicle_study_shares` — `VehicleStudyShare`

Section-level permissions associated with a shared passport.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `studyId` | `String` | Sí | `—` | FK → VehicleStudy(id) |
| `passportId` | `String` | Sí | `—` | UNIQUE, FK → VehiclePassport(id) |
| `createdByUserId` | `String` | Sí | `—` | FK → User(id) |
| `sectionKeys` | `Json` | Sí | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `study` → `VehicleStudy` mediante `studyId` → `id` (obligatoria).
- `passport` → `VehiclePassport` mediante `passportId` → `id` (obligatoria).
- `createdBy` → `User` mediante `createdByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `passportId` UNIQUE.
- `@@index([studyId, createdAt])`

### `vehicle_verification_certificates` — `VehicleVerificationCertificate`

Reviewable vehicle-history verification certificates.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `seriesId` | `String`; @db.VarChar(32) | Sí | `—` | UNIQUE |
| `version` | `Int` | Sí | `1` | UNIQUE |
| `vehicleId` | `String` | Sí | `—` | FK → Vehicle(id) |
| `workshopId` | `String` | Sí | `—` | FK → Workshop(id) |
| `organizationId` | `String` | Sí | `—` | FK → Organization(id) |
| `workOrderId` | `String?` | No | `—` | FK → WorkOrder(id) |
| `createdByUserId` | `String` | Sí | `—` | FK → User(id) |
| `reviewedByUserId` | `String?` | No | `—` | FK → User(id) |
| `revokedByUserId` | `String?` | No | `—` | FK → User(id) |
| `status` | `VehicleVerificationStatus` | Sí | `DRAFT` | — |
| `publicToken` | `String`; @db.VarChar(64) | Sí | `—` | UNIQUE |
| `publicAccessRevokedAt` | `DateTime?` | No | `—` | — |
| `reviewedAt` | `DateTime?` | No | `—` | — |
| `issuedAt` | `DateTime?` | No | `—` | — |
| `revokedAt` | `DateTime?` | No | `—` | — |
| `revocationReason` | `String?`; @db.VarChar(500) | No | `—` | — |
| `inspectedAt` | `DateTime?` | No | `—` | — |
| `findings` | `String?`; @db.Text | No | `—` | — |
| `limitations` | `String?`; @db.Text | No | `—` | — |
| `checklist` | `Json` | Sí | `—` | — |
| `snapshot` | `Json?` | No | `—` | — |
| `snapshotHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `signature` | `String?`; @db.VarChar(128) | No | `—` | — |
| `signatureKeyVersion` | `Int` | Sí | `1` | — |
| `supersedesId` | `String?`; @db.VarChar(32) | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (obligatoria).
- `workshop` → `Workshop` mediante `workshopId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (obligatoria).
- `workOrder` → `WorkOrder` mediante `workOrderId` → `id` (opcional).
- `createdBy` → `User` mediante `createdByUserId` → `id` (obligatoria).
- `reviewedBy` → `User` mediante `reviewedByUserId` → `id` (opcional).
- `revokedBy` → `User` mediante `revokedByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `publicToken` UNIQUE.
- `@@unique([seriesId, version])`
- `@@index([vehicleId, status, issuedAt])`
- `@@index([organizationId, status, createdAt])`
- `@@index([workshopId, createdAt])`

### `audit_logs` — `AuditLog`

Security and business audit events.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `actorUserId` | `String?` | No | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `action` | `AuditAction` | Sí | `—` | — |
| `entityType` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `entityId` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `requestId` | `String?`; @db.VarChar(64) | No | `—` | — |
| `ipAddress` | `String?`; @db.VarChar(64) | No | `—` | — |
| `metadata` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `actor` → `User` mediante `actorUserId` → `id` (opcional).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([organizationId, createdAt])`
- `@@index([vehicleId, createdAt])`
- `@@index([entityType, entityId])`

### `notifications` — `Notification`

In-app notifications addressed to a user.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `userId` | `String` | Sí | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `type` | `NotificationType` | Sí | `—` | — |
| `title` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `body` | `String?`; @db.Text | No | `—` | — |
| `data` | `Json?` | No | `—` | — |
| `dedupeKey` | `String?`; @db.VarChar(255) | No | `—` | UNIQUE |
| `readAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `user` → `User` mediante `userId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `dedupeKey` UNIQUE.
- `@@index([userId, readAt, createdAt])`
- `@@index([organizationId, createdAt])`

### `knowledge_documents` — `KnowledgeDocument`

Authorized source document metadata for retrieval and citations.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `scope` | `KnowledgeDocumentScope` | Sí | `—` | — |
| `sourceType` | `KnowledgeDocumentSource` | Sí | `—` | — |
| `status` | `KnowledgeDocumentStatus` | Sí | `PROCESSING` | — |
| `title` | `String`; @db.VarChar(255) | Sí | `—` | — |
| `originalFileName` | `String?`; @db.VarChar(255) | No | `—` | — |
| `mimeType` | `String`; @db.VarChar(127) | Sí | `"text/plain"` | — |
| `sourceEntityType` | `String?`; @db.VarChar(80) | No | `—` | — |
| `sourceEntityId` | `String?`; @db.VarChar(64) | No | `—` | — |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `uploadedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `contentHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `textLength` | `Int` | Sí | `—` | — |
| `extractionMethod` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `injectionRisk` | `Boolean` | Sí | `false` | — |
| `injectionSignals` | `Json?` | No | `—` | — |
| `metadata` | `Json?` | No | `—` | — |
| `processedAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- `uploadedBy` → `User` mediante `uploadedByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([scope, status, createdAt])`
- `@@index([organizationId, status])`
- `@@index([vehicleId, status])`
- `@@index([sourceEntityType, sourceEntityId])`

### `document_chunks` — `DocumentChunk`

Ordered, hashed text fragments indexed for retrieval.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `documentId` | `String` | Sí | `—` | UNIQUE, FK → KnowledgeDocument(id) |
| `sequence` | `Int` | Sí | `—` | UNIQUE |
| `content` | `String`; @db.Text | Sí | `—` | — |
| `contentHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `tokenEstimate` | `Int` | Sí | `—` | — |
| `metadata` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `document` → `KnowledgeDocument` mediante `documentId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([documentId, sequence])`
- `@@index([documentId, sequence])`

### `document_embeddings` — `DocumentEmbedding`

Optional vector representation associated with a document chunk.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `chunkId` | `String` | Sí | `—` | UNIQUE, FK → DocumentChunk(id) |
| `model` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `dimensions` | `Int` | Sí | `—` | — |
| `vector` | `Json` | Sí | `—` | — |
| `vectorNorm` | `Float?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `chunk` → `DocumentChunk` mediante `chunkId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `chunkId` UNIQUE.
- `@@index([model, dimensions])`

### `ai_conversations` — `AIConversation`

User-scoped assistant conversations.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `userId` | `String` | Sí | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `title` | `String?`; @db.VarChar(160) | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `user` → `User` mediante `userId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([userId, updatedAt])`
- `@@index([vehicleId, updatedAt])`
- `@@index([organizationId, updatedAt])`

### `ai_messages` — `AIMessage`

User and assistant conversation messages.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `conversationId` | `String` | Sí | `—` | FK → AIConversation(id) |
| `role` | `AIMessageRole` | Sí | `—` | — |
| `content` | `String`; @db.Text | Sí | `—` | — |
| `provider` | `AIProviderKind?` | No | `—` | — |
| `model` | `String?`; @db.VarChar(160) | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `conversation` → `AIConversation` mediante `conversationId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([conversationId, createdAt])`

### `ai_query_logs` — `AIQueryLog`

Minimized provider/query execution metadata and hashes.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `conversationId` | `String?` | No | `—` | FK → AIConversation(id) |
| `userId` | `String` | Sí | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `responseMessageId` | `String?` | No | `—` | FK → AIMessage(id) |
| `provider` | `AIProviderKind` | Sí | `—` | — |
| `model` | `String?`; @db.VarChar(160) | No | `—` | — |
| `questionHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `retrievalCount` | `Int` | Sí | `0` | — |
| `filteredChunkCount` | `Int` | Sí | `0` | — |
| `latencyMs` | `Int?` | No | `—` | — |
| `status` | `String`; @db.VarChar(32) | Sí | `—` | — |
| `errorCode` | `String?`; @db.VarChar(80) | No | `—` | — |
| `metadata` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `conversation` → `AIConversation` mediante `conversationId` → `id` (opcional).
- `user` → `User` mediante `userId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- `responseMessage` → `AIMessage` mediante `responseMessageId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([userId, createdAt])`
- `@@index([vehicleId, createdAt])`
- `@@index([organizationId, createdAt])`

### `ai_response_sources` — `AIResponseSource`

Source references supporting a generated response.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `assistantMessageId` | `String` | Sí | `—` | FK → AIMessage(id) |
| `documentId` | `String?` | No | `—` | FK → KnowledgeDocument(id) |
| `chunkId` | `String?` | No | `—` | FK → DocumentChunk(id) |
| `sourceEntityType` | `String?`; @db.VarChar(80) | No | `—` | — |
| `sourceEntityId` | `String?`; @db.VarChar(64) | No | `—` | — |
| `citationKey` | `String`; @db.VarChar(24) | Sí | `—` | — |
| `rank` | `Int` | Sí | `—` | — |
| `score` | `Decimal?`; @db.Decimal(10, 6) | No | `—` | — |
| `quote` | `String?`; @db.Text | No | `—` | — |
| `metadata` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `assistantMessage` → `AIMessage` mediante `assistantMessageId` → `id` (obligatoria).
- `document` → `KnowledgeDocument` mediante `documentId` → `id` (opcional).
- `chunk` → `DocumentChunk` mediante `chunkId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([assistantMessageId, rank])`
- `@@index([documentId])`
- `@@index([chunkId])`

### `decision_records` — `DecisionRecord`

Decision-support output with provenance and human-review state.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `requestedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `subjectType` | `DecisionSubjectType` | Sí | `—` | — |
| `subjectId` | `String?`; @db.VarChar(64) | No | `—` | — |
| `inputHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `category` | `DecisionCategory` | Sí | `—` | — |
| `priority` | `DecisionPriority` | Sí | `—` | — |
| `responsibleDepartment` | `DecisionDepartment` | Sí | `—` | — |
| `recommendedAction` | `String`; @db.Text | Sí | `—` | — |
| `confidence` | `Float?` | No | `—` | — |
| `requiresHumanReview` | `Boolean` | Sí | `true` | — |
| `provider` | `DecisionProviderType` | Sí | `—` | — |
| `model` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `providerResponse` | `Json?` | No | `—` | — |
| `policyVersion` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `fallbackUsed` | `Boolean` | Sí | `false` | — |
| `latencyMs` | `Int?` | No | `—` | — |
| `reviewStatus` | `DecisionReviewStatus` | Sí | `PENDING_REVIEW` | — |
| `reviewedByUserId` | `String?` | No | `—` | FK → User(id) |
| `reviewedAt` | `DateTime?` | No | `—` | — |
| `reviewNote` | `String?`; @db.Text | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `requestedBy` → `User` mediante `requestedByUserId` → `id` (obligatoria).
- `reviewedBy` → `User` mediante `reviewedByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([vehicleId, createdAt])`
- `@@index([organizationId, createdAt])`
- `@@index([requestedByUserId, createdAt])`
- `@@index([reviewStatus, createdAt])`

### `ai_model_registry` — `AIModelRegistry`

Approved model/provider metadata, version declaration, and limits.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `provider` | `AIProviderType` | Sí | `—` | UNIQUE |
| `modelIdentifier` | `String`; @db.VarChar(160) | Sí | `—` | UNIQUE |
| `version` | `String`; @db.VarChar(160) | Sí | `—` | UNIQUE |
| `purpose` | `String`; @db.Text | Sí | `—` | — |
| `limitations` | `String`; @db.Text | Sí | `—` | — |
| `permittedDataCategories` | `Json` | Sí | `—` | — |
| `externalProcessing` | `Boolean` | Sí | `false` | — |
| `status` | `AIModelRegistryStatus` | Sí | `PENDING_REVIEW` | — |
| `approvedByUserId` | `String?` | No | `—` | FK → User(id) |
| `approvedAt` | `DateTime?` | No | `—` | — |
| `metadata` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `approvedBy` → `User` mediante `approvedByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([provider, modelIdentifier, version])`
- `@@index([status, provider])`

### `ai_decision_logs` — `AIDecisionLog`

Minimized append-only AI decision execution metadata.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `modelRegistryId` | `String` | Sí | `—` | FK → AIModelRegistry(id) |
| `aiQueryLogId` | `String?` | No | `—` | UNIQUE, FK → AIQueryLog(id) |
| `decisionRecordId` | `String?` | No | `—` | UNIQUE, FK → DecisionRecord(id) |
| `requestedByUserId` | `String?` | No | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `type` | `AIDecisionLogType` | Sí | `—` | — |
| `executionStatus` | `AIExecutionStatus` | Sí | `—` | — |
| `inputHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `outputHash` | `String?`; @db.VarChar(64) | No | `—` | — |
| `outcomeCode` | `String?`; @db.VarChar(160) | No | `—` | — |
| `authorizedContextOnly` | `Boolean` | Sí | `true` | — |
| `personalDataMinimized` | `Boolean` | Sí | `true` | — |
| `promptInjectionDetected` | `Boolean` | Sí | `false` | — |
| `toolAccessScope` | `String`; @db.VarChar(80) | Sí | `"READ_ONLY_AUTHORIZED_CONTEXT"` | — |
| `fallbackUsed` | `Boolean` | Sí | `false` | — |
| `latencyMs` | `Int?` | No | `—` | — |
| `riskFlags` | `Json?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `modelRegistry` → `AIModelRegistry` mediante `modelRegistryId` → `id` (obligatoria).
- `aiQueryLog` → `AIQueryLog` mediante `aiQueryLogId` → `id` (opcional).
- `decisionRecord` → `DecisionRecord` mediante `decisionRecordId` → `id` (opcional).
- `requestedBy` → `User` mediante `requestedByUserId` → `id` (opcional).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `aiQueryLogId` UNIQUE.
- Restricción de campo: `decisionRecordId` UNIQUE.
- `@@index([modelRegistryId, createdAt])`
- `@@index([requestedByUserId, createdAt])`
- `@@index([organizationId, createdAt])`
- `@@index([vehicleId, createdAt])`
- `@@index([type, executionStatus, createdAt])`

### `vehicle_triage_evaluations` — `VehicleTriageEvaluation`

Vehicle triage output and review status.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `decisionLogId` | `String?` | No | `—` | UNIQUE, FK → AIDecisionLog(id) |
| `vehicleId` | `String?` | No | `—` | FK → Vehicle(id) |
| `userId` | `String` | Sí | `—` | FK → User(id) |
| `organizationId` | `String?` | No | `—` | FK → Organization(id) |
| `workOrderId` | `String?` | No | `—` | FK → WorkOrder(id) |
| `reportSource` | `VehicleTriageReportSource` | Sí | `—` | — |
| `isSimulated` | `Boolean` | Sí | `false` | — |
| `executionMode` | `VehicleTriageExecutionMode` | Sí | `—` | — |
| `modeReason` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `inputSnapshot` | `Json` | Sí | `—` | — |
| `provider` | `VehicleTriageProvider` | Sí | `—` | — |
| `model` | `String?`; @db.VarChar(160) | No | `—` | — |
| `modelVersion` | `String?`; @db.VarChar(160) | No | `—` | — |
| `maintenanceType` | `VehicleTriageMaintenanceType` | Sí | `—` | — |
| `maintenanceConfidence` | `Float?` | No | `—` | — |
| `maintenanceProbabilities` | `Json?` | No | `—` | — |
| `urgencyScore` | `Float?` | No | `—` | — |
| `urgencyConfidence` | `Float?` | No | `—` | — |
| `urgencyProbabilities` | `Json?` | No | `—` | — |
| `roadSafetyRisk` | `Float?` | No | `—` | — |
| `towingProbability` | `Float?` | No | `—` | — |
| `uncertaintyReason` | `String?`; @db.VarChar(240) | No | `—` | — |
| `demoRuleId` | `String?`; @db.VarChar(80) | No | `—` | — |
| `requiresHumanReview` | `Boolean` | Sí | `true` | — |
| `safetyAlert` | `Boolean` | Sí | `false` | — |
| `manualFallback` | `Boolean` | Sí | `false` | — |
| `fallbackReason` | `String?`; @db.VarChar(80) | No | `—` | — |
| `deterministicPolicyFlags` | `Json` | Sí | `—` | — |
| `warnings` | `Json` | Sí | `—` | — |
| `reviewStatus` | `VehicleTriageReviewStatus` | Sí | `PENDING_HUMAN_REVIEW` | — |
| `requestHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `outputSnapshot` | `Json` | Sí | `—` | — |
| `latencyMs` | `Int?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `reviewedAt` | `DateTime?` | No | `—` | — |

**Relaciones e índices:**
- `vehicle` → `Vehicle` mediante `vehicleId` → `id` (opcional).
- `reporter` → `User` mediante `userId` → `id` (obligatoria).
- `organization` → `Organization` mediante `organizationId` → `id` (opcional).
- `workOrder` → `WorkOrder` mediante `workOrderId` → `id` (opcional).
- `decisionLog` → `AIDecisionLog` mediante `decisionLogId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `decisionLogId` UNIQUE.
- `@@index([vehicleId, createdAt])`
- `@@index([organizationId, createdAt])`
- `@@index([userId, createdAt])`
- `@@index([reviewStatus, createdAt])`

### `ai_human_reviews` — `AIHumanReview`

Independent human review of an AI decision log.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `decisionLogId` | `String` | Sí | `—` | FK → AIDecisionLog(id) |
| `reviewerUserId` | `String` | Sí | `—` | FK → User(id) |
| `outcome` | `AIHumanReviewOutcome` | Sí | `—` | — |
| `confirmedMaintenanceType` | `VehicleTriageMaintenanceType?` | No | `—` | — |
| `rationale` | `String`; @db.Text | Sí | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `decisionLog` → `AIDecisionLog` mediante `decisionLogId` → `id` (obligatoria).
- `reviewer` → `User` mediante `reviewerUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([decisionLogId, createdAt])`
- `@@index([reviewerUserId, createdAt])`

### `risk_registry` — `RiskRegistry`

Governance and security risks with owners and treatment.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `code` | `String`; @db.VarChar(80) | Sí | `—` | UNIQUE |
| `title` | `String`; @db.VarChar(180) | Sí | `—` | — |
| `description` | `String`; @db.Text | Sí | `—` | — |
| `category` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `severity` | `RiskSeverity` | Sí | `—` | — |
| `status` | `RiskStatus` | Sí | `OPEN` | — |
| `mitigationPlan` | `String`; @db.Text | Sí | `—` | — |
| `residualRisk` | `String?`; @db.Text | No | `—` | — |
| `ownerUserId` | `String?` | No | `—` | FK → User(id) |
| `reviewDueAt` | `DateTime?` | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `owner` → `User` mediante `ownerUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `code` UNIQUE.
- `@@index([status, severity])`
- `@@index([reviewDueAt])`

### `data_inventory` — `DataInventory`

Data-asset categories, access, recipients, and safeguards.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `assetKey` | `String`; @db.VarChar(120) | Sí | `—` | UNIQUE |
| `name` | `String`; @db.VarChar(180) | Sí | `—` | — |
| `purpose` | `String`; @db.Text | Sí | `—` | — |
| `dataCategories` | `Json` | Sí | `—` | — |
| `classification` | `DataClassification` | Sí | `—` | — |
| `storageLocation` | `String`; @db.VarChar(180) | Sí | `—` | — |
| `residencyNote` | `String`; @db.Text | Sí | `—` | — |
| `accessRoles` | `Json` | Sí | `—` | — |
| `externalRecipients` | `Json?` | No | `—` | — |
| `retentionNote` | `String`; @db.Text | Sí | `—` | — |
| `safeguards` | `Json` | Sí | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `assetKey` UNIQUE.
- `@@index([classification])`

### `governance_policies` — `GovernancePolicy`

Versioned internal AI and data-governance policies.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `policyKey` | `String`; @db.VarChar(120) | Sí | `—` | UNIQUE |
| `version` | `String`; @db.VarChar(80) | Sí | `—` | UNIQUE |
| `title` | `String`; @db.VarChar(180) | Sí | `—` | — |
| `scope` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `content` | `String`; @db.Text | Sí | `—` | — |
| `status` | `GovernancePolicyStatus` | Sí | `DRAFT` | — |
| `effectiveAt` | `DateTime?` | No | `—` | — |
| `approvedByUserId` | `String?` | No | `—` | FK → User(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `approvedBy` → `User` mediante `approvedByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([policyKey, version])`
- `@@index([status, effectiveAt])`

### `vehicle_catalog_sources` — `VehicleCatalogSource`

Vehicle-catalog source provenance and reuse permissions.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `code` | `String`; @db.VarChar(80) | Sí | `—` | UNIQUE |
| `type` | `CatalogSourceType` | Sí | `—` | — |
| `name` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `publisher` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `title` | `String`; @db.VarChar(240) | Sí | `—` | — |
| `url` | `String`; @db.Text | Sí | `—` | — |
| `version` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `accessedAt` | `DateTime` | Sí | `—` | — |
| `reusePermission` | `CatalogReusePermission` | Sí | `UNKNOWN` | — |
| `licenseName` | `String?`; @db.VarChar(160) | No | `—` | — |
| `licenseUrl` | `String?`; @db.Text | No | `—` | — |
| `notes` | `String?`; @db.Text | No | `—` | — |
| `isActive` | `Boolean` | Sí | `true` | — |
| `createdByUserId` | `String?` | No | `—` | FK → User(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `createdBy` → `User` mediante `createdByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `code` UNIQUE.
- `@@index([type, reusePermission, isActive])`

### `vehicle_catalog_brands` — `VehicleCatalogBrand`

Normalized vehicle brands with source and review status.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `name` | `String`; @db.VarChar(100) | Sí | `—` | — |
| `normalizedName` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `slug` | `String`; @db.VarChar(120) | Sí | `—` | UNIQUE |
| `originCountryCode` | `String?`; @db.Char(2) | No | `—` | — |
| `logoUrl` | `String?`; @db.Text | No | `—` | — |
| `status` | `CatalogRecordStatus` | Sí | `PENDING_REVIEW` | — |
| `sourceId` | `String` | Sí | `—` | FK → VehicleCatalogSource(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `source` → `VehicleCatalogSource` mediante `sourceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `slug` UNIQUE.
- `@@index([normalizedName, status])`
- `@@index([status, name])`

### `vehicle_catalog_models` — `VehicleCatalogModel`

Vehicle models and market/source metadata.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `brandId` | `String` | Sí | `—` | UNIQUE, FK → VehicleCatalogBrand(id) |
| `name` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `normalizedName` | `String`; @db.VarChar(140) | Sí | `—` | UNIQUE |
| `registralStyle` | `String?`; @db.VarChar(160) | No | `—` | — |
| `normalizedStyle` | `String?`; @db.VarChar(180) | No | `—` | — |
| `segment` | `String?`; @db.VarChar(80) | No | `—` | — |
| `bodyTypeId` | `String?` | No | `—` | FK → VehicleBodyType(id) |
| `marketStatus` | `CatalogMarketStatus` | Sí | `UNKNOWN` | — |
| `status` | `CatalogRecordStatus` | Sí | `PENDING_REVIEW` | — |
| `sourceId` | `String` | Sí | `—` | FK → VehicleCatalogSource(id) |
| `createdByUserId` | `String?` | No | `—` | FK → User(id) |
| `reviewedByUserId` | `String?` | No | `—` | FK → User(id) |
| `reviewedAt` | `DateTime?` | No | `—` | — |
| `reviewNote` | `String?`; @db.Text | No | `—` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `brand` → `VehicleCatalogBrand` mediante `brandId` → `id` (obligatoria).
- `bodyType` → `VehicleBodyType` mediante `bodyTypeId` → `id` (opcional).
- `source` → `VehicleCatalogSource` mediante `sourceId` → `id` (obligatoria).
- `createdBy` → `User` mediante `createdByUserId` → `id` (opcional).
- `reviewedBy` → `User` mediante `reviewedByUserId` → `id` (opcional).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([brandId, normalizedName])`
- `@@index([brandId, status, marketStatus])`
- `@@index([normalizedStyle])`

### `vehicle_generations` — `VehicleGeneration`

Vehicle generations linked to catalog models.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `modelId` | `String` | Sí | `—` | UNIQUE, FK → VehicleCatalogModel(id) |
| `name` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `normalizedName` | `String`; @db.VarChar(140) | Sí | `—` | UNIQUE |
| `startYear` | `Int?` | No | `—` | — |
| `endYear` | `Int?` | No | `—` | — |
| `status` | `CatalogRecordStatus` | Sí | `PENDING_REVIEW` | — |
| `sourceId` | `String` | Sí | `—` | FK → VehicleCatalogSource(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `model` → `VehicleCatalogModel` mediante `modelId` → `id` (obligatoria).
- `source` → `VehicleCatalogSource` mediante `sourceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([modelId, normalizedName])`
- `@@index([modelId, startYear, endYear])`

### `vehicle_model_years` — `VehicleModelYear`

Model-year records and provenance.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `modelId` | `String` | Sí | `—` | UNIQUE, FK → VehicleCatalogModel(id) |
| `generationId` | `String?` | No | `—` | FK → VehicleGeneration(id) |
| `year` | `Int` | Sí | `—` | UNIQUE |
| `yearKind` | `CatalogYearKind` | Sí | `MODEL_YEAR` | — |
| `status` | `CatalogRecordStatus` | Sí | `PENDING_REVIEW` | — |
| `sourceId` | `String` | Sí | `—` | FK → VehicleCatalogSource(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `model` → `VehicleCatalogModel` mediante `modelId` → `id` (obligatoria).
- `generation` → `VehicleGeneration` mediante `generationId` → `id` (opcional).
- `source` → `VehicleCatalogSource` mediante `sourceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([modelId, year])`
- `@@index([generationId, year])`
- `@@index([status, year])`

### `vehicle_trims` — `VehicleTrim`

Vehicle trim, fuel, body, and year relationships.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `modelId` | `String` | Sí | `—` | FK → VehicleCatalogModel(id) |
| `generationId` | `String?` | No | `—` | FK → VehicleGeneration(id) |
| `modelYearId` | `String` | Sí | `—` | UNIQUE, FK → VehicleModelYear(id) |
| `name` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `normalizedName` | `String`; @db.VarChar(140) | Sí | `—` | UNIQUE |
| `engineName` | `String?`; @db.VarChar(120) | No | `—` | — |
| `displacementCc` | `Int?` | No | `—` | — |
| `displacementCcRaw` | `String?`; @db.VarChar(40) | No | `—` | — |
| `fuelTypeRaw` | `String?`; @db.VarChar(40) | No | `—` | — |
| `fuelTypeId` | `String?` | No | `—` | FK → VehicleFuelType(id) |
| `transmission` | `CatalogTransmission?` | No | `—` | — |
| `transmissionRaw` | `String?`; @db.VarChar(80) | No | `—` | — |
| `drivetrain` | `CatalogDrivetrain?` | No | `—` | — |
| `drivetrainRaw` | `String?`; @db.VarChar(40) | No | `—` | — |
| `bodyTypeId` | `String?` | No | `—` | FK → VehicleBodyType(id) |
| `powerHp` | `Decimal?`; @db.Decimal(8, 2) | No | `—` | — |
| `status` | `CatalogRecordStatus` | Sí | `PENDING_REVIEW` | — |
| `sourceId` | `String` | Sí | `—` | FK → VehicleCatalogSource(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `model` → `VehicleCatalogModel` mediante `modelId` → `id` (obligatoria).
- `generation` → `VehicleGeneration` mediante `generationId` → `id` (opcional).
- `modelYear` → `VehicleModelYear` mediante `modelYearId` → `id` (obligatoria).
- `fuelType` → `VehicleFuelType` mediante `fuelTypeId` → `id` (opcional).
- `bodyType` → `VehicleBodyType` mediante `bodyTypeId` → `id` (opcional).
- `source` → `VehicleCatalogSource` mediante `sourceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([modelYearId, normalizedName])`
- `@@index([modelId, status])`
- `@@index([generationId, modelYearId])`

### `vehicle_body_types` — `VehicleBodyType`

Vehicle body-type reference values.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `code` | `String`; @db.VarChar(80) | Sí | `—` | UNIQUE |
| `name` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `category` | `CatalogBodyCategory` | Sí | `AUTOMOBILE` | — |
| `isActive` | `Boolean` | Sí | `true` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `code` UNIQUE.

### `vehicle_fuel_types` — `VehicleFuelType`

Vehicle fuel-type reference values.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `code` | `CatalogFuelCode` | Sí | `—` | UNIQUE |
| `name` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `isElectrified` | `Boolean` | Sí | `false` | — |
| `isActive` | `Boolean` | Sí | `true` | — |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- Restricción de campo: `id` PRIMARY KEY.
- Restricción de campo: `code` UNIQUE.

### `vehicle_specifications` — `VehicleSpecification`

Typed specifications linked to a catalog trim or model year.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `trimId` | `String?` | No | `—` | UNIQUE, FK → VehicleTrim(id) |
| `modelYearId` | `String?` | No | `—` | UNIQUE, FK → VehicleModelYear(id) |
| `key` | `String`; @db.VarChar(100) | Sí | `—` | UNIQUE, UNIQUE |
| `valueText` | `String?`; @db.Text | No | `—` | — |
| `valueNumber` | `Decimal?`; @db.Decimal(14, 3) | No | `—` | — |
| `unit` | `String?`; @db.VarChar(32) | No | `—` | — |
| `sourceId` | `String` | Sí | `—` | FK → VehicleCatalogSource(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `trim` → `VehicleTrim` mediante `trimId` → `id` (opcional).
- `modelYear` → `VehicleModelYear` mediante `modelYearId` → `id` (opcional).
- `source` → `VehicleCatalogSource` mediante `sourceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([trimId, key])`
- `@@unique([modelYearId, key])`
- `@@index([sourceId])`

### `vehicle_images` — `VehicleImage`

Licensed catalog image references and usage status.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `brandId` | `String` | Sí | `—` | FK → VehicleCatalogBrand(id) |
| `modelId` | `String` | Sí | `—` | FK → VehicleCatalogModel(id) |
| `generationId` | `String?` | No | `—` | FK → VehicleGeneration(id) |
| `modelYearId` | `String?` | No | `—` | FK → VehicleModelYear(id) |
| `trimId` | `String?` | No | `—` | FK → VehicleTrim(id) |
| `url` | `String`; @db.Text | Sí | `—` | — |
| `license` | `CatalogImageLicense` | Sí | `—` | — |
| `author` | `String`; @db.VarChar(160) | Sí | `—` | — |
| `sourceUrl` | `String`; @db.Text | Sí | `—` | — |
| `licenseUrl` | `String?`; @db.Text | No | `—` | — |
| `isDefault` | `Boolean` | Sí | `false` | — |
| `status` | `CatalogRecordStatus` | Sí | `PENDING_REVIEW` | — |
| `sourceId` | `String` | Sí | `—` | FK → VehicleCatalogSource(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `updatedAt` | `DateTime` | Sí | `—` | — |

**Relaciones e índices:**
- `brand` → `VehicleCatalogBrand` mediante `brandId` → `id` (obligatoria).
- `model` → `VehicleCatalogModel` mediante `modelId` → `id` (obligatoria).
- `generation` → `VehicleGeneration` mediante `generationId` → `id` (opcional).
- `modelYear` → `VehicleModelYear` mediante `modelYearId` → `id` (opcional).
- `trim` → `VehicleTrim` mediante `trimId` → `id` (opcional).
- `source` → `VehicleCatalogSource` mediante `sourceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([modelId, status, isDefault])`
- `@@index([brandId, modelId, modelYearId])`

### `vehicle_brand_aliases` — `VehicleBrandAlias`

Normalized alternate brand names from sources.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `brandId` | `String` | Sí | `—` | FK → VehicleCatalogBrand(id) |
| `name` | `String`; @db.VarChar(120) | Sí | `—` | — |
| `normalizedName` | `String`; @db.VarChar(140) | Sí | `—` | UNIQUE |
| `sourceId` | `String` | Sí | `—` | FK → VehicleCatalogSource(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `brand` → `VehicleCatalogBrand` mediante `brandId` → `id` (obligatoria).
- `source` → `VehicleCatalogSource` mediante `sourceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([normalizedName])`
- `@@index([brandId])`

### `vehicle_model_aliases` — `VehicleModelAlias`

Normalized alternate model names from sources.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `modelId` | `String` | Sí | `—` | FK → VehicleCatalogModel(id) |
| `brandId` | `String` | Sí | `—` | UNIQUE |
| `name` | `String`; @db.VarChar(140) | Sí | `—` | — |
| `normalizedName` | `String`; @db.VarChar(160) | Sí | `—` | UNIQUE |
| `sourceId` | `String` | Sí | `—` | FK → VehicleCatalogSource(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |

**Relaciones e índices:**
- `model` → `VehicleCatalogModel` mediante `modelId` → `id` (obligatoria).
- `source` → `VehicleCatalogSource` mediante `sourceId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@unique([brandId, normalizedName])`
- `@@index([modelId])`

### `vehicle_catalog_imports` — `VehicleCatalogImport`

Auditable catalog-import validation and result counts.

| Columna | Tipo PostgreSQL / Prisma | Obligatoria | Default | PK/FK/única |
| --- | --- | --- | --- | --- |
| `id` | `String` | Sí | `cuid()` | PK |
| `format` | `CatalogImportFormat` | Sí | `—` | — |
| `status` | `CatalogImportStatus` | Sí | `PREVIEWED` | — |
| `importVersion` | `String`; @db.VarChar(80) | Sí | `—` | — |
| `sourceIds` | `String[]` | Sí | `—` | — |
| `contentHash` | `String`; @db.VarChar(64) | Sí | `—` | — |
| `inputRowCount` | `Int` | Sí | `—` | — |
| `createdCount` | `Int` | Sí | `0` | — |
| `updatedCount` | `Int` | Sí | `0` | — |
| `rejectedCount` | `Int` | Sí | `0` | — |
| `validationResult` | `Json?` | No | `—` | — |
| `performedByUserId` | `String` | Sí | `—` | FK → User(id) |
| `createdAt` | `DateTime` | Sí | `now()` | — |
| `completedAt` | `DateTime?` | No | `—` | — |

**Relaciones e índices:**
- `performedBy` → `User` mediante `performedByUserId` → `id` (obligatoria).
- Restricción de campo: `id` PRIMARY KEY.
- `@@index([status, createdAt])`
- `@@index([performedByUserId, createdAt])`
- `@@index([contentHash])`

## Enums

- `UserRole`: `SUPER_ADMIN`, `WORKSHOP_ADMIN`, `MECHANIC`, `VEHICLE_OWNER`, `DEALERSHIP_ADMIN`, `SALES_AGENT`
- `OrganizationType`: `WORKSHOP`, `DEALERSHIP`, `PLATFORM`
- `OrganizationMemberStatus`: `ACTIVE`, `INVITED`, `SUSPENDED`
- `VehicleStatus`: `ACTIVE`, `ARCHIVED`, `TRANSFER_PENDING`
- `VehicleDataSource`: `MANUAL`, `OBD2`, `WORKSHOP`, `DEALERSHIP`, `IMPORTED`
- `OwnershipKind`: `USER`, `ORGANIZATION`
- `VehicleAccessPermission`: `VIEW`, `SERVICE`, `MANAGE`
- `VehicleAccessGrantStatus`: `ACTIVE`, `REVOKED`, `EXPIRED`
- `DeviceType`: `OBD2_GENERIC`, `OBD2_BLUETOOTH`, `OEM`
- `DeviceStatus`: `ACTIVE`, `OFFLINE`, `REVOKED`
- `DiagnosticSource`: `OBD2`, `MANUAL`, `WORKSHOP`
- `DiagnosticScanStatus`: `PENDING`, `SUCCESS`, `FAILED`, `PARTIAL`
- `DiagnosticTroubleCodeStatus`: `ACTIVE`, `PENDING`, `CLEARED`
- `DiagnosticTroubleCodeSeverity`: `INFO`, `WARNING`, `CRITICAL`
- `WorkOrderStatus`: `DRAFT`, `SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`
- `VehicleVerificationStatus`: `DRAFT`, `PENDING_REVIEW`, `ISSUED`, `REVOKED`, `SUPERSEDED`
- `WorkOrderItemType`: `PROCEDURE`, `DIAGNOSTIC`, `PART`, `SUPPLY`
- `WorkOrderItemStatus`: `PENDING`, `COMPLETED`, `CANCELLED`, `REQUESTED`, `RESERVED`, `USED`, `RETURNED`
- `MaintenanceStatus`: `SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`
- `EvidenceType`: `IMAGE`, `VIDEO`, `PDF`, `INVOICE`, `OBD_REPORT`
- `RecordSource`: `OBD2_DEVICE`, `WORKSHOP_RECORDED`, `EVIDENCE_BACKED`, `OWNER_DECLARED`, `SIMULATED`
- `MaintenanceExpectationSource`: `MANUFACTURER_MANUAL`, `MANUFACTURER_PLAN`, `VERIFIED_CATALOG`, `OWNER_CUSTOM`
- `IdentityVerificationStatus`: `UNKNOWN`, `DECLARED`, `ORGANIZATION_IDENTIFIED`, `VERIFIED`
- `EvidenceVerificationStatus`: `NONE`, `AVAILABLE`, `HASH_VERIFIED`
- `VehicleTrustState`: `NOT_AVAILABLE`, `OWNER_DECLARED`, `WORKSHOP_RECORDED`, `EVIDENCE_BACKED`, `INDEPENDENTLY_VERIFIED`, `DISPUTED`, `SIMULATED`
- `EvidenceVerificationType`: `SERVER_HASH`, `HUMAN_REVIEW`
- `EvidenceVerificationResult`: `MATCH`, `MISMATCH`, `SUPPORTED`, `DISCREPANCY`, `INSUFFICIENT`
- `WorkshopIdentityStatus`: `PENDING_REVIEW`, `VERIFIED`, `REJECTED`
- `VehicleTrustSignalType`: `MILEAGE_INCONSISTENCY`, `DUPLICATE_RECORD`, `REUSED_EVIDENCE`, `SOURCE_CONFLICT`, `STALE_SOURCE`, `DOCUMENTATION_GAP`, `UNVERIFIED_WORKSHOP`, `PROTECTED_MUTATION_ATTEMPT`, `UNAUTHORIZED_ACCESS`, `TAMPERED_HISTORY`
- `VehicleTrustSignalStatus`: `OPEN`, `ACKNOWLEDGED`, `RESOLVED`, `DISMISSED`
- `VehicleDisputeStatus`: `OPEN`, `UNDER_REVIEW`, `RESOLVED`, `DISMISSED`
- `MaintenanceVerificationKind`: `OWNER_RECEIPT`, `THIRD_PARTY_CORROBORATION`, `INDEPENDENT_INSPECTION`, `AI_CONSISTENCY_ANALYSIS`, `DISPUTE`
- `MaintenanceVerificationOutcome`: `RECEIVED`, `NOT_RECEIVED`, `SUPPORTED`, `DISCREPANCY`, `INSUFFICIENT`, `FLAGGED`
- `RecordIntegrityStatus`: `DRAFT`, `FINALIZED`, `SUPERSEDED`
- `VehicleEventType`: `VEHICLE_REGISTERED`, `VEHICLE_UPDATED`, `OWNERSHIP_RECORDED`, `ACCESS_GRANTED`, `MILEAGE_RECORDED`, `MILEAGE_INCONSISTENCY_DETECTED`, `MAINTENANCE_RECORDED`, `MAINTENANCE_FINALIZED`, `MAINTENANCE_CORRECTED`, `DIAGNOSTIC_RECORDED`
- `MaintenanceScheduleStatus`: `ACTIVE`, `PAUSED`, `COMPLETED`, `CANCELLED`
- `MileageSource`: `MANUAL`, `OBD2`, `WORKSHOP`, `IMPORTED`
- `VehicleTransferStatus`: `PENDING`, `ACCEPTED`, `REJECTED`, `CANCELLED`, `EXPIRED`
- `PassportVisibility`: `PRIVATE`, `SHAREABLE`, `PUBLIC`
- `PassportStatus`: `ACTIVE`, `REVOKED`, `EXPIRED`
- `PrivacyDocumentType`: `PRIVACY_POLICY`, `TERMS`, `NOTICE`
- `PrivacyDocumentStatus`: `DRAFT`, `PUBLISHED`, `RETIRED`
- `PrivacyConsentStatus`: `GRANTED`, `REVOKED`
- `PrivacyRequestType`: `ACCESS`, `RECTIFICATION`, `DELETION`
- `PrivacyRequestStatus`: `RECEIVED`, `IDENTITY_PENDING`, `UNDER_REVIEW`, `APPROVED`, `PROCESSING`, `COMPLETED`, `REJECTED`, `FAILED`, `CANCELLED`
- `N8nWorkflowEventType`: `WORK_ORDER_STATUS_CHANGED`, `PRIVACY_REQUEST_CREATED`, `PRIVACY_REQUEST_REVIEWED`
- `N8nWorkflowEventStatus`: `PENDING`, `COMPLETED`, `FAILED`
- `AuditAction`: `CREATE`, `UPDATE`, `DELETE`, `LOGIN`, `LOGOUT`, `ACCESS_GRANTED`, `ACCESS_REVOKED`, `PASSPORT_SHARED`, `PASSPORT_VISIBILITY_UPDATED`, `PASSPORT_VIEWED`, `PASSPORT_REVOKED`, `VEHICLE_PHOTO_VIEWED`, `TRANSFER_INITIATED`, `TRANSFER_COMPLETED`, `AI_ANALYSIS_REQUESTED`, `KNOWLEDGE_INGESTED`, `RAG_QUERY_REQUESTED`, `DECISION_REQUESTED`, `DECISION_REVIEWED`, `GOVERNANCE_MODEL_REGISTERED`, `GOVERNANCE_POLICY_VIEWED`, `GOVERNANCE_RISK_VIEWED`, `GOVERNANCE_AI_LOG_VIEWED`, `GOVERNANCE_DATA_INVENTORY_VIEWED`, `GOVERNANCE_AUDIT_LOG_VIEWED`, `GOVERNANCE_HUMAN_REVIEWED`, `EXTERNAL_DOCUMENT_ACCESSED`, `CATALOG_IMPORTED`, `CATALOG_REVIEWED`, `CATALOG_VEHICLE_LINKED`, `VEHICLE_STUDY_VIEWED`, `VEHICLE_STUDY_SOURCES_VIEWED`, `VEHICLE_STUDY_REPORT_DOWNLOADED`, `PRIVACY_DOCUMENT_PUBLISHED`, `PRIVACY_CONSENT_CHANGED`, `PRIVACY_REQUEST_CREATED`, `PRIVACY_REQUEST_REVIEWED`, `PRIVACY_DATA_EXPORTED`
- `CatalogRecordStatus`: `DRAFT`, `PENDING_REVIEW`, `ACTIVE`, `REJECTED`, `ARCHIVED`
- `CatalogMarketStatus`: `CURRENT`, `DISCONTINUED`, `UNKNOWN`
- `CatalogYearKind`: `MODEL_YEAR`, `REGISTRAL_YEAR`, `SOURCE_REPORTED`, `UNKNOWN`
- `CatalogSourceType`: `OFFICIAL_REGISTRY`, `MANUFACTURER`, `OFFICIAL_IMPORTER`, `COMMERCIAL_REFERENCE`, `MANUAL_SUBMISSION`
- `CatalogReusePermission`: `AUTHORIZED`, `REFERENCE_ONLY`, `UNKNOWN`
- `CatalogFuelCode`: `GASOLINE`, `DIESEL`, `HYBRID`, `PLUGIN_HYBRID`, `ELECTRIC`, `LPG`, `CNG`, `HYDROGEN`, `OTHER`
- `CatalogTransmission`: `MANUAL`, `AUTOMATIC`, `CVT`, `DCT`, `SINGLE_SPEED`, `OTHER`
- `CatalogDrivetrain`: `FWD`, `RWD`, `AWD`, `FOUR_WD`, `OTHER`
- `CatalogImageLicense`: `CC0`, `CC_BY`, `CC_BY_SA`, `PUBLIC_DOMAIN`, `AUTHORIZED`, `UNKNOWN`
- `CatalogImportFormat`: `CSV`, `JSON`
- `CatalogImportStatus`: `PREVIEWED`, `COMMITTED`, `FAILED`
- `CatalogReviewDecision`: `APPROVED`, `REJECTED`
- `CatalogMatchStatus`: `UNLINKED`, `CONFIRMED`
- `CatalogBodyCategory`: `AUTOMOBILE`, `COMMERCIAL`, `MOTORCYCLE`, `OTHER`
- `NotificationType`: `MAINTENANCE_DUE`, `WORK_ORDER_UPDATE`, `DIAGNOSTIC_READY`, `PASSPORT_SHARED`, `VEHICLE_ACCESS_GRANTED`, `SYSTEM`
- `ExternalProviderCode`: `HACIENDA`, `INS`, `DEKRA`, `COSEVI`, `REGISTRO_NACIONAL`, `MANUAL_DOCUMENT`, `MOCK`
- `ExternalProviderStatus`: `AVAILABLE`, `REQUIRES_CREDENTIALS`, `REQUIRES_AGREEMENT`, `MANUAL_ONLY`, `UNAVAILABLE`, `NOT_IMPLEMENTED`
- `ExternalQueryStatus`: `PENDING`, `COMPLETED`, `PARTIAL`, `FAILED`, `MANUAL_REQUIRED`
- `ExternalDataMethod`: `AUTHORIZED_API`, `MANUAL_PORTAL`, `MANUAL_DOCUMENT`, `MOCK`
- `ExternalRecordType`: `VEHICLE_PROFILE`, `TAX`, `INSURANCE`, `INSPECTION`, `TRAFFIC`, `REGISTRY`, `LEGAL`, `DOCUMENT`
- `VehicleStudyStatus`: `IN_PROGRESS`, `PARTIAL`, `COMPLETE`, `FAILED`
- `VehicleStudyMode`: `MANUAL`, `SIMULATED`
- `VehicleStudySectionKey`: `IDENTIFICATION`, `REGISTRY`, `TAX`, `MARCHAMO`, `INFRACTIONS`, `INSPECTION`, `MAINTENANCE`, `REPAIRS`, `DIAGNOSTICS`, `MILEAGE`, `HISTORY_COVERAGE`, `INCONSISTENCIES`, `ALERTS`
- `VehicleStudySectionStatus`: `AVAILABLE`, `PARTIAL`, `MANUAL_REQUIRED`, `SOURCE_UNAVAILABLE`, `NO_ENGRAIN_DATA`, `NOT_FOUND`, `SIMULATED_ONLY`
- `KnowledgeDocumentSource`: `AUTOMOTIVE_MANUAL`, `PDF`, `DTC_CATALOG`, `MAINTENANCE_RECORD`, `WORK_ORDER`, `DIAGNOSTIC_SCAN`, `INVOICE`, `EVIDENCE`, `TEXTUAL_EVIDENCE`, `DEMO`
- `KnowledgeDocumentScope`: `PLATFORM`, `ORGANIZATION`, `VEHICLE`
- `KnowledgeDocumentStatus`: `PROCESSING`, `READY`, `FAILED`, `ARCHIVED`
- `AIMessageRole`: `USER`, `ASSISTANT`, `SYSTEM`
- `AIProviderKind`: `DEEPSEEK`, `LOCAL_EVIDENCE`
- `DecisionCategory`: `MECHANICAL`, `ELECTRICAL`, `DOCUMENT`, `HISTORY_INCONSISTENCY`, `INSUFFICIENT_INFORMATION`, `GENERAL`
- `DecisionPriority`: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`
- `DecisionProviderType`: `CLEF`, `RULE_BASED`
- `DecisionReviewStatus`: `PENDING_REVIEW`, `ACCEPTED`, `REJECTED`
- `DecisionSubjectType`: `VEHICLE_INCIDENT`, `DOCUMENT`, `HISTORY`
- `DecisionDepartment`: `WORKSHOP_MECHANICAL`, `WORKSHOP_ELECTRICAL`, `DOCUMENT_REVIEW`, `OWNER_AND_SUPERVISOR`, `HUMAN_REVIEW`
- `AIProviderType`: `LOCAL_RULES`, `LOCAL_EVIDENCE`, `DEEPSEEK`, `CLOUDFLARE_WORKERS_AI`, `TYPESAFE`
- `AIModelRegistryStatus`: `PENDING_REVIEW`, `ACTIVE`, `SUSPENDED`, `RETIRED`
- `AIDecisionLogType`: `VEHICLE_DECISION`, `RAG_RESPONSE`, `DIAGNOSTIC_ANALYSIS`, `DOCUMENT_CLASSIFICATION`, `SERVICE_CONSISTENCY_ANALYSIS`, `VEHICLE_TRIAGE`
- `VehicleTriageReportSource`: `OWNER`, `WORKSHOP`, `OBD2`, `SIMULATOR`
- `VehicleTriageProvider`: `TYPESAFE`, `RULE_BASED`, `UNAVAILABLE`
- `VehicleTriageExecutionMode`: `REAL`, `DEMO`, `UNAVAILABLE`
- `VehicleTriageMaintenanceType`: `PREVENTIVE`, `CORRECTIVE_MINOR`, `CORRECTIVE_CRITICAL`, `WARRANTY_INSPECTION`, `INSUFFICIENT_INFORMATION`
- `VehicleTriageReviewStatus`: `PENDING_HUMAN_REVIEW`, `REVIEWED`
- `AIExecutionStatus`: `COMPLETED`, `FAILED`, `BLOCKED`
- `AIHumanReviewOutcome`: `ACCEPTED`, `REJECTED`, `ESCALATED`
- `RiskSeverity`: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`
- `RiskStatus`: `OPEN`, `MITIGATING`, `ACCEPTED`, `CLOSED`
- `DataClassification`: `PUBLIC`, `INTERNAL`, `CONFIDENTIAL`, `SENSITIVE`, `RESTRICTED`
- `GovernancePolicyStatus`: `DRAFT`, `ACTIVE`, `RETIRED`

## Lectura de normalización y excepciones

- Las entidades transaccionales y sus catálogos usan PK/FK relacionales y restricciones únicas; roles globales y membresías por organización se separan para distinguir autorización global y tenant.
- JSON se reserva principalmente para snapshots versionados, payloads externos opacos, resultados de evaluación y metadatos de auditoría. No sustituye columnas de identidad ni relaciones que se consultan como dominio relacional.
- Las relaciones polimórficas documentadas con pares de tipo/ID (por ejemplo, `VehicleStudySource`) no tienen FK declarativa a todos sus posibles destinos; el servicio valida los tipos/IDs permitidos. Es una excepción explícita a integridad referencial plena.
- Reglas como un solo propietario actual y el XOR de destinatario en `VehicleAccessGrant` requieren invariantes de servicio y transacciones. El diagrama y la base no sustituyen esas reglas.
- La evaluación 3FN se limita al diseño visible en Prisma y migraciones; no demuestra ausencia de anomalías en datos reales. Los snapshots y payloads históricos son deliberados y no se descomponen porque preservan el resultado/procedencia de una consulta en el tiempo.

## Comprobación estática de migraciones

- Migraciones ordenadas y con SQL: 31.
- Tablas declaradas en Prisma: 87; tablas creadas en la cadena versionada: 87.
- Enums declarados en Prisma: 97; enums creados por la cadena versionada: 97.
- Tablas sin sentencia CREATE TABLE detectada: ninguna.
- Enums sin sentencia CREATE TYPE detectada: ninguno.
- Esta comprobación estática no sustituye reproducir todas las migraciones en una instancia PostgreSQL aislada ni comparar el catálogo real de Supabase.
