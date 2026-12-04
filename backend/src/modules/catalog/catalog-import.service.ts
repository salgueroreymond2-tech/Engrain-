import { createHash } from "node:crypto";
import type { Prisma, UserRole } from "../../generated/prisma/client";

import { prisma } from "../../lib/prisma";
import { AppError } from "../../shared/errors/app-error";
import { writeAudit } from "../../shared/services/audit.service";
import {
  catalogImportRowSchema,
  catalogImportRequestSchema,
  catalogSourceSchema,
  type CatalogImportPayload,
  type CatalogImportRow,
  type CatalogSourceInput
} from "./catalog-import.schemas";
import { CatalogCsvError, parseCatalogCsv, validateCatalogImport, type CatalogImportIssue } from "./catalog-import.validation";

type Actor = { id: string; role: UserRole };

const splitAliases = (value?: string) => value ? value.split(/[|;]/).map(part => part.trim()).filter(Boolean) : [];
const optionalNumber = (value?: string) => value === undefined || value.trim() === "" ? undefined : Number(value.trim());
const optionalText = (value?: string) => value?.trim() || undefined;
const slugify = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const enumKey = (value?: string) => value?.trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, "_");

const fuelMap: Record<string, CatalogImportRow["fuelType"]> = {
  GAS: "GASOLINE", GASOLINA: "GASOLINE", GASOLINE: "GASOLINE", PETROL: "GASOLINE",
  DIE: "DIESEL", DIESEL: "DIESEL",
  ELE: "ELECTRIC", ELECTRICO: "ELECTRIC", ELECTRICA: "ELECTRIC", ELECTRIC: "ELECTRIC", EV: "ELECTRIC",
  HYB: "HYBRID", HEV: "HYBRID", HYBRID: "HYBRID", HIBRIDO: "HYBRID", HIBRIDA: "HYBRID",
  PHEV: "PLUGIN_HYBRID", PLUGIN_HYBRID: "PLUGIN_HYBRID", HIBRIDO_ENCHUFABLE: "PLUGIN_HYBRID",
  LPG: "LPG", GLP: "LPG", CNG: "CNG", GNV: "CNG", HIDROGENO: "HYDROGEN", HYDROGEN: "HYDROGEN"
};
const transmissionMap: Record<string, CatalogImportRow["transmission"]> = {
  MANUAL: "MANUAL", AUTOMATICA: "AUTOMATIC", AUTOMATICO: "AUTOMATIC", AUTOMATIC: "AUTOMATIC", AUTO: "AUTOMATIC",
  CVT: "CVT", DCT: "DCT", DSG: "DCT", SINGLE_SPEED: "SINGLE_SPEED", UNA_VELOCIDAD: "SINGLE_SPEED", OTHER: "OTHER", OTRA: "OTHER"
};
const drivetrainMap: Record<string, CatalogImportRow["drivetrain"]> = {
  FWD: "FWD", DELANTERA: "FWD", RWD: "RWD", TRASERA: "RWD", AWD: "AWD", FOUR_WD: "4WD", "4WD": "4WD", "4X4": "4WD", "4X2": "OTHER", OTHER: "OTHER"
};

