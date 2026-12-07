CREATE TYPE "N8nWorkflowEventType" AS ENUM (
  'WORK_ORDER_STATUS_CHANGED',
  'PRIVACY_REQUEST_CREATED',
  'PRIVACY_REQUEST_REVIEWED'
);

CREATE TYPE "N8nWorkflowEventStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED');

CREATE TABLE "n8n_workflow_events" (
  "id" TEXT NOT NULL,
  "eventKey" VARCHAR(180) NOT NULL,
  "eventType" "N8nWorkflowEventType" NOT NULL,
  "entityId" VARCHAR(64) NOT NULL,
  "status" VARCHAR(40) NOT NULL,
  "deliveryStatus" "N8nWorkflowEventStatus" NOT NULL DEFAULT 'PENDING',
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMP(3),
  "lastErrorCode" VARCHAR(80),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "n8n_workflow_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "n8n_workflow_events_eventKey_key" ON "n8n_workflow_events"("eventKey");
CREATE INDEX "n8n_workflow_events_eventType_deliveryStatus_nextAttemptAt_idx" ON "n8n_workflow_events"("eventType", "deliveryStatus", "nextAttemptAt");
CREATE INDEX "n8n_workflow_events_entityId_eventType_createdAt_idx" ON "n8n_workflow_events"("entityId", "eventType", "createdAt");
