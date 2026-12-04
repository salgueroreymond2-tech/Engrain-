import type { UserRole } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import { authorizedVehicle } from "../vehicles/vehicle.service";
import { mayManageVehicle } from "../vehicles/vehicle-access.policy";
import { normalizeCatalogName } from "./catalog-import.validation";
import type { z } from "zod";
import {
  catalogReviewSchema,
  catalogVehicleLinkSchema,
  createCatalogModelSchema,
  listCatalogQuerySchema,
  catalogSearchQuerySchema
} from "./catalog-import.schemas";

type Actor = { id: string; role: UserRole };
type ListQuery = z.infer<typeof listCatalogQuerySchema>;

const publicModelWhere = { status: "ACTIVE" as const, brand: { status: "ACTIVE" as const } };
const missingModelError = () => new AppError(404, "CATALOG_MODEL_NOT_FOUND", "The requested vehicle catalog model does not exist.");

export const catalogService = {
  async listBrands(query: ListQuery) {
    const normalized = query.q ? normalizeCatalogName(query.q) : undefined;
    const where = {
      status: "ACTIVE" as const,
      ...(normalized ? { OR: [
        { normalizedName: { contains: normalized } },
        { name: { contains: query.q, mode: "insensitive" as const } },
        { aliases: { some: { normalizedName: { contains: normalized } } } }
      ] } : {})
    };
    const [brands, total] = await Promise.all([
      prisma.vehicleCatalogBrand.findMany({
        where, take: query.limit, skip: query.offset, orderBy: { name: "asc" },
        include: { _count: { select: { models: { where: { status: "ACTIVE" } } } } }
      }),
      prisma.vehicleCatalogBrand.count({ where })
    ]);
    return { brands: brands.map(({ _count, ...brand }) => ({ ...brand, modelCount: _count.models })), total, limit: query.limit, offset: query.offset };
  },

  async listModelsByBrand(brandId: string, query: ListQuery) {
    const brand = await prisma.vehicleCatalogBrand.findFirst({ where: { id: brandId, status: "ACTIVE" }, select: { id: true } });
    if (!brand) throw new AppError(404, "CATALOG_BRAND_NOT_FOUND", "The requested vehicle catalog brand does not exist.");
    const normalized = query.q ? normalizeCatalogName(query.q) : undefined;
    const where = {
      brandId,
      ...publicModelWhere,
      ...(query.marketStatus ? { marketStatus: query.marketStatus } : {}),
      ...(query.year ? { modelYears: { some: { year: query.year, status: "ACTIVE" as const } } } : {}),
      ...(normalized ? { OR: [
        { normalizedName: { contains: normalized } },
        { name: { contains: query.q, mode: "insensitive" as const } },
        { normalizedStyle: { contains: normalized } },
        { aliases: { some: { normalizedName: { contains: normalized } } } }
      ] } : {})
    };
    const [models, total] = await Promise.all([
      prisma.vehicleCatalogModel.findMany({
        where, take: query.limit, skip: query.offset, orderBy: { name: "asc" },
        include: { bodyType: true, modelYears: { where: { status: "ACTIVE" }, orderBy: { year: "desc" }, select: { id: true, year: true, yearKind: true } } }
      }),
      prisma.vehicleCatalogModel.count({ where })
    ]);
    return { models, total, limit: query.limit, offset: query.offset };
  },

  async getModel(id: string) {
    const model = await prisma.vehicleCatalogModel.findFirst({
      where: { id, ...publicModelWhere },
      include: {
        brand: true,
        bodyType: true,
        aliases: { orderBy: { name: "asc" } },
        generations: { where: { status: "ACTIVE" }, orderBy: { startYear: "asc" }, include: { modelYears: { where: { status: "ACTIVE" }, orderBy: { year: "desc" }, select: { id: true, year: true, yearKind: true } } } },
        modelYears: { where: { status: "ACTIVE" }, orderBy: { year: "desc" }, select: { id: true, year: true, yearKind: true, generationId: true } }
      }
    });
    if (!model) throw missingModelError();
    return model;
  },

  async listYears(modelId: string) {
    const model = await prisma.vehicleCatalogModel.findFirst({ where: { id: modelId, ...publicModelWhere }, select: { id: true } });
    if (!model) throw missingModelError();
    return prisma.vehicleModelYear.findMany({
      where: { modelId, status: "ACTIVE" }, orderBy: { year: "desc" },
      include: { generation: { select: { id: true, name: true, startYear: true, endYear: true } }, _count: { select: { trims: { where: { status: "ACTIVE" } } } } }
    });
  },

  async listTrims(modelId: string, year?: number) {
    const model = await prisma.vehicleCatalogModel.findFirst({ where: { id: modelId, ...publicModelWhere }, select: { id: true } });
    if (!model) throw missingModelError();
    return prisma.vehicleTrim.findMany({
      where: {
        modelId, status: "ACTIVE", modelYear: { status: "ACTIVE", ...(year ? { year } : {}) }
      },
      orderBy: [{ modelYear: { year: "desc" } }, { name: "asc" }],
      include: { modelYear: { select: { id: true, year: true, yearKind: true } }, fuelType: true, bodyType: true, specifications: { orderBy: { key: "asc" } } }
    });
  },

  async search(rawQuery: unknown) {
    const parsed = catalogSearchQuerySchema.safeParse(rawQuery);
    if (!parsed.success) throw new AppError(422, "VALIDATION_ERROR", "Catalog search query is invalid.", parsed.error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })));
    const query = parsed.data;
    const normalized = normalizeCatalogName(query.q);
    const where = {
      ...publicModelWhere,
      ...(query.brandId ? { brandId: query.brandId } : {}),
      ...(query.marketStatus ? { marketStatus: query.marketStatus } : {}),
      ...(query.year ? { modelYears: { some: { year: query.year, status: "ACTIVE" as const } } } : {}),
      OR: [
        { normalizedName: { contains: normalized } }, { name: { contains: query.q, mode: "insensitive" as const } },
        { normalizedStyle: { contains: normalized } }, { aliases: { some: { normalizedName: { contains: normalized } } } },
        { brand: { normalizedName: { contains: normalized } } }, { brand: { name: { contains: query.q, mode: "insensitive" as const } } },
        { brand: { aliases: { some: { normalizedName: { contains: normalized } } } } }
      ]
    };
    const candidates = await prisma.vehicleCatalogModel.findMany({
      where, take: 200,
      include: {
        brand: { include: { aliases: true } }, aliases: true, bodyType: true,
        modelYears: { where: { status: "ACTIVE", ...(query.year ? { year: query.year } : {}) }, orderBy: { year: "desc" }, take: 5, select: { id: true, year: true, yearKind: true } }
      }
    });
    const scored = candidates.map(model => {
      const brandNames = [model.brand.name, ...model.brand.aliases.map(alias => alias.name)].map(normalizeCatalogName);
      const modelNames = [model.name, model.registralStyle ?? "", ...model.aliases.map(alias => alias.name)].map(normalizeCatalogName);
      const joined = `${normalizeCatalogName(model.brand.name)} ${normalizeCatalogName(model.name)}`;
      const brandExact = brandNames.includes(normalized);
      const modelExact = modelNames.includes(normalized);
      const exactJoined = joined === normalized;
      const tokenMatch = normalized.split(" ").filter(Boolean).every(token => `${joined} ${modelNames.join(" ")}`.includes(token));
      const substringMatch = brandNames.some(name => name.includes(normalized)) || modelNames.some(name => name.includes(normalized)) || joined.includes(normalized);
      const score = exactJoined || (brandExact && modelExact) ? 100 : modelExact ? 92 : substringMatch ? 82 : tokenMatch ? 68 : 0;
      return { model, score, match: exactJoined ? "BRAND_AND_MODEL" : modelExact ? "MODEL_OR_ALIAS" : "PARTIAL" };
    }).filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.model.name.localeCompare(b.model.name));
    const total = scored.length;
    const page = scored.slice(query.offset, query.offset + query.limit);
    return { results: page.map(({ model, score, match }) => ({ ...model, matchScore: score, matchType: match })), total, limit: query.limit, offset: query.offset, hasMore: query.offset + page.length < total };
  },

  async getVehicleSpecifications(trimId: string) {
    const trim = await prisma.vehicleTrim.findFirst({
      where: { id: trimId, status: "ACTIVE", modelYear: { status: "ACTIVE" }, model: { status: "ACTIVE", brand: { status: "ACTIVE" } } },
      include: { model: { include: { brand: true } }, modelYear: { select: { id: true, year: true, yearKind: true } }, generation: { select: { id: true, name: true } }, fuelType: true, bodyType: true, specifications: { orderBy: { key: "asc" }, include: { source: { select: { code: true, name: true, url: true, version: true } } } }, source: { select: { code: true, name: true, url: true, version: true } } }
    });
    if (trim) return { catalogVehicleType: "TRIM" as const, trim };
    const modelYear = await prisma.vehicleModelYear.findFirst({
      where: { id: trimId, status: "ACTIVE", model: { status: "ACTIVE", brand: { status: "ACTIVE" } } },
      include: {
        model: { include: { brand: true } }, generation: { select: { id: true, name: true } },
        specifications: { orderBy: { key: "asc" }, include: { source: { select: { code: true, name: true, url: true, version: true } } } },
        source: { select: { code: true, name: true, url: true, version: true } }
      }
    });
    if (!modelYear) throw new AppError(404, "CATALOG_VEHICLE_NOT_FOUND", "The requested catalog model year or trim does not exist.");
    return { catalogVehicleType: "MODEL_YEAR" as const, modelYear };
  },

  async getVehicleImages(catalogVehicleId: string) {
    const trim = await prisma.vehicleTrim.findFirst({ where: { id: catalogVehicleId, status: "ACTIVE", modelYear: { status: "ACTIVE" }, model: { status: "ACTIVE", brand: { status: "ACTIVE" } } }, select: { id: true, modelId: true, modelYearId: true } });
    const modelYear = trim ? undefined : await prisma.vehicleModelYear.findFirst({ where: { id: catalogVehicleId, status: "ACTIVE", model: { status: "ACTIVE", brand: { status: "ACTIVE" } } }, select: { id: true, modelId: true } });
    const vehicleModelId = trim?.modelId ?? modelYear?.modelId;
    const modelYearId = trim?.modelYearId ?? modelYear?.id;
    if (!vehicleModelId || !modelYearId) throw new AppError(404, "CATALOG_VEHICLE_NOT_FOUND", "The requested catalog model year or trim does not exist.");
    return prisma.vehicleImage.findMany({
      where: { modelId: vehicleModelId, status: "ACTIVE", license: { not: "UNKNOWN" }, OR: [
        ...(trim ? [{ trimId: trim.id }] : []), { trimId: null, modelYearId }, { trimId: null, modelYearId: null }
      ] },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      select: { id: true, url: true, license: true, author: true, sourceUrl: true, licenseUrl: true, isDefault: true, generationId: true, modelYearId: true, trimId: true }
    });
  },

  async createManualModel(actor: Actor, rawInput: unknown, requestId?: string) {
    const parsed = createCatalogModelSchema.safeParse(rawInput);
    if (!parsed.success) throw new AppError(422, "VALIDATION_ERROR", "The catalog model submission is invalid.", parsed.error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })));
    const input = parsed.data;
    const [brand, source] = await Promise.all([
      prisma.vehicleCatalogBrand.findFirst({ where: { id: input.brandId, status: "ACTIVE" }, select: { id: true } }),
      prisma.vehicleCatalogSource.findFirst({ where: { code: input.sourceId, isActive: true }, select: { id: true, code: true } })
    ]);
    if (!brand) throw new AppError(404, "CATALOG_BRAND_NOT_FOUND", "An active catalog brand is required.");
    if (!source) throw new AppError(404, "CATALOG_SOURCE_NOT_FOUND", "An active source must be identified for review.");
    const normalizedName = normalizeCatalogName(input.name);
    const duplicate = await prisma.vehicleCatalogModel.findUnique({ where: { brandId_normalizedName: { brandId: brand.id, normalizedName } }, select: { id: true } });
    if (duplicate) throw new AppError(409, "CATALOG_MODEL_EXISTS", "A model with this normalized name already exists for the brand.");
    let bodyTypeId: string | undefined;
    if (input.bodyTypeCode) {
      const body = await prisma.vehicleBodyType.findUnique({ where: { code: input.bodyTypeCode.toUpperCase().replace(/[^A-Z0-9]+/g, "_") } });
      if (!body) throw new AppError(422, "CATALOG_BODY_TYPE_NOT_FOUND", "The selected body type is not registered.");
      bodyTypeId = body.id;
    }
    const model = await prisma.vehicleCatalogModel.create({
      data: {
        brandId: brand.id, sourceId: source.id, name: input.name, normalizedName,
        registralStyle: input.registralStyle, normalizedStyle: input.registralStyle ? normalizeCatalogName(input.registralStyle) : undefined,
        segment: input.segment, bodyTypeId, marketStatus: input.marketStatus, status: "PENDING_REVIEW", createdByUserId: actor.id,
        aliases: { create: input.aliases.map(name => ({ name, normalizedName: normalizeCatalogName(name), brandId: brand.id, sourceId: source.id })) }
      }, include: { brand: true, aliases: true, source: { select: { code: true, name: true } } }
    });
    await writeAudit({ actorUserId: actor.id, action: "CREATE", entityType: "VehicleCatalogModel", entityId: model.id, requestId, metadata: { status: model.status, sourceId: source.code } });
    return model;
  },

  async reviewManualModel(actor: Actor, id: string, rawInput: unknown, requestId?: string) {
    const parsed = catalogReviewSchema.safeParse(rawInput);
    if (!parsed.success) throw new AppError(422, "VALIDATION_ERROR", "The catalog review is invalid.", parsed.error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })));
    const existing = await prisma.vehicleCatalogModel.findUnique({ where: { id }, select: { id: true, status: true, createdByUserId: true } });
    if (!existing) throw missingModelError();
    if (existing.status !== "PENDING_REVIEW") throw new AppError(409, "CATALOG_REVIEW_NOT_PENDING", "Only a pending catalog model can be reviewed.");
    if (existing.createdByUserId === actor.id) throw new AppError(403, "CATALOG_REVIEW_SEPARATION_REQUIRED", "The person who submitted a model cannot approve or reject that same submission.");
    const reviewedAt = new Date();
    const model = await prisma.vehicleCatalogModel.update({
      where: { id },
      data: { status: parsed.data.decision === "APPROVED" ? "ACTIVE" : "REJECTED", reviewedAt, reviewedByUserId: actor.id, reviewNote: parsed.data.reviewNote }
    });
    await writeAudit({ actorUserId: actor.id, action: "CATALOG_REVIEWED", entityType: "VehicleCatalogModel", entityId: id, requestId, metadata: { decision: parsed.data.decision } });
    return model;
  },

  async matchRegisteredVehicle(vehicleId: string, actor: Actor) {
    const { vehicle } = await authorizedVehicle(vehicleId, actor);
    const normalizedBrand = normalizeCatalogName(vehicle.make);
    const normalizedModel = normalizeCatalogName(vehicle.model);
    const brands = await prisma.vehicleCatalogBrand.findMany({
      where: { status: "ACTIVE", OR: [
        { normalizedName: { contains: normalizedBrand } },
        { aliases: { some: { normalizedName: { contains: normalizedBrand } } } }
      ] },
      take: 15,
      include: { aliases: true }
    });
    const candidates = await prisma.vehicleCatalogModel.findMany({
      where: {
        brandId: { in: brands.map(brand => brand.id) }, ...publicModelWhere,
        OR: [
          { normalizedName: { contains: normalizedModel } },
          { normalizedStyle: { contains: normalizedModel } },
          { aliases: { some: { normalizedName: { contains: normalizedModel } } } }
        ]
      },
      take: 50,
      include: { brand: { include: { aliases: true } }, aliases: true, modelYears: { where: { status: "ACTIVE", year: vehicle.year, yearKind: "MODEL_YEAR" }, select: { id: true, year: true, yearKind: true } } }
    });
    const matches = candidates.map(model => {
      const brandValues = [model.brand.name, ...model.brand.aliases.map(alias => alias.name)].map(normalizeCatalogName);
      const modelValues = [model.name, model.registralStyle ?? "", ...model.aliases.map(alias => alias.name)].map(normalizeCatalogName);
      const brandExact = brandValues.includes(normalizedBrand);
      const modelExact = modelValues.includes(normalizedModel);
      const hasYear = model.modelYears.length > 0;
      const matchScore = (brandExact ? 35 : 15) + (modelExact ? 45 : 20) + (hasYear ? 20 : 0);
      return {
        brand: { id: model.brand.id, name: model.brand.name },
        model: { id: model.id, name: model.name, registralStyle: model.registralStyle },
        modelYears: model.modelYears,
        matchScore,
        confidenceLabel: matchScore >= 100 ? "EXACT_CATALOG_NAME_AND_YEAR" : matchScore >= 80 ? "LIKELY_REQUIRES_CONFIRMATION" : "LOW_CONFIDENCE",
        autoAssigned: false,
        requiresHumanConfirmation: true
      };
    }).filter(match => match.matchScore > 20).sort((a, b) => b.matchScore - a.matchScore).slice(0, 10);
    return { vehicleId: vehicle.id, vinMasked: vehicle.vin ? `${vehicle.vin.slice(0, 3)}**********${vehicle.vin.slice(-4)}` : null, year: vehicle.year, matches, canRequestCatalogEntry: matches.length === 0 || matches.every(match => match.confidenceLabel === "LOW_CONFIDENCE") };
  },

  async linkRegisteredVehicle(vehicleId: string, actor: Actor, rawInput: unknown, requestId?: string) {
    const parsed = catalogVehicleLinkSchema.safeParse(rawInput);
    if (!parsed.success) throw new AppError(422, "VALIDATION_ERROR", "The catalog vehicle link is invalid.", parsed.error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })));
    const { vehicle, access } = await authorizedVehicle(vehicleId, actor);
    if (!mayManageVehicle(access)) throw new AppError(403, "FORBIDDEN", "MANAGE access is required to link a vehicle to the catalog.");
    const modelYear = await prisma.vehicleModelYear.findFirst({
      where: { id: parsed.data.modelYearId, status: "ACTIVE", model: { status: "ACTIVE", brand: { status: "ACTIVE" } } },
      include: { model: { include: { brand: true } } }
    });
    if (!modelYear) throw new AppError(404, "CATALOG_MODEL_YEAR_NOT_FOUND", "The selected catalog model year is not available.");
    if (modelYear.yearKind !== "MODEL_YEAR") throw new AppError(422, "CATALOG_YEAR_SEMANTICS_UNCONFIRMED", "Only a confirmed model year can be linked to a registered vehicle.");
    if (modelYear.year !== vehicle.year) throw new AppError(422, "CATALOG_YEAR_MISMATCH", "The catalog year must match the vehicle's registered model year.");
    let trimId: string | undefined;
    if (parsed.data.trimId) {
      const trim = await prisma.vehicleTrim.findFirst({ where: { id: parsed.data.trimId, modelYearId: modelYear.id, status: "ACTIVE" }, select: { id: true } });
      if (!trim) throw new AppError(422, "CATALOG_TRIM_MISMATCH", "The selected trim does not belong to the selected model year.");
      trimId = trim.id;
    }
    const linkedAt = new Date();
    const updated = await prisma.vehicle.update({
      where: { id: vehicle.id },
      data: { catalogModelYearId: modelYear.id, catalogTrimId: trimId, catalogMatchStatus: "CONFIRMED", catalogLinkedAt: linkedAt, catalogLinkedById: actor.id },
      include: { catalogModelYear: { include: { model: { include: { brand: true } }, generation: true } }, catalogTrim: { include: { fuelType: true, bodyType: true } } }
    });
    await writeAudit({ actorUserId: actor.id, vehicleId: vehicle.id, action: "CATALOG_VEHICLE_LINKED", entityType: "Vehicle", entityId: vehicle.id, requestId, metadata: { modelYearId: modelYear.id, trimId, matchWasExplicitlyConfirmed: true } });
    return updated;
  }
};