function csvRowToCatalogRow(record: Record<string, string>, rowNumber: number, defaultSourceId?: string): CatalogImportRow {
  const byNormalizedHeader = new Map(Object.entries(record).map(([key, value]) => [key.toLowerCase().replace(/[^a-z0-9]/g, ""), value]));
  const headerAliases: Record<string, string[]> = {
    brandName: ["marca", "brand"], modelName: ["model", "estilo", "commercialmodel"], registralStyle: ["estilo", "registralstyle"],
    modelYear: ["anno", "ano", "year"], displacementCc: ["cc", "cilindrada", "c c"], bodyType: ["carroc", "carroceria", "body"],
    fuelType: ["comb", "combustible", "fuel"], drivetrain: ["tracc", "traccion", "drive"], transmission: ["transmision", "gearbox"],
    trimName: ["trim", "version"], sourceId: ["source", "sourcecode"]
  };
  const normalized = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
  const read = (name: string) => {
    const direct = byNormalizedHeader.get(normalized(name));
    if (direct !== undefined) return direct;
    return headerAliases[name]?.map(normalized).map(alias => byNormalizedHeader.get(alias)).find(value => value !== undefined);
  };
  const fuelRaw = optionalText(read("fuelType"));
  const transmissionRaw = optionalText(read("transmission"));
  const drivetrainRaw = optionalText(read("drivetrain"));
  const displacementCcRaw = optionalText(read("displacementCc"));
  const displacementValue = optionalNumber(displacementCcRaw);
  const imageUrl = optionalText(read("imageUrl"));
  const image = imageUrl ? {
    url: imageUrl,
    license: enumKey(read("imageLicense")) ?? "UNKNOWN",
    author: optionalText(read("imageAuthor")) ?? "",
    sourceUrl: optionalText(read("imageSourceUrl")) ?? "",
    sourceId: optionalText(read("imageSourceId")) ?? optionalText(read("sourceId")) ?? "",
    licenseUrl: optionalText(read("imageLicenseUrl")),
    isDefault: ["true", "1", "yes", "si", "sí"].includes((read("imageIsDefault") ?? "false").trim().toLowerCase())
  } : undefined;

  const parsed = catalogImportRowSchema.safeParse({
    brandName: read("brandName") ?? "",
    brandSlug: optionalText(read("brandSlug")),
    brandAliases: splitAliases(read("brandAliases")),
    originCountryCode: optionalText(read("originCountryCode"))?.toUpperCase(),
    modelName: read("modelName") ?? read("registralStyle") ?? "",
    modelAliases: splitAliases(read("modelAliases")),
    registralStyle: optionalText(read("registralStyle")),
    segment: optionalText(read("segment")),
    bodyType: optionalText(read("bodyType")),
    marketStatus: (enumKey(read("marketStatus")) ?? "UNKNOWN") as CatalogImportRow["marketStatus"],
    generationName: optionalText(read("generationName")),
    generationStartYear: optionalNumber(read("generationStartYear")),
    generationEndYear: optionalNumber(read("generationEndYear")),
    modelYear: Number(read("modelYear")),
    yearKind: (enumKey(read("yearKind")) as CatalogImportRow["yearKind"] | undefined) ?? (byNormalizedHeader.has("anno") || byNormalizedHeader.has("ano") ? "SOURCE_REPORTED" : "MODEL_YEAR"),
    trimName: optionalText(read("trimName")),
    engineName: optionalText(read("engineName")),
    displacementCc: displacementValue !== undefined && Number.isInteger(displacementValue) && displacementValue > 0 ? displacementValue : undefined,
    displacementCcRaw,
    fuelType: fuelRaw ? fuelMap[enumKey(fuelRaw) ?? ""] : undefined,
    fuelTypeRaw: fuelRaw,
    transmission: transmissionRaw ? transmissionMap[enumKey(transmissionRaw) ?? ""] : undefined,
    transmissionRaw,
    drivetrain: drivetrainRaw ? drivetrainMap[enumKey(drivetrainRaw) ?? ""] : undefined,
    drivetrainRaw,
    powerHp: optionalNumber(read("powerHp")),
    sourceId: read("sourceId") ?? defaultSourceId ?? "",
    image
  });
  if (!parsed.success) {
    throw new AppError(422, "CATALOG_CSV_ROW_INVALID", `CSV row ${rowNumber} is invalid.`, parsed.error.issues.map(issue => ({ path: `rows.${rowNumber - 2}.${issue.path.join(".")}`, message: issue.message })));
  }
  return parsed.data;
}

