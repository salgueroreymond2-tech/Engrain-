import { Router } from "express";

import { authenticate, authorize } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import { addWorkshopMember, createWorkshop, getWorkshop, listAuthorizedVehicles, listMyWorkshops, listWorkshopMembers, updateWorkshop } from "./workshop.controller";
import { addWorkshopMemberSchema, createWorkshopSchema, updateWorkshopSchema, workshopIdSchema } from "./workshop.schemas";

export const workshopRouter = Router();

workshopRouter.use(authenticate);
workshopRouter.get("/", listMyWorkshops);
workshopRouter.post("/", validate(createWorkshopSchema), createWorkshop);
workshopRouter.get("/:id/members", validate(workshopIdSchema, "params"), listWorkshopMembers);
workshopRouter.post("/:id/members", authorize("WORKSHOP_ADMIN", "SUPER_ADMIN"), validate(workshopIdSchema, "params"), validate(addWorkshopMemberSchema), addWorkshopMember);
workshopRouter.patch("/:id", authorize("WORKSHOP_ADMIN", "SUPER_ADMIN"), validate(workshopIdSchema, "params"), validate(updateWorkshopSchema), updateWorkshop);
workshopRouter.get("/:id", validate(workshopIdSchema, "params"), getWorkshop);
workshopRouter.get("/:id/vehicles", validate(workshopIdSchema, "params"), listAuthorizedVehicles);
