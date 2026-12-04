import { Router } from "express";
import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import {
  listMaintenances,
  createMaintenance,
  getMaintenance,
  updateMaintenance,
  deleteMaintenance,
  notifyMaintenanceReminder,
} from "./maintenance.controller";
import {
  maintenanceIdSchema,
  createMaintenanceSchema,
  updateMaintenanceSchema,
  listMaintenancesQuerySchema,
} from "./maintenance.schemas";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  authorize("VEHICLE_OWNER", "MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(listMaintenancesQuerySchema, "query"),
  listMaintenances
);
router.post(
  "/:id/reminder-notification",
  authorize("VEHICLE_OWNER"),
  validate(maintenanceIdSchema, "params"),
  notifyMaintenanceReminder
);
router.post(
  "/",
  authorize("VEHICLE_OWNER", "MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(createMaintenanceSchema),
  createMaintenance
);
router.get(
  "/:id",
  authorize("VEHICLE_OWNER", "MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(maintenanceIdSchema, "params"),
  getMaintenance
);
router.patch(
  "/:id",
  authorize("VEHICLE_OWNER", "MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(maintenanceIdSchema, "params"),
  validate(updateMaintenanceSchema),
  updateMaintenance
);
router.delete(
  "/:id",
  authorize("VEHICLE_OWNER", "MECHANIC", "WORKSHOP_ADMIN", "SUPER_ADMIN"),
  validate(maintenanceIdSchema, "params"),
  deleteMaintenance
);

export const maintenanceRouter = router;
