import { z } from "zod";

export const createWorkshopSchema = z.object({
  organizationId: z.string().cuid(),
  name: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(5).max(40).optional(),
  address: z.string().trim().min(5).max(2_000).optional()
});

export const workshopIdSchema = z.object({ id: z.string().cuid() });

const optionalNullableText = (max: number) => z.string().trim().max(max).nullable().optional();

export const updateWorkshopSchema = z.object({
  name: z.string().trim().min(2).max(160).optional(),
  taxId: optionalNullableText(64),
  phone: optionalNullableText(40),
  address: optionalNullableText(2_000)
}).strict().refine((input) => Object.values(input).some((value) => value !== undefined), {
  message: "At least one supported workshop profile field is required."
});

export const addWorkshopMemberSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase())
}).strict();
