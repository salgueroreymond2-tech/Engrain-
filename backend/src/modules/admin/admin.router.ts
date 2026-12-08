import { Router } from "express";
import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { getOverview, listOrganizationMembers, listOrganizations, listUsers, updateOrganization, updateOrganizationMember, updateUser } from "./admin.controller";
import { adminIdParamsSchema, adminListQuerySchema, adminMemberParamsSchema, adminOrganizationMemberUpdateSchema, adminOrganizationMembersQuerySchema, adminOrganizationQuerySchema, adminOrganizationUpdateSchema, adminUserUpdateSchema } from "./admin.schemas";

export const adminRouter = Router();
adminRouter.use(authenticate, authorize("SUPER_ADMIN"));
adminRouter.get("/overview", getOverview);
adminRouter.get("/users", validate(adminListQuerySchema, "query"), listUsers);
adminRouter.patch("/users/:id", validate(adminIdParamsSchema, "params"), validate(adminUserUpdateSchema), updateUser);
adminRouter.get("/organizations", validate(adminOrganizationQuerySchema, "query"), listOrganizations);
adminRouter.patch("/organizations/:id", validate(adminIdParamsSchema, "params"), validate(adminOrganizationUpdateSchema), updateOrganization);
adminRouter.get("/organizations/:id/members", validate(adminIdParamsSchema, "params"), validate(adminOrganizationMembersQuerySchema, "query"), listOrganizationMembers);
adminRouter.patch("/organizations/:id/members/:memberId", validate(adminMemberParamsSchema, "params"), validate(adminOrganizationMemberUpdateSchema), updateOrganizationMember);
