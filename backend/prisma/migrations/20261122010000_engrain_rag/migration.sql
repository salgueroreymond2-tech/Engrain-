-- ENGRAIN RAG: PostgreSQL/Supabase textual retrieval. No external database is introduced.

CREATE TYPE "KnowledgeDocumentSource" AS ENUM ('AUTOMOTIVE_MANUAL', 'PDF', 'DTC_CATALOG', 'MAINTENANCE_RECORD', 'WORK_ORDER', 'DIAGNOSTIC_SCAN', 'INVOICE', 'EVIDENCE', 'TEXTUAL_EVIDENCE', 'DEMO');
CREATE TYPE "KnowledgeDocumentScope" AS ENUM ('PLATFORM', 'ORGANIZATION', 'VEHICLE');
CREATE TYPE "KnowledgeDocumentStatus" AS ENUM ('PROCESSING', 'READY', 'FAILED', 'ARCHIVED');
CREATE TYPE "AIMessageRole" AS ENUM ('USER', 'ASSISTANT', 'SYSTEM');
CREATE TYPE "AIProviderKind" AS ENUM ('DEEPSEEK', 'LOCAL_EVIDENCE');

ALTER TYPE "AuditAction" ADD VALUE 'KNOWLEDGE_INGESTED';
ALTER TYPE "AuditAction" ADD VALUE 'RAG_QUERY_REQUESTED';

