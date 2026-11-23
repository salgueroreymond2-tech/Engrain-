import { z } from "zod";

const normalizedText = (max: number) => z.string().trim().min(1).max(max);

export const catalogSourceSchema = z.object({
  id: normalizedText(80),
  type: z.enum(["OFFICIAL_REGISTRY", "MANUFACTURER", "OFFICIAL_IMPORTER", "COMMERCIAL_REFERENCE", "MANUAL_SUBMISSION"]),
  name: normalizedText(160),
  publisher: normalizedText(160),
  title: normalizedText(240),
  url: z.string().url().max(2048),
  accessedAt: z.string().datetime({ offset: true }),
  version: normalizedText(80),
  reusePermission: z.enum(["AUTHORIZED", "REFERENCE_ONLY", "UNKNOWN"]),
  licenseName: z.string().trim().max(160).optional(),
  licenseUrl: z.string().url().max(2048).optional(),
  notes: z.string().trim().max(4000).optional()
});

export const catalogImageSchema = z.object({
  url: z.string().url().max(2048),
  license: z.enum(["CC0", "CC_BY", "CC_BY_SA", "PUBLIC_DOMAIN", "AUTHORIZED"]),
  author: normalizedText(160),
  sourceUrl: z.string().url().max(2048),
  sourceId: normalizedText(80),
  licenseUrl: z.string().url().max(2048).optional(),
  isDefault: z.boolean().default(false)
}).superRefine((image, context) => {
  if (image.license !== "AUTHORIZED" && image.license !== "PUBLIC_DOMAIN" && !image.licenseUrl) {
    context.addIssue({ code: "custom", path: ["licenseUrl"], message: "La licencia declarada requiere un enlace verificable." });
  }
  if (image.license === "AUTHORIZED" && !image.licenseUrl) {
    context.addIssue({ code: "custom", path: ["licenseUrl"], message: "Las imágenes con licencia autorizada requieren evidencia de autorización." });
  }
});

export const catalogImportRowSchema = z.object({
  brandName: normalizedText(100),
  brandSlug: z.string().trim().min(1).max(120).optional(),
  brandAliases: z.array(normalizedText(120)).max(30).default([]),
  originCountryCode: z.string().trim().regex(/^[A-Z]{2}$/).optional(),
  modelName: normalizedText(120),
  modelAliases: z.array(normalizedText(120)).max(30).default([]),
  registralStyle: z.string().trim().max(160).optional(),
  segment: z.string().trim().max(80).optional(),
  bodyType: z.string().trim().max(80).optional(),
  marketStatus: z.enum(["CURRENT", "DISCONTINUED", "UNKNOWN"]).default("UNKNOWN"),
  generationName: z.string().trim().max(120).optional(),
  generationStartYear: z.number().int().min(1886).max(2100).optional(),
  generationEndYear: z.number().int().min(1886).max(2100).optional(),
  modelYear: z.number().int().min(1886).max(2100),
  yearKind: z.enum(["MODEL_YEAR", "REGISTRAL_YEAR", "SOURCE_REPORTED", "UNKNOWN"]).default("MODEL_YEAR"),
  trimName: z.string().trim().max(120).optional(),
  engineName: z.string().trim().max(120).optional(),
  displacementCc: z.number().int().positive().max(30000).optional(),
  displacementCcRaw: z.string().trim().max(40).optional(),
  fuelType: z.enum(["GASOLINE", "DIESEL", "HYBRID", "PLUGIN_HYBRID", "ELECTRIC", "LPG", "CNG", "HYDROGEN", "OTHER"]).optional(),
  fuelTypeRaw: z.string().trim().max(40).optional(),
  transmission: z.enum(["MANUAL", "AUTOMATIC", "CVT", "DCT", "SINGLE_SPEED", "OTHER"]).optional(),
  transmissionRaw: z.string().trim().max(80).optional(),
  drivetrain: z.enum(["FWD", "RWD", "AWD", "4WD", "OTHER"]).optional(),
  drivetrainRaw: z.string().trim().max(40).optional(),
  powerHp: z.number().positive().max(3000).optional(),
  sourceId: normalizedText(80),
  image: catalogImageSchema.optional()
}).superRefine((row, context) => {
  if (row.generationStartYear !== undefined && row.generationEndYear !== undefined && row.generationStartYear > row.generationEndYear) {
    context.addIssue({ code: "custom", path: ["generationEndYear"], message: "El fin de generación no puede preceder al inicio." });
  }
  if (row.generationStartYear !== undefined && row.modelYear < row.generationStartYear) {
    context.addIssue({ code: "custom", path: ["modelYear"], message: "El año modelo es anterior al inicio de la generación." });
  }
  if (row.generationEndYear !== undefined && row.modelYear > row.generationEndYear) {
    context.addIssue({ code: "custom", path: ["modelYear"], message: "El año modelo es posterior al fin de la generación." });
  }
});

export const catalogImportPayloadSchema = z.object({
  format: z.enum(["CSV", "JSON"]),
  importVersion: normalizedText(80),
  sources: z.array(catalogSourceSchema).min(1).max(100),
  rows: z.array(catalogImportRowSchema).min(1).max(5000)
});

const importRequestBase = {
  importVersion: normalizedText(80),
  sourceIds: z.array(normalizedText(80)).min(1).max(100).refine(ids => new Set(ids).size === ids.length, "Los sourceIds deben ser únicos.")
};

export const catalogImportRequestSchema = z.discriminatedUnion("format", [
  z.object({ format: z.literal("JSON"), ...importRequestBase, rows: z.array(catalogImportRowSchema).min(1).max(5000) }),
  z.object({ format: z.literal("CSV"), ...importRequestBase, content: z.string().min(1).max(5_000_000) })
]);

export const createCatalogSourceSchema = catalogSourceSchema.omit({ id: true, accessedAt: true }).extend({
  code: normalizedText(80),
  accessedAt: z.string().datetime({ offset: true }).optional()
});

export const listCatalogQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  year: z.coerce.number().int().min(1886).max(2100).optional(),
  brandId: z.string().cuid().optional(),
  marketStatus: z.enum(["CURRENT", "DISCONTINUED", "UNKNOWN"]).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(5000).default(0)
});

export const catalogModelIdParamsSchema = z.object({ id: z.string().cuid() });

export const createCatalogModelSchema = z.object({
  brandId: z.string().cuid(),
  sourceId: normalizedText(80),
  name: normalizedText(120),
  registralStyle: z.string().trim().max(160).optional(),
  segment: z.string().trim().max(80).optional(),
  bodyTypeCode: z.string().trim().min(1).max(80).optional(),
  marketStatus: z.enum(["CURRENT", "DISCONTINUED", "UNKNOWN"]).default("UNKNOWN"),
  aliases: z.array(normalizedText(140)).max(30).default([])
});

export const catalogReviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  reviewNote: z.string().trim().min(3).max(2000)
});

export const catalogVehicleLinkSchema = z.object({
  modelYearId: z.string().cuid(),
  trimId: z.string().cuid().optional()
});

export const catalogSearchQuerySchema = listCatalogQuerySchema.extend({ q: z.string().trim().min(1).max(120) });

export type CatalogSourceInput = z.infer<typeof catalogSourceSchema>;
export type CatalogImportRow = z.infer<typeof catalogImportRowSchema>;
export type CatalogImportPayload = z.infer<typeof catalogImportPayloadSchema>;