function normalizeRequest(input: unknown, sourceInputs: CatalogSourceInput[]): CatalogImportPayload {
  const request = catalogImportRequestSchema.safeParse(input);
  if (!request.success) {
    throw new AppError(422, "VALIDATION_ERROR", "The catalog import request is invalid.", request.error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })));
  }
  let rows: CatalogImportRow[];
  if (request.data.format === "CSV") {
    try {
      rows = parseCatalogCsv(request.data.content).map((record, index) => csvRowToCatalogRow(record, index + 2, request.data.sourceIds.length === 1 ? request.data.sourceIds[0] : undefined));
    } catch (error) {
      if (error instanceof CatalogCsvError) throw new AppError(422, error.code, error.message);
      throw error;
    }
  } else {
    rows = request.data.rows;
  }
  const allowedSourceIds = new Set(request.data.sourceIds);
  const rowSourceIds = new Set(rows.flatMap(row => [row.sourceId, ...(row.image ? [row.image.sourceId] : [])]));
  const unlisted = [...rowSourceIds].filter(sourceId => !allowedSourceIds.has(sourceId));
  if (unlisted.length) {
    throw new AppError(422, "CATALOG_SOURCE_NOT_DECLARED", "Every row source must be included in sourceIds.", unlisted.map(id => ({ sourceId: id })));
  }
  return {
    format: request.data.format,
    importVersion: request.data.importVersion,
    sources: sourceInputs,
    rows
  };
}

async function loadAuthoritativeSources(sourceIds: string[]) {
  const storedSources = await prisma.vehicleCatalogSource.findMany({ where: { code: { in: sourceIds }, isActive: true } });
  const found = new Set(storedSources.map(source => source.code));
  const missing = sourceIds.filter(sourceId => !found.has(sourceId));
  if (missing.length) {
    throw new AppError(422, "CATALOG_SOURCE_NOT_FOUND", "All import sources must be registered and active before they can be used.", missing.map(sourceId => ({ sourceId })));
  }
  return storedSources.map(source => catalogSourceSchema.parse({
    id: source.code,
    type: source.type,
    name: source.name,
    publisher: source.publisher,
    title: source.title,
    url: source.url,
    accessedAt: source.accessedAt.toISOString(),
    version: source.version,
    reusePermission: source.reusePermission,
    licenseName: source.licenseName ?? undefined,
    licenseUrl: source.licenseUrl ?? undefined
  }));
}

async function validateRequest(input: unknown) {
  const request = catalogImportRequestSchema.safeParse(input);
  if (!request.success) {
    throw new AppError(422, "VALIDATION_ERROR", "The catalog import request is invalid.", request.error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })));
  }
  const sourceInputs = await loadAuthoritativeSources(request.data.sourceIds);
  const payload = normalizeRequest(request.data, sourceInputs);
  return { payload, validation: validateCatalogImport(payload) };
}

function hashPayload(payload: CatalogImportPayload): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

const fuelNames: Record<NonNullable<CatalogImportRow["fuelType"]>, { name: string; electrified: boolean }> = {
  GASOLINE: { name: "Gasoline", electrified: false }, DIESEL: { name: "Diesel", electrified: false }, HYBRID: { name: "Hybrid", electrified: true },
  PLUGIN_HYBRID: { name: "Plug-in hybrid", electrified: true }, ELECTRIC: { name: "Electric", electrified: true }, LPG: { name: "LPG", electrified: false },
  CNG: { name: "CNG", electrified: false }, HYDROGEN: { name: "Hydrogen", electrified: true }, OTHER: { name: "Other", electrified: false }
};

async function getBodyTypeId(tx: Prisma.TransactionClient, value?: string): Promise<string | undefined> {
  if (!value) return undefined;
  const code = slugify(value).replace(/-/g, "_").toUpperCase().slice(0, 80) || "OTHER";
  const body = await tx.vehicleBodyType.upsert({
    where: { code },
    create: { code, name: value.trim(), category: /MOTO|MOTOCICLETA/i.test(value) ? "MOTORCYCLE" : /CAMION|AUTOBUS|PANEL|TRACTOR|VAGONETA/i.test(value) ? "COMMERCIAL" : "AUTOMOBILE" },
    update: {}
  });
  return body.id;
}

