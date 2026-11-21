import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate";
import { validate } from "../../middlewares/validate";
import {
  createPassport,
  getPassport,
  revokePassport,
  getPassportQrCode,
  getPublicPassport,
} from "./passport.controller";
import { passportPublicRateLimit } from "./passport-public-rate-limit";
import {
  createPassportSchema,
  updatePassportSchema,
  passportIdSchema,
  publicTokenSchema,
} from "./passport.schemas";

export const passportRouter = Router();
export const publicPassportRouter = Router();

// Authenticated routes
passportRouter.use(authenticate);

passportRouter.post("/", validate(createPassportSchema), createPassport);
passportRouter.get("/:id", validate(passportIdSchema, "params"), getPassport);
passportRouter.get("/:id/qr", validate(passportIdSchema, "params"), getPassportQrCode);
passportRouter.patch(
  "/:id",
  validate(passportIdSchema, "params"),
  validate(updatePassportSchema),
  revokePassport // placeholder for update logic; replace with proper handler if needed
);
passportRouter.delete("/:id", validate(passportIdSchema, "params"), revokePassport);

// Public route (no auth)
publicPassportRouter.get(
  "/:publicToken",
  passportPublicRateLimit,
  validate(publicTokenSchema, "params"),
  getPublicPassport
);
