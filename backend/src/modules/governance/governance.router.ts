import { Router } from "express";

import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { createHumanReview, listAuditLogs, listDataInventory, listDecisionLogs, listHumanReviews, listModels, listPolicies, listRisks, setModelApproval } from "./governance.controller";
import { governanceDecisionLogIdSchema, governanceListQuerySchema, governanceModelIdSchema, governanceSimpleListQuerySchema, humanReviewSchema, modelApprovalSchema } from "./governance.schemas";

export const governanceRouter = Router();

governanceRouter.use(authenticate, authorize("SUPER_ADMIN"));
governanceRouter.get("/models", listModels);
governanceRouter.post("/models/:id/approval", validate(governanceModelIdSchema, "params"), validate(modelApprovalSchema), setModelApproval);
governanceRouter.get("/decision-logs", validate(governanceListQuerySchema, "query"), listDecisionLogs);
governanceRouter.get("/human-reviews", validate(governanceSimpleListQuerySchema, "query"), listHumanReviews);
governanceRouter.post("/decision-logs/:id/human-reviews", validate(governanceDecisionLogIdSchema, "params"), validate(humanReviewSchema), createHumanReview);
governanceRouter.get("/risks", validate(governanceSimpleListQuerySchema, "query"), listRisks);
governanceRouter.get("/data-inventory", listDataInventory);
governanceRouter.get("/policies", listPolicies);
governanceRouter.get("/audit-logs", validate(governanceSimpleListQuerySchema, "query"), listAuditLogs);
