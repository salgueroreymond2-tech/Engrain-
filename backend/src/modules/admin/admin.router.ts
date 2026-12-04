import { Router } from "express";
import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { getOverview, listOrganizations, listUsers } from "./admin.controller";
import { adminListQuerySchema, adminOrganizationQuerySchema } from "./admin.schemas";

export const adminRouter = Router();
adminRouter.use(authenticate, authorize("SUPER_ADMIN"));
adminRouter.get("/overview", getOverview);
adminRouter.get("/users", validate(adminListQuerySchema, "query"), listUsers);
adminRouter.get("/organizations", validate(adminOrganizationQuerySchema, "query"), listOrganizations);
