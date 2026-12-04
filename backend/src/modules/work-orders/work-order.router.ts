// Work Order router
import express, { Router } from "express";
import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import {
  listWorkOrders,
  createWorkOrder,
  getWorkOrder,
  updateWorkOrder,
  uploadWorkOrderEvidence,
  previewReception,
} from "./work-order.controller";
import {
  createWorkOrderSchema,
  updateWorkOrderSchema,
  workOrderIdSchema,
  listWorkOrdersQuerySchema,
  receptionPreviewSchema,
} from "./work-order.schemas";

const router = Router();
router.use(authenticate);

router.post("/reception-preview", authorize("MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"), validate(receptionPreviewSchema), previewReception);

// List only work orders within the caller's vehicle or workshop access scope.
router.get(
  "/",
  authorize("VEHICLE_OWNER", "MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(listWorkOrdersQuerySchema, "query"),
  listWorkOrders
);

router.post(
  "/:id/evidences",
  authorize("MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(workOrderIdSchema, "params"),
  express.raw({ type: "application/octet-stream", limit: "10mb" }),
  uploadWorkOrderEvidence
);

router.post(
  "/",
  authorize("MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(createWorkOrderSchema),
  createWorkOrder
);

router.get(
  "/:id",
  authorize("VEHICLE_OWNER", "MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(workOrderIdSchema, "params"),
  getWorkOrder
);

router.patch(
  "/:id",
  authorize("MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(workOrderIdSchema, "params"),
  validate(updateWorkOrderSchema),
  updateWorkOrder
);

export const workOrderRouter = router;
