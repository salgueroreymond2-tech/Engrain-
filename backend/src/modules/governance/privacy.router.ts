import { Router } from "express";

import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { acknowledgePrivacyAccessExport, createPrivacyDocumentDraft, createPrivacyRequest, discardPrivacyDocumentDraft, downloadPrivacyAccessExport, getDeletionImpact, listAdminPrivacyDocuments, listAdminPrivacyRequests, listMyPrivacyRequests, listPrivacyConsents, listPublishedPrivacyDocuments, publishPrivacyDocument, reviewPrivacyRequest, setPrivacyConsent } from "./privacy.controller";
import { acknowledgePrivacyExportSchema, createPrivacyConsentSchema, createPrivacyRequestSchema, createPrivacyDocumentSchema, privacyDocumentIdSchema, privacyRequestIdSchema, privacyRequestListSchema, publishPrivacyDocumentSchema, reviewPrivacyRequestSchema } from "./privacy.schemas";

export const privacyRouter = Router();

privacyRouter.get("/documents", listPublishedPrivacyDocuments);
privacyRouter.get("/me/consents", authenticate, listPrivacyConsents);
privacyRouter.post("/me/consents", authenticate, validate(createPrivacyConsentSchema), setPrivacyConsent);
privacyRouter.get("/me/requests", authenticate, listMyPrivacyRequests);
privacyRouter.get("/me/requests/:id/export", authenticate, validate(privacyRequestIdSchema, "params"), downloadPrivacyAccessExport);
privacyRouter.post("/me/requests/:id/acknowledge-export", authenticate, validate(privacyRequestIdSchema, "params"), validate(acknowledgePrivacyExportSchema), acknowledgePrivacyAccessExport);
privacyRouter.post("/me/requests", authenticate, validate(createPrivacyRequestSchema), createPrivacyRequest);

privacyRouter.use("/admin", authenticate, authorize("SUPER_ADMIN"));
privacyRouter.get("/admin/documents", listAdminPrivacyDocuments);
privacyRouter.post("/admin/documents", validate(createPrivacyDocumentSchema), createPrivacyDocumentDraft);
privacyRouter.delete("/admin/documents/:id", validate(privacyDocumentIdSchema, "params"), discardPrivacyDocumentDraft);
privacyRouter.post("/admin/documents/:id/publish", validate(privacyDocumentIdSchema, "params"), validate(publishPrivacyDocumentSchema), publishPrivacyDocument);
privacyRouter.get("/admin/requests", validate(privacyRequestListSchema, "query"), listAdminPrivacyRequests);
privacyRouter.get("/admin/requests/:id/deletion-impact", validate(privacyRequestIdSchema, "params"), getDeletionImpact);
privacyRouter.post("/admin/requests/:id/review", validate(privacyRequestIdSchema, "params"), validate(reviewPrivacyRequestSchema), reviewPrivacyRequest);
