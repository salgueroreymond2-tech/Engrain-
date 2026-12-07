# ENGRAIN — ER físico de Prisma

> Generado desde `backend/prisma/schema.prisma`. El diagrama lógico aprobado de `docs/DATABASE.md` se conserva sin cambios; este ER complementa el modelo físico actual.

```mermaid
erDiagram
  users {
    String id "PK"
  }
  auth_sessions {
    String id "PK"
    String userId "FK"
  }
  password_reset_tokens {
    String id "PK"
    String userId "FK"
  }
  privacy_documents {
    String id "PK"
    String_nullable publishedByUserId "FK"
  }
  privacy_consents {
    String id "PK"
    String userId "FK"
    String_nullable documentId "FK"
  }
  privacy_requests {
    String id "PK"
    String_nullable subjectUserId "FK"
    String_nullable assignedToUserId "FK"
  }
  privacy_request_actions {
    String id "PK"
    String requestId "FK"
    String_nullable actorUserId "FK"
  }
  n8n_workflow_events {
    String id "PK"
  }
  organizations {
    String id "PK"
  }
  organization_members {
    String id "PK"
    String organizationId "FK"
    String userId "FK"
  }
  vehicles {
    String id "PK"
    String_nullable registeredOrganizationId "FK"
    String_nullable catalogModelYearId "FK"
    String_nullable catalogTrimId "FK"
    String_nullable catalogLinkedById "FK"
  }
  vehicle_ownerships {
    String id "PK"
    String vehicleId "FK"
    String_nullable userId "FK"
    String_nullable organizationId "FK"
  }
  vehicle_access_grants {
    String id "PK"
    String vehicleId "FK"
    String_nullable granteeUserId "FK"
    String_nullable organizationId "FK"
    String_nullable workshopId "FK"
    String grantedById "FK"
  }
  workshops {
    String id "PK"
    String organizationId "FK"
  }
  devices {
    String id "PK"
    String vehicleId "FK"
    String_nullable organizationId "FK"
    String registeredByUserId "FK"
  }
  diagnostic_scans {
    String id "PK"
    String vehicleId "FK"
    String_nullable deviceId "FK"
    String_nullable organizationId "FK"
    String performedByUserId "FK"
  }
  diagnostic_shares {
    String id "PK"
    String diagnosticId "FK"
    String workshopId "FK"
    String grantedById "FK"
  }
  diagnostic_observations {
    String id "PK"
    String shareId "FK"
    String createdById "FK"
    String_nullable workOrderId "FK"
  }
  diagnostic_trouble_codes {
    String id "PK"
    String scanId "FK"
  }
  diagnostic_measurements {
    String id "PK"
    String scanId "FK"
  }
  work_orders {
    String id "PK"
    String vehicleId "FK"
    String workshopId "FK"
    String organizationId "FK"
    String createdByUserId "FK"
    String_nullable assignedMechanicId "FK"
    String_nullable closedByUserId "FK"
  }
  work_order_line_items {
    String id "PK"
    String workOrderId "FK"
  }
  maintenance_records {
    String id "PK"
    String vehicleId "FK"
    String_nullable workOrderId "FK"
    String_nullable workshopId "FK"
    String_nullable organizationId "FK"
    String createdByUserId "FK"
    String_nullable supersedesId "FK"
  }
  service_procedures {
    String id "PK"
    String maintenanceRecordId "FK"
  }
  service_parts {
    String id "PK"
    String maintenanceRecordId "FK"
  }
  service_evidence {
    String id "PK"
    String_nullable maintenanceRecordId "FK"
    String_nullable workOrderId "FK"
    String_nullable workOrderLineItemId "FK"
    String_nullable diagnosticScanId "FK"
    String_nullable vehicleEventId "FK"
    String_nullable vehicleId "FK"
    String uploadedByUserId "FK"
  }
  evidence_verifications {
    String id "PK"
    String evidenceId "FK"
    String vehicleId "FK"
    String_nullable reviewerUserId "FK"
  }
  workshop_identity_verifications {
    String id "PK"
    String organizationId "FK"
    String requestedById "FK"
    String_nullable reviewedById "FK"
  }
  vehicle_trust_signals {
    String id "PK"
    String vehicleId "FK"
  }
  vehicle_disputes {
    String id "PK"
    String vehicleId "FK"
    String openedByUserId "FK"
    String_nullable reviewedByUserId "FK"
  }
  maintenance_service_verifications {
    String id "PK"
    String maintenanceRecordId "FK"
    String vehicleId "FK"
    String actorUserId "FK"
    String_nullable organizationId "FK"
    String_nullable vehicleDisputeId "FK"
  }
  maintenance_verification_evidence {
    String id "PK"
    String verificationId "FK"
    String evidenceId "FK"
  }
  vehicle_dispute_evidence {
    String id "PK"
    String disputeId "FK"
    String evidenceId "FK"
  }
  vehicle_history_audits {
    String id "PK"
    String vehicleId "FK"
    String_nullable actorUserId "FK"
    String_nullable organizationId "FK"
  }
  maintenance_schedules {
    String id "PK"
    String vehicleId "FK"
    String createdByUserId "FK"
  }
  maintenance_expectations {
    String id "PK"
    String vehicleId "FK"
    String createdByUserId "FK"
  }
  history_coverage_evaluations {
    String id "PK"
    String vehicleId "FK"
    String requestedByUserId "FK"
  }
  vehicle_mileage_logs {
    String id "PK"
    String vehicleId "FK"
    String recordedByUserId "FK"
    String_nullable organizationId "FK"
  }
  vehicle_events {
    String id "PK"
    String vehicleId "FK"
    String authorUserId "FK"
    String_nullable organizationId "FK"
    String_nullable supersedesId "FK"
    String_nullable maintenanceRecordId "FK"
    String_nullable diagnosticScanId "FK"
    String_nullable mileageLogId "FK"
  }
  vehicle_transfers {
    String id "PK"
    String vehicleId "FK"
    String initiatedByUserId "FK"
    String_nullable fromUserId "FK"
    String_nullable toUserId "FK"
  }
  external_data_providers {
    String id "PK"
  }
  external_provider_credentials {
    String id "PK"
    String providerId "FK"
  }
  vehicle_external_queries {
    String id "PK"
    String_nullable vehicleId "FK"
    String requestedByUserId "FK"
  }
  vehicle_external_records {
    String id "PK"
    String queryId "FK"
    String_nullable vehicleId "FK"
    String providerId "FK"
  }
  vehicle_legal_records {
    String id "PK"
    String externalRecordId "FK"
    String_nullable vehicleId "FK"
  }
  vehicle_tax_records {
    String id "PK"
    String externalRecordId "FK"
    String_nullable vehicleId "FK"
  }
  vehicle_insurance_records {
    String id "PK"
    String externalRecordId "FK"
    String_nullable vehicleId "FK"
  }
  vehicle_inspection_records {
    String id "PK"
    String externalRecordId "FK"
    String_nullable vehicleId "FK"
  }
  vehicle_traffic_records {
    String id "PK"
    String externalRecordId "FK"
    String_nullable vehicleId "FK"
  }
  vehicle_registry_records {
    String id "PK"
    String externalRecordId "FK"
    String_nullable vehicleId "FK"
  }
  external_verification_logs {
    String id "PK"
    String_nullable queryId "FK"
    String_nullable providerId "FK"
    String_nullable actorUserId "FK"
  }
  vehicle_passports {
    String id "PK"
    String vehicleId "FK"
    String createdByUserId "FK"
    String_nullable revokedByUserId "FK"
  }
  vehicle_studies {
    String id "PK"
    String vehicleId "FK"
    String requestedByUserId "FK"
  }
  vehicle_study_sections {
    String id "PK"
    String studyId "FK"
  }
  vehicle_study_sources {
    String id "PK"
    String sectionId "FK"
  }
  vehicle_study_shares {
    String id "PK"
    String studyId "FK"
    String passportId "FK"
    String createdByUserId "FK"
  }
  vehicle_verification_certificates {
    String id "PK"
    String vehicleId "FK"
    String workshopId "FK"
    String organizationId "FK"
    String_nullable workOrderId "FK"
    String createdByUserId "FK"
    String_nullable reviewedByUserId "FK"
    String_nullable revokedByUserId "FK"
  }
  audit_logs {
    String id "PK"
    String_nullable actorUserId "FK"
    String_nullable organizationId "FK"
    String_nullable vehicleId "FK"
  }
  notifications {
    String id "PK"
    String userId "FK"
    String_nullable organizationId "FK"
    String_nullable vehicleId "FK"
  }
  knowledge_documents {
    String id "PK"
    String_nullable organizationId "FK"
    String_nullable vehicleId "FK"
    String uploadedByUserId "FK"
  }
  document_chunks {
    String id "PK"
    String documentId "FK"
  }
  document_embeddings {
    String id "PK"
    String chunkId "FK"
  }
  ai_conversations {
    String id "PK"
    String userId "FK"
    String_nullable organizationId "FK"
    String_nullable vehicleId "FK"
  }
  ai_messages {
    String id "PK"
    String conversationId "FK"
  }
  ai_query_logs {
    String id "PK"
    String_nullable conversationId "FK"
    String userId "FK"
    String_nullable organizationId "FK"
    String_nullable vehicleId "FK"
    String_nullable responseMessageId "FK"
  }
  ai_response_sources {
    String id "PK"
    String assistantMessageId "FK"
    String_nullable documentId "FK"
    String_nullable chunkId "FK"
  }
  decision_records {
    String id "PK"
    String_nullable vehicleId "FK"
    String_nullable organizationId "FK"
    String requestedByUserId "FK"
    String_nullable reviewedByUserId "FK"
  }
  ai_model_registry {
    String id "PK"
    String_nullable approvedByUserId "FK"
  }
  ai_decision_logs {
    String id "PK"
    String modelRegistryId "FK"
    String_nullable aiQueryLogId "FK"
    String_nullable decisionRecordId "FK"
    String_nullable requestedByUserId "FK"
    String_nullable organizationId "FK"
    String_nullable vehicleId "FK"
  }
  vehicle_triage_evaluations {
    String id "PK"
    String_nullable decisionLogId "FK"
    String_nullable vehicleId "FK"
    String userId "FK"
    String_nullable organizationId "FK"
    String_nullable workOrderId "FK"
  }
  ai_human_reviews {
    String id "PK"
    String decisionLogId "FK"
    String reviewerUserId "FK"
  }
  risk_registry {
    String id "PK"
    String_nullable ownerUserId "FK"
  }
  data_inventory {
    String id "PK"
  }
  governance_policies {
    String id "PK"
    String_nullable approvedByUserId "FK"
  }
  vehicle_catalog_sources {
    String id "PK"
    String_nullable createdByUserId "FK"
  }
  vehicle_catalog_brands {
    String id "PK"
    String sourceId "FK"
  }
  vehicle_catalog_models {
    String id "PK"
    String brandId "FK"
    String_nullable bodyTypeId "FK"
    String sourceId "FK"
    String_nullable createdByUserId "FK"
    String_nullable reviewedByUserId "FK"
  }
  vehicle_generations {
    String id "PK"
    String modelId "FK"
    String sourceId "FK"
  }
  vehicle_model_years {
    String id "PK"
    String modelId "FK"
    String_nullable generationId "FK"
    String sourceId "FK"
  }
  vehicle_trims {
    String id "PK"
    String modelId "FK"
    String_nullable generationId "FK"
    String modelYearId "FK"
    String_nullable fuelTypeId "FK"
    String_nullable bodyTypeId "FK"
    String sourceId "FK"
  }
  vehicle_body_types {
    String id "PK"
  }
  vehicle_fuel_types {
    String id "PK"
  }
  vehicle_specifications {
    String id "PK"
    String_nullable trimId "FK"
    String_nullable modelYearId "FK"
    String sourceId "FK"
  }
  vehicle_images {
    String id "PK"
    String brandId "FK"
    String modelId "FK"
    String_nullable generationId "FK"
    String_nullable modelYearId "FK"
    String_nullable trimId "FK"
    String sourceId "FK"
  }
  vehicle_brand_aliases {
    String id "PK"
    String brandId "FK"
    String sourceId "FK"
  }
  vehicle_model_aliases {
    String id "PK"
    String modelId "FK"
    String sourceId "FK"
  }
  vehicle_catalog_imports {
    String id "PK"
    String performedByUserId "FK"
  }
  users ||--o{ auth_sessions : "userId"
  users ||--o{ password_reset_tokens : "userId"
  users o|--o{ privacy_documents : "publishedByUserId"
  users ||--o{ privacy_consents : "userId"
  privacy_documents o|--o{ privacy_consents : "documentId"
  users o|--o{ privacy_requests : "subjectUserId"
  users o|--o{ privacy_requests : "assignedToUserId"
  privacy_requests ||--o{ privacy_request_actions : "requestId"
  users o|--o{ privacy_request_actions : "actorUserId"
  organizations ||--o| organization_members : "organizationId"
  users ||--o| organization_members : "userId"
  organizations o|--o{ vehicles : "registeredOrganizationId"
  vehicle_model_years o|--o{ vehicles : "catalogModelYearId"
  vehicle_trims o|--o{ vehicles : "catalogTrimId"
  users o|--o{ vehicles : "catalogLinkedById"
  vehicles ||--o{ vehicle_ownerships : "vehicleId"
  users o|--o{ vehicle_ownerships : "userId"
  organizations o|--o{ vehicle_ownerships : "organizationId"
  vehicles ||--o| vehicle_access_grants : "vehicleId"
  users o|--o{ vehicle_access_grants : "granteeUserId"
  organizations o|--o{ vehicle_access_grants : "organizationId"
  workshops o|--o{ vehicle_access_grants : "workshopId"
  users ||--o{ vehicle_access_grants : "grantedById"
  organizations ||--o| workshops : "organizationId"
  vehicles ||--o{ devices : "vehicleId"
  organizations o|--o{ devices : "organizationId"
  users ||--o{ devices : "registeredByUserId"
  vehicles ||--o{ diagnostic_scans : "vehicleId"
  devices o|--o{ diagnostic_scans : "deviceId"
  organizations o|--o{ diagnostic_scans : "organizationId"
  users ||--o{ diagnostic_scans : "performedByUserId"
  diagnostic_scans ||--o| diagnostic_shares : "diagnosticId"
  workshops ||--o| diagnostic_shares : "workshopId"
  users ||--o{ diagnostic_shares : "grantedById"
  diagnostic_shares ||--o| diagnostic_observations : "shareId"
  users ||--o| diagnostic_observations : "createdById"
  work_orders o|--o{ diagnostic_observations : "workOrderId"
  diagnostic_scans ||--o| diagnostic_trouble_codes : "scanId"
  diagnostic_scans ||--o{ diagnostic_measurements : "scanId"
  vehicles ||--o{ work_orders : "vehicleId"
  workshops ||--o{ work_orders : "workshopId"
  organizations ||--o{ work_orders : "organizationId"
  users ||--o{ work_orders : "createdByUserId"
  users o|--o{ work_orders : "assignedMechanicId"
  users o|--o{ work_orders : "closedByUserId"
  work_orders ||--o{ work_order_line_items : "workOrderId"
  vehicles ||--o{ maintenance_records : "vehicleId"
  work_orders o|--o{ maintenance_records : "workOrderId"
  workshops o|--o{ maintenance_records : "workshopId"
  organizations o|--o{ maintenance_records : "organizationId"
  users ||--o{ maintenance_records : "createdByUserId"
  maintenance_records o|--o{ maintenance_records : "supersedesId"
  maintenance_records ||--o{ service_procedures : "maintenanceRecordId"
  maintenance_records ||--o{ service_parts : "maintenanceRecordId"
  maintenance_records o|--o{ service_evidence : "maintenanceRecordId"
  work_orders o|--o{ service_evidence : "workOrderId"
  work_order_line_items o|--o{ service_evidence : "workOrderLineItemId"
  diagnostic_scans o|--o{ service_evidence : "diagnosticScanId"
  vehicle_events o|--o{ service_evidence : "vehicleEventId"
  vehicles o|--o{ service_evidence : "vehicleId"
  users ||--o{ service_evidence : "uploadedByUserId"
  service_evidence ||--o{ evidence_verifications : "evidenceId"
  vehicles ||--o{ evidence_verifications : "vehicleId"
  users o|--o{ evidence_verifications : "reviewerUserId"
  organizations ||--o{ workshop_identity_verifications : "organizationId"
  users ||--o{ workshop_identity_verifications : "requestedById"
  users o|--o{ workshop_identity_verifications : "reviewedById"
  vehicles ||--o| vehicle_trust_signals : "vehicleId"
  vehicles ||--o{ vehicle_disputes : "vehicleId"
  users ||--o{ vehicle_disputes : "openedByUserId"
  users o|--o{ vehicle_disputes : "reviewedByUserId"
  maintenance_records ||--o{ maintenance_service_verifications : "maintenanceRecordId"
  vehicles ||--o{ maintenance_service_verifications : "vehicleId"
  users ||--o{ maintenance_service_verifications : "actorUserId"
  organizations o|--o{ maintenance_service_verifications : "organizationId"
  vehicle_disputes o|--o{ maintenance_service_verifications : "vehicleDisputeId"
  maintenance_service_verifications ||--o| maintenance_verification_evidence : "verificationId"
  service_evidence ||--o| maintenance_verification_evidence : "evidenceId"
  vehicle_disputes ||--o| vehicle_dispute_evidence : "disputeId"
  service_evidence ||--o| vehicle_dispute_evidence : "evidenceId"
  vehicles ||--o| vehicle_history_audits : "vehicleId"
  users o|--o{ vehicle_history_audits : "actorUserId"
  organizations o|--o{ vehicle_history_audits : "organizationId"
  vehicles ||--o{ maintenance_schedules : "vehicleId"
  users ||--o{ maintenance_schedules : "createdByUserId"
  vehicles ||--o{ maintenance_expectations : "vehicleId"
  users ||--o{ maintenance_expectations : "createdByUserId"
  vehicles ||--o{ history_coverage_evaluations : "vehicleId"
  users ||--o{ history_coverage_evaluations : "requestedByUserId"
  vehicles ||--o{ vehicle_mileage_logs : "vehicleId"
  users ||--o{ vehicle_mileage_logs : "recordedByUserId"
  organizations o|--o{ vehicle_mileage_logs : "organizationId"
  vehicles ||--o{ vehicle_events : "vehicleId"
  users ||--o{ vehicle_events : "authorUserId"
  organizations o|--o{ vehicle_events : "organizationId"
  maintenance_records o|--o{ vehicle_events : "maintenanceRecordId"
  diagnostic_scans o|--o{ vehicle_events : "diagnosticScanId"
  vehicle_mileage_logs o|--o{ vehicle_events : "mileageLogId"
  vehicle_events o|--o{ vehicle_events : "supersedesId"
  vehicles ||--o{ vehicle_transfers : "vehicleId"
  users ||--o{ vehicle_transfers : "initiatedByUserId"
  users o|--o{ vehicle_transfers : "fromUserId"
  users o|--o{ vehicle_transfers : "toUserId"
  external_data_providers ||--o{ external_provider_credentials : "providerId"
  vehicles o|--o{ vehicle_external_queries : "vehicleId"
  users ||--o{ vehicle_external_queries : "requestedByUserId"
  vehicle_external_queries ||--o{ vehicle_external_records : "queryId"
  vehicles o|--o{ vehicle_external_records : "vehicleId"
  external_data_providers ||--o{ vehicle_external_records : "providerId"
  vehicle_external_records ||--o| vehicle_legal_records : "externalRecordId"
  vehicles o|--o{ vehicle_legal_records : "vehicleId"
  vehicle_external_records ||--o| vehicle_tax_records : "externalRecordId"
  vehicles o|--o{ vehicle_tax_records : "vehicleId"
  vehicle_external_records ||--o| vehicle_insurance_records : "externalRecordId"
  vehicles o|--o{ vehicle_insurance_records : "vehicleId"
  vehicle_external_records ||--o| vehicle_inspection_records : "externalRecordId"
  vehicles o|--o{ vehicle_inspection_records : "vehicleId"
  vehicle_external_records ||--o| vehicle_traffic_records : "externalRecordId"
  vehicles o|--o{ vehicle_traffic_records : "vehicleId"
  vehicle_external_records ||--o| vehicle_registry_records : "externalRecordId"
  vehicles o|--o{ vehicle_registry_records : "vehicleId"
  vehicle_external_queries o|--o{ external_verification_logs : "queryId"
  external_data_providers o|--o{ external_verification_logs : "providerId"
  users o|--o{ external_verification_logs : "actorUserId"
  vehicles ||--o{ vehicle_passports : "vehicleId"
  users ||--o{ vehicle_passports : "createdByUserId"
  users o|--o{ vehicle_passports : "revokedByUserId"
  vehicles ||--o{ vehicle_studies : "vehicleId"
  users ||--o{ vehicle_studies : "requestedByUserId"
  vehicle_studies ||--o| vehicle_study_sections : "studyId"
  vehicle_study_sections ||--o{ vehicle_study_sources : "sectionId"
  vehicle_studies ||--o{ vehicle_study_shares : "studyId"
  vehicle_passports ||--o| vehicle_study_shares : "passportId"
  users ||--o{ vehicle_study_shares : "createdByUserId"
  vehicles ||--o{ vehicle_verification_certificates : "vehicleId"
  workshops ||--o{ vehicle_verification_certificates : "workshopId"
  organizations ||--o{ vehicle_verification_certificates : "organizationId"
  work_orders o|--o{ vehicle_verification_certificates : "workOrderId"
  users ||--o{ vehicle_verification_certificates : "createdByUserId"
  users o|--o{ vehicle_verification_certificates : "reviewedByUserId"
  users o|--o{ vehicle_verification_certificates : "revokedByUserId"
  users o|--o{ audit_logs : "actorUserId"
  organizations o|--o{ audit_logs : "organizationId"
  vehicles o|--o{ audit_logs : "vehicleId"
  users ||--o{ notifications : "userId"
  organizations o|--o{ notifications : "organizationId"
  vehicles o|--o{ notifications : "vehicleId"
  organizations o|--o{ knowledge_documents : "organizationId"
  vehicles o|--o{ knowledge_documents : "vehicleId"
  users ||--o{ knowledge_documents : "uploadedByUserId"
  knowledge_documents ||--o| document_chunks : "documentId"
  document_chunks ||--o| document_embeddings : "chunkId"
  users ||--o{ ai_conversations : "userId"
  organizations o|--o{ ai_conversations : "organizationId"
  vehicles o|--o{ ai_conversations : "vehicleId"
  ai_conversations ||--o{ ai_messages : "conversationId"
  ai_conversations o|--o{ ai_query_logs : "conversationId"
  users ||--o{ ai_query_logs : "userId"
  organizations o|--o{ ai_query_logs : "organizationId"
  vehicles o|--o{ ai_query_logs : "vehicleId"
  ai_messages o|--o{ ai_query_logs : "responseMessageId"
  ai_messages ||--o{ ai_response_sources : "assistantMessageId"
  knowledge_documents o|--o{ ai_response_sources : "documentId"
  document_chunks o|--o{ ai_response_sources : "chunkId"
  vehicles o|--o{ decision_records : "vehicleId"
  organizations o|--o{ decision_records : "organizationId"
  users ||--o{ decision_records : "requestedByUserId"
  users o|--o{ decision_records : "reviewedByUserId"
  users o|--o{ ai_model_registry : "approvedByUserId"
  ai_model_registry ||--o{ ai_decision_logs : "modelRegistryId"
  ai_query_logs o|--o| ai_decision_logs : "aiQueryLogId"
  decision_records o|--o| ai_decision_logs : "decisionRecordId"
  users o|--o{ ai_decision_logs : "requestedByUserId"
  organizations o|--o{ ai_decision_logs : "organizationId"
  vehicles o|--o{ ai_decision_logs : "vehicleId"
  vehicles o|--o{ vehicle_triage_evaluations : "vehicleId"
  users ||--o{ vehicle_triage_evaluations : "userId"
  organizations o|--o{ vehicle_triage_evaluations : "organizationId"
  work_orders o|--o{ vehicle_triage_evaluations : "workOrderId"
  ai_decision_logs o|--o| vehicle_triage_evaluations : "decisionLogId"
  ai_decision_logs ||--o{ ai_human_reviews : "decisionLogId"
  users ||--o{ ai_human_reviews : "reviewerUserId"
  users o|--o{ risk_registry : "ownerUserId"
  users o|--o{ governance_policies : "approvedByUserId"
  users o|--o{ vehicle_catalog_sources : "createdByUserId"
  vehicle_catalog_sources ||--o{ vehicle_catalog_brands : "sourceId"
  vehicle_catalog_brands ||--o| vehicle_catalog_models : "brandId"
  vehicle_body_types o|--o{ vehicle_catalog_models : "bodyTypeId"
  vehicle_catalog_sources ||--o{ vehicle_catalog_models : "sourceId"
  users o|--o{ vehicle_catalog_models : "createdByUserId"
  users o|--o{ vehicle_catalog_models : "reviewedByUserId"
  vehicle_catalog_models ||--o| vehicle_generations : "modelId"
  vehicle_catalog_sources ||--o{ vehicle_generations : "sourceId"
  vehicle_catalog_models ||--o| vehicle_model_years : "modelId"
  vehicle_generations o|--o{ vehicle_model_years : "generationId"
  vehicle_catalog_sources ||--o{ vehicle_model_years : "sourceId"
  vehicle_catalog_models ||--o{ vehicle_trims : "modelId"
  vehicle_generations o|--o{ vehicle_trims : "generationId"
  vehicle_model_years ||--o| vehicle_trims : "modelYearId"
  vehicle_fuel_types o|--o{ vehicle_trims : "fuelTypeId"
  vehicle_body_types o|--o{ vehicle_trims : "bodyTypeId"
  vehicle_catalog_sources ||--o{ vehicle_trims : "sourceId"
  vehicle_trims o|--o| vehicle_specifications : "trimId"
  vehicle_model_years o|--o| vehicle_specifications : "modelYearId"
  vehicle_catalog_sources ||--o{ vehicle_specifications : "sourceId"
  vehicle_catalog_brands ||--o{ vehicle_images : "brandId"
  vehicle_catalog_models ||--o{ vehicle_images : "modelId"
  vehicle_generations o|--o{ vehicle_images : "generationId"
  vehicle_model_years o|--o{ vehicle_images : "modelYearId"
  vehicle_trims o|--o{ vehicle_images : "trimId"
  vehicle_catalog_sources ||--o{ vehicle_images : "sourceId"
  vehicle_catalog_brands ||--o{ vehicle_brand_aliases : "brandId"
  vehicle_catalog_sources ||--o{ vehicle_brand_aliases : "sourceId"
  vehicle_catalog_models ||--o{ vehicle_model_aliases : "modelId"
  vehicle_catalog_sources ||--o{ vehicle_model_aliases : "sourceId"
  users ||--o{ vehicle_catalog_imports : "performedByUserId"
```

## Diferencias con el diagrama lógico aprobado

- `docs/DATABASE.md` conserva el diagrama lógico originalmente aprobado, centrado en cuenta/organización/vehículo y relaciones principales.
- Este diagrama generado añade tablas físicas incorporadas después: gobernanza/privacidad, auditoría, IA/RAG/triage, fuentes externas, historial y catálogo normalizado.
- Se omiten atributos no clave para que el ER se mantenga legible; el diccionario generado enumera todas las columnas, defaults, nullabilidad, relaciones e índices de Prisma.
- Referencias polimórficas de tipo/ID no aparecen como relaciones FK en el ER. Las relaciones de acceso con destinatario XOR tampoco expresan la regla de dominio completa.
