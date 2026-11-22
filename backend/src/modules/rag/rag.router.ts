import { Router } from "express";

import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { askKnowledge, askVehicleKnowledge, getConversation, getKnowledgeDocument, ingestKnowledgeDocument, listVehicleConversations } from "./rag.controller";
import { conversationIdSchema, documentIdSchema, ingestDocumentSchema, ragQuestionSchema, vehicleIdSchema, vehicleRagQuestionSchema } from "./rag.schemas";

export const ragRouter = Router();
export const vehicleRagRouter = Router();

ragRouter.use(authenticate);
ragRouter.post("/documents", validate(ingestDocumentSchema), ingestKnowledgeDocument);
ragRouter.get("/documents/:id", validate(documentIdSchema, "params"), getKnowledgeDocument);
ragRouter.post("/questions", validate(ragQuestionSchema), askKnowledge);
ragRouter.get("/conversations/:id", validate(conversationIdSchema, "params"), getConversation);

vehicleRagRouter.use(authenticate);
vehicleRagRouter.post("/:id/rag/questions", validate(vehicleIdSchema, "params"), validate(vehicleRagQuestionSchema), askVehicleKnowledge);
vehicleRagRouter.get("/:id/rag/conversations", validate(vehicleIdSchema, "params"), listVehicleConversations);