async function upsertSpecification(
  tx: Prisma.TransactionClient,
  target: { trimId?: string; modelYearId?: string },
  key: string,
  sourceId: string,
  value: { valueText?: string; valueNumber?: number; unit?: string }
) {
  const data = { ...target, key, sourceId, valueText: value.valueText, valueNumber: value.valueNumber, unit: value.unit };
  if (target.trimId) {
    return tx.vehicleSpecification.upsert({
      where: { trimId_key: { trimId: target.trimId, key } },
      create: data,
      update: { sourceId, ...value }
    });
  }
  if (target.modelYearId) {
    return tx.vehicleSpecification.upsert({
      where: { modelYearId_key: { modelYearId: target.modelYearId, key } },
      create: data,
      update: { sourceId, ...value }
    });
  }
  throw new Error("A catalog specification must belong to a model year or trim.");
}

async function upsertRow(tx: Prisma.TransactionClient, row: CatalogImportRow, sourceIdByCode: Map<string, string>) {
  const sourceId = sourceIdByCode.get(row.sourceId);
  if (!sourceId) throw new AppError(422, "CATALOG_SOURCE_NOT_FOUND", `Source '${row.sourceId}' is not registered.`);
  const normalizedBrand = row.brandName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  const slug = row.brandSlug ? slugify(row.brandSlug) : slugify(row.brandName);
  const brand = await tx.vehicleCatalogBrand.upsert({
    where: { slug },
    create: { name: row.brandName, normalizedName: normalizedBrand, slug, originCountryCode: row.originCountryCode, sourceId, status: "ACTIVE" },
    update: { name: row.brandName, normalizedName: normalizedBrand, originCountryCode: row.originCountryCode, sourceId }
  });
  for (const aliasName of row.brandAliases) {
    const normalizedName = aliasName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
    const existingAlias = await tx.vehicleBrandAlias.findUnique({ where: { normalizedName }, select: { brandId: true } });
    if (existingAlias && existingAlias.brandId !== brand.id) throw new AppError(409, "CATALOG_ALIAS_COLLISION", `Brand alias '${aliasName}' is already assigned to another brand.`);
    await tx.vehicleBrandAlias.upsert({
      where: { normalizedName },
      create: { brandId: brand.id, name: aliasName, normalizedName, sourceId },
      update: { name: aliasName, sourceId }
    });
  }

  const normalizedModel = row.modelName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
  const bodyTypeId = await getBodyTypeId(tx, row.bodyType);
  const modelWhere = { brandId_normalizedName: { brandId: brand.id, normalizedName: normalizedModel } };
  const modelExisting = await tx.vehicleCatalogModel.findUnique({ where: modelWhere, select: { id: true } });
  const model = await tx.vehicleCatalogModel.upsert({
    where: modelWhere,
    create: {
      brandId: brand.id, name: row.modelName, normalizedName: normalizedModel, registralStyle: row.registralStyle,
      normalizedStyle: row.registralStyle ? row.registralStyle.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ") : undefined,
      segment: row.segment, bodyTypeId, marketStatus: row.marketStatus, sourceId, status: "ACTIVE"
    },
    update: {
      name: row.modelName, registralStyle: row.registralStyle,
      normalizedStyle: row.registralStyle ? row.registralStyle.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ") : undefined,
      segment: row.segment, bodyTypeId, marketStatus: row.marketStatus, sourceId
    }
  });
  for (const aliasName of row.modelAliases) {
    const normalizedName = aliasName.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
    const existingAlias = await tx.vehicleModelAlias.findUnique({ where: { brandId_normalizedName: { brandId: brand.id, normalizedName } }, select: { modelId: true } });
    if (existingAlias && existingAlias.modelId !== model.id) throw new AppError(409, "CATALOG_ALIAS_COLLISION", `Model alias '${aliasName}' is already assigned to another model.`);
    await tx.vehicleModelAlias.upsert({
      where: { brandId_normalizedName: { brandId: brand.id, normalizedName } },
      create: { modelId: model.id, brandId: brand.id, name: aliasName, normalizedName, sourceId },
      update: { modelId: model.id, name: aliasName, sourceId }
    });
  }

  let generationId: string | undefined;
  if (row.generationName) {
    const normalizedName = row.generationName.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
    const generation = await tx.vehicleGeneration.upsert({
      where: { modelId_normalizedName: { modelId: model.id, normalizedName } },
      create: { modelId: model.id, name: row.generationName, normalizedName, startYear: row.generationStartYear, endYear: row.generationEndYear, sourceId, status: "ACTIVE" },
      update: { startYear: row.generationStartYear, endYear: row.generationEndYear, sourceId }
    });
    generationId = generation.id;
  }

  const modelYear = await tx.vehicleModelYear.upsert({
    where: { modelId_year: { modelId: model.id, year: row.modelYear } },
    create: { modelId: model.id, year: row.modelYear, yearKind: row.yearKind, generationId, sourceId, status: "ACTIVE" },
    update: { yearKind: row.yearKind, generationId, sourceId, status: "ACTIVE" }
  });

  let trimId: string | undefined;
  if (row.trimName) {
    const normalizedTrim = row.trimName.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
    const fuelType = row.fuelType ? await tx.vehicleFuelType.upsert({
      where: { code: row.fuelType },
      create: { code: row.fuelType, name: fuelNames[row.fuelType].name, isElectrified: fuelNames[row.fuelType].electrified },
      update: {}
    }) : undefined;
    const trimBodyTypeId = await getBodyTypeId(tx, row.bodyType);
    const trimWhere = { modelYearId_normalizedName: { modelYearId: modelYear.id, normalizedName: normalizedTrim } };
    const trim = await tx.vehicleTrim.upsert({
      where: trimWhere,
      create: {
        modelId: model.id, generationId, modelYearId: modelYear.id, name: row.trimName, normalizedName: normalizedTrim,
        engineName: row.engineName, displacementCc: row.displacementCc, fuelTypeRaw: row.fuelTypeRaw, fuelTypeId: fuelType?.id,
        transmission: row.transmission, transmissionRaw: row.transmissionRaw,
        drivetrain: row.drivetrain === "4WD" ? "FOUR_WD" : row.drivetrain, drivetrainRaw: row.drivetrainRaw,
        bodyTypeId: trimBodyTypeId, powerHp: row.powerHp, sourceId, status: "ACTIVE"
      },
      update: {
        generationId, engineName: row.engineName, displacementCc: row.displacementCc, fuelTypeRaw: row.fuelTypeRaw, fuelTypeId: fuelType?.id,
        transmission: row.transmission, transmissionRaw: row.transmissionRaw,
        drivetrain: row.drivetrain === "4WD" ? "FOUR_WD" : row.drivetrain, drivetrainRaw: row.drivetrainRaw,
        bodyTypeId: trimBodyTypeId, powerHp: row.powerHp, sourceId, status: "ACTIVE"
      }
    });
    trimId = trim.id;
  }

  const specificationTarget = trimId ? { trimId } : { modelYearId: modelYear.id };
  if (row.engineName) await upsertSpecification(tx, specificationTarget, "engine_name", sourceId, { valueText: row.engineName });
  if (row.displacementCc !== undefined) await upsertSpecification(tx, specificationTarget, "displacement_cc", sourceId, { valueNumber: row.displacementCc, unit: "cc" });
  if (row.displacementCcRaw) await upsertSpecification(tx, specificationTarget, "displacement_raw", sourceId, { valueText: row.displacementCcRaw, unit: "cc" });
  if (row.fuelType) await upsertSpecification(tx, specificationTarget, "fuel_type", sourceId, { valueText: row.fuelType });
  if (row.fuelTypeRaw) await upsertSpecification(tx, specificationTarget, "fuel_type_raw", sourceId, { valueText: row.fuelTypeRaw });
  if (row.transmission) await upsertSpecification(tx, specificationTarget, "transmission", sourceId, { valueText: row.transmission });
  if (row.transmissionRaw) await upsertSpecification(tx, specificationTarget, "transmission_raw", sourceId, { valueText: row.transmissionRaw });
  if (row.drivetrain) await upsertSpecification(tx, specificationTarget, "drivetrain", sourceId, { valueText: row.drivetrain });
  if (row.drivetrainRaw) await upsertSpecification(tx, specificationTarget, "drivetrain_raw", sourceId, { valueText: row.drivetrainRaw });
  if (row.powerHp !== undefined) await upsertSpecification(tx, specificationTarget, "power_hp", sourceId, { valueNumber: row.powerHp, unit: "hp" });

  if (row.image) {
    const imageSourceId = sourceIdByCode.get(row.image.sourceId);
    if (!imageSourceId) throw new AppError(422, "CATALOG_SOURCE_NOT_FOUND", `Image source '${row.image.sourceId}' is not registered.`);
    if (row.image.isDefault) await tx.vehicleImage.updateMany({ where: { modelId: model.id, isDefault: true }, data: { isDefault: false } });
    await tx.vehicleImage.create({
      data: {
        brandId: brand.id, modelId: model.id, generationId, modelYearId: modelYear.id, trimId,
        url: row.image.url, license: row.image.license, author: row.image.author, sourceUrl: row.image.sourceUrl,
        licenseUrl: row.image.licenseUrl, isDefault: row.image.isDefault, sourceId: imageSourceId, status: "ACTIVE"
      }
    });
  }

  return { createdModel: !modelExisting, modelId: model.id };
}