CREATE TABLE "knowledge_documents" (
    "id" TEXT NOT NULL,
    "scope" "KnowledgeDocumentScope" NOT NULL,
    "sourceType" "KnowledgeDocumentSource" NOT NULL,
    "status" "KnowledgeDocumentStatus" NOT NULL DEFAULT 'PROCESSING',
    "title" VARCHAR(255) NOT NULL,
    "originalFileName" VARCHAR(255),
    "mimeType" VARCHAR(127) NOT NULL DEFAULT 'text/plain',
    "sourceEntityType" VARCHAR(80),
    "sourceEntityId" VARCHAR(64),
    "organizationId" TEXT,
    "vehicleId" TEXT,
    "uploadedByUserId" TEXT NOT NULL,
    "contentHash" VARCHAR(64) NOT NULL,
    "textLength" INTEGER NOT NULL,
    "extractionMethod" VARCHAR(80) NOT NULL,
    "injectionRisk" BOOLEAN NOT NULL DEFAULT false,
    "injectionSignals" JSONB,
    "metadata" JSONB,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "knowledge_documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "document_chunks" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "contentHash" VARCHAR(64) NOT NULL,
    "tokenEstimate" INTEGER NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "document_chunks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "document_embeddings" (
    "id" TEXT NOT NULL,
    "chunkId" TEXT NOT NULL,
    "model" VARCHAR(160) NOT NULL,
    "dimensions" INTEGER NOT NULL,
    "vector" JSONB NOT NULL,
    "vectorNorm" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "document_embeddings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_conversations" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT,
    "vehicleId" TEXT,
    "title" VARCHAR(160),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_messages" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" "AIMessageRole" NOT NULL,
    "content" TEXT NOT NULL,
    "provider" "AIProviderKind",
    "model" VARCHAR(160),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_query_logs" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT,
    "userId" TEXT NOT NULL,
    "organizationId" TEXT,
    "vehicleId" TEXT,
    "responseMessageId" TEXT,
    "provider" "AIProviderKind" NOT NULL,
    "model" VARCHAR(160),
    "questionHash" VARCHAR(64) NOT NULL,
    "retrievalCount" INTEGER NOT NULL DEFAULT 0,
    "filteredChunkCount" INTEGER NOT NULL DEFAULT 0,
    "latencyMs" INTEGER,
    "status" VARCHAR(32) NOT NULL,
    "errorCode" VARCHAR(80),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_query_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_response_sources" (
    "id" TEXT NOT NULL,
    "assistantMessageId" TEXT NOT NULL,
    "documentId" TEXT,
    "chunkId" TEXT,
    "sourceEntityType" VARCHAR(80),
    "sourceEntityId" VARCHAR(64),
    "citationKey" VARCHAR(24) NOT NULL,
    "rank" INTEGER NOT NULL,
    "score" DECIMAL(10,6),
    "quote" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ai_response_sources_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "knowledge_documents_scope_status_createdAt_idx" ON "knowledge_documents"("scope", "status", "createdAt");
CREATE INDEX "knowledge_documents_organizationId_status_idx" ON "knowledge_documents"("organizationId", "status");
CREATE INDEX "knowledge_documents_vehicleId_status_idx" ON "knowledge_documents"("vehicleId", "status");
CREATE INDEX "knowledge_documents_sourceEntityType_sourceEntityId_idx" ON "knowledge_documents"("sourceEntityType", "sourceEntityId");
CREATE UNIQUE INDEX "document_chunks_documentId_sequence_key" ON "document_chunks"("documentId", "sequence");
CREATE INDEX "document_chunks_documentId_sequence_idx" ON "document_chunks"("documentId", "sequence");
CREATE INDEX "document_chunks_content_fts_idx" ON "document_chunks" USING GIN (to_tsvector('simple', "content"));
CREATE UNIQUE INDEX "document_embeddings_chunkId_key" ON "document_embeddings"("chunkId");
CREATE INDEX "document_embeddings_model_dimensions_idx" ON "document_embeddings"("model", "dimensions");
CREATE INDEX "ai_conversations_userId_updatedAt_idx" ON "ai_conversations"("userId", "updatedAt");
CREATE INDEX "ai_conversations_vehicleId_updatedAt_idx" ON "ai_conversations"("vehicleId", "updatedAt");
CREATE INDEX "ai_conversations_organizationId_updatedAt_idx" ON "ai_conversations"("organizationId", "updatedAt");
CREATE INDEX "ai_messages_conversationId_createdAt_idx" ON "ai_messages"("conversationId", "createdAt");
CREATE INDEX "ai_query_logs_userId_createdAt_idx" ON "ai_query_logs"("userId", "createdAt");
CREATE INDEX "ai_query_logs_vehicleId_createdAt_idx" ON "ai_query_logs"("vehicleId", "createdAt");
CREATE INDEX "ai_query_logs_organizationId_createdAt_idx" ON "ai_query_logs"("organizationId", "createdAt");
CREATE INDEX "ai_response_sources_assistantMessageId_rank_idx" ON "ai_response_sources"("assistantMessageId", "rank");
CREATE INDEX "ai_response_sources_documentId_idx" ON "ai_response_sources"("documentId");
CREATE INDEX "ai_response_sources_chunkId_idx" ON "ai_response_sources"("chunkId");

ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "knowledge_documents" ADD CONSTRAINT "knowledge_documents_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "knowledge_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document_embeddings" ADD CONSTRAINT "document_embeddings_chunkId_fkey" FOREIGN KEY ("chunkId") REFERENCES "document_chunks"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ai_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_query_logs" ADD CONSTRAINT "ai_query_logs_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "ai_conversations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_query_logs" ADD CONSTRAINT "ai_query_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_query_logs" ADD CONSTRAINT "ai_query_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_query_logs" ADD CONSTRAINT "ai_query_logs_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_query_logs" ADD CONSTRAINT "ai_query_logs_responseMessageId_fkey" FOREIGN KEY ("responseMessageId") REFERENCES "ai_messages"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_response_sources" ADD CONSTRAINT "ai_response_sources_assistantMessageId_fkey" FOREIGN KEY ("assistantMessageId") REFERENCES "ai_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_response_sources" ADD CONSTRAINT "ai_response_sources_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "knowledge_documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_response_sources" ADD CONSTRAINT "ai_response_sources_chunkId_fkey" FOREIGN KEY ("chunkId") REFERENCES "document_chunks"("id") ON DELETE SET NULL ON UPDATE CASCADE;
