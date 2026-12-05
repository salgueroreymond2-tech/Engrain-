CREATE TYPE "PrivacyDocumentType" AS ENUM ('PRIVACY_POLICY', 'TERMS', 'NOTICE');
CREATE TYPE "PrivacyDocumentStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'RETIRED');
CREATE TYPE "PrivacyConsentStatus" AS ENUM ('GRANTED', 'REVOKED');
CREATE TYPE "PrivacyRequestType" AS ENUM ('ACCESS', 'RECTIFICATION', 'DELETION');
CREATE TYPE "PrivacyRequestStatus" AS ENUM ('RECEIVED', 'IDENTITY_PENDING', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING', 'COMPLETED', 'REJECTED', 'FAILED', 'CANCELLED');
ALTER TYPE "AuditAction" ADD VALUE 'PRIVACY_DOCUMENT_PUBLISHED';
ALTER TYPE "AuditAction" ADD VALUE 'PRIVACY_CONSENT_CHANGED';
ALTER TYPE "AuditAction" ADD VALUE 'PRIVACY_REQUEST_CREATED';
ALTER TYPE "AuditAction" ADD VALUE 'PRIVACY_REQUEST_REVIEWED';
ALTER TYPE "AuditAction" ADD VALUE 'PRIVACY_DATA_EXPORTED';

CREATE TABLE "privacy_documents" (
    "id" TEXT NOT NULL,
    "type" "PrivacyDocumentType" NOT NULL,
    "version" VARCHAR(80) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "content" TEXT NOT NULL,
    "contentSha256" VARCHAR(64) NOT NULL,
    "status" "PrivacyDocumentStatus" NOT NULL DEFAULT 'DRAFT',
    "effectiveAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "publishedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "privacy_documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "privacy_consents" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "documentId" TEXT,
    "purpose" VARCHAR(120) NOT NULL,
    "status" "PrivacyConsentStatus" NOT NULL,
    "method" VARCHAR(80) NOT NULL,
    "requestId" VARCHAR(64),
    "grantedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "privacy_consents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "privacy_requests" (
    "id" TEXT NOT NULL,
    "subjectUserId" TEXT,
    "type" "PrivacyRequestType" NOT NULL,
    "status" "PrivacyRequestStatus" NOT NULL DEFAULT 'RECEIVED',
    "scope" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "requestedCorrection" TEXT,
    "identityVerifiedAt" TIMESTAMP(3),
    "assignedToUserId" TEXT,
    "dueAt" TIMESTAMP(3),
    "resolutionReason" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "privacy_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "privacy_request_actions" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "action" VARCHAR(80) NOT NULL,
    "category" VARCHAR(120),
    "outcome" TEXT NOT NULL,
    "idempotencyKey" VARCHAR(120),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "privacy_request_actions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "privacy_documents_type_version_key" ON "privacy_documents"("type", "version");
CREATE INDEX "privacy_documents_type_status_effectiveAt_idx" ON "privacy_documents"("type", "status", "effectiveAt");
CREATE INDEX "privacy_consents_userId_purpose_createdAt_idx" ON "privacy_consents"("userId", "purpose", "createdAt");
CREATE INDEX "privacy_consents_documentId_createdAt_idx" ON "privacy_consents"("documentId", "createdAt");
CREATE INDEX "privacy_requests_subjectUserId_createdAt_idx" ON "privacy_requests"("subjectUserId", "createdAt");
CREATE INDEX "privacy_requests_status_createdAt_idx" ON "privacy_requests"("status", "createdAt");
CREATE INDEX "privacy_requests_assignedToUserId_status_idx" ON "privacy_requests"("assignedToUserId", "status");
CREATE UNIQUE INDEX "privacy_request_actions_idempotencyKey_key" ON "privacy_request_actions"("idempotencyKey");
CREATE INDEX "privacy_request_actions_requestId_createdAt_idx" ON "privacy_request_actions"("requestId", "createdAt");

ALTER TABLE "privacy_documents" ADD CONSTRAINT "privacy_documents_publishedByUserId_fkey" FOREIGN KEY ("publishedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "privacy_consents" ADD CONSTRAINT "privacy_consents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "privacy_consents" ADD CONSTRAINT "privacy_consents_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "privacy_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "privacy_requests" ADD CONSTRAINT "privacy_requests_subjectUserId_fkey" FOREIGN KEY ("subjectUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "privacy_requests" ADD CONSTRAINT "privacy_requests_assignedToUserId_fkey" FOREIGN KEY ("assignedToUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "privacy_request_actions" ADD CONSTRAINT "privacy_request_actions_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "privacy_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "privacy_request_actions" ADD CONSTRAINT "privacy_request_actions_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