export const catalogImportService = {
  async createSource(actor: Actor, input: unknown) {
    const { createCatalogSourceSchema } = await import("./catalog-import.schemas");
    const parsed = createCatalogSourceSchema.safeParse(input);
    if (!parsed.success) throw new AppError(422, "VALIDATION_ERROR", "The catalog source is invalid.", parsed.error.issues.map(issue => ({ path: issue.path.join("."), message: issue.message })));
    const source = parsed.data;
    if (source.reusePermission === "AUTHORIZED" && (!source.licenseName || !source.licenseUrl)) {
      throw new AppError(422, "CATALOG_LICENSE_REQUIRED", "An authorized source must include a named license and a verifiable license URL.");
    }
    if (await prisma.vehicleCatalogSource.findUnique({ where: { code: source.code }, select: { id: true } })) {
      throw new AppError(409, "CATALOG_SOURCE_EXISTS", "A catalog source with this code already exists.");
    }
    const created = await prisma.vehicleCatalogSource.create({
      data: {
        code: source.code, type: source.type, name: source.name, publisher: source.publisher, title: source.title,
        url: source.url, version: source.version, accessedAt: source.accessedAt ? new Date(source.accessedAt) : new Date(),
        reusePermission: source.reusePermission, licenseName: source.licenseName, licenseUrl: source.licenseUrl,
        notes: source.notes, createdByUserId: actor.id
      }
    });
    await writeAudit({ actorUserId: actor.id, action: "CREATE", entityType: "VehicleCatalogSource", entityId: created.id, metadata: { code: created.code, reusePermission: created.reusePermission, type: created.type } });
    return created;
  },

  async listSources() {
    return prisma.vehicleCatalogSource.findMany({
      where: { isActive: true }, orderBy: [{ type: "asc" }, { name: "asc" }],
      select: { id: true, code: true, type: true, name: true, publisher: true, title: true, url: true, version: true, accessedAt: true, reusePermission: true, licenseName: true, licenseUrl: true, notes: true }
    });
  },

  async preview(actor: Actor, input: unknown, requestId?: string) {
    const { payload, validation } = await validateRequest(input);
    const contentHash = hashPayload(payload);
    const record = await prisma.vehicleCatalogImport.create({
      data: {
        format: payload.format, status: validation.valid ? "PREVIEWED" : "FAILED", importVersion: payload.importVersion,
        sourceIds: payload.sources.map(source => source.id), contentHash, inputRowCount: payload.rows.length,
        rejectedCount: validation.issues.filter(issue => issue.severity === "ERROR").length,
        validationResult: validation.issues as Prisma.InputJsonValue, performedByUserId: actor.id,
        completedAt: new Date()
      }
    });
    await writeAudit({ actorUserId: actor.id, action: "CREATE", entityType: "VehicleCatalogImport", entityId: record.id, requestId, metadata: { status: record.status, rows: record.inputRowCount, contentHash } });
    return { import: record, valid: validation.valid, issues: validation.issues, summary: { rowCount: payload.rows.length, errorCount: validation.issues.filter(issue => issue.severity === "ERROR").length, warningCount: validation.issues.filter(issue => issue.severity === "WARNING").length } };
  },

  async commit(actor: Actor, input: unknown, requestId?: string) {
    const { payload, validation } = await validateRequest(input);
    const contentHash = hashPayload(payload);
    if (!validation.valid) {
      const record = await prisma.vehicleCatalogImport.create({
        data: { format: payload.format, status: "FAILED", importVersion: payload.importVersion, sourceIds: payload.sources.map(source => source.id), contentHash, inputRowCount: payload.rows.length, rejectedCount: validation.issues.filter(issue => issue.severity === "ERROR").length, validationResult: validation.issues as Prisma.InputJsonValue, performedByUserId: actor.id, completedAt: new Date() }
      });
      await writeAudit({ actorUserId: actor.id, action: "CREATE", entityType: "VehicleCatalogImport", entityId: record.id, requestId, metadata: { status: "FAILED", rows: payload.rows.length, contentHash } });
      throw new AppError(422, "CATALOG_IMPORT_INVALID", "The catalog import contains errors and was not applied.", { importId: record.id, issues: validation.issues });
    }

    const sourceIdByCode = new Map((await prisma.vehicleCatalogSource.findMany({ where: { code: { in: payload.sources.map(source => source.id) } }, select: { id: true, code: true } })).map(source => [source.code, source.id]));
    const result = await prisma.$transaction(async tx => {
      let createdCount = 0;
      let updatedCount = 0;
      const modelIds: string[] = [];
      for (const row of payload.rows) {
        const rowResult = await upsertRow(tx, row, sourceIdByCode);
        if (rowResult.createdModel) createdCount += 1;
        else updatedCount += 1;
        modelIds.push(rowResult.modelId);
      }
      const importRecord = await tx.vehicleCatalogImport.create({
        data: {
          format: payload.format, status: "COMMITTED", importVersion: payload.importVersion,
          sourceIds: payload.sources.map(source => source.id), contentHash, inputRowCount: payload.rows.length,
          createdCount, updatedCount, rejectedCount: 0, validationResult: validation.issues as Prisma.InputJsonValue,
          performedByUserId: actor.id, completedAt: new Date()
        }
      });
      await writeAudit({ actorUserId: actor.id, action: "CATALOG_IMPORTED", entityType: "VehicleCatalogImport", entityId: importRecord.id, requestId, metadata: { createdCount, updatedCount, rows: payload.rows.length, contentHash } }, tx);
      return { import: importRecord, affectedModelIds: [...new Set(modelIds)] };
    });
    return result;
  },

  async listImports(limit = 50, offset = 0) {
    const [imports, total] = await Promise.all([
      prisma.vehicleCatalogImport.findMany({ take: limit, skip: offset, orderBy: { createdAt: "desc" }, include: { performedBy: { select: { id: true, name: true, email: true } } } }),
      prisma.vehicleCatalogImport.count()
    ]);
    return { imports, total, limit, offset };
  },

  async getImport(id: string) {
    const record = await prisma.vehicleCatalogImport.findUnique({ where: { id }, include: { performedBy: { select: { id: true, name: true, email: true } } } });
    if (!record) throw new AppError(404, "CATALOG_IMPORT_NOT_FOUND", "The requested catalog import does not exist.");
    return record;
  }
};

export const catalogImportErrors = (issues: CatalogImportIssue[]) => issues;
