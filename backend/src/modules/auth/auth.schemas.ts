import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(128).refine((value) => Buffer.byteLength(value, "utf8") <= 72, "La contraseña no puede superar 72 bytes en UTF-8."),
  role: z.enum(["VEHICLE_OWNER", "WORKSHOP_ADMIN"]).default("VEHICLE_OWNER"),
  acceptedDocumentIds: z.array(z.string().cuid()).max(2).optional(),
  workshopName: z.string().trim().min(2).max(160).optional(),
  workshopInviteCode: z.string().trim().max(256).optional(),
  phone: z.string().trim().min(7).max(40).optional(),
  address: z.string().trim().min(4).max(2_000).optional()
}).superRefine((input, context) => {
  if (input.role === "WORKSHOP_ADMIN" && !input.workshopName) {
    context.addIssue({ code: "custom", path: ["workshopName"], message: "Workshop name is required." });
  }
  if (input.role === "WORKSHOP_ADMIN" && (input.workshopInviteCode?.length ?? 0) < 32) {
    context.addIssue({ code: "custom", path: ["workshopInviteCode"], message: "A valid workshop invitation code is required." });
  }
  if (input.role === "VEHICLE_OWNER" && (input.workshopName || input.workshopInviteCode || input.phone || input.address)) {
    context.addIssue({ code: "custom", path: ["role"], message: "Workshop details require a workshop account." });
  }
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128)
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).max(4_096)
});

export const passwordResetRequestSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase())
});

export const passwordResetCompleteSchema = z.object({
  token: z.string().min(40).max(256),
  password: z.string().min(8).max(128).refine((value) => Buffer.byteLength(value, "utf8") <= 72, "La contraseña no puede superar 72 bytes en UTF-8.")
});

export const sessionIdSchema = z.object({
  id: z.string().cuid()
});
